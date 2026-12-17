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

type BuildTarget = {
    dirName: string;
    bunTarget: string;
    neuPostfix: string;
    isWindows: boolean;
    archiveName?: string;
    debArch?: string;
};

function getHostBuildTarget(binaryName: string): BuildTarget {
    if (process.platform === 'win32') {
        return {
            dirName: 'Windows x64',
            bunTarget: 'bun-windows-x64',
            neuPostfix: 'win_x64.exe',
            isWindows: true,
        };
    }
    if (process.platform === 'linux') {
        const isArm64 = process.arch === 'arm64';
        const archLabel = isArm64 ? 'arm64' : 'x64';
        return {
            dirName: `Linux ${archLabel}`,
            bunTarget: isArm64 ? 'bun-linux-arm64' : 'bun-linux-x64',
            neuPostfix: isArm64 ? 'linux_arm64' : 'linux_x64',
            isWindows: false,
            archiveName: `${binaryName}-linux-${archLabel}.tar.gz`,
            debArch: isArm64 ? 'arm64' : 'amd64',
        };
    }
    throw new Error(`Unsupported build platform: ${process.platform} ${process.arch}`);
}

/** Packages the Linux bundle into a `.deb` installer in `build/` using `dpkg-deb`. */
async function buildDebPackage(opts: {
    buildRoot: string;
    outDir: string;
    binaryName: string;
    debArch: string;
}): Promise<void> {
    const { buildRoot, outDir, binaryName, debArch } = opts;
    const version = String(neuConfig.version ?? '1.0.0').replace(/^v/, '');
    const appTitle = neuConfig.applicationName ?? binaryName;
    const appDesc = neuConfig.description ?? appTitle;
    const author = neuConfig.author ?? 'Maintainer';

    const pkgDirName = `${binaryName}_${version}_${debArch}`;
    const stagingDir = path.join(buildRoot, pkgDirName);
    const debOutPath = path.join(buildRoot, `${pkgDirName}.deb`);

    const optDir = path.join(stagingDir, 'opt', binaryName);
    const binDir = path.join(stagingDir, 'usr', 'bin');
    const appsDir = path.join(stagingDir, 'usr', 'share', 'applications');
    const iconsDir = path.join(stagingDir, 'usr', 'share', 'icons', 'hicolor', '512x512', 'apps');
    const debianDir = path.join(stagingDir, 'DEBIAN');

    try {
        await Promise.all([
            fs.promises.mkdir(optDir, { recursive: true }),
            fs.promises.mkdir(binDir, { recursive: true }),
            fs.promises.mkdir(appsDir, { recursive: true }),
            fs.promises.mkdir(iconsDir, { recursive: true }),
            fs.promises.mkdir(debianDir, { recursive: true }),
        ]);

        const binDest = path.join(optDir, binaryName);
        const neuDest = path.join(optDir, 'neutralino');

        await Promise.all([
            fs.promises.copyFile(path.join(outDir, binaryName), binDest),
            fs.promises.copyFile(path.join(outDir, 'neutralino'), neuDest),
            fs.promises.copyFile(path.join(outDir, 'resources.neu'), path.join(optDir, 'resources.neu')),
            fs.promises.copyFile(path.resolve('public/icon.png'), path.join(iconsDir, `${binaryName}.png`)),
        ]);

        await Promise.all([
            fs.promises.chmod(binDest, 0o755),
            fs.promises.chmod(neuDest, 0o755),
            fs.promises.symlink(`/opt/${binaryName}/${binaryName}`, path.join(binDir, binaryName)),
        ]);

        const control = [
            `Package: ${binaryName}`,
            `Version: ${version}`,
            'Section: utils',
            'Priority: optional',
            `Architecture: ${debArch}`,
            `Maintainer: ${author}`,
            `Description: ${appDesc}`,
            '',
        ].join('\n');

        const desktopEntry = [
            '[Desktop Entry]',
            'Type=Application',
            `Name=${appTitle}`,
            `Comment=${appDesc}`,
            `Exec=/opt/${binaryName}/${binaryName}`,
            `Path=/opt/${binaryName}`,
            `Icon=/usr/share/icons/hicolor/512x512/apps/${binaryName}.png`,
            'Terminal=false',
            'Categories=Utility;Network;',
            'StartupWMClass=neutralino',
            '',
        ].join('\n');

        const controlPath = path.join(debianDir, 'control');
        await Promise.all([
            fs.promises.writeFile(controlPath, control, 'utf8'),
            fs.promises.writeFile(path.join(appsDir, `${binaryName}.desktop`), desktopEntry, 'utf8'),
        ]);
        await Promise.all([
            fs.promises.chmod(debianDir, 0o755),
            fs.promises.chmod(controlPath, 0o644),
        ]);

        await Bun.$`dpkg-deb --root-owner-group --build ${stagingDir} ${debOutPath}`;
        console.log(`Debian package ready at ${debOutPath}`);
    } finally {
        await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
    }
}

/**
 * Packages the production bundle into `build/<Platform>/` (and `.tar.gz` on Linux),
 * using Bun's native `--compile` flags instead of `buntralino build` / `resedit-cli`.
 */
async function buildProductionBundle(): Promise<void> {
    const binaryName: string = neuConfig.cli.binaryName;
    const target = getHostBuildTarget(binaryName);
    const distBase = neuConfig.cli.distributionPath ?? 'dist';
    const neuDistDir = path.resolve(distBase, binaryName);
    const buildRoot = path.resolve('build');
    const outDir = path.join(buildRoot, target.dirName);

    await fs.promises.rm(buildRoot, { recursive: true, force: true });
    await fs.promises.mkdir(outDir, { recursive: true });

    try {
        console.log('Building Neutralino resources...');
        await Bun.$`bunx --bun @neutralinojs/neu build`.quiet();

        const binOut = path.join(outDir, target.isWindows ? `${binaryName}.exe` : binaryName);
        const neuOut = path.join(outDir, target.isWindows ? 'neutralino.exe' : 'neutralino');
        const resOut = path.join(outDir, 'resources.neu');

        console.log(`Compiling Bun backend for ${target.dirName}...`);
        if (target.isWindows) {
            const iconIcoPath = path.resolve('public/icon.ico');
            const appTitle = neuConfig.applicationName ?? binaryName;
            const appDesc = neuConfig.description ?? appTitle;
            const appVersion = `${String(neuConfig.version ?? '1.0.0').split('-')[0]}.0`;
            await Bun.$`bun build ${path.resolve(bunIndex)} --compile --target=${target.bunTarget} --windows-hide-console --windows-icon=${iconIcoPath} --windows-title=${appTitle} --windows-description=${appDesc} --windows-version=${appVersion} --outfile ${binOut}`;
        } else {
            await Bun.$`bun build ${path.resolve(bunIndex)} --compile --target=${target.bunTarget} --minify --sourcemap --outfile ${binOut}`;
        }

        await Promise.all([
            fs.promises.copyFile(path.join(neuDistDir, `${binaryName}-${target.neuPostfix}`), neuOut),
            fs.promises.copyFile(path.join(neuDistDir, 'resources.neu'), resOut),
        ]);

        if (!target.isWindows) {
            await Promise.all([
                fs.promises.chmod(binOut, 0o755),
                fs.promises.chmod(neuOut, 0o755),
            ]);
        }

        if (target.archiveName) {
            const archivePath = path.join(buildRoot, target.archiveName);
            await Bun.$`tar -czf ${archivePath} -C ${buildRoot} ${target.dirName}`.quiet();
            console.log(`Production archive ready at ${archivePath}`);
        }

        if (target.debArch) {
            await buildDebPackage({
                buildRoot,
                outDir,
                binaryName,
                debArch: target.debArch,
            });
        }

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
