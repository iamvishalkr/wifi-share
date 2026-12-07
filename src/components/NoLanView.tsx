import { RefreshCw, WifiOff } from 'lucide-react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

/**
 * Full-area prompt shown on desktop when no active Wi-Fi or Ethernet LAN interface is detected.
 */
export const NoLanView = () => {
    const handleRetry = () => {
        window.location.reload();
    };

    return (
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
            <Card className="w-full max-w-md p-6 sm:p-8 flex flex-col items-center text-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <WifiOff className="w-7 h-7" />
                </div>

                <div className="space-y-1.5">
                    <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                        No Wi-Fi or LAN connection
                    </h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        Connect this computer to a Wi-Fi network, Ethernet, or mobile hotspot so nearby devices can access Wifi Share.
                    </p>
                </div>

                <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    onClick={handleRetry}
                >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retry</span>
                </Button>
            </Card>
        </div>
    );
};

