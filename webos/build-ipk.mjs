import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const distTv = path.join(root, 'dist-tv');
const outDir = path.join(root, 'webos', 'dist');
const logoSrc = path.join(root, 'public', 'eduai_logo_3d.png');
const appInfoSrc = path.join(root, 'webos', 'appinfo.json');

if (!fs.existsSync(path.join(distTv, 'index.html'))) {
    console.log('[webOS] Building dist-tv bundle first...');
    execSync('node --max-old-space-size=4096 node_modules/vite/bin/vite.js build --config vite.tv.config.ts', {
        stdio: 'inherit',
    });
}

// Copy manifest and required webOS icons (icon.png & largeIcon.png)
fs.copyFileSync(appInfoSrc, path.join(distTv, 'appinfo.json'));
if (fs.existsSync(logoSrc)) {
    fs.copyFileSync(logoSrc, path.join(distTv, 'icon.png'));
    fs.copyFileSync(logoSrc, path.join(distTv, 'largeIcon.png'));
}

fs.mkdirSync(outDir, { recursive: true });

try {
    execSync('ares-package --version', { stdio: 'ignore' });
} catch {
    console.error(
        [
            '[webOS] dist-tv/ is prepared with appinfo.json and icons, but LG webOS CLI (`ares-package`) is not installed globally.',
            'Install it once with:',
            '  npm install -g @webos-tools/cli',
            'Then re-run:',
            '  npm run build:webos',
        ].join('\n')
    );
    process.exit(1);
}

console.log('[webOS] Packaging .ipk...');
execSync(`ares-package "${distTv}" -o "${outDir}"`, { stdio: 'inherit' });
console.log(`[webOS] Done! Package created in ${outDir}`);
