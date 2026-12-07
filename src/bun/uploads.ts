import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const UPLOADS_DIR = path.join(os.tmpdir(), 'wifi-share-uploads');

/** Ensures the temp uploads directory exists. */
export async function ensureUploadsDir(): Promise<void> {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

/** Removes all temporary uploaded files inside UPLOADS_DIR. */
export async function cleanUploadsDir(): Promise<void> {
    try {
        await ensureUploadsDir();
        const entries = await fs.readdir(UPLOADS_DIR, { withFileTypes: true });
        await Promise.all(
            entries.map((entry) =>
                fs.rm(path.join(UPLOADS_DIR, entry.name), { recursive: true, force: true })
            )
        );
    } catch (error) {
        console.error('Failed to clean uploads directory:', error);
    }
}

