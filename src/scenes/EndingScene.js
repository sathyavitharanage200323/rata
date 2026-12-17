import { loadSettings, toggleMusicAndSfx } from '../uiSettings.js';
import { COMIC } from '../config.js';
import { isClassicMode } from '../ui/comic/ComicBook.js';
import { comicText, captionBox, captionButton } from '../ui/comic/comicDraw.js';

export default class EndingScene extends Phaser.Scene {
  constructor() {
    super('EndingScene');
  }

  init(data) {
    this.finalScore = data?.finalScore || 0;
  }

  create() {
    // Best score + completion persistence is shared by both flows.
    let best = 0;
    try {
      const b = localStorage.getItem('rata_best');
      if (b !== null) best = parseInt(b, 10) || 0;
    } catch (e) { best = 0; }
    let isNewBest = false;
    if (this.finalScore > best) {
      isNewBest = true;
      try { localStorage.setItem('rata_best', String(this.finalScore)); } catch (e) { /* ignore */ }
      best = this.finalScore;
    }
    try {
      localStorage.setItem('rata_maxlevel', '5');
      localStorage.setItem('rata_completed', 'true');
    } catch (e) { /* ignore */ }
    this._best = best;
    this._isNewBest = isNewBest;

    if (isClassicMode()) this._createClassic();
    else this._createComic();
  }

  // ---------------- classic flow (?classic=1) ----------------

  _createClassic() {
    this.cameras.main.setBackgroundColor('#000000');
    this._endBackdrop = this.add.image(this.scale.width / 2, this.scale.height / 2, 'end').setAlpha(0.35).setTint(0x333333).setDepth(-1);
    this._endImg = this.add.image(this.scale.width / 2, this.scale.height / 2, 'end').setAlpha(0);

    const best = this._best;
    const isNewBest = this._isNewBest;

    this._endTitle = this.add.text(this.scale.width / 2, this.scale.height * 0.18, 'THE END', {
      fontSize: '56px', color: '#ffffff', stroke: '#000000', strokeThickness: 8
    }).setOrigin(0.5).setAlpha(0);

    this._endScoreTxt = this.add.text(this.scale.width / 2, this.scale.height * 0.78, `Final Score: ${this.finalScore}\nBest: ${best}`, {
      fontSize: '28px', color: '#ffffff', stroke: '#000000', strokeThickness: 5, align: 'center'
    }).setOrigin(0.5).setAlpha(0);

    this._endNewBestTxt = this.add.text(this.scale.width / 2, this.scale.height * 0.86, isNewBest ? 'NEW BEST!' : '', {
      fontSize: '30px', color: '#ffdd00', stroke: '#000000', strokeThickness: 5
    }).setOrigin(0.5).setAlpha(0);

    this._endBtns = [];
    const canClick = { v: false };
    this._endCanClick = canClick;

    const layoutEndUI = () => {
      const w = this.scale.width, h = this.scale.height;
      if (this._endImg && this.textures.exists('end')) {
        const src = this.textures.get('end').getSourceImage();
        if (src) {
          const sMin = Math.min(w / src.width, h / src.height);
          const sMax = Math.max(w / src.width, h / src.height);
          if (this._endBackdrop) this._endBackdrop.setScale(sMax).setPosition(w / 2, h / 2);
          this._endImg.setScale(sMin);
        }
      }
      if (this._endImg) this._endImg.setPosition(w / 2, h / 2);
      if (this._endTitle) this._endTitle.setPosition(w / 2, h * 0.18);
      if (this._endScoreTxt) this._endScoreTxt.setPosition(w / 2, h * 0.78);
      if (this._endNewBestTxt) this._endNewBestTxt.setPosition(w / 2, h * 0.86);
      const y1 = h * 0.92 - 80, y2 = h * 0.92;
      if (this._endBtns.length >= 2) {
        this._endBtns[0].btn.setPosition(w / 2, y1);
        this._endBtns[0].txt.setPosition(w / 2, y1);
        this._endBtns[0].btn.setSize(Math.min(300, w * 0.75), 64);
        this._endBtns[1].btn.setPosition(w / 2, y2);
        this._endBtns[1].txt.setPosition(w / 2, y2);
        this._endBtns[1].btn.setSize(Math.min(300, w * 0.75), 64);
      }
    };
    this._layoutEndUI = layoutEndUI;
    layoutEndUI();

    this.tweens.add({ targets: this._endImg, alpha: 1, duration: 1500 });
    this.tweens.add({ targets: this._endImg, scale: this._endImg.scale * 1.05, duration: 8000, ease: 'Linear' });

    this.time.delayedCall(2500, () => {
      const targets = [this._endTitle, this._endScoreTxt, this._endNewBestTxt].filter(Boolean);
      this.tweens.add({ targets, alpha: 1, duration: 600 });
    });

    const showBtns = () => {
      const w = this.scale.width, h = this.scale.height;
      const y1 = h * 0.92 - 80, y2 = h * 0.92;
      const makeBtn = (label, y, cb) => {
        const btn = this.add.rectangle(w / 2, y, Math.min(300, w * 0.75), 64, 0x222222, 0.9).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true }).setAlpha(0);
        const txt = this.add.text(w / 2, y, label, { fontSize: '26px', color: '#ffffff' }).setOrigin(0.5).setAlpha(0);
        btn.on('pointerover', () => btn.setFillStyle(0x444444, 0.95));
        btn.on('pointerout', () => btn.setFillStyle(0x222222, 0.9));
        btn.on('pointerdown', () => { if (canClick.v) cb(); });
        this.tweens.add({ targets: [btn, txt], alpha: 1, duration: 400 });
        this._endBtns.push({ btn, txt });
      };
      makeBtn('Play Again', y1, () => this.scene.start('LevelIntroScene', { level: 1 }));
      makeBtn('Menu', y2, () => this.scene.start('MainMenuScene'));
      this.time.delayedCall(600, () => { canClick.v = true; });
    };

    this.time.delayedCall(3500, showBtns);

    const skipToEnd = () => {
      if (canClick.v) return;
      this.tweens.killTweensOf(this._endImg);
      this._endImg.setAlpha(1);
      this.tweens.add({ targets: this._endImg, scale: this._endImg.scale * 1.05, duration: 1000 });
      if (this._endTitle) this._endTitle.setAlpha(1);
      if (this._endScoreTxt) this._endScoreTxt.setAlpha(1);
      if (this._endNewBestTxt) this._endNewBestTxt.setAlpha(1);
      if (this._endBtns.length === 0) showBtns();
    };
    this.input.once('pointerdown', skipToEnd);
    this.input.keyboard.once('keydown-SPACE', skipToEnd);
    this.input.keyboard.once('keydown-ENTER', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
    this.input.keyboard.on('keydown-R', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
    this.input.keyboard.on('keydown-M', () => { toggleMusicAndSfx(); const s = loadSettings(); if (this.sound) this.sound.mute = !(s.music && s.sfx); });
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
    this.input.keyboard.on('keydown-ESC', () => { if (canClick.v) this.scene.start('MainMenuScene'); });

    this.scale.on('resize', layoutEndUI, this);
    this.events.once('shutdown', () => this.scale.off('resize', layoutEndUI, this));
  }

  // ---------------- comic ending panel (Step 22, phase 6) ----------------

  _createComic() {
    this._comic = /** @type {any} */ (this.scene.get('ComicScene'));
    if (this._comic.book) {
      this._comicReady();
    } else {
      this._comic.events.once('create', () => this._comicReady());
      // ScenePlugin#launch exists at runtime but is missing from phaser.d.ts 3.90
      /** @type {any} */ (this.scene).launch('ComicScene');
    }
  }

  _comicReady() {
    const comic = this._comic;
    const book = comic.book;
    if (!book) return;
    this._book = book;
    const P = book.getPanel('ending');
    const c = comic.add.container(P.x + P.w / 2, P.y + P.h / 2).setDepth(10);
    book.attach('ending', c);
    this.events.once('shutdown', () => book.detach('ending'));

    comicText(comic, c, 0, -P.h * 0.4, 'THE END', Math.round(P.h * 0.12), { color: '#e63946' });
    if (this.textures.exists('end')) {
      const src = this.textures.get('end').getSourceImage();
      if (src && src.width && src.height) {
        const img = comic.add.image(0, -P.h * 0.06, 'end');
        img.setScale(Math.min((P.w * 0.78) / src.width, (P.h * 0.42) / src.height));
        c.add(img);
      }
    }
    const scoreLine = `FINAL SCORE ${this.finalScore}  ·  BEST ${this._best}${this._isNewBest ? '  ·  NEW!' : ''}`;
    captionBox(comic, c, -P.w * 0.42, P.h * 0.16, P.w * 0.84, 42, scoreLine, { fontSize: 18 });
    captionButton(comic, c, -P.w * 0.18, P.h * 0.38, 200, 38, 'PLAY AGAIN', () => this.scene.start('LevelIntroScene', { level: 1 }), { fontSize: 18 });
    captionButton(comic, c, P.w * 0.18, P.h * 0.38, 200, 38, 'MENU', () => this.scene.start('MainMenuScene'), { fontSize: 18 });

    // Make sure the book is showing, then glide to the final panel.
    if (book.cam.visible) book.goTo('ending');
    else book.exitGameplay('ending');

    const canClick = { v: false };
    this.time.delayedCall(600, () => { canClick.v = true; });
    this.input.keyboard.on('keydown-R', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
    this.input.keyboard.on('keydown-ENTER', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
    this.input.keyboard.on('keydown-ESC', () => { if (canClick.v) this.scene.start('MainMenuScene'); });
    this.input.keyboard.on('keydown-M', () => { toggleMusicAndSfx(); const s = loadSettings(); if (this.sound) this.sound.mute = !(s.music && s.sfx); });
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
  }
}
