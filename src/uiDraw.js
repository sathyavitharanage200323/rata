// Small shared drawing helpers for the UI scenes.

export function roundedRectPath(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.arcTo(x + w - r, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r);
  g.arcTo(x + w, y + h - r, x + w - r, y + h, r);
  g.lineTo(x + r, y + h);
  g.arcTo(x + r, y + h, x, y + h - r, r);
  g.lineTo(x, y + r);
  g.arcTo(x, y + r, x + r, y, r);
  g.closePath();
}

// Creates an image for the given texture key, scaled down to fit maxW x maxH
// but never upscaled above its native size.
export function fitIcon(scene, key, maxW, maxH) {
  const img = scene.add.image(0, 0, key);
  if (!scene.textures.exists(key)) return img;
  const src = scene.textures.get(key).getSourceImage();
  if (!src || !src.width || !src.height) return img;
  const s = Math.min(maxW / src.width, maxH / src.height, 1);
  img.setScale(s);
  return img;
}

export function iconFitScale(scene, key, maxW, maxH) {
  if (!scene.textures.exists(key)) return 1;
  const src = scene.textures.get(key).getSourceImage();
  if (!src || !src.width || !src.height) return 1;
  return Math.min(maxW / src.width, maxH / src.height, 1);
}

// Soft glow behind a piece of text (stacked copies with low alpha).
export function addGlowText(scene, x, y, text, style, glowColor, glowSize) {
  const glow = scene.add.text(x, y, text, style).setOrigin(0.5).setAlpha(0.35).setTint(glowColor);
  glow.setShadow(0, 0, glowColor, glowSize, true, true);
  const main = scene.add.text(x, y, text, style).setOrigin(0.5);
  main.setShadow(0, 0, 'rgba(0,0,0,0.9)', 6, true, true);
  return { glow, main };
}
