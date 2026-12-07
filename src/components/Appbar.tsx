import { useEffect, useState } from 'react';
import {
    ArrowUpRight,
    Copy,
    Info,
    Monitor,
    Moon,
    QrCode,
    Smartphone,
    Sun,
    Wifi,
    X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { copyTextToClipboard, openExternalUrl } from '../lib/bunBridge';
import { useAppStore } from '../zustand/store';
import { ConnectionPanel } from './ConnectionPanel';
import { InfoModal } from './InfoModal';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

const STATUS_CONFIG = {
    connected: {
        label: 'Connected',
        variant: 'emerald' as const,
        dot: 'bg-emerald-500',
    },
    connecting: {
        label: 'Connecting',
        variant: 'amber' as const,
        dot: 'bg-amber-500 animate-pulse',
    },
    disconnected: {
        label: 'Offline',
        variant: 'rose' as const,
        dot: 'bg-rose-500',
    },
};

const Appbar = () => {
    const { lanUrl, isDesktop, serverInfo, wsStatus, devicesArr, theme, toggleTheme, showToast } =
        useAppStore(
            useShallow((s) => ({
                lanUrl: s.lanUrl,
                isDesktop: s.isDesktop,
                serverInfo: s.serverInfo,
                wsStatus: s.wsStatus,
                devicesArr: s.devicesArr,
                theme: s.theme,
                toggleTheme: s.toggleTheme,
                showToast: s.showToast,
            }))
        );

    const [qrModalOpen, setQrModalOpen] = useState(false);
    const [infoModalOpen, setInfoModalOpen] = useState(false);

    useEffect(() => {
        if (!qrModalOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setQrModalOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [qrModalOpen]);

    const noLan = isDesktop && serverInfo !== null && !serverInfo.hasLan;
    const displayUrl = lanUrl || 'Connecting...';
    const status = noLan
        ? { label: 'No Wi-Fi', variant: 'rose' as const, dot: 'bg-rose-500' }
        : STATUS_CONFIG[wsStatus];

    const handleCopyUrl = async () => {
        if (!lanUrl) return;
        const ok = await copyTextToClipboard(lanUrl);
        showToast(ok ? 'URL copied to clipboard' : 'Unable to copy URL');
    };

    return (
        <>
            <header className="h-14 shrink-0 border-b border-zinc-200/80 dark:border-zinc-800 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3 z-20">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center shadow-xs shadow-emerald-600/25 shrink-0">
                        <Wifi className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-sm sm:text-base font-semibold tracking-tight truncate">
                            Wifi Share
                        </h1>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block leading-none">
                            Local network notes &amp; file transfer
                        </p>
                    </div>
                    <Badge variant={status.variant} className="ml-1 hidden sm:inline-flex">
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                        <span>{status.label}</span>
                    </Badge>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {!noLan && isDesktop && lanUrl && (
                        <Button
                            variant="outline"
                            size="icon"
                            title="Open in browser"
                            aria-label="Open in browser"
                            onClick={() => void openExternalUrl(lanUrl)}
                        >
                            <ArrowUpRight className="w-4 h-4" />
                        </Button>
                    )}

                    {!noLan && (
                        <Button
                            variant="secondary"
                            size="sm"
                            className="hidden md:inline-flex max-w-64"
                            disabled={!lanUrl}
                            title="Click to copy LAN URL"
                            onClick={() => void handleCopyUrl()}
                        >
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate select-text">{displayUrl}</span>
                        </Button>
                    )}

                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setInfoModalOpen(true)}
                        title="How to use Wifi Share"
                        aria-label="How to use Wifi Share"
                    >
                        <Info className="w-4 h-4" />
                    </Button>

                    <Button
                        variant="outline"
                        size="icon"
                        onClick={toggleTheme}
                        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    >
                        {theme === 'dark' ? (
                            <Sun className="w-4 h-4 text-amber-400" />
                        ) : (
                            <Moon className="w-4 h-4 text-zinc-700" />
                        )}
                    </Button>

                    {!noLan && (
                        <Button
                            variant="secondary"
                            size="sm"
                            className="md:hidden"
                            title="Connection QR & Devices"
                            aria-label="Connection QR & Devices"
                            onClick={() => setQrModalOpen(true)}
                        >
                            <QrCode className="w-4 h-4" />
                            <span>Connect</span>
                            {devicesArr.length > 0 && (
                                <span className="ml-0.5 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-zinc-950 px-1.5 py-0.5 leading-none text-[10px] font-semibold">
                                    {devicesArr.length}
                                </span>
                            )}
                        </Button>
                    )}
                </div>
            </header>

            {qrModalOpen && (
                <div
                    className="fixed inset-0 z-50 md:hidden flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs"
                    onClick={() => setQrModalOpen(false)}
                >
                    <div
                        className="w-full max-w-xs rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-4 flex flex-col gap-3"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold">Connection</span>
                                <Badge variant={status.variant}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                                    <span>{status.label}</span>
                                </Badge>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label="Close connection dialog"
                                onClick={() => setQrModalOpen(false)}
                            >
                                <X className="w-4 h-4" />
                            </Button>
                        </div>

                        <ConnectionPanel qrSize={128} onAfterCopy={() => setQrModalOpen(false)} />

                        <div className="border-t border-zinc-200/80 dark:border-zinc-800 pt-2.5">
                            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                                <span className="font-medium">Connected devices</span>
                                <span>{devicesArr.length}</span>
                            </div>
                            {devicesArr.length === 0 ? (
                                <p className="text-xs text-zinc-400 dark:text-zinc-500">
                                    Waiting for devices...
                                </p>
                            ) : (
                                <ul className="flex flex-col gap-1.5 max-h-28 overflow-y-auto">
                                    {devicesArr.map((id) => (
                                        <li
                                            key={id}
                                            className="flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200"
                                        >
                                            {id.startsWith('PC') ? (
                                                <Monitor className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            ) : (
                                                <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            )}
                                            <span className="truncate font-mono">{id}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <InfoModal open={infoModalOpen} onClose={() => setInfoModalOpen(false)} />
        </>
    );
};

export default Appbar;
