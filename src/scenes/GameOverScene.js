import { loadSettings, toggleMusicAndSfx } from '../uiSettings.js';
import { COMIC } from '../config.js';
import { isClassicMode } from '../ui/comic/ComicBook.js';
import { burst, captionBox, comicText, captionButton } from '../ui/comic/comicDraw.js';

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  init(data) {
    this.level = data?.level || 1;
    this.finalScore = data?.finalScore || 0;
    this.cause = data?.cause || 'HEAD_ON';
  }

  create() {
    // High score persistence is shared by both flows.
    this._best = 0;
    try {
      const b = localStorage.getItem('rata_best');
      if (b !== null) this._best = parseInt(b, 10) || 0;
    } catch (e) { this._best = 0; }
    this._isNewBest = this.finalScore > this._best;
    if (this._isNewBest) {
      this._best = this.finalScore;
      try { localStorage.setItem('rata_best', String(this.finalScore)); } catch (e) { /* ignore */ }
    }
    if (isClassicMode()) this._createClassic();
    else this._createComic();
  }

  // ---------------- classic flow (?classic=1) ----------------

  _createClassic() {
    this.cameras.main.setBackgroundColor('#000000');
    this._goBackdrop = this.add.image(this.scale.width / 2, this.scale.height / 2, 'gameover').setAlpha(0.35).setTint(0x333333).setDepth(-1);
    this._goImg = this.add.image(this.scale.width / 2, this.scale.height / 2, 'gameover').setAlpha(0);
    const fitGo = () => {
      if (!this.textures.exists('gameover')) return;
      const src = this.textures.get('gameover').getSourceImage();
      if (!src) return;
      const sMin = Math.min(this.scale.width / src.width, this.scale.height / src.height);
      const sMax = Math.max(this.scale.width / src.width, this.scale.height / src.height);
      this._goBackdrop.setScale(sMax).setPosition(this.scale.width / 2, this.scale.height / 2);
      this._goImg.setScale(sMin);
      this._goImg.setPosition(this.scale.width / 2, this.scale.height / 2);
    };
    fitGo();
    this.tweens.add({ targets: this._goImg, alpha: 1, duration: 500 });

    const best = this._best;
    const isNewBest = this._isNewBest;
    const causeText = (this.cause === 'SECOND_SIDE_HIT' || this.cause === 'CAUGHT') ? 'Caught by the gang' : 'Head-on crash';

    const panelYBase = 0.62;
    this._goScoreTxt = this.add.text(this.scale.width / 2, this.scale.height * panelYBase, `Score: ${this.finalScore}`, {
      fontSize: '36px', color: '#ffffff', stroke: '#000000', strokeThickness: 5
    }).setOrigin(0.5);
    this._goBestTxt = this.add.text(this.scale.width / 2, this.scale.height * panelYBase + 50, `Best: ${best}`, {
      fontSize: '30px', color: '#ffffff', stroke: '#000000', strokeThickness: 4
    }).setOrigin(0.5);
    this._goNewBestTxt = isNewBest ? this.add.text(this.scale.width / 2, this.scale.height * panelYBase + 95, 'NEW BEST!', {
      fontSize: '28px', color: '#ffdd00', stroke: '#000000', strokeThickness: 4
    }).setOrigin(0.5) : null;
    this._goCauseTxt = this.add.text(this.scale.width / 2, this.scale.height * panelYBase + 140, causeText, {
      fontSize: '20px', color: '#cccccc', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5);

    const canClick = { v: false };
    this._goCanClick = canClick;
    this.time.delayedCall(600, () => { canClick.v = true; });

    this._goBtns = [];
    const makeBtn = (label, yOff, cb) => {
      const btn = this.add.rectangle(this.scale.width / 2, this.scale.height * panelYBase + yOff, Math.min(280, this.scale.width * 0.7), 64, 0x222222, 0.85).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
      const txt = this.add.text(this.scale.width / 2, this.scale.height * panelYBase + yOff, label, { fontSize: '28px', color: '#ffffff' }).setOrigin(0.5);
      btn.on('pointerover', () => btn.setFillStyle(0x444444, 0.9));
      btn.on('pointerout', () => btn.setFillStyle(0x222222, 0.85));
      btn.on('pointerdown', () => { if (!canClick.v) return; cb(); });
      this._goBtns.push({ btn, txt, yOff });
    };
    makeBtn('Retry', 230, () => this.scene.start('LevelIntroScene', { level: this.level }));
    makeBtn('Menu', 310, () => this.scene.start('MainMenuScene'));

    this._layoutGoUI = () => {
      const w = this.scale.width, h = this.scale.height;
      fitGo();
      const py = h * panelYBase;
      if (this._goScoreTxt) { this._goScoreTxt.setPosition(w / 2, py); }
      if (this._goBestTxt) { this._goBestTxt.setPosition(w / 2, py + 50); }
      if (this._goNewBestTxt) { this._goNewBestTxt.setPosition(w / 2, py + 95); }
      if (this._goCauseTxt) { this._goCauseTxt.setPosition(w / 2, py + 140); }
      this._goBtns.forEach(({ btn, txt, yOff }) => {
        const y = py + yOff;
        btn.setPosition(w / 2, y);
        btn.setSize(Math.min(280, w * 0.7), 64);
        txt.setPosition(w / 2, y);
      });
    };
    this.scale.on('resize', this._layoutGoUI, this);
    this.events.once('shutdown', () => this.scale.off('resize', this._layoutGoUI, this));

    this.input.keyboard.on('keydown-R', () => { if (this._goCanClick?.v) this.scene.start('LevelIntroScene', { level: this.level }); });
    this.input.keyboard.on('keydown-ENTER', () => { if (this._goCanClick?.v) this.scene.start('LevelIntroScene', { level: this.level }); });
    this.input.keyboard.on('keydown-M', () => { toggleMusicAndSfx(); const s = loadSettings(); if (this.sound) this.sound.mute = !(s.music && s.sfx); });
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
    this.input.keyboard.on('keydown-ESC', () => { if (this._goCanClick?.v) this.scene.start('MainMenuScene'); });
  }

  // ---------------- comic flow (Step 22) ----------------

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
    this._book = this._comic.book;
    if (!this._book) return;
    this._buildComicGameOver();

    this._goCanClick = { v: false };
    this.time.delayedCall(600, () => { this._goCanClick.v = true; });

    this.input.keyboard.on('keydown-R', () => { if (this._goCanClick?.v) this._comicRetry(); });
    this.input.keyboard.on('keydown-ENTER', () => { if (this._goCanClick?.v) this._comicRetry(); });
    this.input.keyboard.on('keydown-ESC', () => { if (this._goCanClick?.v) this._comicMenu(); });
    this.input.keyboard.on('keydown-M', () => { toggleMusicAndSfx(); const s = loadSettings(); if (this.sound) this.sound.mute = !(s.music && s.sfx); });
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });

    // CRASH! burst over the game, then the camera pulls back to the game over panel.
    this._playCrashBurst();
    this._book.exitGameplay('gameover').then(() => {
      this._book.uiState.gameOverShown = true;
    });
  }

  _buildComicGameOver() {
    const comic = this._comic;
    const book = this._book;
    const P = book.getPanel('gameover');
    const c = comic.add.container(P.x + P.w / 2, P.y + P.h / 2).setDepth(10);
    book.attach('gameover', c);
    this._comicPanelIds = ['gameover'];
    this.events.once('shutdown', () => this._destroyComicGameOver());

    comicText(comic, c, 0, -P.h * 0.42, 'GAME OVER', Math.round(P.h * 0.11), { color: '#e63946' });
    if (this.textures.exists('gameover')) {
      const src = this.textures.get('gameover').getSourceImage();
      if (src && src.width && src.height) {
        const img = comic.add.image(0, -P.h * 0.1, 'gameover');
        img.setScale(Math.min((P.w * 0.6) / src.width, (P.h * 0.32) / src.height));
        c.add(img);
      }
    }
    const scoreLine = `SCORE ${this.finalScore}  ·  BEST ${this._best}${this._isNewBest ? '  ·  NEW!' : ''}`;
    captionBox(comic, c, -P.w * 0.4, P.h * 0.14, P.w * 0.8, 38, scoreLine, { fontSize: 16 });
    const causeText = (this.cause === 'SECOND_SIDE_HIT' || this.cause === 'CAUGHT') ? 'Caught by the gang' : 'Head-on crash';
    this._goCauseTxt = comicText(comic, c, 0, P.h * 0.28, causeText, 16, { fontFamily: COMIC.fontCaption });

    captionButton(comic, c, -P.w * 0.18, P.h * 0.38, 150, 34, 'RETRY', () => this._comicRetry(), { fontSize: 18 });
    captionButton(comic, c, P.w * 0.18, P.h * 0.38, 150, 34, 'MENU', () => this._comicMenu(), { fontSize: 18 });
  }

  _playCrashBurst() {
    const w = this.scale.width, h = this.scale.height;
    const c = this.add.container(w / 2, h / 2).setDepth(100);
    const r = Math.min(w, h) * 0.3;
    burst(this, c, 0, 0, r, r * 0.55, 12, 'CRASH!', {
      fill: COMIC.accentYellow, fontSize: Math.round(r * 0.48), border: Math.max(5, r * 0.06)
    });
    c.setScale(0.2).setAlpha(0).setAngle(-8);
    this.cameras.main.shake(260, 0.012);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, angle: 0, duration: 380, ease: 'Back.easeOut' });
    this.time.delayedCall(1300, () => {
      if (!c.scene) return;
      this.tweens.add({ targets: c, alpha: 0, duration: 350, onComplete: () => c.destroy() });
    });
  }

  _comicRetry() {
    this.scene.start('LevelIntroScene', { level: this.level });
  }

  _comicMenu() {
    this.scene.start('MainMenuScene');
  }

  _destroyComicGameOver() {
    if (this._book) (this._comicPanelIds || []).forEach((id) => this._book.detach(id));
    this._comicPanelIds = [];
  }
}
