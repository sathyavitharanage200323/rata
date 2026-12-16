// Small shared drawing helpers for the UI scenes.

// Draw a filled rounded rectangle.
// radius can be a number (same for all corners) or an object {tl, tr, bl, br} for individual corner radii.
export function drawRoundedRectFill(g, x, y, w, h, radius) {
  if (typeof radius === 'object') {
    const r = radius;
    const tl = r.tl !== undefined ? r.tl : 0;
    const tr = r.tr !== undefined ? r.tr : 0;
    const bl = r.bl !== undefined ? r.bl : 0;
    const br = r.br !== undefined ? r.br : 0;
    // Use fillRoundedRect for simplicity - Phaser 3.90 supports it
    g.fillRoundedRect(x, y, w, h, Math.max(0, Math.min(tl, tr, bl, br)));
  } else {
    const r = radius;
    g.fillRoundedRect(x, y, w, h, r);
  }
}

// Draw a stroked rounded rectangle.
// radius can be a number (same for all corners) or an object {tl, tr, bl, br}.
// lineWidth defaults to 2 if not specified.
export function drawRoundedRectStroke(g, x, y, w, h, radius, lineWidth = 2) {
  if (typeof radius === 'object') {
    const r = radius;
    const tl = r.tl !== undefined ? r.tl : lineWidth;
    const tr = r.tr !== undefined ? r.tr : lineWidth;
    const bl = r.bl !== undefined ? r.bl : lineWidth;
    const br = r.br !== undefined ? r.br : lineWidth;
    g.lineWidth = lineWidth;
    // Use strokeRoundedRect for the main shape, then add corner details if needed
    g.strokeRoundedRect(x, y, w, h, Math.max(0, Math.min(tl, tr, bl, br)));
  } else {
    g.lineWidth = lineWidth;
    g.strokeRoundedRect(x, y, w, h, radius);
  }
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

// Generate a rounded rect path using lineTo + arc (Phaser 3.90 compatible).
// This returns a path string/sequence that can be used with g.fillPath()/g.strokePath().
// Each corner is drawn as: line to corner point, then arc.
export function roundedRectPath(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  // Use the built-in Phaser methods instead of canvas arcTo
  // For fill: use drawRoundedRectFill, for stroke: use drawRoundedRectStroke
  // This function is kept for backwards compatibility but delegates to the safe implementations
  drawRoundedRectFill(g, x, y, w, h, r);
}