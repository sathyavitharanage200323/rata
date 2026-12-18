// Generates the PWA icons (192/512) from loading.png with sharp.
// Square crop around the art, ~12% padding so a circular mask doesn't cut it.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'public/assets/loading.png';
const OUT = 'public/icons';
await mkdir(OUT, { recursive: true });

const meta = await sharp(SRC).metadata();
const side = Math.min(meta.width, meta.height);
const left = Math.round((meta.width - side) / 2);
const top = Math.round((meta.height - side) / 2);

for (const size of [192, 512]) {
  const inner = Math.round(size * 0.76); // ~12% padding on each side
  const art = await sharp(SRC)
    .extract({ left, top, width: side, height: side })
    .resize(inner, inner, { fit: 'cover' })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0xf6, g: 0xef, b: 0xdc, alpha: 1 } } })
    .composite([{ input: art, gravity: 'centre' }])
    .png()
    .toFile(`${OUT}/icon-${size}.png`);
}
console.log('PWA icons written to ' + OUT);
