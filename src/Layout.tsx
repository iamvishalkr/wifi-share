import type React from 'react';
import { useShallow } from 'zustand/react/shallow';
import Appbar from './components/Appbar';
import Bottombar from './components/Bottombar';
import { NoLanView } from './components/NoLanView';
import Sidebar from './components/Sidebar';
import { useAppStore } from './zustand/store';

const Layout = ({ children }: { children: React.ReactNode }) => {
    const { isDesktop, serverInfo } = useAppStore(
        useShallow((s) => ({
            isDesktop: s.isDesktop,
            serverInfo: s.serverInfo,
        }))
    );

    const noLan = isDesktop && serverInfo !== null && !serverInfo.hasLan;

    return (
        <div className="h-dvh flex flex-col overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors duration-200">
            <Appbar />
            {noLan ? (
                <NoLanView />
            ) : (
                <>
                    <div className="flex-1 flex min-h-0 overflow-hidden">
                        <Sidebar />
                        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto p-3 sm:p-5">
                            <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col min-h-0">
                                {children}
                            </div>
                        </main>
                    </div>
                    <Bottombar />
                </>
            )}
        </div>
    );
};

export default Layout;
