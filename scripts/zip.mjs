// Builds the Chrome extension and packs it as dist/tab-shutter-<version>.zip for sharing.
// Everything sits in a tab-shutter/ folder, so unzipping a new version over the old one keeps its path.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const zip = join(root, 'dist', `tab-shutter-${version}.zip`);
const staging = mkdtempSync(join(tmpdir(), 'tab-shutter-zip-'));

execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), 'chrome'], { stdio: 'inherit' });
cpSync(join(root, 'dist/chrome'), join(staging, 'tab-shutter'), { recursive: true });
rmSync(zip, { force: true });
execFileSync('zip', ['-qrX', zip, 'tab-shutter', '-x', '*.DS_Store'], { cwd: staging });
rmSync(staging, { recursive: true });
console.log(`Packed ${zip}`);
