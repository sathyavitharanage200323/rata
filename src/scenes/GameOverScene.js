import { loadSettings, toggleMusicAndSfx } from '../uiSettings.js';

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
}
