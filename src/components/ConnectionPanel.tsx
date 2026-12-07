import { Check, Copy, QrCode as QrIcon } from 'lucide-react';
import { useState } from 'react';
import QRCode from 'react-qr-code';
import { useShallow } from 'zustand/react/shallow';
import { copyTextToClipboard } from '../lib/bunBridge';
import { useAppStore } from '../zustand/store';
import { Card } from './ui/Card';

interface ConnectionPanelProps {
    qrSize?: number;
    onAfterCopy?: () => void;
}

/**
 * Displays the LAN QR code, clickable copy URL bar, and network adapter selector.
 */
export const ConnectionPanel = ({ qrSize = 112, onAfterCopy }: ConnectionPanelProps) => {
    const { lanUrl, isDesktop, serverInfo, serverError, selectedIp, setSelectedIp, showToast } =
        useAppStore(
            useShallow((s) => ({
                lanUrl: s.lanUrl,
                isDesktop: s.isDesktop,
                serverInfo: s.serverInfo,
                serverError: s.serverError,
                selectedIp: s.selectedIp,
                setSelectedIp: s.setSelectedIp,
                showToast: s.showToast,
            }))
        );

    const [copied, setCopied] = useState(false);

    const handleCopyUrl = async () => {
        if (!lanUrl) return;
        const ok = await copyTextToClipboard(lanUrl);
        showToast(ok ? 'URL copied to clipboard' : 'Unable to copy URL');
        if (ok) {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
            onAfterCopy?.();
        }
    };

    return (
        <Card className="p-3.5 flex flex-col gap-3">
            <div className="flex flex-col items-center gap-2">
                <div className="rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-zinc-200/80 flex items-center justify-center">
                    {lanUrl ? (
                        <QRCode value={lanUrl} size={qrSize} />
                    ) : (
                        <div
                            className="flex items-center justify-center text-zinc-400"
                            style={{ width: qrSize, height: qrSize }}
                        >
                            <QrIcon className="w-10 h-10 opacity-60" />
                        </div>
                    )}
                </div>
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Scan QR on phone to connect
                </span>
            </div>

            <button
                type="button"
                disabled={!lanUrl}
                onClick={() => void handleCopyUrl()}
                title={lanUrl ? 'Click to copy LAN URL' : undefined}
                className="group w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800/60 dark:hover:bg-emerald-900/60 disabled:opacity-60 disabled:cursor-default cursor-pointer"
            >
                <span className="truncate select-text text-left">
                    {lanUrl || serverError || 'Connecting...'}
                </span>
                {lanUrl && (
                    <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </span>
                )}
            </button>

            {isDesktop && serverInfo && serverInfo.interfaces.length > 1 && (
                <div className="flex flex-col gap-1">
                    <label
                        htmlFor="network-adapter-select"
                        className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                    >
                        Network adapter
                    </label>
                    <select
                        id="network-adapter-select"
                        aria-label="Network adapter"
                        value={selectedIp}
                        onChange={(e) => setSelectedIp(e.target.value)}
                        className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 px-2.5 py-1.5 text-xs text-zinc-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 cursor-pointer"
                    >
                        {serverInfo.interfaces.map((iface) => (
                            <option
                                key={`${iface.name}-${iface.address}`}
                                value={iface.address}
                            >
                                {iface.name} ({iface.address})
                            </option>
                        ))}
                    </select>
                </div>
            )}
        </Card>
    );
};

