import {
    Download,
    File as FileGenericIcon,
    FileArchive,
    FileAudio,
    FileImage,
    Files,
    FileText,
    FileVideo,
    FolderKanban,
    Paperclip,
    Send,
    UploadCloud,
    X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { type FileInfoType, useAppStore } from '../zustand/store';

const MAX_FILE_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB
const MAX_FILES_AT_ONCE = 10;

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let value = bytes / 1024;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex++;
    }
    return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

function getFileIcon(mimeType: string, fileName: string) {
    const mime = mimeType.toLowerCase();
    const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
    if (mime.startsWith('image/')) return FileImage;
    if (mime.startsWith('video/')) return FileVideo;
    if (mime.startsWith('audio/')) return FileAudio;
    if (
        mime.includes('zip') ||
        mime.includes('tar') ||
        mime.includes('rar') ||
        mime.includes('7z') ||
        ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)
    ) {
        return FileArchive;
    }
    if (mime.startsWith('text/') || mime.includes('pdf') || ['pdf', 'txt', 'md', 'doc', 'docx'].includes(ext)) {
        return FileText;
    }
    return FileGenericIcon;
}

/**
 * Streams a single raw `File` via `XMLHttpRequest` (`X-File-Name` + `X-File-Mime-Type`)
 * directly to `/upload-file` while reporting upload byte progress for the progress bar.
 */
function uploadFileRaw(
    file: File,
    apiBaseUrl: string,
    onProgress: (loadedBytes: number) => void
): Promise<FileInfoType[]> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${apiBaseUrl}/upload-file`);
        xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
        xhr.setRequestHeader('X-File-Mime-Type', file.type || 'application/octet-stream');

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
                onProgress(event.loaded);
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const parsed = JSON.parse(xhr.responseText) as { files?: FileInfoType[] };
                    resolve(parsed.files ?? []);
                } catch {
                    reject(new Error('Invalid upload response'));
                }
            } else {
                reject(new Error(`File upload failed (HTTP ${xhr.status})`));
            }
        };

        xhr.onerror = () => reject(new Error('Network error during upload'));
        xhr.onabort = () => reject(new Error('Upload aborted'));

        xhr.send(file);
    });
}

const FilesPage = () => {
    const { filesArr, apiBaseUrl, sendFiles, showToast } = useAppStore(
        useShallow((s) => ({
            filesArr: s.filesArr,
            apiBaseUrl: s.apiBaseUrl,
            sendFiles: s.sendFiles,
            showToast: s.showToast,
        }))
    );

    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [progressValue, setProgressValue] = useState(0);
    const [isUploading, setIsUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const applyPickedFiles = (picked: File[]) => {
        if (picked.length === 0) return;
        const oversized = picked.find((f) => f.size > MAX_FILE_BYTES);
        if (oversized) {
            showToast(`"${oversized.name}" exceeds the 1 GB limit.`);
            setSelectedFiles([]);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }
        if (picked.length > MAX_FILES_AT_ONCE) {
            showToast(`Too many files. Limit is ${MAX_FILES_AT_ONCE}.`);
            return;
        }
        setSelectedFiles(picked);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        applyPickedFiles(Array.from(e.target.files ?? []));
    };

    const handleRemoveQueuedFile = (index: number) => {
        setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSendFiles = async () => {
        if (isUploading) return;
        if (selectedFiles.length === 0) {
            showToast('No files selected!');
            return;
        }
        if (selectedFiles.length > MAX_FILES_AT_ONCE) {
            showToast(`Too many files. Limit is ${MAX_FILES_AT_ONCE}.`);
            return;
        }
        if (!apiBaseUrl) {
            showToast('Server not ready yet');
            return;
        }

        setIsUploading(true);
        setProgressValue(1);

        const totalBytes = selectedFiles.reduce((sum, f) => sum + f.size, 0);
        let completedBytes = 0;

        try {
            for (const file of selectedFiles) {
                const uploaded = await uploadFileRaw(file, apiBaseUrl, (loadedBytes) => {
                    if (totalBytes > 0) {
                        const pct = Math.min(
                            100,
                            Math.round(((completedBytes + loadedBytes) / totalBytes) * 100)
                        );
                        setProgressValue(Math.max(1, pct));
                    }
                });
                completedBytes += file.size;
                setProgressValue(
                    totalBytes > 0 ? Math.round((completedBytes / totalBytes) * 100) : 100
                );
                if (uploaded.length > 0) {
                    sendFiles(uploaded);
                }
            }

            showToast('Files uploaded successfully');
            setSelectedFiles([]);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'File upload failed!');
        } finally {
            setIsUploading(false);
            setTimeout(() => {
                setProgressValue(0);
            }, 800);
        }
    };

    return (
        <div className="flex-1 flex flex-col gap-4 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Files className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-base sm:text-lg font-semibold tracking-tight leading-tight">
                                Files
                            </h2>
                            {filesArr.length > 0 && (
                                <Badge variant="emerald">{filesArr.length} shared</Badge>
                            )}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            Share up to {MAX_FILES_AT_ONCE} files at once (max 1 GB each)
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <input
                        className="sr-only"
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="*/*"
                        name="file"
                        id="fileInput"
                        disabled={isUploading}
                        onChange={handleFileChange}
                    />
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={isUploading}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>
                            {selectedFiles.length > 0
                                ? `${selectedFiles.length} selected`
                                : 'Select Files'}
                        </span>
                    </Button>

                    <Button
                        variant="primary"
                        size="sm"
                        disabled={isUploading || selectedFiles.length === 0}
                        onClick={() => void handleSendFiles()}
                    >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isUploading ? `Sending ${progressValue}%` : 'Send'}</span>
                    </Button>
                </div>
            </div>

            <Card
                onDragOver={(e) => {
                    e.preventDefault();
                    if (!isUploading) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (isUploading) return;
                    applyPickedFiles(Array.from(e.dataTransfer.files ?? []));
                }}
                className={`p-4 border-dashed transition-colors ${
                    isDragging
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                        : 'border-zinc-300 dark:border-zinc-700/80'
                }`}
            >
                {selectedFiles.length === 0 ? (
                    <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 py-2 text-center sm:text-left cursor-pointer disabled:opacity-50"
                    >
                        <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <UploadCloud className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                Drop files here or <span className="text-emerald-600 dark:text-emerald-400 underline underline-offset-2">browse</span>
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                Instantly available to all connected devices on your Wi-Fi
                            </p>
                        </div>
                    </button>
                ) : (
                    <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-zinc-700 dark:text-zinc-300">
                                Ready to send ({selectedFiles.length})
                            </span>
                            {!isUploading && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedFiles([]);
                                        if (fileInputRef.current) fileInputRef.current.value = '';
                                    }}
                                    className="text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                >
                                    Clear all
                                </button>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {selectedFiles.map((file, idx) => (
                                <div
                                    key={`${file.name}-${idx}`}
                                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 px-2.5 py-1.5 text-xs max-w-full"
                                >
                                    <span className="truncate max-w-44 font-medium text-zinc-800 dark:text-zinc-100">
                                        {file.name}
                                    </span>
                                    <span className="text-zinc-500 dark:text-zinc-400 shrink-0">
                                        {formatBytes(file.size)}
                                    </span>
                                    {!isUploading && (
                                        <button
                                            type="button"
                                            aria-label={`Remove ${file.name}`}
                                            onClick={() => handleRemoveQueuedFile(idx)}
                                            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {progressValue > 0 && (
                    <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                Uploading...
                            </span>
                            <span className="font-mono text-zinc-600 dark:text-zinc-300">
                                {progressValue}%
                            </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-150"
                                style={{ width: `${progressValue}%` }}
                            />
                        </div>
                    </div>
                )}
            </Card>

            {filesArr.length === 0 ? (
                <EmptyFilesView />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filesArr.map((f) => {
                        const downloadHref = `${apiBaseUrl}/download/${encodeURIComponent(f.srcName)}`;
                        const Icon = getFileIcon(f.fileMimeType, f.fileName);

                        return (
                            <Card key={f.srcName} interactive className="p-3.5 flex flex-col justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3
                                            className="text-sm font-medium text-zinc-900 dark:text-zinc-100 line-clamp-2 break-words"
                                            title={f.fileName}
                                        >
                                            {f.fileName}
                                        </h3>
                                        <div className="flex items-center gap-2 mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            <span className="font-mono shrink-0">
                                                {formatBytes(f.size)}
                                            </span>
                                            <span className="text-zinc-300 dark:text-zinc-700">•</span>
                                            <span className="truncate">{f.fileMimeType}</span>
                                        </div>
                                    </div>
                                </div>

                                <a
                                    href={downloadHref}
                                    download={f.fileName}
                                    className="w-full inline-flex items-center justify-center gap-2 h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 transition-colors shadow-xs"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download</span>
                                </a>
                            </Card>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default FilesPage;

const EmptyFilesView = () => {
    return (
        <Card className="flex-1 min-h-48 flex flex-col items-center justify-center text-center p-8 gap-2.5">
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center">
                <FolderKanban className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                No shared files yet
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs">
                Select or drop files above to share them with every device on your Wi-Fi network.
            </p>
        </Card>
    );
};
