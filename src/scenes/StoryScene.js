import { uiIconKey } from '../uiIcons.js';
import { COMIC } from '../config.js';
import { isClassicMode } from '../ui/comic/ComicBook.js';
import { speechBubble, captionBox, comicText, captionButton } from '../ui/comic/comicDraw.js';
import { playUIClick } from '../uiSettings.js';

export default class StoryScene extends Phaser.Scene {
  constructor() {
    super('StoryScene');
    this._skipping = false;
  }

  preload() {
    // all assets are loaded in LoadingScene now
  }

  create() {
    if (isClassicMode()) this._createClassic();
    else this._createComic();
  }

  // ---------------- classic flow (?classic=1) ----------------

  _createClassic() {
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

  // ---------------- comic story panels (Step 22) ----------------

  _createComic() {
    this._comicIndex = 0;
    this._advancing = false;
    this._entering = false;
    const comic = /** @type {any} */ (this.scene.get('ComicScene'));
    if (comic.book) {
      this._comicReady();
    } else {
      comic.events.once('create', () => this._comicReady());
      // ScenePlugin#launch exists at runtime but is missing from phaser.d.ts 3.90
      /** @type {any} */ (this.scene).launch('ComicScene');
    }
  }

  _comicReady() {
    const comic = /** @type {any} */ (this._comic || this.scene.get('ComicScene'));
    this._comic = comic;
    this._book = comic.book;
    if (!this._book) return;
    if (!this._comicBuilt) {
      this._comicBuilt = true;
      this._buildComicStory();
      this.events.once('shutdown', () => this._destroyComicStory());
    }
    if (this._book.currentId === 'story1') this._book.popIn('story1');
    else this._book.goTo('story1');

    this.input.keyboard?.on('keydown-SPACE', () => this._comicAdvance());
    this.input.keyboard?.on('keydown-ENTER', () => this._comicAdvance());
    this.input.once('pointerdown', () => this._unlockAudio());
  }

  _unlockAudio() {
    try {
      if (!this.cache.audio.exists('music_main')) return;
      if (this.sound.get('music_main')) return;
      this.sound.play('music_main', { loop: true, volume: 0.35 });
    } catch (e) {}
  }

  _buildComicStory() {
    const comic = /** @type {any} */ (this._comic);
    const book = this._book;
    /** @type {string[]} */ this._comicPanelIds = [];
    const defs = [
      { id: 'story1', key: 'sence1', caption: 'The city roars. The tuk-tuk weaves through it all.', bubble: 'Hold on tight!', bx: -0.18, tailX: 0.7 },
      { id: 'story2', key: 'sence2', caption: 'But the road has teeth. And the gang has eyes.', bubble: "Who's following us?!", bx: 0.08, tailX: 0.25 },
      { id: 'story3', key: 'sence3', caption: 'No shortcuts. No mercy. Just the gap between you and the gang.', bubble: 'Here we go!', bx: -0.12, tailX: 0.8 }
    ];
    defs.forEach((def, i) => {
      const P = book.getPanel(def.id);
      const c = comic.add.container(P.x + P.w / 2, P.y + P.h / 2).setDepth(10);
      book.attach(def.id, c);
      this._comicPanelIds.push(def.id);

      // illustration
      if (this.textures.exists(def.key)) {
        const src = this.textures.get(def.key).getSourceImage();
        if (src && src.width && src.height) {
          const img = comic.add.image(0, -P.h * 0.05, def.key);
          img.setScale(Math.min((P.w * 0.9) / src.width, (P.h * 0.66) / src.height));
          c.add(img);
        }
      }

      // panel counter + skip
      comicText(comic, c, -P.w * 0.42, -P.h * 0.4, `${i + 1} / ${defs.length}`, 15, { ox: 0, oy: 0.5 });
      captionButton(comic, c, P.w * 0.34, -P.h * 0.4, 90, 28, 'SKIP', () => { playUIClick(this); this._comicSkip(); }, { fontSize: 16 });

      // speech bubble with a tail
      const bw = P.w * 0.52;
      const bubble = speechBubble(comic, c, P.w * def.bx - bw / 2, -P.h * 0.34, bw, 46, def.bubble, {
        fontSize: 15, tailX: P.w * def.bx - bw / 2 + bw * def.tailX, tailLen: 26, border: 4
      });

      // narration caption
      captionBox(comic, c, -P.w * 0.44, P.h * 0.24, P.w * 0.88, 62, def.caption, { fontSize: 15 });

      // tap anywhere on the panel to advance (added before SKIP so SKIP stays on top)
      const hit = comic.add.rectangle(0, 0, P.w * 0.96, P.h * 0.96, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this._comicAdvance());
      c.addAt(hit, 0);
      if (bubble && bubble.text) bubble.text.setDepth(1);
    });
  }

  _destroyComicStory() {
    if (this._book) (this._comicPanelIds || []).forEach((id) => this._book.detach(id));
    this._comicPanelIds = [];
    this._comicBuilt = false;
  }

  async _comicTravel(panelId) {
    if (!this._book) return;
    const from = this._book.getPanel(this._book.currentId || 'story1');
    const to = this._book.getPanel(panelId);
    if (!to) return;
    if (from && Math.floor(from.x / COMIC.pageW) !== Math.floor(to.x / COMIC.pageW)) {
      await this._book.flipPage(to.x > from.x ? 1 : -1);
    }
    await this._book.goTo(panelId);
  }

  async _comicAdvance() {
    if (!this._book || this._advancing || this._entering) return;
    if (this._comicIndex >= 2) {
      this._comicEnterGameplay();
      return;
    }
    this._advancing = true;
    this._comicIndex++;
    try {
      await this._comicTravel('story' + (this._comicIndex + 1));
    } finally {
      this._advancing = false;
    }
  }

  _comicSkip() {
    if (this._entering) return Promise.resolve();
    this._comicIndex = 2;
    return this._comicEnterGameplay();
  }

  async _comicEnterGameplay() {
    if (this._entering || !this._book) return;
    this._entering = true;
    try {
      const from = this._book.getPanel(this._book.currentId || 'story3');
      const to = this._book.getPanel('gameplay');
      if (from && to && Math.floor(from.x / COMIC.pageW) !== Math.floor(to.x / COMIC.pageW)) {
        await this._book.flipPage(1);
      }
      await this._book.enterGameplay('GameScene', { level: 1 });
    } catch (e) {
      this._entering = false;
      return;
    }
    if (this.sys.isActive()) this.scene.stop();
  }
}
