import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import BootScene from './scenes/BootScene.js';
import LoadingScene from './scenes/LoadingScene.js';
import MainMenuScene from './scenes/MainMenuScene.js';
import StoryScene from './scenes/StoryScene.js';
import LevelIntroScene from './scenes/LevelIntroScene.js';
import GameScene from './scenes/GameScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import EndingScene from './scenes/EndingScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'app',
  width: window.innerWidth || GAME_WIDTH,
  height: window.innerHeight || GAME_HEIGHT,
  backgroundColor: '#000000',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    expandParent: false
  },
  scene: [BootScene, LoadingScene, MainMenuScene, StoryScene, LevelIntroScene, GameScene, GameOverScene, EndingScene]
};

const game = new Phaser.Game(config);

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

function refreshScale() {
  try { game.scale.refresh(); } catch (e) {}
}
window.addEventListener('resize', refreshScale);
document.addEventListener('fullscreenchange', refreshScale);
document.addEventListener('webkitfullscreenchange', refreshScale);

window.__rataToggleFullscreen = function () {
  const de = document.documentElement;
  const isFs = de.fullscreenElement || de.webkitFullscreenElement;
  if (!isFs) {
    const req = de.requestFullscreen || de.webkitRequestFullscreen;
    if (req) req.call(de).catch(() => {});
  } else {
    const exit = de.exitFullscreen || de.webkitExitFullscreen;
    if (exit) exit.call(de).catch(() => {});
  }
  setTimeout(refreshScale, 150);
};
