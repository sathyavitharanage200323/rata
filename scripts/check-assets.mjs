// Verifies that every asset referenced by the loader exists in the build output
// and that no path still uses the dev-only "public/" prefix.
// Runs against dist/ when it exists, otherwise against public/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI_ICON_PATHS } from '../src/uiIcons.js';
import { AUDIO_AVAILABLE } from '../src/config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const hasDist = fs.existsSync(distDir);
const assetRoot = hasDist ? distDir : path.join(root, 'public');

const errors = [];
const assetPaths = new Map(); // normalized path -> where it was referenced

function add(p, label) {
  const clean = String(p).replace(/\\/g, '/').replace(/^\/+/, '');
  if (!assetPaths.has(clean)) assetPaths.set(clean, label);
}

// 1) Literal asset paths in src: every one must go through assetUrl() and must
//    not contain "public/".
const srcDir = path.join(root, 'src');
const LITERAL = /["'`]([^"'`\n]*assets\/[^"'`\n]*\.(?:png|jpe?g|webp|gif|ogg|mp3|wav))["'`]/g;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    if (!/\.(js|ts)$/.test(entry.name)) continue;
    const rel = path.relative(root, full).replace(/\\/g, '/');
    const text = fs.readFileSync(full, 'utf8');
    if (/public\//.test(text)) errors.push(`${rel}: contains a "public/" path`);
    if (rel === 'src/uiIcons.js') continue; // icon manifest is checked below
    for (const m of text.matchAll(LITERAL)) {
      const before = text.slice(Math.max(0, m.index - 20), m.index);
      if (!/assetUrl\(\s*$/.test(before)) errors.push(`${rel}: "${m[1]}" is not routed through assetUrl()`);
      add(m[1], rel);
    }
  }
}
walk(srcDir);

// 2) UI icon manifest.
for (const [name, p] of Object.entries(UI_ICON_PATHS)) add(p, `uiIcons:${name}`);

// 3) Audio manifest.
for (const [key, file] of Object.entries(AUDIO_AVAILABLE)) add('assets/audio/' + file, `audio:${key}`);

// 4) Every referenced file must exist in the build output.
for (const [p, label] of assetPaths) {
  if (/public\//i.test(p)) { errors.push(`${label}: path still contains "public/": ${p}`); continue; }
  const full = path.join(assetRoot, p);
  if (!fs.existsSync(full)) errors.push(`${label}: missing ${path.relative(root, full).replace(/\\/g, '/')}`);
}

const source = hasDist ? 'dist/' : 'public/ (dist/ not found - run npm run build to check the real build output)';
if (errors.length) {
  console.error(`✗ Asset check failed (${errors.length} problem${errors.length === 1 ? '' : 's'}) against ${source}`);
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
console.log(`✓ Asset check passed: ${assetPaths.size} assets present in ${source}`);
