import { AUDIO_KEYS } from "../config.js";
import { probeAudioAssets, setupAudioPlaceholders } from "../audioAssets.js";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
    // BootScene only loads the loading image; the icon set and the rest of
    // the assets are loaded by the scenes that use them.
    this.load.image("loading", "assets/loading.png");
  }

  create() {
    // Probe audio assets: only hand Phaser the ones that are really audio.
    probeAudioAssets(AUDIO_KEYS)
      .then(({ valid, invalid }) => {
        // Set up placeholder sounds for any invalid keys, with updated warning.
        setupAudioPlaceholders(this, { valid, invalid });
      })
      .catch(() => {
        this.registry.set("audioAssets", {});
      })
      .finally(() => this.scene.start("LoadingScene"));
  }
}
