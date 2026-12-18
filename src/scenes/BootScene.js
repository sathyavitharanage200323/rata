import { loadComicFonts } from "../ui/comic/comicDraw.js";
import { assetUrl } from "../utils/assetUrl.js";

// PreBoot: only the tiny assets the loading screen itself needs
// (loading.png + the display font). Everything else is loaded by LoadingScene
// in weighted stages.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
    this.load.image("loading", assetUrl("assets/loading.png"));
  }

  create() {
    loadComicFonts(1500, ['bold 40px "Bangers"']).finally(() => this.scene.start("LoadingScene"));
  }
}
