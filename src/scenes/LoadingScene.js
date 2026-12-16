import Phaser from "phaser";
import { AUDIO_KEYS } from "../config.js";
import { queueUIIcons, setupUIIconFallback } from "../uiIcons.js";

function makeRoundedRectPath(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.arcTo(x + w - r, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r);
  g.arcTo(x + w, y + h - r, x + w - r, y + h, r);
  g.lineTo(x + r, y + h);
  g.arcTo(x + r, y + h, x, y + h - r, r);
  g.lineTo(x, y + r);
  g.arcTo(x, y + r, x + r, y, r);
  g.closePath();
}

export default class LoadingScene extends Phaser.Scene {
  constructor() {
    super("LoadingScene");
    this._done = false;
    this._minEndTime = 0;
    this._progressTarget = 0;
    this._progress = 0;
    this._bg = null;
    this._dark = null;
    this._frameG = null;
    this._shadowG = null;
    this._barBgG = null;
    this._barFillG = null;
    this._shimmerG = null;
    this._pctText = null;
    this._tuktuk = null;
    this._tuktukTexKey = null;
    this._blurTexKey = null;
    this._tipText = null;
    this._tipIndex = 0;
    this._tipTimer = null;
  }

  preload() {
    setupUIIconFallback(this);
    // Load sence/story images
    this.load.image("sence1", "assets/sence 1.png");
    this.load.image("sence2", "assets/sence 2.png");
    this.load.image("sence3", "assets/sence 3.png");
    // Load level/backdrop images
    this.load.image("level1", "assets/level 1.png");
    this.load.image("level2", "assets/level 2.png");
    this.load.image("level3", "assets/level 3.png");
    this.load.image("level4", "assets/level 4.png");
    this.load.image("level5", "assets/level 5.png");
    this.load.image("gameover", "assets/game over.png");
    this.load.image("end", "assets/end.png");
    // Game assets
    this.load.image("hero", "assets/traffic_chase_sprite_pack/vehicles/hero_tuk_tuk_with_couple.png");
    this.load.image("wheel1", "assets/tuktuk_separate_sprites/animation/wheel_frame_1.png");
    this.load.image("wheel2", "assets/tuktuk_separate_sprites/animation/wheel_frame_2.png");
    this.load.image("wheel3", "assets/tuktuk_separate_sprites/animation/wheel_frame_3.png");
    this.load.image("wheel4", "assets/tuktuk_separate_sprites/animation/wheel_frame_4.png");
    this.load.image("shadow", "assets/tuktuk_separate_sprites/vehicle/ground_shadow.png");
    this.load.image("bus_kandy", "assets/traffic_chase_sprite_pack/vehicles/bus_kandy.png");
    this.load.image("bus_colombo", "assets/traffic_chase_sprite_pack/vehicles/bus_colombo.png");
    this.load.image("yellow_tuk_tuk", "assets/traffic_chase_sprite_pack/vehicles/yellow_tuk_tuk.png");
    this.load.image("white_car", "assets/traffic_chase_sprite_pack/vehicles/white_car_left.png");
    this.load.image("silver_car", "assets/traffic_chase_sprite_pack/vehicles/silver_car_right.png");
    this.load.image("grey_car", "assets/traffic_chase_sprite_pack/vehicles/grey_car_ahead.png");
    this.load.image("dark_car", "assets/sri_lanka_traffic_game_assets/vehicles/car_dark_left.png");
    this.load.image("motorcycle", "assets/sri_lanka_traffic_game_assets/vehicles/motorcycle_with_rider.png");
    this.load.image("pickup_gang", "assets/traffic_chase_sprite_pack/vehicles/dark_pickup_with_gang.png");
    this.load.image("gang_left", "assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_left.png");
    this.load.image("gang_center", "assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_center.png");
    this.load.image("gang_right", "assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_right.png");
    this.load.image("flag_tree", "assets/traffic_chase_sprite_pack/environment/sri_lanka_flag_and_tree.png");
    this.load.image("market_stall", "assets/traffic_chase_sprite_pack/environment/market_stall.png");
    this.load.image("schoolchildren", "assets/traffic_chase_sprite_pack/environment/schoolchildren_sidewalk.png");
    this.load.image("flower_strip", "assets/traffic_chase_sprite_pack/environment/flower_roadside_strip.png");
    this.load.image("flag_awning", "assets/sri_lanka_traffic_game_assets/environment/sri_lanka_flag_and_awning.png");
    this.load.image("sidewalk", "assets/sri_lanka_traffic_game_assets/environment/left_sidewalk_and_pedestrians.png");
    this.load.image("bg_traffic", "assets/sri_lanka_traffic_game_assets/backgrounds/full_traffic_scene.png");
    this.load.image("bg_chase", "assets/traffic_chase_sprite_pack/background/full_traffic_chase_scene.png");
    // Audio: only the ones that passed the probe (from registry)
    const audioAssets = this.registry.get("audioAssets") || {};
    AUDIO_KEYS.forEach((k) => { if (audioAssets[k]) this.load.audio(k, audioAssets[k]); });
    // Queue UI icons used in menu/screens
    queueUIIcons(this, [
      "play", "continue", "high_score", "settings", "how_to_play", "garage",
      "pause", "resume", "restart", "home", "retry",
      "music_on", "music_off", "sound_on", "sound_off", "vibration", "language", "information", "help",
      "star_rating", "race_flag", "back", "skip", "next_mission", "speed_boost", "nitro_bar", "coin_counter"
    ]);
    this.load.start();
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;
    this._done = false;
    this._minEndTime = this.time.now + 1800;

    // blurred cover background: we create a small blurred canvas and make a regular texture key
    this._blurTexKey = this._createBlurredCoverTexture();
    // Use an <img> tag that loads the original loading.png, then reuse its natural size
    const imgEl = document.createElement("img");
    imgEl.src = "/assets/loading.png";
    const waitForImg = () => {
      if (imgEl.complete && imgEl.naturalWidth && imgEl.naturalHeight) {
        const bw = w, bh = h;
        // COVER: background scaled to cover
        this._bg = this.add.image(bw / 2, bh / 2, "loading");
        const src = this.textures.get("loading").getSourceImage();
        if (src) {
          const s = Math.max(bw / src.width, bh / src.height);
          this._bg.setScale(s).setOrigin(0, 0);
        }
        this._bg.setDepth(0);
        // darken 35%
        this._dark = this.add.rectangle(bw / 2, bh / 2, bw, bh, 0x000000, 0.35).setDepth(1);
      } else {
        this.time.addEvent({ delay: 100, repeat: 10, callback: waitForImg });
      }
    };
    waitForImg();

    if (this.textures.exists("loading")) {
      const src = this.textures.get("loading").getSourceImage();
      if (src) {
        const containScale = Math.min(w / src.width, h / src.height) * 0.8;
        const dispW = src.width * containScale;
        const dispH = src.height * containScale;
        const cx = w / 2;
        const cy = h / 2;
        this._shadowG = this.add.graphics().setDepth(2);
        this._shadowG.fillStyle(0x000000, 0.45);
        this._shadowG.fillEllipse(cx + 6, cy + 6, dispW * 0.9, dispH * 0.9);
        this._frameG = this.add.graphics().setDepth(2);
        this._frameG.lineStyle(4, 0xffffff, 0.9);
        makeRoundedRectPath(this._frameG, cx - dispW / 2, cy - dispH / 2, dispW, dispH, Math.min(24, dispH / 4));
        this._frameG.strokePath();
        const sharp = this.add.image(cx, cy, "loading");
        sharp.setScale(containScale).setOrigin(0.5).setDepth(3);
        sharp.setAlpha(0);
        this.tweens.add({ targets: [sharp, this._frameG], alpha: { from: 0, to: 1 }, duration: 600 });
        this._sharpImg = sharp;
      }
    }

    this._barW = Math.min(420, w - 80);
    this._barH = 14;
    this._barX = (w - this._barW) / 2;
    this._barY = h - 70;
    this._barBgG = this.add.graphics().setDepth(4);
    this._barBgG.fillStyle(0x222222, 0.9);
    this._barBgG.fillRect(this._barX - 2, this._barY - 2, this._barW + 4, this._barH + 4);
    this._barFillG = this.add.graphics().setDepth(4);
    this._shimmerG = this.add.graphics().setDepth(4);
    this._pctText = this.add.text(w / 2, this._barY - 26, "0%", { fontSize: "20px", color: "#ffffff" }).setOrigin(0.5).setDepth(4);
    this._tuktukTexKey = this._createTinyTuktukTexture();
    this._tuktuk = this.add.image(this._barX, this._barY + this._barH / 2 + 8, this._tuktukTexKey).setOrigin(0.5).setDepth(4);

    const tips = ["Swipe to change lanes", "Hold boost to speed up", "Hit a vehicle's side and the gang chases you"];
    this._tipIndex = 0;
    this._tipText = this.add.text(w / 2, h - 36, tips[0], { fontSize: "14px", color: "#cccccc" }).setOrigin(0.5).setDepth(4);
    this._tipTimer = this.time.addEvent({ delay: 2200, loop: true, callback: () => {
      this._tipIndex = (this._tipIndex + 1) % tips.length;
      if (this._tipText) this._tipText.setText(tips[this._tipIndex]);
    } });

    this.scale.on("resize", this._onResizeLoading, this);
    this.events.once("shutdown", () => this._clear());
  }

  _createBlurredCoverTexture() {
    const key = "loading_blur";
    if (this.textures.exists(key)) return key;
    if (!this.textures.exists("loading")) return null;
    const src = this.textures.get("loading").getSourceImage();
    if (!src) return null;
    const w = this.scale.width, h = this.scale.height;
    const smallW = Math.max(64, Math.round(Math.min(w, h) * 0.25));
    const smallH = Math.max(64, Math.round((smallW * src.height) / src.width));
    const canvas = document.createElement("canvas");
    canvas.width = smallW;
    canvas.height = smallH;
    const ctx = canvas.getContext("2d");
    const s = Math.max(smallW / src.width, smallH / src.height);
    const dw = src.width * s;
    const dh = src.height * s;
    const sx = (src.width - dw) / 2;
    const sy = (src.height - dh) / 2;
    ctx.filter = "blur(6px)";
    ctx.drawImage(src, sx, sy, dw, dh, 0, 0, smallW, smallH);
    // register as a regular Image (addImage) texture, not addCanvas
    try {
      this.textures.addImage(key, canvas);
    } catch (e) { /* if already exists, ignore */ }
    return key;
  }

  _createTinyTuktukTexture() {
    const key = "loading_tuktuk";
    if (this.textures.exists(key)) return key;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xff6600, 1);
    g.fillRect(-14, -10, 28, 20);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(-8, 2, 5);
    g.fillCircle(8, 2, 5);
    g.generateTexture(key, 28, 20);
    g.destroy();
    return key;
  }

  _onResizeLoading() {
    const w = this.scale.width, h = this.scale.height;
    if (this._dark) this._dark.setSize(w, h).setPosition(w / 2, h / 2);
    if (this._tipText) this._tipText.setPosition(w / 2, h - 36);
    this._barW = Math.min(420, w - 80);
    this._barX = (w - this._barW) / 2;
    this._barY = h - 70;
    if (this._barBgG) {
      this._barBgG.clear();
      this._barBgG.fillStyle(0x222222, 0.9);
      this._barBgG.fillRect(this._barX - 2, this._barY - 2, this._barW + 4, this._barH + 4);
    }
    if (this._pctText) this._pctText.setPosition(w / 2, this._barY - 26);
  }

  update() {
    if (this._done) return;
    const target = this.load && this.load.isLoading() ? this.load.progress : 1;
    this._progressTarget = target;
    this._progress = Phaser.Math.Lerp(this._progress, target, 0.1);
    if (this._progress < 0) this._progress = 0;
    if (this._progress > 1) this._progress = 1;

    if (this._barFillG) {
      this._barFillG.clear();
      this._barFillG.fillStyle(0x4caf50, 1);
      this._barFillG.fillRect(this._barX, this._barY, this._barW * this._progress, this._barH);
    }
    if (this._shimmerG) {
      this._shimmerG.clear();
      const shW = 36;
      this._shimmerG.fillStyle(0xffffff, 0.55);
      const sx = this._barX + this._barW * this._progress - shW / 2;
      this._shimmerG.fillRect(sx, this._barY, shW, this._barH);
    }
    if (this._pctText) this._pctText.setText(Math.round(this._progress * 100) + "%");
    if (this._tuktuk) {
      const tW = 28;
      const tx = this._barX + this._barW * this._progress - tW / 2;
      this._tuktuk.setPosition(tx, this._barY + this._barH / 2 + 8);
    }
    if (this.time.now < this._minEndTime) return;
    if (this.load && this.load.isLoading()) return;
    this._beginDone();
  }

  _beginDone() {
    if (this._done) return;
    this._done = true;
    const w = this.scale.width, h = this.scale.height;
    const targets = [this._barBgG, this._barFillG, this._shimmerG, this._tuktuk, this._pctText, this._tipText].filter(Boolean);
    this.tweens.add({ targets, alpha: { from: 1, to: 0 }, duration: 400, delay: 100 });
    this.time.delayedCall(400, () => {
      // Switch to sharp loading image (it's already in the texture list as key 'loading')
      if (this._bg && this.textures.exists("loading")) {
        this._bg.setTexture("loading");
        const src = this.textures.get("loading").getSourceImage();
        if (src) {
          const s = Math.max(w / src.width, h / src.height);
          this._bg.setScale(s).setOrigin(0, 0);
        }
      }
      this.time.delayedCall(800, () => { this.scene.start("MainMenuScene"); });
    });
  }

  _clear() {
    if (this._tipTimer) this._tipTimer.remove(false);
    this._tipTimer = null;
    if (this._bg) this._bg.destroy();
    if (this._dark) this._dark.destroy();
    if (this._frameG) this._frameG.destroy();
    if (this._shadowG) this._shadowG.destroy();
    if (this._barBgG) this._barBgG.destroy();
    if (this._barFillG) this._barFillG.destroy();
    if (this._shimmerG) this._shimmerG.destroy();
    if (this._pctText) this._pctText.destroy();
    if (this._tuktuk) this._tuktuk.destroy();
    if (this._tipText) this._tipText.destroy();
  }
}
