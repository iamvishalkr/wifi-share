import { Files, MessageCircle } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../zustand/store';

const Bottombar = () => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const filesCount = useAppStore((s) => s.filesArr.length);

    const tabs = [
        { path: '/', label: 'Messages', icon: MessageCircle, badge: null as number | null },
        {
            path: '/files',
            label: 'Files',
            icon: Files,
            badge: filesCount > 0 ? filesCount : null,
        },
    ];

    return (
        <nav
            aria-label="Mobile navigation"
            className="md:hidden shrink-0 border-t border-zinc-200/80 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-3 py-1.5 flex items-center gap-2 z-20"
        >
            {tabs.map((tab) => {
                const active = pathname === tab.path;
                const Icon = tab.icon;
                return (
                    <button
                        key={tab.path}
                        type="button"
                        onClick={() => navigate(tab.path)}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                            active
                                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:bg-emerald-500 dark:text-zinc-950'
                                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/80'
                        }`}
                    >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{tab.label}</span>
                        {tab.badge !== null && (
                            <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                                    active
                                        ? 'bg-white/25 text-white dark:bg-zinc-950/20 dark:text-zinc-950'
                                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                }`}
                            >
                                {tab.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </nav>
    );
};

export default Bottombar;
