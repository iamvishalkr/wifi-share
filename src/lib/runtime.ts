export interface NetworkInterfaceInfo {
    name: string;
    address: string;
}

export interface ServerInfo {
    port: number;
    primaryIp: string;
    hasLan: boolean;
    lanUrl: string;
    interfaces: NetworkInterfaceInfo[];
    uploadsDir: string;
}

/**
 * Returns true only when running inside the Neutralino desktop shell spawned
 * by Buntralino (false when opened in a phone or external browser).
 */
export function isNeutralinoRuntime(): boolean {
    if (typeof window === 'undefined') return false;
    const args = (window as { NL_ARGS?: unknown }).NL_ARGS;
    return (
        Array.isArray(args) &&
        args.some((arg) => typeof arg === 'string' && arg.startsWith('--buntralino-port='))
    );
}

