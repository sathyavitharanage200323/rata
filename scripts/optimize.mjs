import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const SRC = path.resolve('public', 'assets');
const OUT = path.resolve('public', 'assets-optimized');

function* walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

if (!fs.existsSync(SRC)) {
  console.error('Missing:', SRC);
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });

let count = 0;
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file);
  const outPath = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const ext = path.extname(file).toLowerCase();
  try {
    if (ext === '.png') {
      await sharp(file).png({ compressionLevel: 9, palette: false }).toFile(outPath);
    } else if (ext === '.jpg' || ext === '.jpeg') {
      await sharp(file).jpeg({ quality: 80, mozjpeg: true }).toFile(outPath);
    } else {
      fs.copyFileSync(file, outPath);
    }
    count++;
    if (count % 20 === 0) console.log('processed', count);
  } catch (e) {
    console.warn('skip', rel, e?.message || e);
    try { fs.copyFileSync(file, outPath); } catch {}
  }
}
console.log('Done. Output in:', OUT);