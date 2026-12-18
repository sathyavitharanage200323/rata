import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import BootScene from './scenes/BootScene.js';
import ComicScene from './scenes/ComicScene.js';
import LoadingScene from './scenes/LoadingScene.js';
import MainMenuScene from './scenes/MainMenuScene.js';
import StoryScene from './scenes/StoryScene.js';
import LevelIntroScene from './scenes/LevelIntroScene.js';
import GameScene from './scenes/GameScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import EndingScene from './scenes/EndingScene.js';

// Size from the visual viewport when available (mobile address bars, safe areas).
function viewportSize() {
  const vv = window.visualViewport;
  const w = Math.round((vv && vv.width) || window.innerWidth || GAME_WIDTH);
  const h = Math.round((vv && vv.height) || window.innerHeight || GAME_HEIGHT);
  return { w: Math.max(1, w), h: Math.max(1, h) };
}

const initialSize = viewportSize();

const config = {
  type: Phaser.AUTO,
  parent: 'app',
  width: initialSize.w,
  height: initialSize.h,
  backgroundColor: '#000000',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    expandParent: false
  },
  scene: [BootScene, ComicScene, LoadingScene, MainMenuScene, StoryScene, LevelIntroScene, GameScene, GameOverScene, EndingScene]
};

const game = new Phaser.Game(config);
window.__game = game;

function hideLoadingMsg() {
  const el = document.getElementById('loading-msg');
  if (el) el.remove();
}
game.events.once('ready', hideLoadingMsg);
game.events.once('boot', hideLoadingMsg);
setTimeout(hideLoadingMsg, 4000);

window.addEventListener('unhandledrejection', (e) => {
  const msg = String(e?.reason?.message || e?.reason || '');
  if (msg.toLowerCase().includes('unable to decode') || msg.toLowerCase().includes('encodingerror')) {
    e.preventDefault();
    // silently ignore bad/missing audio decode errors
  }
});

// Keep active scenes' main cameras matched to the game size. Phaser's CameraManager only
// auto-resizes cameras it is still listening for, and scenes started later can miss that hook.
game.scale.on('resize', (gameSize, baseSize) => {
  const w = (baseSize && baseSize.width) || gameSize.width;
  const h = (baseSize && baseSize.height) || gameSize.height;
  try {
    game.scene.getScenes(true).forEach((scene) => {
      if (scene.cameras && scene.cameras.main) {
        const cam = scene.cameras.main;
        if (cam.width !== w || cam.height !== h) cam.setSize(w, h);
      }
    });
  } catch (e) {}
});

// Friendly panel when the window is too small to play.
function updateSizeWarning() {
  const el = document.getElementById('size-warning');
  if (!el) return;
  const { w, h } = viewportSize();
  el.style.display = Math.min(w, h) < 320 ? 'flex' : 'none';
}
updateSizeWarning();

function refreshScale() {
  try { game.scale.refresh(); } catch (e) {}
  updateSizeWarning();
}
window.addEventListener('resize', refreshScale);
// iOS needs a moment after rotation before the new size is stable.
window.addEventListener('orientationchange', () => setTimeout(refreshScale, 150));
if (window.visualViewport) window.visualViewport.addEventListener('resize', refreshScale);
document.addEventListener('fullscreenchange', refreshScale);
document.addEventListener('webkitfullscreenchange', refreshScale);

// Block context menu, pinch zoom and double-tap zoom.
window.addEventListener('contextmenu', (e) => e.preventDefault());
['gesturestart', 'gesturechange', 'gestureend'].forEach((name) => {
  document.addEventListener(name, (e) => e.preventDefault());
});
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEnd < 300) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });

// Audio lifecycle: resume the WebAudio context on the first tap and whenever the
// tab comes back. The mute setting is untouched (Phaser's sound.mute handles it).
function resumeAudio() {
  try {
    const snd = /** @type {any} */ (game.sound);
    if (!snd) return;
    if (snd.locked && typeof snd.unlock === 'function') snd.unlock();
    const ctx = snd.context;
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
  } catch (e) {}
}
document.addEventListener('pointerdown', resumeAudio);
document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeAudio(); });
window.addEventListener('focus', resumeAudio);

window.__rataToggleFullscreen = function () {
  const de = document.documentElement;
  const isFs = document.fullscreenElement || document.webkitFullscreenElement;
  if (!isFs) {
    const req = de.requestFullscreen || de.webkitRequestFullscreen;
    if (req) {
      const p = req.call(de);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) {
      const p = exit.call(document);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }
  setTimeout(refreshScale, 150);
};
