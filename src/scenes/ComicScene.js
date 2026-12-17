// ComicScene - persistent host of the comic book world (Step 22).
// It stays alive for the whole game; every comic screen builds its containers
// inside this scene so they follow the book camera.

import Phaser from 'phaser';
import { ComicBook } from '../ui/comic/ComicBook.js';

export default class ComicScene extends Phaser.Scene {
  constructor() {
    super('ComicScene');
    this.book = null;
  }

  create() {
    this.book = new ComicBook(this);
    this.book.build();
    this.registry.set('comic', this.book);
    // test hook used by scripts/smoke.mjs
    window.__comic = this.book;

    this.scale.on('resize', this._onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this._onResize, this);
      if (this.book) {
        this.book.destroy();
        this.book = null;
      }
      this.registry.remove('comic');
      try { delete window.__comic; } catch (e) { window.__comic = undefined; }
    });
  }

  _onResize() {
    if (this.book) this.book.onResize();
  }

  update(time, delta) {
    if (this.book) this.book.update(time, delta);
  }
}
