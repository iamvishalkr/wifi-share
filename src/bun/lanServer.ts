import path from 'node:path';
import fs from 'node:fs/promises';
import type { ServerWebSocket } from 'bun';
import { embeddedAssets } from './embeddedClient.ts';
import { UPLOADS_DIR, ensureUploadsDir } from './uploads.ts';

export const MAX_UPLOAD_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB

const LAN_TOPIC = 'lan';
const HEARTBEAT_INTERVAL_MS = 5_000;
const HEARTBEAT_TIMEOUT_MS = 12_000;

const CORS_HEADERS: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-File-Name, X-File-Mime-Type',
};

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.txt': 'text/plain; charset=utf-8',
};

function getAssetMimeType(urlPath: string, fallbackType?: string): string {
    const ext = path.extname(urlPath).toLowerCase();
    return MIME_TYPES[ext] ?? (fallbackType || 'application/octet-stream');
}

/** Serves the compiled frontend embedded inside the executable (production phone client). */
function serveEmbeddedFrontend(pathname: string): Response | null {
    if (Object.keys(embeddedAssets).length === 0) {
        return null;
    }

    const normalized = pathname === '/' ? '/index.html' : pathname;
    if (Object.hasOwn(embeddedAssets, normalized)) {
        const file = Bun.file(embeddedAssets[normalized]);
        return new Response(file, {
            status: 200,
            headers: {
                ...CORS_HEADERS,
                'Content-Type': getAssetMimeType(normalized, file.type),
            },
        });
    }

    // Missing asset file -> 404; React Router paths (e.g. /files) -> index.html fallback
    if (pathname.startsWith('/assets/') || path.extname(pathname) !== '') {
        return withCors(new Response('Not found', { status: 404 }));
    }

    if (Object.hasOwn(embeddedAssets, '/index.html')) {
        const indexFile = Bun.file(embeddedAssets['/index.html']);
        return new Response(indexFile, {
            status: 200,
            headers: {
                ...CORS_HEADERS,
                'Content-Type': 'text/html; charset=utf-8',
            },
        });
    }

    return null;
}

/** Decodes `X-File-Name` safely and strips any directory components. */
function sanitizeHeaderFilename(rawHeader: string | null): string {
    if (!rawHeader) return 'file';
    let decoded = rawHeader;
    try {
        decoded = decodeURIComponent(rawHeader);
    } catch {
        // Use raw header if client did not URI-encode it
    }
    const base = path.basename(decoded).trim();
    return base || 'file';
}

/** Produces a unique, Windows-safe temp filename for storing uploaded bytes on disk. */
function makeDiskSafeName(displayName: string): string {
    const noControl = Array.from(displayName, (ch) => (ch.charCodeAt(0) < 32 ? '_' : ch)).join('');
    const cleaned = noControl.replace(/[<>:"/\\|?*]/g, '_').trim();
    return `${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${cleaned || 'file'}`;
}

/** Builds an RFC 5987 `Content-Disposition` attachment header preserving Unicode names. */
function buildContentDisposition(fileName: string): string {
    const asciiFallback = fileName.replace(/["\\\r\n]/g, '_').replace(/[^\x20-\x7e]/g, '_');
    const encoded = encodeURIComponent(fileName);
    return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export interface SharedFileInfo {
    fileName: string;
    size: number;
    srcName: string;
    fileMimeType: string;
}

interface WsClientData {
    deviceId: string;
    lastSeen: number;
}

type WsIncomingMessage =
    | { type: 'ping' }
    | { type: 'my_messages'; data: { messages: string } }
    | { type: 'my_files'; data: { files: SharedFileInfo[] } };

function withCors(res: Response): Response {
    const headers = new Headers(res.headers);
    for (const [key, value] of Object.entries(CORS_HEADERS)) {
        headers.set(key, value);
    }
    return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
    });
}

/** Forwards dev-mode GET/HEAD requests to Vite so LAN phones get HMR/assets seamlessly. */
async function proxyToVite(
    req: Request,
    viteHost: string,
    pathname: string,
    search: string
): Promise<Response> {
    const targetUrl = `${viteHost}${pathname}${search}`;
    const upstream = await fetch(targetUrl, {
        method: req.method,
        headers: req.headers,
    });

    const headers = new Headers(upstream.headers);
    // fetch() automatically decompresses responses, so strip encoding/length
    // headers to avoid decoding errors in mobile browsers.
    headers.delete('content-encoding');
    headers.delete('content-length');

    return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers,
    });
}

const LAN_PORT_MIN = 45700;
const LAN_PORT_MAX = 45799;

function isAddressInUseError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const code = (err as { code?: unknown }).code;
    if (code === 'EADDRINUSE') return true;
    const message = (err as { message?: unknown }).message;
    return typeof message === 'string' && message.toLowerCase().includes('in use');
}

function serveInPreferredRange<T>(
    createOptions: (port: number) => Parameters<typeof Bun.serve<T>>[0]
) {
    const rangeSize = LAN_PORT_MAX - LAN_PORT_MIN + 1;
    const startOffset = Math.floor(Math.random() * rangeSize);
    const maxAttempts = Math.min(rangeSize, 20);

    for (let i = 0; i < maxAttempts; i++) {
        const port = LAN_PORT_MIN + ((startOffset + i) % rangeSize);
        try {
            return Bun.serve<T>(createOptions(port));
        } catch (err) {
            if (!isAddressInUseError(err)) throw err;
        }
    }

    return Bun.serve<T>(createOptions(0));
}

export interface LanServerOptions {
    viteHost: string | null;
}

/**
 * Starts the LAN HTTP + WebSocket server bound to all interfaces on a random port
 * in `45700-45799` (falling back to `0` if busy).
 * In dev mode (`viteHost` set), unknown GET/HEAD requests are proxied to Vite
 * so phones can open the same LAN URL during development.
 */
export function startLanServer({ viteHost }: LanServerOptions) {
    const devicesSet = new Set<string>();
    const activeSockets = new Set<ServerWebSocket<WsClientData>>();
    let latestMessages = '';
    const sharedFiles: SharedFileInfo[] = [];

    const server = serveInPreferredRange<WsClientData>((port) => ({
        port,
        hostname: '0.0.0.0',
        maxRequestBodySize: MAX_UPLOAD_BYTES,

        async fetch(req, srv): Promise<Response> {
            if (req.method === 'OPTIONS') {
                return new Response(null, { status: 204, headers: CORS_HEADERS });
            }

            const url = new URL(req.url);

            if (url.pathname === '/ws') {
                const userAgent = req.headers.get('user-agent') ?? '';
                const isMobile = /Mobi|Android/i.test(userAgent);
                const deviceId = `${isMobile ? 'PH_' : 'PC_'}${crypto.randomUUID().slice(0, 8)}`;

                if (srv.upgrade(req, { data: { deviceId, lastSeen: Date.now() } })) {
                    return new Response(null, { status: 101 });
                }
                return new Response('WebSocket upgrade failed', { status: 400 });
            }

            // Reject other WebSocket upgrades (e.g. Vite HMR on '/') cleanly
            if (req.headers.get('upgrade')?.toLowerCase() === 'websocket') {
                return new Response('WebSocket not available on this path', { status: 404 });
            }

            if (req.method === 'GET' && url.pathname === '/api/health') {
                return withCors(
                    Response.json({
                        ok: true,
                        port: srv.port,
                    })
                );
            }

            if (req.method === 'POST' && url.pathname === '/upload-file') {
                const fileName = sanitizeHeaderFilename(req.headers.get('x-file-name'));
                const fileMimeType =
                    req.headers.get('x-file-mime-type') ||
                    req.headers.get('content-type') ||
                    'application/octet-stream';
                const srcName = makeDiskSafeName(fileName);
                const destPath = path.join(UPLOADS_DIR, srcName);

                await ensureUploadsDir();

                let totalBytes = 0;
                const writer = Bun.file(destPath).writer();
                try {
                    if (req.body) {
                        const reader = req.body.getReader();
                        while (true) {
                            const { done, value } = await reader.read();
                            if (done) break;
                            totalBytes += value.byteLength;
                            await writer.write(value);
                        }
                    }
                    await writer.end();
                } catch (error) {
                    try {
                        await writer.end();
                    } catch {
                        // Ignore cleanup error on failed stream
                    }
                    await fs.rm(destPath, { force: true }).catch(() => {});
                    console.error('File upload failed:', error);
                    return withCors(Response.json({ error: 'Upload failed' }, { status: 500 }));
                }

                const uploaded: SharedFileInfo = {
                    fileName,
                    size: totalBytes,
                    srcName,
                    fileMimeType,
                };

                return withCors(Response.json({ files: [uploaded] }));
            }

            if (req.method === 'GET' && url.pathname.startsWith('/download/')) {
                const rawParam = url.pathname.slice('/download/'.length);
                let decodedParam = '';
                try {
                    decodedParam = decodeURIComponent(rawParam);
                } catch {
                    return withCors(new Response('Invalid file name', { status: 400 }));
                }

                const safeSrcName = path.basename(decodedParam);
                if (!safeSrcName || safeSrcName !== decodedParam || safeSrcName === '.' || safeSrcName === '..') {
                    return withCors(new Response('Invalid file name', { status: 400 }));
                }

                const uploadsRoot = path.resolve(UPLOADS_DIR);
                const filePath = path.resolve(uploadsRoot, safeSrcName);
                if (!filePath.startsWith(uploadsRoot + path.sep)) {
                    return withCors(new Response('Forbidden', { status: 403 }));
                }

                const diskFile = Bun.file(filePath);
                if (!(await diskFile.exists())) {
                    return withCors(new Response('File not found', { status: 404 }));
                }

                const meta = sharedFiles.find((f) => f.srcName === safeSrcName);
                const downloadName = meta?.fileName || safeSrcName;
                const contentType = meta?.fileMimeType || diskFile.type || 'application/octet-stream';

                return new Response(diskFile, {
                    status: 200,
                    headers: {
                        ...CORS_HEADERS,
                        'Content-Type': contentType,
                        'Content-Disposition': buildContentDisposition(downloadName),
                    },
                });
            }

            if (viteHost && (req.method === 'GET' || req.method === 'HEAD')) {
                try {
                    return await proxyToVite(req, viteHost, url.pathname, url.search);
                } catch (error) {
                    console.error('Vite proxy error:', error);
                    return new Response('Dev server unavailable', { status: 502 });
                }
            }

            if (req.method === 'GET' || req.method === 'HEAD') {
                const embedded = serveEmbeddedFrontend(url.pathname);
                if (embedded) {
                    return embedded;
                }
            }

            return withCors(
                new Response(
                    'Wifi Share LAN server is running. Production UI bundling will be added in Phase 5.',
                    { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
                )
            );
        },

        websocket: {
            open(ws) {
                ws.subscribe(LAN_TOPIC);
                ws.data.lastSeen = Date.now();
                activeSockets.add(ws);
                devicesSet.add(ws.data.deviceId);
                console.log('Device connected:', ws.data.deviceId);

                server.publish(
                    LAN_TOPIC,
                    JSON.stringify({
                        type: 'new_device',
                        data: Array.from(devicesSet),
                    })
                );

                // Sync current session state to newly joined device
                if (latestMessages) {
                    ws.send(
                        JSON.stringify({
                            type: 'my_messages',
                            data: { messages: latestMessages },
                        })
                    );
                }
                if (sharedFiles.length > 0) {
                    ws.send(
                        JSON.stringify({
                            type: 'my_files',
                            data: { files: sharedFiles },
                        })
                    );
                }
            },

            message(ws, raw) {
                ws.data.lastSeen = Date.now();
                if (typeof raw !== 'string') return;
                try {
                    const parsed = JSON.parse(raw) as WsIncomingMessage;
                    if (parsed.type === 'ping') {
                        return;
                    }
                    if (parsed.type === 'my_messages' && typeof parsed.data?.messages === 'string') {
                        latestMessages = parsed.data.messages;
                        server.publish(LAN_TOPIC, JSON.stringify(parsed));
                    } else if (parsed.type === 'my_files' && Array.isArray(parsed.data?.files)) {
                        sharedFiles.push(...parsed.data.files);
                        server.publish(LAN_TOPIC, JSON.stringify(parsed));
                    }
                } catch (error) {
                    console.error('Invalid WebSocket message:', error);
                }
            },

            close(ws) {
                activeSockets.delete(ws);
                if (devicesSet.delete(ws.data.deviceId)) {
                    console.log('Device disconnected:', ws.data.deviceId);
                    server.publish(
                        LAN_TOPIC,
                        JSON.stringify({
                            type: 'new_device',
                            data: Array.from(devicesSet),
                        })
                    );
                }
            },
        },
    }));

    // Drop stale sockets (e.g. mobile browser killed/suspended without close frame)
    const heartbeatTimer = setInterval(() => {
        const now = Date.now();
        let removed = false;
        for (const ws of activeSockets) {
            if (now - ws.data.lastSeen > HEARTBEAT_TIMEOUT_MS) {
                activeSockets.delete(ws);
                if (devicesSet.delete(ws.data.deviceId)) {
                    console.log('Device timed out:', ws.data.deviceId);
                    removed = true;
                }
                try {
                    ws.close(1000, 'Heartbeat timeout');
                } catch {
                    // Ignore already-closed sockets
                }
            }
        }
        if (removed) {
            server.publish(
                LAN_TOPIC,
                JSON.stringify({
                    type: 'new_device',
                    data: Array.from(devicesSet),
                })
            );
        }
    }, HEARTBEAT_INTERVAL_MS);

    const port = server.port ?? 0;
    console.log(`LAN server listening on http://0.0.0.0:${port}`);

    return {
        server,
        port,
        stop: () => {
            clearInterval(heartbeatTimer);
            server.stop(true);
        },
    };
}