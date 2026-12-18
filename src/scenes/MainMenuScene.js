import Phaser from 'phaser';
import { createBlurredCover } from '../sceneBackground.js';
import { loadSettings, saveSettings, hasVibration, playUIClick, setMusic, setSfx, setVibration, setLang, setReduceMotion } from '../uiSettings.js';
import { uiIconKey } from '../uiIcons.js';
import { roundedRectPath, fitIcon } from '../uiDraw.js';
import { COMIC } from '../config.js';
import { isClassicMode } from '../ui/comic/ComicBook.js';
import { speechBubble, captionBox, burst, hatchFill, comicText, captionButton } from '../ui/comic/comicDraw.js';
import { cycleQualityMode, qualityMode } from '../quality.js';
import { isButtonsMode, setControlsMode } from '../touchControls.js';
import { canFullscreen, isIOS, isStandalone } from '../device.js';

const FONT_UI = "'Segoe UI', 'Noto Sans Sinhala', 'Nirmala UI', Arial, sans-serif";
const FONT_TITLE = "'Noto Sans Sinhala', 'Iskoola Pota', 'Nirmala UI', 'Segoe UI', sans-serif";

export default class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create() {
    this.settings = loadSettings();
    this._comic = isClassicMode() ? null : this.scene.get('ComicScene');
    if (this._comic) this._createComic();
    else this._createClassic();
  }

  // Classic flow (?classic=1) - unchanged pre-comic UI.
  _createClassic() {
    this.settings = loadSettings();
    this._panel = null;
    this._panelRebuildTimer = null;
    this._menuBtns = [];
    this._focusIndex = 0;
    this._bgParts = createBlurredCover(this);
    this._buildTitle();
    this._buildMenuButtons();
    this._buildBottomRow();
    this._buildFullscreen();
    this._buildTapHint();

    this.scale.on('resize', this._onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this._onResize, this);
      if (this._panelRebuildTimer) this._panelRebuildTimer.remove(false);
      this._closePanel(true);
      this.tweens.killAll();
    });

    this._layout();

    this.input.keyboard.on('keydown-UP', () => this._moveFocus(-1));
    this.input.keyboard.on('keydown-DOWN', () => this._moveFocus(1));
    this.input.keyboard.on('keydown-ENTER', () => this._activateFocused());
    this.input.keyboard.on('keydown-ESC', () => { if (this._panel) this._closePanel(); });
    this.input.keyboard.on('keydown-M', () => this._toggleBothAudio());
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });

    // Menu music may only start after the first user gesture (browser rule).
    this.input.once('pointerdown', () => this._unlockAudio());
    this.input.keyboard.once('keydown', () => this._unlockAudio());
  }

  // ---------- build ----------

  _buildTitle() {
    const style = { fontFamily: FONT_TITLE, fontSize: '96px', color: '#ffd54f', fontStyle: 'bold' };
    this._titleGlow = this.add.text(0, 0, '???', style).setOrigin(0.5).setAlpha(0.4);
    this._titleGlow.setShadow(0, 0, '#ff8f00', 26, true, true);
    this._title = this.add.text(0, 0, '???', style).setOrigin(0.5);
    this._title.setShadow(0, 0, 'rgba(0,0,0,0.95)', 8, true, true);
    this._subtitle = this.add.text(0, 0, 'RATA', {
      fontFamily: FONT_UI, fontSize: '26px', color: '#ffffff', letterSpacing: 8
    }).setOrigin(0.5).setAlpha(0.85);
    this._subtitle.setShadow(0, 0, 'rgba(0,0,0,0.9)', 5, true, true);
  }

  _savedLevel() {
    let v = 1;
    try { v = parseInt(localStorage.getItem('rata_maxlevel') || '1', 10) || 1; } catch (e) { v = 1; }
    return Math.max(1, Math.min(5, v));
  }

  _buildMenuButtons() {
    const saved = this._savedLevel();
    const defs = [
      { id: 'play', icon: 'play', label: 'Play', big: true, action: () => this._go('StoryScene') },
      { id: 'continue', icon: 'continue', label: 'Continue', visible: saved > 1, action: () => this._go('LevelIntroScene', { level: saved }) },
      { id: 'high_score', icon: 'high_score', label: 'High Score', action: () => this._openPanel('high_score') },
      { id: 'how_to_play', icon: 'how_to_play', label: 'How to Play', action: () => this._openPanel('how_to_play') },
      { id: 'settings', icon: 'settings', label: 'Settings', action: () => this._openPanel('settings') },
      { id: 'garage', icon: 'garage', label: 'Garage', disabled: true, badge: 'Coming soon' }
    ];
    defs.forEach((def) => {
      if (def.visible === false) return;
      this._menuBtns.push(this._makeMenuButton(def));
    });
    this._setFocus(0);
  }

  _makeMenuButton(def) {
    const c = this.add.container(0, 0);
    const bg = this.add.graphics();
    const icon = fitIcon(this, uiIconKey(def.icon), 70, 44);
    const label = this.add.text(0, 0, def.label, {
      fontFamily: FONT_UI, fontSize: '30px', color: '#ffffff'
    }).setOrigin(0, 0.5);
    label.setShadow(0, 0, 'rgba(0,0,0,0.8)', 4, true, true);
    const badge = def.badge ? this.add.text(0, 0, def.badge, {
      fontFamily: FONT_UI, fontSize: '16px', color: '#ffcc44'
    }).setOrigin(1, 0.5) : null;
    c.add([bg, icon, label]);
    if (badge) c.add(badge);

    const hit = this.add.rectangle(0, 0, 10, 10, 0xffffff, 0.001);
    if (!def.disabled) {
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => this._hoverButton(btn, true));
      hit.on('pointerout', () => this._hoverButton(btn, false));
      hit.on('pointerdown', () => this._activateButton(btn));
    }
    c.add(hit);

    const btn = { def, c, bg, icon, label, badge, hit, w: 0, h: 0 };
    if (def.big) {
      this.tweens.add({ targets: c, scale: { from: 1, to: 1.035 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    return btn;
  }

  _hoverButton(btn, over) {
    if (!btn || btn.def.disabled) return;
    this.tweens.add({ targets: btn.c, scale: over ? 1.045 : 1, duration: 120, ease: 'Sine.easeOut' });
    if (over) playUIClick(this);
  }

  _activateButton(btn) {
    if (!btn || btn.def.disabled) return;
    playUIClick(this);
    this.tweens.add({ targets: btn.c, scale: 0.96, duration: 70, yoyo: true, onComplete: () => btn.c.setScale(1) });
    if (btn.def.action) btn.def.action();
  }

  _activateFocused() {
    if (this._panel) return;
    const btn = this._menuBtns[this._focusIndex];
    if (btn) this._activateButton(btn);
  }

  _moveFocus(dir) {
    if (this._panel || this._menuBtns.length === 0) return;
    let i = this._focusIndex;
    for (let n = 0; n < this._menuBtns.length; n++) {
      i = (i + dir + this._menuBtns.length) % this._menuBtns.length;
      if (!this._menuBtns[i].def.disabled) break;
    }
    this._setFocus(i);
  }

  _setFocus(i) {
    this._focusIndex = i;
    this._menuBtns.forEach((b, idx) => { b.focused = idx === i; this._drawMenuButton(b); });
  }

  _drawMenuButton(btn) {
    const g = btn.bg;
    g.clear();
    if (btn.w <= 0 || btn.h <= 0) return;
    const x = -btn.w / 2, y = -btn.h / 2;
    const r = 16;
    const disabled = !!btn.def.disabled;
    const focused = !!btn.focused && !disabled;
    g.fillStyle(disabled ? 0x161616 : 0x121212, 0.82);
    roundedRectPath(g, x, y, btn.w, btn.h, r);
    g.fillPath();
    g.lineStyle(focused ? 3 : 2, focused ? 0xffcc44 : 0xffffff, disabled ? 0.18 : (focused ? 1 : 0.38));
    roundedRectPath(g, x, y, btn.w, btn.h, r);
    g.strokePath();
  }

  _buildBottomRow() {
    this._bottomBtns = [];
    const defs = [
      { id: 'music', icon: this.settings.music ? 'music_on' : 'music_off', action: () => this._toggleMusic() },
      { id: 'sound', icon: this.settings.sfx ? 'sound_on' : 'sound_off', action: () => this._toggleSfx() },
      { id: 'vibration', icon: 'vibration', action: () => this._toggleVibration(), onlyIf: hasVibration() },
      { id: 'language', icon: 'language', action: () => this._openPanel('settings') },
      { id: 'information', icon: 'information', action: () => this._openPanel('information') }
    ];
    defs.forEach((def) => {
      if (def.onlyIf === false) return;
      const c = this.add.container(0, 0);
      const circle = this.add.graphics();
      const icon = fitIcon(this, uiIconKey(def.icon), 34, 34);
      const hit = this.add.rectangle(0, 0, 64, 64, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => { playUIClick(this); if (def.action) def.action(); });
      c.add([circle, icon, hit]);
      this._bottomBtns.push({ def, c, circle, icon });
    });
  }

  _refreshBottomRow() {
    if (!this._bottomBtns) return;
    const s = loadSettings();
    this.settings = s;
    const music = this._bottomBtns.find((b) => b.def.id === 'music');
    const sound = this._bottomBtns.find((b) => b.def.id === 'sound');
    if (music) this._setIcon(music.icon, s.music ? 'music_on' : 'music_off', 34, 34);
    if (sound) this._setIcon(sound.icon, s.sfx ? 'sound_on' : 'sound_off', 34, 34);
  }

  _setIcon(img, name, maxW, maxH) {
    const key = uiIconKey(name);
    if (!this.textures.exists(key)) return;
    img.setTexture(key);
    const src = this.textures.get(key).getSourceImage();
    if (src && src.width && src.height) img.setScale(Math.min(maxW / src.width, maxH / src.height, 1));
  }

  _toggleMusic() {
    const s = loadSettings();
    s.music = !s.music;
    saveSettings(s);
    if (!s.music) {
      try { this.sound.stopByKey('music_main'); } catch (e) { /* ignore */ }
    } else {
      this._playMenuMusic();
    }
    this._refreshBottomRow();
  }

  _toggleSfx() {
    const s = loadSettings();
    s.sfx = !s.sfx;
    saveSettings(s);
    this._refreshBottomRow();
  }

  _toggleVibration() {
    if (!hasVibration()) return;
    const s = loadSettings();
    s.vibration = !s.vibration;
    saveSettings(s);
    if (s.vibration) { try { navigator.vibrate(40); } catch (e) { /* ignore */ } }
  }

  _toggleBothAudio() {
    const s = loadSettings();
    const next = !(s.music || s.sfx);
    s.music = next; s.sfx = next;
    saveSettings(s);
    if (!next) { try { this.sound.stopByKey('music_main'); } catch (e) { /* ignore */ } } else { this._playMenuMusic(); }
    this._refreshBottomRow();
  }

  _buildFullscreen() {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();
    g.lineStyle(3, 0xffffff, 0.9);
    const s = 9, len = 13;
    g.beginPath(); g.moveTo(-s, -s + len); g.lineTo(-s, -s); g.lineTo(-s + len, -s); g.strokePath();
    g.beginPath(); g.moveTo(s - len, -s); g.lineTo(s, -s); g.lineTo(s, -s + len); g.strokePath();
    g.beginPath(); g.moveTo(-s, s - len); g.lineTo(-s, s); g.lineTo(-s + len, s); g.strokePath();
    g.beginPath(); g.moveTo(s - len, s); g.lineTo(s, s); g.lineTo(s, s - len); g.strokePath();
    const hit = this.add.rectangle(0, 0, 64, 64, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
    c.add([g, hit]);
    this._fullscreenBtn = c;
  }

  _buildTapHint() {
    this._tapHint = this.add.text(0, 0, 'Tap to start', {
      fontFamily: FONT_UI, fontSize: '18px', color: '#ffffff'
    }).setOrigin(0.5).setAlpha(0.75);
    this._tapHint.setShadow(0, 0, 'rgba(0,0,0,0.9)', 4, true, true);
  }

  _unlockAudio() {
    this._playMenuMusic();
    if (this._tapHint) this._tapHint.setVisible(false);
  }

  _playMenuMusic() {
    const s = loadSettings();
    if (!s.music) return;
    if (!this.cache.audio.exists('music_main')) return;
    if (this.sound.get('music_main')) return;
    try { this.sound.play('music_main', { loop: true, volume: 0.35 }); } catch (e) { /* ignore */ }
  }

  _go(sceneKey, data) {
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start(sceneKey, data || {});
    });
  }

  // ---------- panels ----------

  _openPanel(kind) {
    if (this._panel) return;
    playUIClick(this);
    const w = this.scale.width, h = this.scale.height;
    const pw = Math.min(560, w - 32);
    const ph = Math.min(540, h - 80);
    const px = (w - pw) / 2, py = (h - ph) / 2;

    const c = this.add.container(0, 0).setDepth(100);
    const backdrop = this.add.rectangle(0, 0, w, h, 0x000000, 0.62).setOrigin(0).setInteractive();
    const bg = this.add.graphics();
    bg.fillStyle(0x0e0e0e, 0.97);
    roundedRectPath(bg, px, py, pw, ph, 20);
    bg.fillPath();
    bg.lineStyle(2, 0xffffff, 0.4);
    roundedRectPath(bg, px, py, pw, ph, 20);
    bg.strokePath();
    const titles = { high_score: 'High Score', how_to_play: 'How to Play', settings: 'Settings', information: 'Information' };
    const title = this.add.text(w / 2, py + 22, titles[kind] || '', {
      fontFamily: FONT_UI, fontSize: '30px', color: '#ffffff'
    }).setOrigin(0.5, 0);
    const back = fitIcon(this, uiIconKey('back'), 38, 30);
    back.setPosition(px + pw - 44, py + 42);
    const backHit = this.add.rectangle(px + pw - 44, py + 42, 64, 64, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    backHit.on('pointerdown', () => this._closePanel());
    c.add([backdrop, bg, title, back, backHit]);

    const contentX = px + 30;
    const contentW = pw - 60;
    let y = py + 86;
    const added = [];
    const addText = (txt, style, wrap) => {
      const t = this.add.text(contentX, y, txt, Object.assign({ fontFamily: FONT_UI, fontSize: '22px', color: '#ffffff' }, style || {}));
      if (wrap !== false) t.setWordWrapWidth(contentW);
      c.add(t); added.push(t); y += t.height + 16; return t;
    };
    const addRow = (iconName, label, value, onActivate) => {
      const icon = fitIcon(this, uiIconKey(iconName), 42, 34);
      icon.setPosition(contentX + 20, y + 16);
      const text = this.add.text(contentX + 52, y + 16, label, { fontFamily: FONT_UI, fontSize: '22px', color: '#ffffff' }).setOrigin(0, 0.5);
      const val = this.add.text(contentX + contentW - 10, y + 16, value, { fontFamily: FONT_UI, fontSize: '20px', color: '#ffcc44' }).setOrigin(1, 0.5);
      c.add([icon, text, val]); added.push(icon, text, val);
      if (onActivate) {
        const hit = this.add.rectangle(contentX + contentW / 2, y + 16, contentW, 46, 0xffffff, 0.06).setInteractive({ useHandCursor: true });
        hit.on('pointerover', () => hit.setFillStyle(0xffffff, 0.12));
        hit.on('pointerout', () => hit.setFillStyle(0xffffff, 0.06));
        hit.on('pointerdown', () => { playUIClick(this); onActivate(); });
        c.addAt(hit, c.length - 4);
        added.push(hit);
      }
      y += 52;
      return { icon, text, val };
    };

    if (kind === 'high_score') {
      let best = '0', maxLevel = '1', completed = false;
      try {
        best = localStorage.getItem('rata_best') || '0';
        maxLevel = localStorage.getItem('rata_maxlevel') || '1';
        completed = localStorage.getItem('rata_completed') === 'true';
      } catch (e) { /* ignore */ }
      addRow('star_rating', 'Best score', best);
      addRow('star_rating', 'Highest level', maxLevel);
      if (completed) addRow('race_flag', 'Game completed', 'Yes');
      addText('Race through the levels and beat your best score!', { fontSize: '18px', color: '#cccccc' });
    } else if (kind === 'how_to_play') {
      const helpIcon = fitIcon(this, uiIconKey('help'), 52, 42);
      helpIcon.setPosition(contentX + 26, y + 20);
      c.add(helpIcon); added.push(helpIcon);
      y += 62;
      addText('Swipe or press the arrow keys to change lanes.', { fontSize: '20px' });
      addText('Hold W to go fast, but a hot engine stalls. Stay between the safe speeds.', { fontSize: '20px' });
      addText('Hit a vehicle side and the gang starts chasing you.', { fontSize: '20px' });
      addText('A second side hit or a head-on hit ends the run.', { fontSize: '20px' });
    } else if (kind === 'settings') {
      const s0 = loadSettings();
      const musicRow = addRow(s0.music ? 'music_on' : 'music_off', 'Music', s0.music ? 'On' : 'Off', () => {
        const s = loadSettings();
        s.music = !s.music;
        saveSettings(s);
        if (!s.music) { try { this.sound.stopByKey('music_main'); } catch (e) { /* ignore */ } } else { this._playMenuMusic(); }
        this._setIcon(musicRow.icon, s.music ? 'music_on' : 'music_off', 42, 34);
        musicRow.val.setText(s.music ? 'On' : 'Off');
        this._refreshBottomRow();
      });
      const sfxRow = addRow(s0.sfx ? 'sound_on' : 'sound_off', 'Sound effects', s0.sfx ? 'On' : 'Off', () => {
        const s = loadSettings();
        s.sfx = !s.sfx;
        saveSettings(s);
        this._setIcon(sfxRow.icon, s.sfx ? 'sound_on' : 'sound_off', 42, 34);
        sfxRow.val.setText(s.sfx ? 'On' : 'Off');
        this._refreshBottomRow();
      });
      if (hasVibration()) {
        addRow('vibration', 'Vibration', s0.vibration ? 'On' : 'Off', (e) => {
          const s = loadSettings();
          s.vibration = !s.vibration;
          saveSettings(s);
          if (s.vibration) { try { navigator.vibrate(40); } catch (err) { /* ignore */ } }
        });
      }
      addText('Language', { fontSize: '22px', color: '#ffffff' }, false);
      const lang = s0.lang;
      const mkChip = (code, label, cx) => {
        const t = this.add.text(cx, y, label, {
          fontFamily: FONT_UI, fontSize: '20px', color: lang === code ? '#111111' : '#ffffff',
          backgroundColor: lang === code ? '#ffcc44' : 'rgba(255,255,255,0.12)',
          padding: { x: 14, y: 8 }
        }).setInteractive({ useHandCursor: true });
        t.on('pointerdown', () => {
          playUIClick(this);
          let s;
          try { s = loadSettings(); s.lang = code; saveSettings(s); } catch (e) { /* ignore */ }
          this._rebuildPanel();
        });
        c.add(t); added.push(t);
        return t;
      };
      mkChip('en', 'English', contentX);
      mkChip('si', '?????', contentX + 150);
      y += 48;
      if (lang === 'si') addText('Sinhala text will be added in a later update.', { fontSize: '16px', color: '#aaaaaa' });
      addRow('settings', 'Quality', qualityMode().toUpperCase(), () => { cycleQualityMode(); this._rebuildPanel(); });
      addRow('play', 'Controls', isButtonsMode() ? 'Buttons' : 'Swipe', () => { setControlsMode(isButtonsMode() ? 'swipe' : 'buttons'); this._rebuildPanel(); });
      if (canFullscreen()) addRow('race_flag', 'Fullscreen', 'Tap', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
    } else if (kind === 'information') {
      addText('Rata (Tuk-Tuk Escape)', { fontSize: '26px', color: '#ffd54f' });
      addText('Version 0.1.0', { fontSize: '18px', color: '#cccccc' });
      addText('A Sri Lankan tuk-tuk arcade escape game built with Phaser 3.', { fontSize: '18px' });
      addText('Credits: Sri Lankan traffic and tuk-tuk sprite packs by the original artists. See CREDITS.md for the full list.', { fontSize: '18px', color: '#cccccc' });
      addText('Made with ? for Sri Lanka.', { fontSize: '18px', color: '#cccccc' });
    }

    this._panel = { kind, c, added, backdrop };
  }

  _rebuildPanel() {
    if (!this._panel) return;
    const kind = this._panel.kind;
    this._closePanel(true);
    this._openPanel(kind);
  }

  _closePanel(immediate) {
    if (!this._panel) return;
    const p = this._panel;
    this._panel = null;
    p.c.destroy(true);
  }

  // ---------- layout ----------

  _onResize() {
    this._layout();
    if (this._panel) {
      if (this._panelRebuildTimer) this._panelRebuildTimer.remove(false);
      this._panelRebuildTimer = this.time.delayedCall(150, () => this._rebuildPanel());
    }
  }

  _layout() {
    const w = this.scale.width;
    const h = this.scale.height;
    const landscapeShort = h < 560 && w > h;

    if (this._bgParts) {
      const { bg, dark, size } = this._bgParts;
      const s = Math.max(w / size.w, h / size.h);
      bg.setScale(s).setPosition(0, 0);
      dark.setSize(w, h).setPosition(w / 2, h / 2);
    }

    const titleSize = landscapeShort ? 46 : Math.max(48, Math.min(110, Math.round(h * 0.1)));
    this._title.setFontSize(titleSize).setPosition(w / 2, landscapeShort ? 46 : h * 0.12);
    this._titleGlow.setFontSize(titleSize).setPosition(w / 2, landscapeShort ? 46 : h * 0.12);
    this._subtitle.setFontSize(Math.max(14, Math.round(titleSize * 0.28))).setPosition(w / 2, (landscapeShort ? 46 : h * 0.12) + titleSize * 0.62);

    const n = this._menuBtns.length;
    if (landscapeShort) {
      const colW = Math.min(320, (w - 3 * 16) / 2);
      const gapX = 12;
      const rowH = 64;
      const gapY = 8;
      const startY = 92;
      this._menuBtns.forEach((b, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = w / 2 + (col === 0 ? -(colW / 2 + gapX / 2) : (colW / 2 + gapX / 2));
        b.w = colW; b.h = rowH;
        b.c.setPosition(x, startY + row * (rowH + gapY) + rowH / 2).setScale(1);
        b.icon.setPosition(-colW / 2 + 32, 0);
        b.label.setPosition(-colW / 2 + 60, 0).setFontSize(20);
        if (b.badge) b.badge.setPosition(colW / 2 - 10, 0).setFontSize(12);
        b.hit.setSize(colW, rowH);
        this._setIcon(b.icon, b.def.icon, 40, 30);
        this._drawMenuButton(b);
      });
    } else {
      const btnW = Math.min(440, w * 0.84);
      const baseH = Math.max(64, Math.min(84, h * 0.085));
      const gap = 10;
      let y = Math.max(h * 0.26, (landscapeShort ? 46 : h * 0.12) + titleSize + 60);
      this._menuBtns.forEach((b) => {
        const bh = b.def.big ? baseH * 1.15 : baseH;
        b.w = btnW; b.h = bh;
        b.c.setPosition(w / 2, y + bh / 2).setScale(1);
        b.icon.setPosition(-btnW / 2 + 40, 0);
        b.label.setPosition(-btnW / 2 + 76, 0).setFontSize(b.def.big ? 34 : 28);
        if (b.badge) b.badge.setPosition(btnW / 2 - 12, 0).setFontSize(16);
        b.hit.setSize(btnW, bh);
        this._setIcon(b.icon, b.def.icon, 48, 34);
        this._drawMenuButton(b);
        y += bh + gap;
      });
    }

    const bottomY = h - (landscapeShort ? 34 : 48);
    const count = this._bottomBtns.length;
    const stepRaw = Math.min(84, (w - 40) / Math.max(1, count));
    const step = Math.max(64, stepRaw);
    this._bottomBtns.forEach((b, i) => {
      const x = w / 2 + (i - (count - 1) / 2) * step;
      b.c.setPosition(x, bottomY);
      b.circle.clear();
      b.circle.fillStyle(0x111111, 0.75);
      b.circle.fillCircle(0, 0, 28);
      b.circle.lineStyle(2, 0xffffff, 0.35);
      b.circle.strokeCircle(0, 0, 28);
      b.icon.setPosition(0, 0);
    });

    if (this._fullscreenBtn) this._fullscreenBtn.setPosition(w - 44, 44);
    if (this._tapHint) this._tapHint.setPosition(w / 2, bottomY - 44);
  }

  // ---------- comic menu (Step 22, phase 2) ----------

  _createComic() {
    this._currentPanel = 'menu';
    const comic = /** @type {any} */ (this._comic);
    if (comic.book) {
      this._comicReady();
    } else {
      comic.events.once('create', () => this._comicReady());
      // ScenePlugin#launch exists at runtime but is missing from phaser.d.ts 3.90
      /** @type {any} */ (this.scene).launch('ComicScene');
    }
  }

  _comicReady() {
    const comic = /** @type {any} */ (this._comic);
    this._book = comic.book;
    if (!this._book) return;
    if (!this._comicBuilt) {
      this._comicBuilt = true;
      this._buildComicMenu();
      this.events.once('shutdown', () => this._destroyComicMenu());
    }
    this._currentPanel = this._currentPanel || 'menu';
    this._book.goTo(this._currentPanel);

    this.input.keyboard?.on('keydown-ENTER', () => this._comicPrimary());
    this.input.keyboard?.on('keydown-ESC', () => { if (this._currentPanel !== 'menu') this._comicTravel('menu'); });
    this.input.keyboard?.on('keydown-LEFT', () => this._comicCyclePanel(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this._comicCyclePanel(1));
    this.input.keyboard?.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
    this.input.keyboard?.on('keydown-M', () => { this._toggleBothAudio(); this._refreshComicRows(); });

    this.input.once('pointerdown', () => this._unlockAudio());
    this.input.keyboard?.once('keydown', () => this._unlockAudio());
  }

  _buildComicMenu() {
    const comic = /** @type {any} */ (this._comic);
    const book = this._book;
    /** @type {string[]} */ this._comicPanelIds = [];
    /** @type {any[]} */ this._comicRows = [];

    // ----- MENU panel: title art + PLAY speech bubble + secondary buttons -----
    const menuC = this._comicAddPanel('menu');
    const MP = book.getPanel('menu');
    const MW = MP.w, MH = MP.h;
    const titleSize = Math.round(MH * 0.3);
    const titleY = -MH * 0.34;
    this._comicText(menuC, 9, titleY + 11, 'රටා', titleSize, { color: '#e63946' });
    this._comicText(menuC, 0, titleY, 'රටා', titleSize);
    this._comicText(menuC, 0, titleY + titleSize * 0.56, 'RATA', Math.round(titleSize * 0.3), { letterSpacing: 10 });

    const playC = comic.add.container(0, MH * 0.06);
    speechBubble(comic, playC, -150, -55, 300, 110, 'PLAY', { fontSize: 58, tailX: 80, tailLen: 28 });
    const playHit = comic.add.rectangle(0, 0, 300, 110, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    playHit.on('pointerdown', () => { playUIClick(this); this._comicPlay(); });
    playC.add(playHit);
    menuC.add(playC);

    let by = MH * 0.25;
    if (this._savedLevel() > 1) {
      this._comicCaptionButton(menuC, 0, by, 330, 44, 'CONTINUE - LEVEL ' + this._savedLevel(), () => this._comicContinue());
      by += 54;
    }
    this._comicCaptionButton(menuC, 0, by, 330, 44, 'HOW TO PLAY', () => this._comicHowTo());
    by += 54;
    this._comicCaptionButton(menuC, 0, by, 330, 44, 'GARAGE - COMING SOON', null, true);

    // One-time iOS hint: real fullscreen only works from the home screen.
    try {
      if (isIOS() && !isStandalone() && !localStorage.getItem('rata_ios_hint')) {
        localStorage.setItem('rata_ios_hint', '1');
        this._comicText(menuC, 0, MH * 0.44, 'Add to Home Screen for full screen', 13, { fontFamily: COMIC.fontCaption, color: '#666666' });
      }
    } catch (e) { /* ignore */ }

    // How to play card (toggled over the menu panel)
    this._comicHowToCard = comic.add.container(0, 0).setVisible(false);
    captionBox(comic, this._comicHowToCard, -MW * 0.42, -MH * 0.34, MW * 0.84, MH * 0.62,
      'Swipe or press the arrow keys to change lanes.\nHold W to go fast, but a hot engine stalls.\nStay between the safe speeds.\nHit a vehicle side and the gang starts chasing you.\nA second side hit or a head-on hit ends the run.',
      { fontSize: 18 });
    this._comicCaptionButton(this._comicHowToCard, 0, MH * 0.2, 190, 36, 'CLOSE', () => this._comicHowTo());
    menuC.add(this._comicHowToCard);

    // ----- LEVELS panel (teaser for the level-select page) -----
    const levelsC = this._comicAddPanel('levels');
    const LP = book.getPanel('levels');
    this._comicText(levelsC, 0, -LP.h * 0.32, 'LEVELS', 34);
    this._comicText(levelsC, 0, -LP.h * 0.04, '5 chapters of the Rata comic', 15, { fontFamily: COMIC.fontCaption });
    this._comicCaptionButton(levelsC, 0, LP.h * 0.16, 320, 40, 'OPEN LEVEL SELECT', () => this._comicTravel('level1'));
    this._comicBack(levelsC, LP.h * 0.4);

    this._buildComicLevelSelect();

    // ----- SETTINGS / AUDIO panel -----
    const setC = this._comicAddPanel('settings');
    const SP = book.getPanel('settings');
    this._comicText(setC, 0, -SP.h * 0.36, 'SETTINGS', 30);
    const rowW = SP.w * 0.8;
    let ry = -SP.h * 0.2;
    const gap = 25;
    this._comicRow(setC, 0, ry, rowW, 'MUSIC', () => loadSettings().music ? 'ON' : 'OFF', () => {
      const s = loadSettings();
      setMusic(!s.music);
      if (!s.music) { try { this.sound.stopByKey('music_main'); } catch (e) {} } else this._playMenuMusic();
    }); ry += gap;
    this._comicRow(setC, 0, ry, rowW, 'SOUND', () => loadSettings().sfx ? 'ON' : 'OFF', () => {
      const s = loadSettings();
      setSfx(!s.sfx);
    }); ry += gap;
    if (hasVibration()) {
      this._comicRow(setC, 0, ry, rowW, 'VIBRATION', () => loadSettings().vibration ? 'ON' : 'OFF', () => {
        const s = loadSettings();
        setVibration(!s.vibration);
        if (!s.vibration) { try { navigator.vibrate(40); } catch (e) {} }
      }); ry += gap;
    }
    this._comicRow(setC, 0, ry, rowW, 'REDUCE MOTION', () => loadSettings().reduceMotion ? 'ON' : 'OFF', () => {
      const s = loadSettings();
      setReduceMotion(!s.reduceMotion);
      if (this._book) this._book.reduceMotion = !s.reduceMotion;
    }); ry += gap;
    this._comicRow(setC, 0, ry, rowW, 'LANGUAGE', () => loadSettings().lang === 'si' ? 'සිංහල' : 'ENGLISH', () => {
      const s = loadSettings();
      setLang(s.lang === 'si' ? 'en' : 'si');
    }); ry += gap;
    this._comicRow(setC, 0, ry, rowW, 'QUALITY', () => qualityMode().toUpperCase(), () => {
      cycleQualityMode();
    }); ry += gap;
    this._comicRow(setC, 0, ry, rowW, 'CONTROLS', () => isButtonsMode() ? 'BUTTONS' : 'SWIPE', () => {
      setControlsMode(isButtonsMode() ? 'swipe' : 'buttons');
    }); ry += gap;
    if (canFullscreen()) {
      this._comicRow(setC, 0, ry, rowW, 'FULLSCREEN', () => 'TAP', () => {
        if (window.__rataToggleFullscreen) window.__rataToggleFullscreen();
      });
    }
    this._comicBack(setC, SP.h * 0.4);

    // ----- BEST SCORE / CREDITS panel -----
    const credC = this._comicAddPanel('credits');
    const CP = book.getPanel('credits');
    this._comicText(credC, 0, -CP.h * 0.36, 'BEST', 30);
    let best = '0', maxLevel = '1', completed = false;
    try {
      best = localStorage.getItem('rata_best') || '0';
      maxLevel = localStorage.getItem('rata_maxlevel') || '1';
      completed = localStorage.getItem('rata_completed') === 'true';
    } catch (e) { /* ignore */ }
    const infoRow = (y, label, value) => {
      this._comicText(credC, -CP.w * 0.36, y, label, 17, { ox: 0, fontFamily: COMIC.fontCaption });
      this._comicText(credC, CP.w * 0.36, y, value, 20, { ox: 1, fontFamily: COMIC.fontCaption });
    };
    infoRow(-CP.h * 0.16, 'BEST SCORE', best);
    infoRow(-CP.h * 0.02, 'HIGHEST LEVEL', maxLevel);
    if (completed) infoRow(CP.h * 0.12, 'GAME COMPLETED', 'YES');
    this._comicText(credC, 0, CP.h * 0.24, 'Race through the levels and beat your best score!', 14, { wrap: CP.w * 0.82, fontFamily: COMIC.fontCaption });
    this._comicText(credC, 0, CP.h * 0.34, 'Rata - a Sri Lankan tuk-tuk arcade escape. Made with Phaser 3.', 11, { wrap: CP.w * 0.82, fontFamily: COMIC.fontCaption, color: '#444444' });
    this._comicBack(credC, CP.h * 0.4);
  }

  // Level-select page (page 3): one big panel per level, locked ones stamped.
  _buildComicLevelSelect() {
    const comic = /** @type {any} */ (this._comic);
    const book = this._book;
    const saved = this._savedLevel();
    for (let i = 1; i <= 5; i++) {
      const id = 'level' + i;
      const c = this._comicAddPanel(id);
      const P = book.getPanel(id);
      const locked = i > saved;

      const key = 'level' + i;
      if (this.textures.exists(key)) {
        const src = this.textures.get(key).getSourceImage();
        if (src && src.width && src.height) {
          const img = comic.add.image(0, -P.h * 0.06, key);
          img.setScale(Math.min((P.w * 0.86) / src.width, (P.h * 0.64) / src.height));
          if (locked) img.setTint(0x6b6b6b).setAlpha(0.55);
          c.add(img);
        }
      }

      // level number badge
      const badge = comic.add.container(-P.w * 0.37, -P.h * 0.33);
      burst(comic, badge, 0, 0, 46, 28, 8, String(i), {
        fill: locked ? 0x9a9284 : COMIC.accentRed, fontSize: 40, color: '#ffffff', border: 4
      });
      c.add(badge);

      if (locked) {
        const hatch = comic.add.graphics();
        hatchFill(hatch, -P.w * 0.46, -P.h * 0.38, P.w * 0.92, P.h * 0.74, 30, COMIC.inkColor, 0.18);
        c.add(hatch);
        const stamp = comic.add.container(0, P.h * 0.06).setAngle(-8);
        const sg = comic.add.graphics();
        sg.lineStyle(4, COMIC.accentRed, 0.9);
        sg.strokeRect(-P.w * 0.31, -32, P.w * 0.62, 64);
        const st = comic.add.text(0, 0, 'TO BE CONTINUED...', {
          fontFamily: COMIC.fontDisplay, fontSize: '28px', color: '#e63946'
        }).setOrigin(0.5);
        stamp.add([sg, st]);
        c.add(stamp);
        const hit = comic.add.rectangle(0, 0, P.w * 0.9, P.h * 0.8, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => {
          playUIClick(this);
          this.tweens.add({ targets: stamp, angle: { from: -8, to: -3 }, scale: { from: 1, to: 1.07 }, duration: 130, yoyo: true });
        });
        c.add(hit);
      } else {
        this._comicCaptionButton(c, 0, P.h * 0.31, 210, 42, 'PLAY ▶', () => this._comicStartLevel(i));
        const hit = comic.add.rectangle(0, 0, P.w * 0.9, P.h * 0.8, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => this._comicStartLevel(i));
        c.add(hit);
      }
    }

    // back panel
    const backC = this._comicAddPanel('levelsBack');
    const BP = book.getPanel('levelsBack');
    this._comicText(backC, 0, -BP.h * 0.2, 'BACK TO MENU', 26);
    this._comicCaptionButton(backC, 0, BP.h * 0.2, 230, 38, '◀ BACK', () => this._comicTravel('menu'));
  }

  _comicAddPanel(id) {    const comic = /** @type {any} */ (this._comic);
    const P = this._book.getPanel(id);
    const c = comic.add.container(P.x + P.w / 2, P.y + P.h / 2).setDepth(10);
    this._book.attach(id, c);
    this._comicPanelIds.push(id);
    return c;
  }

  _comicText(container, x, y, text, size, opts = {}) {
    return comicText(/** @type {any} */ (this._comic), container, x, y, text, size, opts);
  }

  _comicCaptionButton(container, x, y, w, h, label, onClick, disabled = false) {
    return captionButton(/** @type {any} */ (this._comic), container, x, y, w, h, label,
      onClick ? () => { playUIClick(this); onClick(); } : undefined, { disabled });
  }

  _comicRow(container, x, y, w, label, getValue, onActivate) {
    const comic = /** @type {any} */ (this._comic);
    const g = comic.add.graphics();
    g.fillStyle(0xffffff, 0.4);
    g.fillRect(x - w / 2, y - 11, w, 22);
    g.lineStyle(2, COMIC.inkColor, 0.55);
    g.strokeRect(x - w / 2, y - 11, w, 22);
    const t = comic.add.text(x - w / 2 + 8, y, label, { fontFamily: COMIC.fontCaption, fontSize: '15px', fontStyle: 'bold', color: '#111111' }).setOrigin(0, 0.5);
    const v = comic.add.text(x + w / 2 - 8, y, getValue(), { fontFamily: COMIC.fontCaption, fontSize: '15px', color: '#111111' }).setOrigin(1, 0.5);
    const hit = comic.add.rectangle(x, y, w, 22, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => { playUIClick(this); onActivate(); this._refreshComicRows(); });
    container.add([g, t, v, hit]);
    this._comicRows.push({ text: v, getValue });
  }

  _refreshComicRows() {
    (this._comicRows || []).forEach((r) => { if (r.text && r.text.scene) r.text.setText(r.getValue()); });
  }

  _comicBack(container, y) {
    this._comicCaptionButton(container, 0, y, 170, 30, '◀ BACK', () => this._comicTravel('menu'));
  }

  _comicHowTo() {
    if (!this._comicHowToCard) return;
    this._comicHowToCard.setVisible(!this._comicHowToCard.visible);
  }

  async _comicTravel(panelId) {
    if (!this._book || this._comicBusy) return;
    const to = this._book.getPanel(panelId);
    if (!to) return;
    const from = this._book.getPanel(this._book.currentId || 'menu');
    this._currentPanel = panelId;
    this._comicBusy = true;
    try {
      if (from && Math.floor(from.x / COMIC.pageW) !== Math.floor(to.x / COMIC.pageW)) {
        await this._book.flipPage(to.x > from.x ? 1 : -1);
      }
      await this._book.goTo(panelId);
    } finally {
      this._comicBusy = false;
    }
  }

  _comicCyclePanel(dir) {
    const onLevels = /^level/.test(this._currentPanel || '');
    const order = onLevels
      ? ['level1', 'level2', 'level3', 'level4', 'level5', 'levelsBack']
      : ['menu', 'levels', 'settings', 'credits'];
    let i = Math.max(0, order.indexOf(this._currentPanel || 'menu'));
    i = (i + dir + order.length) % order.length;
    this._comicTravel(order[i]);
  }

  _comicPrimary() {
    const panel = this._currentPanel || 'menu';
    if (panel === 'menu') this._comicPlay();
    else if (panel === 'levels') this._comicTravel('level1');
    else if (/^level\d$/.test(panel)) this._comicStartLevel(parseInt(panel.slice(5), 10));
    else this._comicTravel('menu');
  }

  async _comicPlay() {
    if (this._comicBusy) return;
    await this._comicTravel('story1');
    if (this.sys.isActive()) this.scene.start('StoryScene');
  }

  _comicContinue() {
    this.scene.start('LevelIntroScene', { level: this._savedLevel() });
  }

  _comicStartLevel(level) {
    if (level > this._savedLevel()) return;
    this.scene.start('LevelIntroScene', { level });
  }

  _destroyComicMenu() {
    if (this._book) {
      (this._comicPanelIds || []).forEach((id) => this._book.detach(id));
    }
    this._comicPanelIds = [];
    this._comicRows = [];
    this._comicHowToCard = null;
    // The scene instance is reused on restart: rebuild the page next time.
    this._comicBuilt = false;
  }
}
