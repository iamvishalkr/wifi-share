import { isNeutralinoRuntime, type ServerInfo } from './runtime';

const TIMEOUT = Symbol('timeout');

/**
 * Fetches LAN server details from Bun via Buntralino IPC when running on
 * desktop; returns null in regular/mobile browsers.
 */
export async function getServerInfo(timeoutMs = 5000): Promise<ServerInfo | null> {
    if (!isNeutralinoRuntime()) {
        return null;
    }

    const result = await Promise.race([
        (async () => {
            const buntralino = await import('buntralino-client');
            await buntralino.ready;
            return (await buntralino.run('getServerInfo')) as ServerInfo;
        })(),
        new Promise<typeof TIMEOUT>((resolve) => setTimeout(() => resolve(TIMEOUT), timeoutMs)),
    ]);

    if (result === TIMEOUT) {
        throw new Error('Timed out waiting for Bun getServerInfo response');
    }

    return result;
}

/** Reads the persisted desktop theme from Bun disk storage; returns null in browsers. */
export async function getPersistedTheme(timeoutMs = 1500): Promise<'light' | 'dark' | null> {
    if (!isNeutralinoRuntime()) {
        return null;
    }

    try {
        const result = await Promise.race([
            (async () => {
                const buntralino = await import('buntralino-client');
                await buntralino.ready;
                return (await buntralino.run('getTheme')) as 'light' | 'dark' | null;
            })(),
            new Promise<typeof TIMEOUT>((resolve) => setTimeout(() => resolve(TIMEOUT), timeoutMs)),
        ]);

        if (result === 'light' || result === 'dark') {
            return result;
        }
    } catch {
        // Ignore and fall back to default theme detection
    }

    return null;
}

/** Persists the desktop theme to Bun disk storage; no-op in browsers. */
export async function savePersistedTheme(theme: 'light' | 'dark'): Promise<void> {
    if (!isNeutralinoRuntime()) {
        return;
    }

    try {
        const buntralino = await import('buntralino-client');
        await buntralino.ready;
        await buntralino.run('setTheme', theme);
    } catch {
        // Ignore persistence errors
    }
}

/** Opens a URL using Neutralino on desktop, or window.open in a browser. */
export async function openExternalUrl(url: string): Promise<void> {
    if (isNeutralinoRuntime()) {
        const { default: neutralino } = await import('@neutralinojs/lib');
        await neutralino.os.open(url);
        return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
}

/** Copies text using Neutralino clipboard on desktop, with browser fallback for phones. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
    if (!text) return false;

    if (isNeutralinoRuntime()) {
        try {
            const { default: neutralino } = await import('@neutralinojs/lib');
            await neutralino.clipboard.writeText(text);
            return true;
        } catch {
            // Fall through to browser copy fallback
        }
    }

    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Non-HTTPS LAN origin on phones often blocks navigator.clipboard; use legacy fallback
        }
    }

    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch {
        copied = false;
    }
    document.body.removeChild(textArea);
    return copied;
}
