import { Files, Info, MessageCircle, QrCode, ShieldCheck, Wifi, X } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from './ui/Button';

interface InfoModalProps {
    open: boolean;
    onClose: () => void;
}

const STEPS = [
    {
        icon: Wifi,
        title: 'Connect to the same Wi-Fi',
        description: 'Make sure your computer and phone (or other device) are on the same Wi-Fi network or hotspot.',
    },
    {
        icon: QrCode,
        title: 'Scan QR or open the LAN URL',
        description: 'Scan the QR code in the sidebar (or tap Connect on mobile) to open Wifi Share in your device browser.',
    },
    {
        icon: MessageCircle,
        title: 'Sync notes & links in Messages',
        description: 'Type or paste text in Messages and press Enter (or tap Sync) to share it live across all connected devices.',
    },
    {
        icon: Files,
        title: 'Send & download files',
        description: 'Drop or select up to 10 files at once (max 1 GB each) in Files so any connected device can download them.',
    }
];

/**
 * Dialog explaining in short steps how to connect and share across devices.
 */
export const InfoModal = ({ open, onClose }: InfoModalProps) => {
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-to-use-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 flex flex-col gap-4 max-h-[85dvh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <Info className="w-4 h-4" />
                        </div>
                        <h2 id="how-to-use-title" className="text-base font-semibold tracking-tight">
                            How to use Wifi Share
                        </h2>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label="Close help dialog"
                        onClick={onClose}
                    >
                        <X className="w-4 h-4" />
                    </Button>
                </div>

                <ol className="flex flex-col gap-3">
                    {STEPS.map((step, index) => {
                        const Icon = step.icon;
                        return (
                            <li
                                key={step.title}
                                className="flex items-start gap-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-zinc-800 p-3"
                            >
                                <div className="w-8 h-8 rounded-lg bg-emerald-100/80 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                    <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                        {index + 1}. {step.title}
                                    </p>
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                                        {step.description}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ol>

                <Button variant="primary" className="w-full" onClick={onClose}>
                    Got it
                </Button>
            </div>
        </div>
    );
};

