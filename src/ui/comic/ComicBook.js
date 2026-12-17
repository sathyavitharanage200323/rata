// ComicBook - the living comic book world (Step 22).
// One persistent scene (ComicScene) owns a large virtual book canvas; a single
// camera glides from panel to panel with eased pan + zoom. All content lives in
// world units inside this book so it follows the camera (no setScrollFactor(0)).

import { COMIC } from '../../config.js';
import { loadSettings } from '../../uiSettings.js';
import { makeCanvasTexture } from '../../utils.js';
import { drawComicPanel } from './comicDraw.js';

// ?classic=1 keeps the pre-comic screen flow available as a fallback.
export function isClassicMode() {
  try {
    return new URLSearchParams(window.location.search).get('classic') === '1';
  } catch (e) {
    return false;
  }
}

const DEG = Math.PI / 180;

export class ComicBook {
  constructor(scene) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    /** @type {Map<string, any>} */
    this.panels = new Map();
    /** @type {Map<string, any>} */
    this.contents = new Map();
    this.currentId = null;
    this._moving = null;
    this._queued = null;
    this._hidden = false;
    this._paperTiles = [];
    this._halftoneOffset = 0;
    this._idleTweens = new Map();
    this._panelGfx = null;
    /** @type {Record<string, any>} */
    this.uiState = {};
    this.reduceMotion = false;
    try { this.reduceMotion = !!loadSettings().reduceMotion; } catch (e) {}
  }

  worldW() { return COMIC.pageW * COMIC.pages; }
  worldH() { return COMIC.pageH; }

  build() {
    this._createTextures();
    this._buildPages();
    this._buildPanels();
    this.cam.setBackgroundColor(COMIC.deskColor);
    const padX = COMIC.pageW * 0.25;
    const padY = COMIC.pageH * 0.25;
    this.cam.setBounds(-padX, -padY, this.worldW() + padX * 2, this.worldH() + padY * 2);
    this.snapTo('cover');
  }

  _createTextures() {
    if (this.scene.textures.exists(COMIC.halftoneKey)) return;
    makeCanvasTexture(this.scene, COMIC.halftoneKey, COMIC.halftoneTile, COMIC.halftoneTile, (ctx) => {
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(COMIC.halftoneTile / 2, COMIC.halftoneTile / 2, COMIC.halftoneDotRadius, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _buildPages() {
    for (let p = 0; p < COMIC.pages; p++) {
      const x = p * COMIC.pageW;
      const g = this.scene.add.graphics().setDepth(-100);
      g.fillStyle(0x000000, 0.4);
      g.fillRect(x + COMIC.panelShadow + 4, COMIC.panelShadow + 4, COMIC.pageW, COMIC.pageH);
      g.fillStyle(COMIC.paperColor, 1);
      g.fillRect(x, 0, COMIC.pageW, COMIC.pageH);
      g.lineStyle(3, COMIC.inkColor, 0.18);
      g.strokeRect(x + 14, 14, COMIC.pageW - 28, COMIC.pageH - 28);
      const tile = this.scene.add.tileSprite(x, 0, COMIC.pageW, COMIC.pageH, COMIC.halftoneKey)
        .setOrigin(0, 0).setAlpha(COMIC.halftoneAlpha).setDepth(-99);
      this._paperTiles.push(tile);
    }
  }

  panelRect(def) {
    return {
      x: (def.page - 1) * COMIC.pageW + def.x,
      y: def.y,
      w: def.w,
      h: def.h,
      tilt: def.tilt || 0,
      bg: def.bg
    };
  }

  _buildPanels() {
    this._panelGfx = this.scene.add.graphics().setDepth(-50);
    Object.keys(COMIC.panels).forEach((id) => {
      const def = COMIC.panels[id];
      const rect = this.panelRect(def);
      this.registerPanel(id, rect);
      drawComicPanel(this._panelGfx, rect);
    });
  }

  registerPanel(id, rect) {
    this.panels.set(id, rect);
    return rect;
  }

  getPanel(id) {
    return this.panels.get(id);
  }

  // Attach a screen's container to a panel. It lives in world space forever;
  // the camera decides what is visible.
  attach(id, container) {
    this.contents.set(id, container);
    return container;
  }

  getContent(id) {
    return this.contents.get(id);
  }

  // Remove a screen's container (used when its controller scene shuts down).
  detach(id) {
    const c = this.contents.get(id);
    if (c) {
      if (c.scene) c.destroy();
      this.contents.delete(id);
    }
    const tw = this._idleTweens.get(id);
    if (tw) {
      try { tw.remove(); } catch (e) {}
      this._idleTweens.delete(id);
    }
  }

  // Fit the panel into the window with a margin (contain) or fill it (cover).
  fitFor(panel, opts = {}) {
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const margin = opts.margin ?? COMIC.margin;
    const zoom = opts.cover
      ? Math.max(w / panel.w, h / panel.h)
      : Math.min(w / (panel.w * (1 + margin * 2)), h / (panel.h * (1 + margin * 2)));
    return { zoom, cx: panel.x + panel.w / 2, cy: panel.y + panel.h / 2 };
  }

  snapTo(id) {
    const panel = this.panels.get(id);
    if (!panel) return false;
    this.currentId = id;
    const { zoom, cx, cy } = this.fitFor(panel);
    this.cam.setZoom(zoom);
    this.cam.centerOn(cx, cy);
    return true;
  }

  /**
   * Glide the camera to a panel. Ignores calls while moving but keeps the last
   * requested one and runs it afterwards.
   * @returns {Promise<boolean>} resolves when the pan + zoom finish
   */
  goTo(id, opts = {}) {
    return new Promise((resolve) => {
      if (!this.panels.has(id)) { resolve(false); return; }
      if (this._moving) {
        if (this._queued) this._queued.resolve(false);
        this._queued = { id, opts, resolve };
        return;
      }
      this._startMove(id, opts, resolve);
    });
  }

  _startMove(id, opts, resolve) {
    const panel = this.panels.get(id);
    if (!panel) { resolve(false); return; }
    const { zoom, cx, cy } = this.fitFor(panel, opts);
    const duration = this.reduceMotion ? COMIC.reduceMotionMs : (opts.duration ?? COMIC.goToDuration);
    const ease = opts.ease || COMIC.goToEase;
    this.currentId = id;
    const token = { id, resolve };
    this._moving = token;
    const done = () => {
      if (this._moving !== token) return;
      this._moving = null;
      this._popIn(id);
      this._playPop();
      resolve(true);
      const q = this._queued;
      if (q) {
        this._queued = null;
        this._startMove(q.id, q.opts, q.resolve);
      }
    };
    if (duration <= 0 || this.reduceMotion) {
      this.cam.setZoom(zoom);
      this.cam.centerOn(cx, cy);
      this.scene.time.delayedCall(Math.max(1, duration), done);
    } else {
      this.cam.pan(cx, cy, duration, ease);
      this.cam.zoomTo(zoom, duration, ease);
      this.scene.time.delayedCall(duration + 20, done);
    }
  }

  // Content pop-in when the camera arrives (staggered per child).
  _popIn(id) {    const c = this.contents.get(id);
    if (!c || !c.scene) return;
    this.scene.tweens.killTweensOf(c);
    c.setVisible(true);
    c.setScale(0.9);
    this.scene.tweens.add({ targets: c, scale: 1, duration: COMIC.entryMs, ease: 'Back.easeOut' });
    /** @type {any[]} */
    const children = c.list || [];
    children.forEach((child, i) => {
      if (!child) return;
      this.scene.tweens.killTweensOf(child);
      const finalAlpha = child.alpha;
      child.setAlpha(0);
      this.scene.tweens.add({
        targets: child,
        alpha: finalAlpha,
        duration: COMIC.entryMs,
        delay: i * COMIC.entryStaggerMs,
        ease: 'Sine.easeOut'
      });
    });
    this._startIdleTilt(id, c);
  }

  // Public wrapper so screens can trigger the entry animation (e.g. the cover).
  popIn(id) {
    this._popIn(id);
  }

  _startIdleTilt(id, c) {
    if (this.reduceMotion || this._idleTweens.has(id)) return;
    const base = c.rotation;
    const amp = COMIC.idleTiltDeg * DEG;
    const tw = this.scene.tweens.add({
      targets: c,
      rotation: { from: base - amp, to: base + amp },
      duration: COMIC.idleTiltMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this._idleTweens.set(id, tw);
  }

  // Slow halftone drift (no per-frame texture work).
  update(time, delta) {
    if (this._hidden) return;
    const dt = Math.min(0.1, delta / 1000);
    this._halftoneOffset = (this._halftoneOffset + COMIC.halftoneDrift * dt) % COMIC.halftoneTile;
    this._paperTiles.forEach((tile) => { if (tile && tile.scene) tile.tilePositionY = this._halftoneOffset; });
  }

  // Recompute the fit for the current panel and snap (no animation) on resize.
  onResize() {
    const id = this.currentId || 'cover';
    const panel = this.panels.get(id);
    if (!panel) return;
    const { zoom, cx, cy } = this.fitFor(panel);
    this.cam.setZoom(zoom);
    this.cam.centerOn(cx, cy);
  }

  // Page-turn: scaleX squash of a paper sprite + shadow, with a generated whoosh.
  /** @returns {Promise<boolean>} resolves when the effect ends */
  flipPage(direction = 1) {
    return new Promise((resolve) => {
      const view = this.cam.worldView;
      const w = view.width;
      const h = view.height;
      const originX = direction >= 0 ? 0 : 1;
      const x = direction >= 0 ? view.left : view.left + w;
      const y = view.top + h / 2;
      const shadow = this.scene.add.rectangle(x + 14, y + 12, w, h, 0x000000, 0.3)
        .setOrigin(originX, 0.5).setDepth(COMIC.pageTurnDepth - 1);
      const paper = this.scene.add.rectangle(x, y, w, h, COMIC.paperColor)
        .setOrigin(originX, 0.5).setDepth(COMIC.pageTurnDepth);
      this._playWhoosh();
      const half = COMIC.pageTurnMs / 2;
      this.scene.tweens.add({
        targets: [paper, shadow],
        scaleX: 0,
        duration: half,
        ease: 'Sine.easeIn',
        onComplete: () => {
          paper.setFillStyle(COMIC.paperBack);
          shadow.setAlpha(0.15);
          this.scene.tweens.add({
            targets: [paper, shadow],
            scaleX: 1,
            duration: half,
            ease: 'Sine.easeOut',
            onComplete: () => {
              paper.destroy();
              shadow.destroy();
              resolve(true);
            }
          });
        }
      });
    });
  }

  _fadeOut(duration) {
    return new Promise((resolve) => {
      this.cam.once('camerafadeoutcomplete', () => resolve(true));
      this.cam.fadeOut(duration, 0, 0, 0);
    });
  }

  _fadeIn(duration) {
    return new Promise((resolve) => {
      this.cam.once('camerafadeincomplete', () => resolve(true));
      this.cam.fadeIn(duration, 0, 0, 0);
    });
  }

  // Zoom into the gameplay panel as a transition, fade the book out and run the
  // normal full-window game scene (the game is NOT rendered inside the book).
  async enterGameplay(nextScene = 'GameScene', data = {}) {
    await this.goTo('gameplay', {
      cover: true,
      margin: 0,
      duration: this.reduceMotion ? COMIC.reduceMotionMs : COMIC.goToDuration
    });
    await this._fadeOut(COMIC.gameplayFadeMs);
    this._hidden = true;
    // stop rendering the book while the game runs (its camera stays faded out)
    this.cam.setVisible(false);
    // ScenePlugin#launch exists at runtime but is missing from phaser.d.ts 3.90.
    /** @type {any} */ (this.scene.scene).launch(nextScene, data);
  }

  // Used when gameplay is entered without the zoom transition (retry, next level):
  // keep the book out of the way of the full-window game.
  hideForGameplay() {
    this._hidden = true;
    this.cam.setVisible(false);
  }

  // Reverse: the book fades back in still zoomed tight, then pulls back to the panel.
  async exitGameplay(panelId = 'gameover') {
    this._hidden = false;
    this.cam.setVisible(true);
    await this._fadeIn(COMIC.gameplayFadeMs);
    await this.goTo(panelId, {
      duration: this.reduceMotion ? COMIC.reduceMotionMs : COMIC.goToDuration
    });
  }

  _sfxEnabled() {
    try { return !!loadSettings().sfx; } catch (e) { return true; }
  }

  // Generated whoosh placeholder: filtered noise sweep (no audio asset needed).
  _playWhoosh() {
    try {
      if (!this._sfxEnabled()) return;
      const snd = /** @type {any} */ (this.scene.sound);
      const ctx = snd && snd.context;
      if (!ctx) return;
      const dur = COMIC.whooshSec;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * (1 - t) * (1 - t);
      }
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(COMIC.whooshFreqStart, now);
      filter.frequency.exponentialRampToValueAtTime(COMIC.whooshFreqEnd, now + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(COMIC.whooshGain, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch (e) {}
  }

  _playPop() {
    try {
      if (!this._sfxEnabled()) return;
      if (!this.scene.cache.audio.exists('ui_click')) return;
      this.scene.sound.play('ui_click', { volume: 0.45 });
    } catch (e) {}
  }

  destroy() {
    this._idleTweens.forEach((tw) => { try { tw.remove(); } catch (e) {} });
    this._idleTweens.clear();
    this.contents.clear();
    this.panels.clear();
    this._paperTiles = [];
    this._moving = null;
    if (this._queued) { this._queued.resolve(false); this._queued = null; }
  }
}
