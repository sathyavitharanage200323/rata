// Generated (code-drawn) textures shared by the loading pipeline and the scenes.
// Every create function is a no-op when the texture already exists.
import { makeCanvasTexture } from './utils.js';
import { COMIC, HEAT } from './config.js';

export function createHalftoneTexture(scene) {
  if (scene.textures.exists(COMIC.halftoneKey)) return;
  makeCanvasTexture(scene, COMIC.halftoneKey, COMIC.halftoneTile, COMIC.halftoneTile, (ctx) => {
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(COMIC.halftoneTile / 2, COMIC.halftoneTile / 2, COMIC.halftoneDotRadius, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function createShadowTexture(scene) {
  if (scene.textures.exists('shadow_soft')) return;
  makeCanvasTexture(scene, 'shadow_soft', 80, 40, (ctx) => {
    ctx.save();
    ctx.scale(1, 0.5);
    const grad = ctx.createRadialGradient(40, 40, 0, 40, 40, 40);
    grad.addColorStop(0, 'rgba(0,0,0,0.35)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(40, 40, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

export function createDustTexture(scene) {
  if (scene.textures.exists('dust_tex')) return;
  makeCanvasTexture(scene, 'dust_tex', 16, 16, (ctx) => {
    const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(221,221,204,0.8)');
    grad.addColorStop(0.6, 'rgba(221,221,204,0.4)');
    grad.addColorStop(1, 'rgba(221,221,204,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);
  });
}

export function createSmokeTexture(scene) {
  if (scene.textures.exists('smoke_puff')) return;
  const s = HEAT.smokeTextureSize;
  makeCanvasTexture(scene, 'smoke_puff', s, s, (ctx) => {
    const half = s / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });
}

export function createGangMarkerTexture(scene) {
  if (scene.textures.exists('gang_marker')) return;
  makeCanvasTexture(scene, 'gang_marker', 18, 18, (ctx) => {
    ctx.fillStyle = '#ff2222';
    ctx.beginPath(); ctx.arc(9, 9, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 9, 9.5);
  });
}

// Ordered jobs for the loading pipeline's "Building textures" stage.
export const GENERATED_TEXTURES = [
  { id: 'halftone', label: 'halftone', create: createHalftoneTexture },
  { id: 'shadow', label: 'shadow', create: createShadowTexture },
  { id: 'dust', label: 'dust', create: createDustTexture },
  { id: 'smoke', label: 'smoke', create: createSmokeTexture },
  { id: 'gang_marker', label: 'gang marker', create: createGangMarkerTexture }
];
