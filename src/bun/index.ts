import fs from 'node:fs';
import path from 'node:path';
import { create, events, registerMethodMap } from 'buntralino';
import { startLanServer } from './lanServer.ts';
import { getNetworkSummary, type NetworkInterfaceInfo } from './network.ts';
import { readThemeSetting, writeThemeSetting, type ThemeMode } from './settings.ts';
import { cleanUploadsDir, ensureUploadsDir, UPLOADS_DIR } from './uploads.ts';

const viteHostArg = process.argv.find((arg) => arg.startsWith('--vitehost='));
const viteHost = viteHostArg ? viteHostArg.slice('--vitehost='.length) : null;

export interface ServerInfo {
    port: number;
    primaryIp: string;
    hasLan: boolean;
    lanUrl: string;
    interfaces: NetworkInterfaceInfo[];
    uploadsDir: string;
}

await ensureUploadsDir();
await cleanUploadsDir();

const lanServer = startLanServer({ viteHost });

const functionMap = {
    getServerInfo: async (): Promise<ServerInfo> => {
        const net = getNetworkSummary();
        return {
            port: lanServer.port,
            primaryIp: net.primaryIp,
            hasLan: net.hasLan,
            lanUrl: `http://${net.primaryIp}:${lanServer.port}`,
            interfaces: net.interfaces,
            uploadsDir: UPLOADS_DIR,
        };
    },
    getTheme: async (): Promise<ThemeMode | null> => {
        return readThemeSetting();
    },
    setTheme: async (theme: ThemeMode): Promise<void> => {
        if (theme === 'light' || theme === 'dark') {
            await writeThemeSetting(theme);
        }
    },
};

registerMethodMap(functionMap);

// In packaged builds, ensure cwd matches the folder holding neutralino & resources.neu.
if (!viteHost) {
    const exeDir = path.dirname(fs.realpathSync(process.execPath));
    const neuBin = process.platform === 'win32' ? 'neutralino.exe' : 'neutralino';
    if (await Bun.file(path.join(exeDir, neuBin)).exists()) {
        process.chdir(exeDir);
    }
}

await create(viteHost ?? '/', {
    name: 'main',
    injectGlobals: true,
});

events.on('close', async (windowName: string) => {
    if (windowName === 'main') {
        lanServer.stop();
        await cleanUploadsDir();
        // eslint-disable-next-line no-process-exit
        process.exit();
    }
});
