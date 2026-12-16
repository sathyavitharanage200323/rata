import { makeCanvasTexture } from './utils.js';

export function createBlurredCover(scene) {
  const w = scene.scale.width;
  const h = scene.scale.height;
  let src = null;
  if (scene.textures.exists("loading")) {
    src = scene.textures.get("loading").getSourceImage();
  }
  if (!src) return null;
  const sw = src.width, sh = src.height;
  const smallW = Math.max(64, Math.round(Math.min(w, h) * 0.25));
  const smallH = Math.max(64, Math.round((smallW * sh) / sw));
  // Use the makeCanvasTexture helper to create the texture safely
  makeCanvasTexture(scene, "loading_blur", smallW, smallH, (ctx) => {
    ctx.filter = "blur(6px)";
    ctx.drawImage(src, (sw - smallW * (ctx.canvas.width / smallW)) / 2, (sh - smallH * (ctx.canvas.height / smallH)) / 2, smallW, smallH, 0, 0, smallW, smallH);
  });
  const img = scene.textures.get("loading_blur").getSourceImage();
  const sz = { w: img.width, h: img.height };
  const bg = scene.add.image(0, 0, "loading_blur");
  const scale = Math.max(w / sz.width, h / sz.height);
  bg.setScale(scale).setOrigin(0, 0);
  const dark = scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.35).setDepth(1);
  return { bg: bg, dark: dark, blurTexKey: "loading_blur", size: { w: sz.width, h: sz.height } };
}
