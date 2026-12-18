import { AUDIO_KEYS, AUDIO_AVAILABLE } from "../config.js";
import { setupAudioPlaceholders } from "../audioAssets.js";
import { loadComicFonts } from "../ui/comic/comicDraw.js";
import { assetUrl } from "../utils/assetUrl.js";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
    // BootScene only loads the loading image; the icon set and the rest of
    // the assets are loaded by the scenes that use them.
    this.load.image("loading", assetUrl("assets/loading.png"));
  }

  create() {
    // Audio: only hand Phaser the files listed in AUDIO_AVAILABLE (config).
    // Missing keys are never requested - they keep their generated placeholder.
    const valid = {};
    AUDIO_KEYS.forEach((k) => {
      if (AUDIO_AVAILABLE[k]) valid[k] = assetUrl('assets/audio/' + AUDIO_AVAILABLE[k]);
    });
    const invalid = AUDIO_KEYS.filter((k) => !valid[k]);
    setupAudioPlaceholders(this, { valid, invalid });

    // Load the comic display font + Sinhala font before any title text is created.
    loadComicFonts().finally(() => this.scene.start("LoadingScene"));
  }
}
