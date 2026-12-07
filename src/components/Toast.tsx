import { CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../zustand/store';

const ToastComponent = () => {
    const toastMessage = useAppStore((s) => s.toastMessage);
    const toastVisible = useAppStore((s) => s.toastVisible);

    return (
        <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-50 transition-all duration-200 ${
                toastVisible
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-3'
            }`}
        >
            {toastMessage && (
                <div className="flex items-center gap-2 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 px-4 py-2 text-xs sm:text-sm font-medium shadow-lg ring-1 ring-emerald-500/30">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
                    <span className="max-w-xs truncate">{toastMessage}</span>
                </div>
            )}
        </div>
    );
};

export default ToastComponent;
