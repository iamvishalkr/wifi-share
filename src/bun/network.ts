import os from 'node:os';

export interface NetworkInterfaceInfo {
    name: string;
    address: string;
}

export interface NetworkSummary {
    primaryIp: string;
    hasLan: boolean;
    interfaces: NetworkInterfaceInfo[];
}

/**
 * Simple IPv4 detection matching Wifi-share-source_refrence:
 * collects non-internal IPv4 addresses and picks the first one as primary.
 */
export function getNetworkSummary(): NetworkSummary {
    const raw = os.networkInterfaces();
    const interfaces: NetworkInterfaceInfo[] = [];

    for (const [name, addrs] of Object.entries(raw)) {
        if (!addrs) continue;
        for (const iface of addrs) {
            if (iface.family === 'IPv4' && !iface.internal) {
                interfaces.push({ name, address: iface.address });
            }
        }
    }

    const primary = interfaces[0];
    return {
        primaryIp: primary?.address ?? '127.0.0.1',
        hasLan: Boolean(primary),
        interfaces,
    };
}
