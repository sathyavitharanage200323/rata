import { AUDIO_KEYS } from '../config.js';
import { probeAudioAssets } from '../audioAssets.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const width = this.scale.width;
    const height = this.scale.height;

    const barWidth = Math.min(420, width - 40);
    const barHeight = 18;
    const barX = (width - barWidth) / 2;
    const barY = height / 2 + 8;

    const progressBox = this.add.graphics();
    const progressBar = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.9);
    progressBox.fillRect(barX - 3, barY - 3, barWidth + 6, barHeight + 6);

    const percentText = this.add.text(width / 2, barY - 22, '0%', {
      fontSize: '20px',
      color: '#ffffff'
    }).setOrigin(0.5, 0.5);

    this.load.on('progress', (value) => {
      const pct = Math.round(value * 100);
      percentText.setText(`${pct}%`);
      progressBar.clear();
      progressBar.fillStyle(0x4caf50, 1);
      progressBar.fillRect(barX, barY, barWidth * value, barHeight);
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      percentText.destroy();
    });

    this.load.image('sence1', 'assets/sence 1.png');
    this.load.image('sence2', 'assets/sence 2.png');
    this.load.image('sence3', 'assets/sence 3.png');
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
      .finally(() => this.scene.start('StoryScene'));
  }
}
