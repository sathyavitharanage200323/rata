export default class EndingScene extends Phaser.Scene {
  constructor() {
    super('EndingScene');
  }

  init(data) {
    this.finalScore = data?.finalScore || 0;
  }

  create() {
    this.cameras.main.setBackgroundColor('#000000');
    const img = this.add.image(this.scale.width / 2, this.scale.height / 2, 'end').setAlpha(0);
    if (this.textures.exists('end')) {
      const src = this.textures.get('end').getSourceImage();
      if (src) {
        const s = Math.min(this.scale.width / src.width, this.scale.height / src.height);
        img.setScale(s);
      }
    }
    this.tweens.add({ targets: img, alpha: 1, duration: 1500 });
    this.tweens.add({ targets: img, scale: img.scale * 1.05, duration: 8000, ease: 'Linear' });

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

    const title = this.add.text(this.scale.width / 2, this.scale.height * 0.18, 'THE END', {
      fontSize: '56px', color: '#ffffff', stroke: '#000000', strokeThickness: 8
    }).setOrigin(0.5).setAlpha(0);

    const scoreTxt = this.add.text(this.scale.width / 2, this.scale.height * 0.78, `Final Score: ${this.finalScore}\nBest: ${best}`, {
      fontSize: '28px', color: '#ffffff', stroke: '#000000', strokeThickness: 5, align: 'center'
    }).setOrigin(0.5).setAlpha(0);

    const newBestTxt = this.add.text(this.scale.width / 2, this.scale.height * 0.86, isNewBest ? 'NEW BEST!' : '', {
      fontSize: '30px', color: '#ffdd00', stroke: '#000000', strokeThickness: 5
    }).setOrigin(0.5).setAlpha(0);

    this.time.delayedCall(2500, () => {
      this.tweens.add({ targets: [title, scoreTxt, newBestTxt], alpha: 1, duration: 600 });
    });

    const btns = [];
    const canClick = { v: false };
    const showBtns = () => {
      const y1 = this.scale.height * 0.92 - 80;
      const y2 = this.scale.height * 0.92;
      const makeBtn = (label, y, cb) => {
        const btn = this.add.rectangle(this.scale.width / 2, y, 300, 64, 0x222222, 0.9).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true }).setAlpha(0);
        const txt = this.add.text(this.scale.width / 2, y, label, { fontSize: '26px', color: '#ffffff' }).setOrigin(0.5).setAlpha(0);
        btn.on('pointerover', () => btn.setFillStyle(0x444444, 0.95));
        btn.on('pointerout', () => btn.setFillStyle(0x222222, 0.9));
        btn.on('pointerdown', () => { if (canClick.v) cb(); });
        this.tweens.add({ targets: [btn, txt], alpha: 1, duration: 400 });
        btns.push(btn, txt);
      };
      makeBtn('Play Again', y1, () => this.scene.start('LevelIntroScene', { level: 1 }));
      makeBtn('Menu', y2, () => this.scene.start('LevelIntroScene', { level: 1 }));
      this.time.delayedCall(600, () => { canClick.v = true; });
    };

    this.time.delayedCall(3500, showBtns);

    // skip to end state on tap before buttons
    const skipToEnd = () => {
      if (canClick.v) return; // buttons already interactive
      this.tweens.killTweensOf(img);
      img.setAlpha(1);
      this.tweens.add({ targets: img, scale: img.scale * 1.05, duration: 1000 });
      title.setAlpha(1); scoreTxt.setAlpha(1); newBestTxt.setAlpha(1);
      if (btns.length === 0) showBtns();
    };
    this.input.once('pointerdown', skipToEnd);
    this.input.keyboard.once('keydown-SPACE', skipToEnd);
    this.input.keyboard.once('keydown-ENTER', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
    this.input.keyboard.on('keydown-R', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
    this.input.keyboard.on('keydown-M', () => { try { const m = localStorage.getItem('rata_muted') === '1'; localStorage.setItem('rata_muted', m ? '0' : '1'); } catch(e) {} });
    this.input.keyboard.on('keydown-ESC', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
  }
}

