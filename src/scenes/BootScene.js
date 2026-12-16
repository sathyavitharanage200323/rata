import { AUDIO_KEYS } from '../config.js';
import { probeAudioAssets } from '../audioAssets.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // BootScene only loads the loading image; the icon set and the rest of
    // the assets are loaded by the scenes that use them.
    this.load.image('loading', 'assets/loading.png');
  }

  create() {
    // Only queue audio files that really exist and really are audio: missing files answered by
    // the dev server's SPA fallback (index.html) make Phaser log decode errors for every key.
    probeAudioAssets(AUDIO_KEYS)
      .then(({ valid, invalid }) => {
        this.registry.set('audioAssets', valid);
        invalid.forEach((key) => {
          console.warn(`[audio] ${key}: no valid .mp3/.ogg/.wav found - using placeholder (silent)`);
        });
      })
      .catch(() => { this.registry.set('audioAssets', {}); })
      .finally(() => this.scene.start('LoadingScene'));
  }
}
