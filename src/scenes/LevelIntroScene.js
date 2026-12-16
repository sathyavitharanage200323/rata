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
    const img = this.add.image(this.scale.width / 2, this.scale.height / 2, key).setAlpha(0);
    if (this.textures.exists(key)) {
      const src = this.textures.get(key).getSourceImage();
      if (src) {
        const s = Math.min(this.scale.width / src.width, this.scale.height / src.height);
        img.setScale(s);
      }
    }
    this.add.text(this.scale.width / 2, this.scale.height - 60, 'Tap / Space to start', {
      fontSize: '22px', color: '#ffffff', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setAlpha(0.8);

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
      targets: img,
      alpha: 1,
      duration: 500,
      onComplete: () => {
        this.time.delayedCall(2000, go);
      }
    });

    this.input.once('pointerdown', go);
    this.input.keyboard.once('keydown-SPACE', go);
    this.input.keyboard.once('keydown-ENTER', go);
  }
}
