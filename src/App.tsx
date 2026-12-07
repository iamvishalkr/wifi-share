import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Toast from './components/Toast';
import Layout from './Layout';
import FilesPage from './pages/FilesPage';
import Messages from './pages/Messages';
import { useAppStore } from './zustand/store';

const App = () => {
    const initConnection = useAppStore((s) => s.initConnection);

    useEffect(() => {
        return initConnection();
    }, [initConnection]);

    return (
        <BrowserRouter>
            <Layout>
                <Routes>
                    <Route path="/" element={<Messages />} />
                    <Route path="/files" element={<FilesPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Layout>
            <Toast />
        </BrowserRouter>
    );
};

export default App;
