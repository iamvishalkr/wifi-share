import { Files, MessageCircle, Monitor, Smartphone } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../zustand/store';
import { ConnectionPanel } from './ConnectionPanel';
import { Badge } from './ui/Badge';
import { Card } from './ui/Card';

const Sidebar = () => {
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const { devicesArr, wsStatus, filesCount } = useAppStore(
        useShallow((s) => ({
            devicesArr: s.devicesArr,
            wsStatus: s.wsStatus,
            filesCount: s.filesArr.length,
        }))
    );

    const navItems = [
        {
            path: '/',
            label: 'Messages',
            icon: MessageCircle,
            badge: null as number | null,
        },
        {
            path: '/files',
            label: 'Files',
            icon: Files,
            badge: filesCount > 0 ? filesCount : null,
        },
    ];

    return (
        <aside className="hidden md:flex flex-col w-68 lg:w-72 shrink-0 gap-4 p-3.5 border-r border-zinc-200/80 dark:border-zinc-800 bg-zinc-100/50 dark:bg-zinc-900/40 overflow-y-auto">
            <ConnectionPanel qrSize={108} />

            <nav aria-label="Main navigation" className="flex flex-col gap-1">
                <span className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Workspace
                </span>
                {navItems.map((item) => {
                    const active = pathname === item.path;
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.path}
                            type="button"
                            onClick={() => navigate(item.path, { replace: true })}
                            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                                active
                                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:bg-emerald-500 dark:text-zinc-950'
                                    : 'text-zinc-700 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-50'
                            }`}
                        >
                            <span className="flex items-center gap-2.5">
                                <Icon className="w-4 h-4 shrink-0" />
                                <span>{item.label}</span>
                            </span>
                            {item.badge !== null && (
                                <span
                                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                        active
                                            ? 'bg-white/20 text-white dark:bg-zinc-950/20 dark:text-zinc-950'
                                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                    }`}
                                >
                                    {item.badge}
                                </span>
                            )}
                        </button>
                    );
                })}
            </nav>

            <Card className="p-3 flex flex-col gap-2.5 mt-auto">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                        Devices ({devicesArr.length})
                    </span>
                    <Badge
                        variant={
                            wsStatus === 'connected'
                                ? 'emerald'
                                : wsStatus === 'connecting'
                                  ? 'amber'
                                  : 'rose'
                        }
                    >
                        {wsStatus}
                    </Badge>
                </div>

                {devicesArr.length === 0 ? (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 py-1">
                        Waiting for devices...
                    </p>
                ) : (
                    <ul className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                        {devicesArr.map((id) => (
                            <li
                                key={id}
                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/60 dark:border-zinc-700/60 text-xs text-zinc-700 dark:text-zinc-200"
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
            </Card>
        </aside>
    );
};

export default Sidebar;
