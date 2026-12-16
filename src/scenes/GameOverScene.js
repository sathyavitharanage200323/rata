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
    const img = this.add.image(this.scale.width / 2, this.scale.height / 2, 'gameover').setAlpha(0);
    if (this.textures.exists('gameover')) {
      const src = this.textures.get('gameover').getSourceImage();
      if (src) {
        const s = Math.min(this.scale.width / src.width, this.scale.height / src.height);
        img.setScale(s);
      }
    }
    this.tweens.add({ targets: img, alpha: 1, duration: 500 });

    let best = 0;
    try {
      const b = localStorage.getItem('rata_best');
      if (b !== null) best = parseInt(b, 10) || 0;
    } catch (e) {
      best = 0;
    }
    let isNewBest = false;
    if (this.finalScore > best) {
      isNewBest = true;
      try { localStorage.setItem('rata_best', String(this.finalScore)); } catch (e) { /* ignore */ }
      best = this.finalScore;
    }

    const causeText = this.cause === 'SECOND_SIDE_HIT' ? 'Caught by the gang' : 'Head-on crash';
    const panelY = this.scale.height * 0.62;
    this.add.text(this.scale.width / 2, panelY, `Score: ${this.finalScore}`, {
      fontSize: '36px', color: '#ffffff', stroke: '#000000', strokeThickness: 5
    }).setOrigin(0.5);
    this.add.text(this.scale.width / 2, panelY + 50, `Best: ${best}`, {
      fontSize: '30px', color: '#ffffff', stroke: '#000000', strokeThickness: 4
    }).setOrigin(0.5);
    if (isNewBest) {
      this.add.text(this.scale.width / 2, panelY + 95, 'NEW BEST!', {
        fontSize: '28px', color: '#ffdd00', stroke: '#000000', strokeThickness: 4
      }).setOrigin(0.5);
    }
    this.add.text(this.scale.width / 2, panelY + 140, causeText, {
      fontSize: '20px', color: '#cccccc', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5);

    const canClick = { v: false };
    this.time.delayedCall(600, () => { canClick.v = true; });

    const makeBtn = (label, y, cb) => {
      const btn = this.add.rectangle(this.scale.width / 2, y, 280, 64, 0x222222, 0.85).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
      const txt = this.add.text(this.scale.width / 2, y, label, { fontSize: '28px', color: '#ffffff' }).setOrigin(0.5);
      btn.on('pointerover', () => btn.setFillStyle(0x444444, 0.9));
      btn.on('pointerout', () => btn.setFillStyle(0x222222, 0.85));
      btn.on('pointerdown', () => {
        if (!canClick.v) return;
        cb();
      });
      return { btn, txt };
    };

    makeBtn('Retry', panelY + 230, () => {
      this.scene.start('LevelIntroScene', { level: this.level });
    });
    makeBtn('Menu', panelY + 310, () => {
      this.scene.start('LevelIntroScene', { level: 1 });
    });

    this.input.keyboard.on('keydown-R', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: this.level }); });
    this.input.keyboard.on('keydown-ENTER', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: this.level }); });
    this.input.keyboard.on('keydown-M', () => { try { const m = localStorage.getItem('rata_muted') === '1'; localStorage.setItem('rata_muted', m ? '0' : '1'); } catch(e) {} });
    this.input.keyboard.on('keydown-ESC', () => { if (canClick.v) this.scene.start('LevelIntroScene', { level: 1 }); });
  }
}

