import react from '@vitejs/plugin-react'
import { defineConfig, PluginOption } from 'vite'
import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite'

const bunIndex = './src/bun/index.ts';
const embeddedClientPath = path.resolve('./src/bun/embeddedClient.ts');
const embeddedClientStub =
    '// Stub used in development; populated with embedded frontend assets during `vite build`.\nexport const embeddedAssets: Record<string, string> = {};\n';
const neuConfig = JSON.parse(fs.readFileSync('neutralino.config.json', 'utf8'));
const neuResourcesRoot = '.' + neuConfig.cli.resourcesPath;

let launchedBuntralino = false;

async function collectFilesRecursive(dir: string): Promise<string[]> {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await collectFilesRecursive(fullPath)));
        } else if (entry.isFile()) {
            files.push(fullPath);
        }
    }
    return files.sort();
}

/** Generates `src/bun/embeddedClient.ts` so `bun build --compile` embeds `./app/` inside the `.exe`. */
async function generateEmbeddedClient(outDir: string): Promise<void> {
    const absOutDir = path.resolve(outDir);
    const bunDir = path.dirname(embeddedClientPath);
    const files = await collectFilesRecursive(absOutDir);

    const imports: string[] = [];
    const entries: string[] = [];

    files.forEach((absFile, idx) => {
        const urlPath = '/' + path.relative(absOutDir, absFile).replace(/\\/g, '/');
        let relImport = path.relative(bunDir, absFile).replace(/\\/g, '/');
        if (!relImport.startsWith('.')) {
            relImport = `./${relImport}`;
        }
        imports.push(`import asset${idx} from ${JSON.stringify(relImport)} with { type: 'file' };`);
        entries.push(`    ${JSON.stringify(urlPath)}: asset${idx},`);
    });

    const source = [
        '// Auto-generated during production build; restored to stub afterwards.',
        ...imports,
        '',
        'export const embeddedAssets: Record<string, string> = {',
        ...entries,
        '};',
        '',
    ].join('\n');

    await fs.promises.writeFile(embeddedClientPath, source, 'utf8');
}

/**
 * Packages the production Windows bundle into `build/Windows x64/` using Bun's
 * native `--windows-hide-console` / `--windows-icon` flags (avoiding resedit-cli's
 * PE section error on Bun 1.4+ executables).
 */
async function buildProductionBundle(): Promise<void> {
    if (process.platform !== 'win32') {
        await Bun.$`buntralino build ${bunIndex}`;
        return;
    }

    const binaryName: string = neuConfig.cli.binaryName;
    const distBase = neuConfig.cli.distributionPath ?? 'dist';
    const neuDistDir = path.resolve(distBase, binaryName);
    const outDir = path.resolve('build', 'Windows x64');
    const buildRoot = path.resolve('build');
    const iconIcoPath = path.resolve('public/icon.ico');

    await fs.promises.rm(buildRoot, { recursive: true, force: true });
    await fs.promises.mkdir(outDir, { recursive: true });

    try {
        console.log('Building Neutralino resources...');
        await Bun.$`bunx --bun @neutralinojs/neu build`.quiet();

        const appTitle = neuConfig.applicationName ?? binaryName;
        const appDesc = neuConfig.description ?? appTitle;
        const appVersion = `${String(neuConfig.version ?? '1.0.0').split('-')[0]}.0`;
        const exeOut = path.join(outDir, `${binaryName}.exe`);

        console.log('Compiling Bun backend with embedded phone client...');
        await Bun.$`bun build ${path.resolve(bunIndex)} --compile --target=bun-windows-x64 --windows-hide-console --windows-icon=${iconIcoPath} --windows-title=${appTitle} --windows-description=${appDesc} --windows-version=${appVersion} --outfile ${exeOut}`;

        await Promise.all([
            fs.promises.copyFile(
                path.join(neuDistDir, `${binaryName}-win_x64.exe`),
                path.join(outDir, 'neutralino.exe')
            ),
            fs.promises.copyFile(
                path.join(neuDistDir, 'resources.neu'),
                path.join(outDir, 'resources.neu')
            ),
        ]);

        console.log(`Production bundle ready in ${outDir}`);
    } finally {
        await fs.promises.rm(path.resolve(distBase), { recursive: true, force: true }).catch(() => {});
    }
}

/** Vite plugin to run buntralino and build it when needed */
const buntralino = (): PluginOption => [{
    name: 'vite-plugin-buntralino:copy-icon',
    enforce: 'post',
    async buildStart() {
        // Copy the app icon when developing an app
        await fs.promises.mkdir('./app', {
            recursive: true
        })
        await fs.promises.copyFile('public/icon.png', path.join(neuResourcesRoot + '/icon.png'));
    }
}, {
    name: 'vite-plugin-buntralino:serve',
    apply: 'serve',
    enforce: 'post',
    async configureServer(server) {
        // Start Buntralino with the Vite server and use it
        server.httpServer?.once('listening', async () => {
            if (launchedBuntralino) {
                return;
            }
            const address = server.httpServer?.address();
            if (!address || typeof address === 'string') {
                throw new Error('Failed to get server address');
            }
            const protocol = server.config.server.https ? 'https' : 'http',
                host = '127.0.0.1',
                port = address.port;
            (await Bun.$`buntralino run ${bunIndex} -- --vitehost=${protocol}://${host}:${port}`);
            launchedBuntralino = true;
        });
    }
}, {
    name: 'vite-plugin-buntralino:build',
    apply: 'build',
    enforce: 'post',
    async closeBundle() {
        // Embed ./app/ assets inside the compiled Bun binary, then restore dev stub
        await generateEmbeddedClient(neuResourcesRoot);
        try {
            await buildProductionBundle();
        } finally {
            await fs.promises.writeFile(embeddedClientPath, embeddedClientStub, 'utf8');
        }
    },
}];

// https://vite.dev/config/
export default defineConfig({
    plugins: [buntralino(), react(), tailwindcss()],
    server: {
        host: '127.0.0.1',
        open: false
    },
    build: {
        outDir: neuResourcesRoot
    }
})
