import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export type ThemeMode = 'light' | 'dark';

interface AppSettings {
    theme?: ThemeMode;
}

function getConfigDir(): string {
    if (process.platform === 'win32') {
        return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'wifi-share');
    }
    if (process.platform === 'darwin') {
        return path.join(os.homedir(), 'Library', 'Application Support', 'wifi-share');
    }
    return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'wifi-share');
}

const SETTINGS_FILE = path.join(getConfigDir(), 'settings.json');

/** Reads the persisted theme from disk, or null if not yet saved. */
export async function readThemeSetting(): Promise<ThemeMode | null> {
    try {
        const raw = await fs.readFile(SETTINGS_FILE, 'utf8');
        const parsed = JSON.parse(raw) as AppSettings;
        if (parsed.theme === 'light' || parsed.theme === 'dark') {
            return parsed.theme;
        }
    } catch {
        // File may not exist on first launch
    }
    return null;
}

/** Persists the user's selected theme to disk. */
export async function writeThemeSetting(theme: ThemeMode): Promise<void> {
    try {
        await fs.mkdir(path.dirname(SETTINGS_FILE), { recursive: true });
        let current: AppSettings = {};
        try {
            const raw = await fs.readFile(SETTINGS_FILE, 'utf8');
            current = JSON.parse(raw) as AppSettings;
        } catch {
            // Start fresh if missing or invalid
        }
        const next: AppSettings = { ...current, theme };
        await fs.writeFile(SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf8');
    } catch (error) {
        console.error('Failed to persist theme setting:', error);
    }
}

