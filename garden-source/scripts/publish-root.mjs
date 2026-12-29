// Copies the production build (garden-source/dist) to the repository root, which is what the
// static host serves. Only the old hashed Vite bundles are removed first; models, textures,
// images, audio and PROVENANCE.md in /assets are never touched.
//
//   npm run build && npm run publish:root      (or simply: npm run release)
import { copyFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');
const repoRoot = resolve(here, '..', '..');
const rootAssets = join(repoRoot, 'assets');
const HASHED_BUNDLE = /^((index\.esm|index|three-vendor)-[\w-]+\.(js|css)|(GowunDodum|Jua)-[\w-]+\.woff2)$/;

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html not found: run `npm run build` first.');
  process.exit(1);
}

let removed = 0;
for (const name of readdirSync(rootAssets)) {
  if (HASHED_BUNDLE.test(name)) {
    rmSync(join(rootAssets, name));
    removed += 1;
  }
}

copyFileSync(join(dist, 'index.html'), join(repoRoot, 'index.html'));
let copied = 1;
const distAssets = join(dist, 'assets');
for (const name of readdirSync(distAssets)) {
  const from = join(distAssets, name);
  if (!statSync(from).isFile()) continue; // fonts/, models/ and textures/ already live at the root
  copyFileSync(from, join(rootAssets, name));
  copied += 1;
}

console.log(`Published build to repository root: removed ${removed} stale bundle(s), copied ${copied} file(s).`);
