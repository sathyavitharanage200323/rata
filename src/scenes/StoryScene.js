import { uiIconKey } from '../uiIcons.js';

export default class StoryScene extends Phaser.Scene {
  constructor() {
    super('StoryScene');
    this._skipping = false;
  }

  preload() {
    // all assets are loaded in LoadingScene now
  }

  create() {
    this.cameras.main.setBackgroundColor('#000000');
    const keys = ['sence1', 'sence2', 'sence3'];
    this._storyKeys = keys;
    this._storyIndex = 0;
    this._storyBackdrop = this.add.image(this.scale.width / 2, this.scale.height / 2, keys[0]).setAlpha(0.35).setTint(0x333333).setDepth(-1);
    this._storyImage = this.add.image(this.scale.width / 2, this.scale.height / 2, keys[0]).setAlpha(0);
    this._fitBackdrop(keys[0]);
    this._fitImage(this._storyImage, keys[0]);

    // skip button using ui_skip if available, else text
    const skipKey = uiIconKey('skip');
    if (this.textures.exists(skipKey)) {
      this._skipBtn = this.add.image(this.scale.width - 40, 36, skipKey).setOrigin(1, 0).setDepth(10);
      const src = this.textures.get(skipKey).getSourceImage();
      if (src && src.width && src.height) this._skipBtn.setScale(Math.min(1, 56 / src.height));
      this._skipBtn.setInteractive({ useHandCursor: true });
      this._skipBtn.on('pointerdown', () => this._skipToLevel());
    } else {
      this._skipText = this.add.text(this.scale.width - 20, 20, 'SKIP', { fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 }).setOrigin(1, 0).setAlpha(0.8);
      this._skipText.setInteractive({ useHandCursor: true });
      this._skipText.on('pointerdown', () => this._skipToLevel());
    }

    this.input.keyboard?.on('keydown-SPACE', () => this._skipToLevel());
    this.input.keyboard?.on('keydown-ENTER', () => this._skipToLevel());

    this.scale.on('resize', this._onResizeStory, this);
    this.events.once('shutdown', () => this.scale.off('resize', this._onResizeStory, this));

    this._playSequence(keys);
  }

  _skipToLevel() {
    if (this._skipping) return;
    this._skipping = true;
    this.tweens.killTweensOf(this._storyImage);
    this.time.removeAllEvents();
    this._storyImage.setAlpha(0);
    this.scene.start('LevelIntroScene', { level: 1 });
  }

  _onResizeStory(gameSize) {
    const w = gameSize?.width ?? this.scale.width;
    const h = gameSize?.height ?? this.scale.height;
    if (this._storyImage && this._storyKeys && this._storyKeys[this._storyIndex]) {
      this._storyImage.setPosition(w / 2, h / 2);
      this._fitImage(this._storyImage, this._storyKeys[this._storyIndex]);
      this._fitBackdrop(this._storyKeys[this._storyIndex]);
    }
    if (this._skipText) this._skipText.setPosition(w - 20, 20);
    if (this._skipBtn) this._skipBtn.setPosition(w - 40, 36);
  }

  _fitImage(img, key) {
    if (!this.textures.exists(key)) return;
    const src = this.textures.get(key).getSourceImage();
    if (!src) return;
    const scale = Math.min(this.scale.width / src.width, this.scale.height / src.height);
    img.setScale(scale);
  }

  _fitBackdrop(key) {
    if (!this._storyBackdrop || !this.textures.exists(key)) return;
    const src = this.textures.get(key).getSourceImage();
    if (!src) return;
    const s = Math.max(this.scale.width / src.width, this.scale.height / src.height);
    this._storyBackdrop.setTexture(key).setScale(s).setPosition(this.scale.width / 2, this.scale.height / 2);
  }

  _playSequence(keys) {
    if (this._storyIndex >= keys.length) { this._goNext(); return; }
    const key = keys[this._storyIndex];
    this._storyImage.setTexture(key);
    this._fitImage(this._storyImage, key);
    this._fitBackdrop(key);
    this._skipping = false;
    this.tweens.add({ targets: this._storyImage, alpha: 1, duration: 600, onComplete: () => {
      this.time.delayedCall(3000, () => {
        this.tweens.add({ targets: this._storyImage, alpha: 0, duration: 600, onComplete: () => { this._storyIndex++; this._playSequence(keys); } });
      });
    } });
  }

  _goNext() {
    this.scene.start('LevelIntroScene', { level: 1 });
  }
}
