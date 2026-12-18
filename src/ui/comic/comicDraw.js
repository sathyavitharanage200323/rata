// Shared comic-book drawing helpers (Step 22).
// Only Phaser 3.90 Graphics APIs that exist in phaser.d.ts are used:
// fillPoints / strokePoints / fillTriangle / fillRoundedRect / strokeRoundedRect.
// Never arcTo / quadraticCurveTo / bezierCurveTo (see AGENT_RULES.md).

import { COMIC } from '../../config.js';

const DEG = Math.PI / 180;

export function rotatePoint(px, py, cx, cy, deg) {
  if (!deg) return { x: px, y: py };
  const a = deg * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}

// Irregular quad for a panel: slightly slanted edges, then rotated by tilt.
export function panelPoints(rect) {
  const { x, y, w, h } = rect;
  const slant = Math.min(12, w * 0.012);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const tilt = rect.tilt || 0;
  return [
    { x: x + slant, y },
    { x: x + w, y: y + slant * 0.5 },
    { x: x + w - slant, y: y + h },
    { x, y: y + h - slant * 0.5 }
  ].map((p) => rotatePoint(p.x, p.y, cx, cy, tilt));
}

// Paper panel: drop shadow, background, thick ink border + thin inner line.
export function drawComicPanel(g, rect) {
  const pts = panelPoints(rect);
  const shadow = pts.map((p) => ({ x: p.x + COMIC.panelShadow, y: p.y + COMIC.panelShadow }));
  g.fillStyle(0x000000, COMIC.panelShadowAlpha);
  g.fillPoints(shadow, true);
  g.fillStyle(COMIC.panelBg, 1);
  g.fillPoints(pts, true);
  g.lineStyle(COMIC.panelBorder, COMIC.inkColor, 1);
  g.strokePoints(pts, true);
  g.lineStyle(COMIC.panelInnerLine, COMIC.inkColor, 0.25);
  g.strokePoints(pts, true);
}

// Procedural halftone dots (small areas only - large areas use the tiled texture).
export function halftoneFill(g, x, y, w, h, opts = {}) {
  const spacing = opts.spacing ?? 10;
  const radius = opts.radius ?? 2;
  const color = opts.color ?? COMIC.inkColor;
  const alpha = opts.alpha ?? 0.12;
  g.fillStyle(color, alpha);
  let row = 0;
  for (let py = y; py < y + h; py += spacing, row++) {
    const offset = row % 2 ? spacing / 2 : 0;
    for (let px = x + offset; px < x + w; px += spacing) {
      g.fillCircle(px, py, radius);
    }
  }
}

// White speech bubble with a thick ink outline and a triangular tail.
export function speechBubble(scene, container, x, y, w, h, text, opts = {}) {
  const border = opts.border ?? 5;
  const tailX = opts.tailX ?? x + w * 0.28;
  const tailTipY = y + h + (opts.tailLen ?? 34);
  const g = scene.add.graphics();
  // tail (drawn first so the body covers its base)
  g.fillStyle(opts.fill ?? 0xffffff, 1);
  g.fillTriangle(tailX - 16, y + h - 8, tailX + 16, y + h - 8, tailX + 6, tailTipY);
  g.lineStyle(border, COMIC.inkColor, 1);
  g.beginPath();
  g.moveTo(tailX - 16, y + h - 4);
  g.lineTo(tailX + 6, tailTipY);
  g.lineTo(tailX + 16, y + h - 4);
  g.strokePath();
  // body
  g.fillStyle(opts.fill ?? 0xffffff, 1);
  g.fillRoundedRect(x, y, w, h, opts.radius ?? 18);
  g.lineStyle(border, COMIC.inkColor, 1);
  g.strokeRoundedRect(x, y, w, h, opts.radius ?? 18);
  const t = scene.add.text(x + w / 2, y + h / 2, text, {
    fontFamily: opts.fontFamily ?? COMIC.fontDisplay,
    fontSize: `${opts.fontSize ?? 30}px`,
    color: opts.color ?? COMIC.inkHex,
    align: 'center',
    wordWrap: { width: w - 36 }
  }).setOrigin(0.5);
  container.add([g, t]);
  return { g, text: t };
}

// Yellow narration caption box with a square ink outline.
export function captionBox(scene, container, x, y, w, h, text, opts = {}) {
  const border = opts.border ?? 4;
  const g = scene.add.graphics();
  g.fillStyle(opts.fill ?? COMIC.accentYellow, 1);
  g.fillRect(x, y, w, h);
  g.lineStyle(border, COMIC.inkColor, 1);
  g.strokeRect(x, y, w, h);
  const t = scene.add.text(x + 12, y + 10, text, {
    fontFamily: opts.fontFamily ?? COMIC.fontCaption,
    fontSize: `${opts.fontSize ?? 20}px`,
    fontStyle: 'bold',
    color: opts.color ?? COMIC.inkHex,
    wordWrap: { width: w - 24 }
  });
  container.add([g, t]);
  return { g, text: t };
}

// Star burst polygon (onomatopoeia / CRASH!). Returns the graphics and points.
export function burst(scene, container, x, y, rOuter, rInner, spikes, text, opts = {}) {
  const pts = [];
  const total = spikes * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i / total) * Math.PI * 2 - Math.PI / 2;
    pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
  }
  const g = scene.add.graphics();
  g.fillStyle(opts.fill ?? COMIC.accentYellow, 1);
  g.fillPoints(pts, true);
  g.lineStyle(opts.border ?? 6, COMIC.inkColor, 1);
  g.strokePoints(pts, true);
  const t = text ? scene.add.text(x, y, text, {
    fontFamily: opts.fontFamily ?? COMIC.fontDisplay,
    fontSize: `${opts.fontSize ?? 44}px`,
    color: opts.color ?? COMIC.inkHex,
    stroke: opts.stroke ?? '#ffffff',
    strokeThickness: opts.strokeThickness ?? 0,
    align: 'center'
  }).setOrigin(0.5) : null;
  container.add(t ? [g, t] : [g]);
  return { g, text: t, points: pts };
}

// Ink-bordered button (rectangle hit area + label).
export function inkButton(scene, container, x, y, w, h, label, onClick, opts = {}) {
  const g = scene.add.graphics();
  g.fillStyle(opts.fill ?? COMIC.paperColor, 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, opts.radius ?? 10);
  g.lineStyle(opts.border ?? 5, COMIC.inkColor, 1);
  g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, opts.radius ?? 10);
  const t = scene.add.text(x, y, label, {
    fontFamily: opts.fontFamily ?? COMIC.fontDisplay,
    fontSize: `${opts.fontSize ?? 28}px`,
    color: opts.color ?? COMIC.inkHex
  }).setOrigin(0.5);
  const hit = scene.add.rectangle(x, y, w, h, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
  if (onClick) hit.on('pointerdown', onClick);
  container.add([g, t, hit]);
  return { g, text: t, hit };
}

// Comic-styled text added to a container (world-unit font size).
export function comicText(scene, container, x, y, text, size, opts = {}) {
  const style = {
    fontFamily: opts.fontFamily || COMIC.fontDisplay,
    fontSize: Math.round(size) + 'px',
    color: opts.color || COMIC.inkHex,
    fontStyle: opts.bold ? 'bold' : 'normal',
    align: opts.align || 'center'
  };
  if (opts.wrap) style.wordWrap = { width: opts.wrap };
  if (opts.letterSpacing) style.letterSpacing = opts.letterSpacing;
  const t = scene.add.text(x, y, text, style).setOrigin(opts.ox ?? 0.5, opts.oy ?? 0.5);
  container.add(t);
  return t;
}

// Yellow caption-style button (used for BACK / SKIP / PLAY labels).
export function captionButton(scene, container, x, y, w, h, label, onClick, opts = {}) {
  const btn = inkButton(scene, container, x, y, w, h, label, onClick, {
    fill: opts.disabled ? 0xded6c2 : COMIC.accentYellow,
    fontSize: opts.fontSize ?? Math.max(12, Math.min(24, h * 0.62))
  });
  if (opts.disabled) {
    btn.text.setAlpha(0.5);
    btn.hit.disableInteractive();
  }
  return btn;
}

// Diagonal hatch lines clipped to a rectangle (locked / disabled panels).
export function hatchFill(g, x, y, w, h, spacing = 14, color = COMIC.inkColor, alpha = 0.25) {
  g.lineStyle(2, color, alpha);
  for (let off = -h; off < w; off += spacing) {
    let x1 = x + off;
    let y1 = y;
    let x2 = x + off + h;
    let y2 = y + h;
    if (x1 < x) { y1 += x - x1; x1 = x; }
    if (x2 > x + w) { y2 -= x2 - (x + w); x2 = x + w; }
    if (x2 > x1) {
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
    }
  }
}

// Load the display + Sinhala fonts through the CSS Font Loading API.
// Never rejects: falls back to whatever is available after the timeout.
export function loadComicFonts(timeoutMs = COMIC.fontTimeoutMs, specs = COMIC.fontLoadSpecs) {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return Promise.resolve(false);
  const loads = specs.map((spec) => document.fonts.load(spec).catch(() => []));
  const all = Promise.all(loads).then(() => true).catch(() => false);
  const timeout = new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs));
  return Promise.race([all, timeout]).catch(() => false);
}
