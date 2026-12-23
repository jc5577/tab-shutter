// Usage: node scripts/build.mjs [browser ...]   (default: every folder in platforms/)
// dist/<browser> = src/ + platforms/<browser>/
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const available = readdirSync(join(root, 'platforms'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const requested = process.argv.slice(2);
const targets = requested.length ? requested : available;

for (const target of targets) {
  if (!available.includes(target)) {
    console.error(`Unknown browser "${target}". Available: ${available.join(', ')}`);
    process.exit(1);
  }
  const out = join(root, 'dist', target);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'src'), out, { recursive: true });
  cpSync(join(root, 'platforms', target), out, { recursive: true });

  const manifestPath = join(out, 'manifest.json');
  const manifest = { ...JSON.parse(readFileSync(manifestPath, 'utf8')), version };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`Built ${out}`);
}
