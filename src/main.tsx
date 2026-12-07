import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { getPersistedTheme } from './lib/bunBridge';
import { isNeutralinoRuntime } from './lib/runtime';
import { useAppStore } from './zustand/store';

async function bootstrap() {
    if (isNeutralinoRuntime()) {
        // Must load before Neutralino 'ready' fires so buntralino-client connects.
        await import('buntralino-client');

        // Apply saved desktop theme before first React render to avoid flash.
        const savedTheme = await getPersistedTheme();
        if (savedTheme) {
            useAppStore.getState().setTheme(savedTheme);
        }

        // In packaged desktop builds, hide browser context menu & DevTools shortcuts for cleaner UX.
        if (!import.meta.env.DEV) {
            document.addEventListener('contextmenu', (event) => event.preventDefault());
            document.addEventListener('keydown', (event) => {
                const key = event.key.toUpperCase();
                if (
                    event.key === 'F12' ||
                    (event.ctrlKey && event.shiftKey && (key === 'I' || key === 'C' || key === 'J')) ||
                    (event.ctrlKey && key === 'U')
                ) {
                    event.preventDefault();
                }
            });
        }
    }

    createRoot(document.getElementById('root')!).render(
        <StrictMode>
            <App />
        </StrictMode>
    );
}

void bootstrap();
