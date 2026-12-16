// Shared helper: full-window blurred background built from the 'loading' image.
// Cheap canvas fallback for the blur (small downscaled copy scaled up).

export function createBlurredCover(scene) {
  const w = scene.scale.width;
  const h = scene.scale.height;
  // source image
  let src = null;
  if (scene.textures.exists('loading')) {
    src = scene.textures.get('loading').getSourceImage();
  }
  if (!src) return null;
  const sw = src.width, sh = src.height;

  // small blurred canvas (quarter of the smaller window dimension)
  const smallW = Math.max(64, Math.round(Math.min(w, h) * 0.25));
  const smallH = Math.max(64, Math.round((smallW * sh) / sw));
  const canvas = document.createElement('canvas');
  canvas.width = smallW;
  canvas.height = smallH;
  const ctx = canvas.getContext('2d');
  const s = Math.max(smallW / sw, smallH / sh);
  const dw = sw * s, dh = sh * s;
  const sx = (sw - dw) / 2, sy = (sh - dh) / 2;
  ctx.filter = 'blur(6px)';
  ctx.drawImage(src, sx, sy, dw, dh, 0, 0, smallW, smallH);

  // register the canvas as a texture
  let tex = null;
  if (scene.textures.exists('loading_blur')) {
    tex = scene.textures.get('loading_blur');
  } else {
    tex = scene.textures.addCanvas('loading_blur', canvas);
  }

  // full-window image using the (small) blurred texture, scaled to COVER
  const bg = scene.add.image(0, 0, 'loading_blur');
  const sz = tex.getSize();
  const scale = Math.max(w / sz.width, h / sz.height);
  bg.setScale(scale).setOrigin(0, 0);

  // dark overlay (~35%)
  const dark = scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.35).setDepth(1);

  return { bg: bg, dark: dark, blurTexKey: 'loading_blur', size: { w: sz.width, h: sz.height } };
}
