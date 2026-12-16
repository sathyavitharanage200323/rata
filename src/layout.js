import { GAME_WIDTH, GAME_HEIGHT, LANES_X as BASE_LANES_X } from './config.js';

export function getWindowSize(sceneOrScale) {
  const scale = sceneOrScale?.scale || sceneOrScale;
  const w = scale?.width ?? (typeof window !== 'undefined' ? window.innerWidth : GAME_WIDTH);
  const h = scale?.height ?? (typeof window !== 'undefined' ? window.innerHeight : GAME_HEIGHT);
  return { w, h };
}

// Gameplay layout: portrait play area centered, height fills window, width keeps 720/1280 ratio
export function getGameplayLayout(w, h) {
  const playH = h;
  const playW = Math.min(w, playH * (GAME_WIDTH / GAME_HEIGHT));
  const left = (w - playW) / 2;
  const top = 0;
  const right = left + playW;
  const bottom = top + playH;
  // scale factor from base 720 width
  const s = playW / GAME_WIDTH;
  const lanesX = BASE_LANES_X.map((x) => left + x * s);
  const edgeL = left + (BASE_LANES_X[0] - 48) * s;
  const edgeR = left + (BASE_LANES_X[3] + 48) * s;
  return {
    w, h,
    playRect: { left, top, right, bottom, width: playW, height: playH },
    scale: s,
    lanesX,
    edgeL,
    edgeR,
    roadLeft: edgeL - 10 * s, // include curb margin
    roadRight: edgeR + 10 * s
  };
}

// Contain fit an image (iw x ih) into box (bw x bh)
export function getContainRect(iw, ih, bw, bh) {
  if (!iw || !ih) return { x: 0, y: 0, w: bw, h: bh };
  const scale = Math.min(bw / iw, bh / ih);
  const w = iw * scale;
  const h = ih * scale;
  const x = (bw - w) / 2;
  const y = (bh - h) / 2;
  return { x, y, w, h, scale };
}