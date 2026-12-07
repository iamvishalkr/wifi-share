import { Copy, MessageCircle, Send, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { copyTextToClipboard } from '../lib/bunBridge';
import { useAppStore } from '../zustand/store';

const Messages = () => {
    const { messages, setMessages, sendMessage, showToast } = useAppStore(
        useShallow((s) => ({
            messages: s.messages,
            setMessages: s.setMessages,
            sendMessage: s.sendMessage,
            showToast: s.showToast,
        }))
    );

    const handleSync = () => {
        sendMessage(`${messages}\n`);
        showToast('Message synced to devices');
    };

    const handleCopy = async () => {
        if (!messages) return;
        const ok = await copyTextToClipboard(messages);
        showToast(ok ? 'Messages copied to clipboard' : 'Unable to copy messages');
    };

    const handleClear = () => {
        setMessages('');
        sendMessage('');
        showToast('Messages cleared');
    };

    return (
        <div className="flex-1 flex flex-col min-h-0 gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <MessageCircle className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <h2 className="text-base sm:text-lg font-semibold tracking-tight leading-tight">
                            Messages
                        </h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            Shared text &amp; links across connected devices
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!messages}
                        onClick={() => void handleCopy()}
                        title="Copy all text"
                    >
                        <Copy className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Copy</span>
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!messages}
                        onClick={handleClear}
                        title="Clear shared messages"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Clear</span>
                    </Button>
                    <Button
                        variant="primary"
                        size="sm"
                        onClick={handleSync}
                        title="Sync text to all connected devices"
                    >
                        <Send className="w-3.5 h-3.5" />
                        <span>Sync</span>
                    </Button>
                </div>
            </div>

            <Card className="flex-1 flex flex-col min-h-0 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/40 focus-within:border-emerald-500/60 transition-shadow">
                <textarea
                    id="myMsgInputList"
                    aria-label="Shared messages"
                    placeholder="Write or paste links, notes, or snippets here — press Enter to sync..."
                    value={messages}
                    onChange={(e) => setMessages(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            sendMessage(`${messages}\n`);
                        }
                    }}
                    className="flex-1 w-full resize-none bg-transparent p-4 text-sm sm:text-base leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
                />

                <div className="px-4 py-2 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="hidden sm:inline">
                        Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 font-mono text-[10px]">Enter</kbd> to sync · <kbd className="px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 font-mono text-[10px]">Shift + Enter</kbd> for new line
                    </span>
                    <span className="sm:hidden">Tap Sync to send to other devices</span>
                    <span className="font-mono">{messages.length} chars</span>
                </div>
            </Card>
        </div>
    );
};

export default Messages;
