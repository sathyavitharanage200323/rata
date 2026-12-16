// Utility helper: create a canvas texture safely, clamping dimensions and handling errors.
// Usage: makeCanvasTexture(scene, "textureKey", width, height, (ctx) => { ctx.fillRect(0,0,100,100); })
export function makeCanvasTexture(scene, key, w, h, drawFn) {
  // Clamp dimensions to valid range [2, 4096]
  const width = Math.max(2, Math.min(4096, Math.round(w)));
  const height = Math.max(2, Math.min(4096, Math.round(h)));

  // Validate that dimensions are finite numbers
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    console.warn(`makeCanvasTexture: non-finite dimensions for key "${key}", falling back to 2x2`);
    // Remove existing texture if present
    if (scene.textures.exists(key)) { scene.textures.remove(key); }
    const fallbackCanvas = document.createElement("canvas");
    fallbackCanvas.width = 2; fallbackCanvas.height = 2;
    const ctx = fallbackCanvas.getContext("2d");
    ctx.fillStyle = "rgba(0,0,0,0)";
    ctx.fillRect(0, 0, 2, 2);
    scene.textures.addCanvas(key, fallbackCanvas);
    return;
  }

  // Remove existing texture with same key to avoid conflicts
  if (scene.textures.exists(key)) { scene.textures.remove(key); }

  // Create canvas and draw
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Run the draw function if provided
  if (drawFn && typeof drawFn === "function") {
    try {
      drawFn(ctx);
    } catch (e) {
      console.error(`makeCanvasTexture drawFn error for key "${key}":`, e);
      // Fallback: clear rect
      ctx.clearRect(0, 0, width, height);
    }
  } else {
    // Default: clear to transparent
    ctx.clearRect(0, 0, width, height);
  }

  // Add the canvas texture to the scene's texture manager
  try {
    scene.textures.addCanvas(key, canvas);
  } catch (e) {
    console.error(`makeCanvasTexture addCanvas error for key "${key}":`, e);
    // Attempt cleanup
    if (scene.textures.exists(key)) { scene.textures.remove(key); }
  }
}