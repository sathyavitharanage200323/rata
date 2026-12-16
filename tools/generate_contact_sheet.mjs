import fs from 'fs';
import path from 'path';
import { createCanvas } from 'canvas';

const dir = 'C:/Users/Rui/Documents/projects/Game/rata/public/assets/rata_vehicle_png_assets';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort();

const spriteWidth = 256;
const spriteHeight = 256;
const cols = 4;
const rows = Math.ceil(files.length / cols);
const sheetWidth = cols * spriteWidth;
const sheetHeight = rows * spriteHeight + rows * 4;

const sheet = createCanvas(sheetWidth, sheetHeight);
const ctx = sheet.getContext('2d');

// Gray road background
ctx.fillStyle = '#4A4A4A';
ctx.fillRect(0, 0, sheetWidth, sheetHeight);

for (let i = 0; i < files.length; i++) {
  const file = files[i];
  const imgPath = path.join(dir, file);

  const img = new Image();
  img.src = imgPath;

  img.onload = () => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * spriteWidth + 2;
    const y = row * spriteHeight + row * 4 + 2;

    const scale = Math.min(spriteWidth / img.width, (spriteHeight - 4) / img.height);
    ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

    ctx.fillStyle = 'white';
    ctx.font = '10px Arial';
    ctx.fillText(file, x, y - 2);
    ctx.fillText(file, x, y + spriteHeight + 12);
  };
}

// Save as PNG
const outPath = 'C:/Users/Rui/Documents/projects/Game/rata/tools/vehicle_contact_sheet.png';
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const buf = sheet.toBuffer('image/png');
fs.writeFileSync(outPath, buf);
console.log('Contact sheet saved to', outPath);