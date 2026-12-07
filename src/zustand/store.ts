import { create } from 'zustand';
import { getServerInfo, savePersistedTheme } from '../lib/bunBridge';
import { isNeutralinoRuntime, type ServerInfo } from '../lib/runtime';

export type FileInfoType = {
    fileName: string;
    size: number;
    srcName: string;
    fileMimeType: string;
};

export type WsStatus = 'connecting' | 'connected' | 'disconnected';
export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'wifi-share-theme';

function getInitialTheme(): ThemeMode {
    if (typeof window === 'undefined') return 'light';
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'dark' || stored === 'light') return stored;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

function applyThemeToDom(theme: ThemeMode) {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
}

interface AppState {
    theme: ThemeMode;
    setTheme: (theme: ThemeMode) => void;
    toggleTheme: () => void;
    messages: string;
    filesArr: FileInfoType[];
    devicesArr: string[];
    wsStatus: WsStatus;
    isDesktop: boolean;
    serverInfo: ServerInfo | null;
    serverError: string | null;
    selectedIp: string;
    lanUrl: string;
    apiBaseUrl: string;
    toastMessage: string;
    toastVisible: boolean;
    setMessages: (messages: string) => void;
    setFilesArr: (files: FileInfoType[]) => void;
    setSelectedIp: (ip: string) => void;
    showToast: (message: string) => void;
    sendMessage: (text: string) => void;
    sendFiles: (files: FileInfoType[]) => void;
    initConnection: () => () => void;
}

type WsServerMessage =
    | { type: 'new_device'; data: string[] }
    | { type: 'my_messages'; data: { messages: string } }
    | { type: 'my_files'; data: { files: FileInfoType[] } };

// Module-level socket, cleanup & toast handles (acts like useRef without triggering re-renders)
let ws: WebSocket | null = null;
let activeCleanup: (() => void) | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function computeLanUrl(isDesktop: boolean, serverInfo: ServerInfo | null, selectedIp: string): string {
    if (!isDesktop) return window.location.origin;
    if (!serverInfo) return '';
    return `http://${selectedIp || serverInfo.primaryIp}:${serverInfo.port}`;
}

export const useAppStore = create<AppState>((set, get) => {
    const initialIsDesktop = isNeutralinoRuntime();
    const initialTheme = getInitialTheme();
    applyThemeToDom(initialTheme);

    return {
        theme: initialTheme,
        messages: '',
        filesArr: [],
        devicesArr: [],
        wsStatus: 'connecting',
        isDesktop: initialIsDesktop,
        serverInfo: null,
        serverError: null,
        selectedIp: '',
        lanUrl: initialIsDesktop ? '' : window.location.origin,
        apiBaseUrl: initialIsDesktop ? '' : window.location.origin,
        toastMessage: '',
        toastVisible: false,

        setTheme: (theme) => {
            applyThemeToDom(theme);
            try {
                window.localStorage.setItem(THEME_STORAGE_KEY, theme);
            } catch {
                // Ignore storage errors in restricted contexts
            }
            void savePersistedTheme(theme);
            set({ theme });
        },

        toggleTheme: () => {
            const nextTheme: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
            get().setTheme(nextTheme);
        },

        setMessages: (messages) => set({ messages }),

        setFilesArr: (filesArr) => set({ filesArr }),

        showToast: (message) => {
            if (toastTimer) {
                clearTimeout(toastTimer);
            }
            set({ toastMessage: message, toastVisible: true });
            toastTimer = setTimeout(() => {
                set({ toastVisible: false });
                toastTimer = null;
            }, 3000);
        },

        setSelectedIp: (ip) => {
            const { isDesktop, serverInfo } = get();
            set({
                selectedIp: ip,
                lanUrl: computeLanUrl(isDesktop, serverInfo, ip),
            });
        },

        sendMessage: (text) => {
            if (ws?.readyState !== WebSocket.OPEN) return;
            ws.send(
                JSON.stringify({
                    type: 'my_messages',
                    data: { messages: text },
                })
            );
        },

        sendFiles: (files) => {
            if (ws?.readyState !== WebSocket.OPEN) return;
            ws.send(
                JSON.stringify({
                    type: 'my_files',
                    data: { files },
                })
            );
        },

        /**
         * Initializes LAN URL discovery (Bun IPC on desktop, `location.origin` on phones),
         * opens the auto-reconnecting `/ws` socket with 5s heartbeats, and closes cleanly on
         * `pagehide` so mobile back-navigation disconnects immediately. Returns a cleanup fn.
         */
        initConnection: () => {
            activeCleanup?.();

            let disposed = false;
            let isPageHidden = false;
            let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
            let pingTimer: ReturnType<typeof setInterval> | null = null;

            const clearTimers = () => {
                if (reconnectTimer) {
                    clearTimeout(reconnectTimer);
                    reconnectTimer = null;
                }
                if (pingTimer) {
                    clearInterval(pingTimer);
                    pingTimer = null;
                }
            };

            const connect = (baseUrl: string) => {
                if (disposed || isPageHidden || !baseUrl) return;
                if (ws && ws.readyState <= WebSocket.OPEN) return;

                set({ wsStatus: 'connecting' });

                const wsUrl = `${baseUrl.replace(/^http/, 'ws')}/ws`;
                const socket = new WebSocket(wsUrl);
                ws = socket;

                socket.onopen = () => {
                    if (disposed || isPageHidden) {
                        socket.close();
                        return;
                    }
                    set({ wsStatus: 'connected' });
                    if (pingTimer) clearInterval(pingTimer);
                    pingTimer = setInterval(() => {
                        if (socket.readyState === WebSocket.OPEN) {
                            socket.send(JSON.stringify({ type: 'ping' }));
                        }
                    }, 5000);
                };

                socket.onmessage = (event) => {
                    if (typeof event.data !== 'string') return;
                    try {
                        const msg = JSON.parse(event.data) as WsServerMessage;
                        if (msg.type === 'new_device') {
                            set({ devicesArr: msg.data });
                        } else if (msg.type === 'my_messages') {
                            set({ messages: msg.data.messages });
                        } else if (msg.type === 'my_files') {
                            set((state) => {
                                const existing = new Set(state.filesArr.map((f) => f.srcName));
                                const next = msg.data.files.filter((f) => !existing.has(f.srcName));
                                return next.length > 0
                                    ? { filesArr: [...state.filesArr, ...next] }
                                    : state;
                            });
                        }
                    } catch (err) {
                        console.error('Failed to parse WebSocket message:', err);
                    }
                };

                socket.onerror = () => {
                    // Close handler triggers reconnect
                };

                socket.onclose = () => {
                    if (ws === socket) {
                        ws = null;
                    }
                    if (pingTimer) {
                        clearInterval(pingTimer);
                        pingTimer = null;
                    }
                    if (disposed || isPageHidden) return;
                    set({ wsStatus: 'disconnected' });
                    reconnectTimer = setTimeout(() => connect(baseUrl), 2000);
                };
            };

            const handlePageHide = () => {
                isPageHidden = true;
                clearTimers();
                ws?.close();
                ws = null;
            };

            const handlePageShow = () => {
                if (!isPageHidden) return;
                isPageHidden = false;
                connect(get().apiBaseUrl);
            };

            window.addEventListener('pagehide', handlePageHide);
            window.addEventListener('pageshow', handlePageShow);

            if (get().isDesktop) {
                (async () => {
                    try {
                        const info = await getServerInfo();
                        if (disposed || !info) return;
                        const apiBaseUrl = `http://127.0.0.1:${info.port}`;
                        const selectedIp = info.primaryIp;
                        set({
                            serverInfo: info,
                            serverError: null,
                            selectedIp,
                            apiBaseUrl,
                            lanUrl: computeLanUrl(true, info, selectedIp),
                        });
                        connect(apiBaseUrl);
                    } catch (err) {
                        if (disposed) return;
                        set({
                            serverError: err instanceof Error ? err.message : 'Failed to reach Bun',
                            wsStatus: 'disconnected',
                        });
                    }
                })();
            } else {
                connect(get().apiBaseUrl);
            }

            const cleanup = () => {
                disposed = true;
                window.removeEventListener('pagehide', handlePageHide);
                window.removeEventListener('pageshow', handlePageShow);
                clearTimers();
                ws?.close();
                ws = null;
                if (activeCleanup === cleanup) {
                    activeCleanup = null;
                }
            };

            activeCleanup = cleanup;
            return cleanup;
        },
    };
});
