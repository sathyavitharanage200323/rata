import { uiIconKey } from '../uiIcons.js';

export default class LevelIntroScene extends Phaser.Scene {
  constructor() {
    super('LevelIntroScene');
  }

  init(data) {
    this.level = data?.level || 1;
  }

  create() {
    this.cameras.main.setBackgroundColor('#000000');
    const key = `level${this.level}`;
    this._introKey = key;
    this._introBackdrop = this.add.image(this.scale.width / 2, this.scale.height / 2, key).setAlpha(0.35).setTint(0x333333).setDepth(-1);
    this._introImg = this.add.image(this.scale.width / 2, this.scale.height / 2, key).setAlpha(0);
    const fit = () => {
      if (!this.textures.exists(this._introKey)) return;
      const src = this.textures.get(this._introKey).getSourceImage();
      if (!src) return;
      const sMin = Math.min(this.scale.width / src.width, this.scale.height / src.height);
      const sMax = Math.max(this.scale.width / src.width, this.scale.height / src.height);
      this._introBackdrop.setScale(sMax).setPosition(this.scale.width / 2, this.scale.height / 2);
      this._introImg.setScale(sMin);
      this._introImg.setPosition(this.scale.width / 2, this.scale.height / 2);
    };
    fit();
    this._introHint = this.add.text(this.scale.width / 2, this.scale.height - 60, 'Tap / Space to start', {
      fontSize: '22px', color: '#ffffff', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setAlpha(0.8);

    // skip button (optional)
    const skipKey = uiIconKey('skip');
    if (this.textures.exists(skipKey)) {
      const skip = this.add.image(this.scale.width - 28, 28, skipKey).setOrigin(1, 0).setDepth(10);
      const src = this.textures.get(skipKey).getSourceImage();
      if (src && src.width && src.height) skip.setScale(Math.min(1, 44 / src.height));
      skip.setInteractive({ useHandCursor: true });
      skip.on('pointerdown', go);
      this._introSkip = skip;
    }

    this.scale.on('resize', () => { fit(); if (this._introHint) this._introHint.setPosition(this.scale.width / 2, this.scale.height - 60); if (this._introSkip) this._introSkip.setPosition(this.scale.width - 28, 28); }, this);
    this.events.once('shutdown', () => this.scale.off('resize'));

    let canSkip = false;
    this.time.delayedCall(600, () => { canSkip = true; });

    const go = () => {
      if (!canSkip) return;
      canSkip = false;
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('GameScene', { level: this.level });
      });
    };

    this.tweens.add({
      targets: this._introImg,
      alpha: 1,
      duration: 500,
      onComplete: () => {
        this.time.delayedCall(2000, go);
      }
    });

    this.input.once('pointerdown', go);
    this.input.keyboard.once('keydown-SPACE', go);
    this.input.keyboard.once('keydown-ENTER', go);
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
  }
}
