import Phaser from "phaser";
import { AUDIO_KEYS, AUDIO_AVAILABLE, COMIC } from "../config.js";
import { assetUrl } from "../utils/assetUrl.js";
import { makeCanvasTexture } from "../utils.js";
import { queueUIIcons, setupUIIconFallback } from "../uiIcons.js";
import { isClassicMode } from "../ui/comic/ComicBook.js";
import { speechBubble, burst } from "../ui/comic/comicDraw.js";
import { createLoadProgress } from "../loadingProgress.js";
import { readSavedData } from "../savedData.js";
import { GENERATED_TEXTURES } from "../textureFactory.js";
import { setupAudioPlaceholders } from "../audioAssets.js";

export default class LoadingScene extends Phaser.Scene {
  constructor() {
    super("LoadingScene");
    this._done = false;
    this._minEndTime = 0;
    this._progressTarget = 0;
    this._progress = 0;
    this._bg = null;
    this._dark = null;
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
    // comic cover state (Step 22)
    this._classic = true;
    this._book = null;
    this._comic = null;
    this._coverBuilt = false;
    this._opening = false;
    this._vrooms = [];
    this._tuktukSrcW = 28;
    this._tuktukSrcH = 20;
    // staged loading pipeline (Step 23)
    this._pipeline = null;
    this._pipelineDone = false;
    this._tapShown = false;
    this._stageText = null;
    this._counterText = null;
    this._lastStageText = '';
    this._lastCounterText = '';
    this._failures = [];
    this._totalFiles = 0;
    this._loggedFailures = new Set();
    this._saved = null;
    this._retryPanel = null;
    this._audioUnlocked = false;
  }

  // ---------------- staged loading pipeline (Step 23) ----------------
  // Weighted, event-driven progress: fonts resolve, the Phaser loader reports
  // file completions, textures are built in chunks, saved data is validated.
  // Nothing here is timer-driven fake progress.

  _stages() {
    return [
      { id: 'fonts', label: 'Loading fonts', weight: 5 },
      { id: 'images', label: 'Loading images', weight: 55 },
      { id: 'audio', label: 'Loading audio', weight: 10 },
      { id: 'textures', label: 'Building textures', weight: 20 },
      { id: 'saved', label: 'Reading saved data', weight: 10 }
    ];
  }

  async _runPipeline() {
    const progress = createLoadProgress(this._stages());
    this._pipeline = progress;
    try {
      await this._stageFonts(progress);
      if (!this.sys.isActive()) return;
      await this._stageImages(progress);
      if (!this.sys.isActive()) return;
      await this._stageAudio(progress);
      if (!this.sys.isActive()) return;
      // Failure gate: more than a quarter of the files failed -> offer a retry.
      if (this._totalFiles > 0 && this._failures.length / this._totalFiles > 0.25) {
        await this._showConnectionProblem();
        if (!this.sys.isActive()) return;
      }
      this._createFailedPlaceholders();
      await this._stageTextures(progress);
      if (!this.sys.isActive()) return;
      this._stageSavedData(progress);
    } catch (e) {
      console.warn('[loading] pipeline error:', e);
    }
    if (!this.sys.isActive()) return;
    progress.complete();
    this._pipelineDone = true;
  }

  // Stage 1: fonts (4s timeout each, then continue with the fallback).
  async _stageFonts(progress) {
    const specs = COMIC.fontLoadSpecs;
    let done = 0;
    progress.set('fonts', 0, `0/${specs.length}`);
    await Promise.all(specs.map((spec) => {
      const load = (typeof document !== 'undefined' && document.fonts && document.fonts.load)
        ? document.fonts.load(spec).catch(() => [])
        : Promise.resolve([]);
      const timeout = new Promise((resolve) => setTimeout(resolve, 4000));
      return Promise.race([load, timeout]).then(() => {
        done++;
        progress.set('fonts', done / specs.length, `${done}/${specs.length}`);
      });
    }));
  }

  // Queue every image the game uses (all paths resolved through assetUrl).
  _queueImages() {
    // load sence/story images
    this.load.image("sence1", assetUrl("assets/sence 1.png"));
    this.load.image("sence2", assetUrl("assets/sence 2.png"));
    this.load.image("sence3", assetUrl("assets/sence 3.png"));
    // load level/backdrop images
    this.load.image("level1", assetUrl("assets/level 1.png"));
    this.load.image("level2", assetUrl("assets/level 2.png"));
    this.load.image("level3", assetUrl("assets/level 3.png"));
    this.load.image("level4", assetUrl("assets/level 4.png"));
    this.load.image("level5", assetUrl("assets/level 5.png"));
    this.load.image("gameover", assetUrl("assets/game over.png"));
    this.load.image("end", assetUrl("assets/end.png"));
    // game assets - new vehicle keys with v_ prefix
    // hero & tuktuk
    this.load.image("v_player_tuktuk", assetUrl("assets/rata_vehicle_png_assets/player_tuktuk.png"));
    this.load.image("v_red_tuktuk", assetUrl("assets/rata_vehicle_png_assets/red_tuktuk.png"));
    this.load.image("v_blue_tuktuk", assetUrl("assets/rata_vehicle_png_assets/blue_tuktuk.png"));
    this.load.image("v_yellow_tuktuk", assetUrl("assets/rata_vehicle_png_assets/yellow_tuktuk.png"));
    // cars & hatchbacks
    this.load.image("v_white_car", assetUrl("assets/rata_vehicle_png_assets/white_car.png"));
    this.load.image("v_silver_car", assetUrl("assets/rata_vehicle_png_assets/silver_car.png"));
    this.load.image("v_red_car", assetUrl("assets/rata_vehicle_png_assets/red_car.png"));
    this.load.image("v_yellow_hatchback", assetUrl("assets/rata_vehicle_png_assets/yellow_hatchback.png"));
    this.load.image("v_blue_hatchback", assetUrl("assets/rata_vehicle_png_assets/blue_hatchback.png"));
    // SUV & vans
    this.load.image("v_black_suv", assetUrl("assets/rata_vehicle_png_assets/black_suv.png"));
    this.load.image("v_yellow_delivery_van", assetUrl("assets/rata_vehicle_png_assets/yellow_delivery_van.png"));
    this.load.image("v_white_delivery_van", assetUrl("assets/rata_vehicle_png_assets/white_delivery_van.png"));
    // buses
    this.load.image("v_kandy_bus", assetUrl("assets/rata_vehicle_png_assets/kandy_bus.png"));
    this.load.image("v_colombo_bus", assetUrl("assets/rata_vehicle_png_assets/colombo_bus.png"));
    this.load.image("v_white_bus", assetUrl("assets/rata_vehicle_png_assets/white_bus.png"));
    // motorcycles
    this.load.image("v_motorcycle_red_rider", assetUrl("assets/rata_vehicle_png_assets/motorcycle_red_rider.png"));
    this.load.image("v_motorcycle_white_rider", assetUrl("assets/rata_vehicle_png_assets/motorcycle_white_rider.png"));
    this.load.image("v_motorcycle_backpack_rider", assetUrl("assets/rata_vehicle_png_assets/motorcycle_backpack_rider.png"));
    // carts
    this.load.image("v_fruit_cart", assetUrl("assets/rata_vehicle_png_assets/fruit_cart.png"));
    this.load.image("v_snack_cart", assetUrl("assets/rata_vehicle_png_assets/snack_cart.png"));
    this.load.image("v_tea_cart", assetUrl("assets/rata_vehicle_png_assets/tea_cart.png"));
    // tricycles
    this.load.image("v_cargo_tricycle", assetUrl("assets/rata_vehicle_png_assets/cargo_tricycle.png"));
    this.load.image("v_green_food_tricycle", assetUrl("assets/rata_vehicle_png_assets/green_food_tricycle.png"));
    // old removed keys load as placeholders (will show warning but not crash)
    this.load.image("v_black_van", assetUrl("assets/rata_vehicle_png_assets/black_van.png"));
    this.load.image("v_white_van", assetUrl("assets/rata_vehicle_png_assets/white_van.png"));
    this.load.image("v_umbrella_fruit_cart", assetUrl("assets/rata_vehicle_png_assets/umbrella_fruit_cart.png"));
    this.load.image("v_bicycle_goods_cart", assetUrl("assets/rata_vehicle_png_assets/bicycle_goods_cart.png"));
    this.load.image("v_hand_goods_cart", assetUrl("assets/rata_vehicle_png_assets/hand_goods_cart.png"));
    this.load.image("v_bullock_cart", assetUrl("assets/rata_vehicle_png_assets/bullock_cart.png"));
    // gang chase sprites and roadside environment props
    this.load.image("gang_left", assetUrl("assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_left.png"));
    this.load.image("gang_center", assetUrl("assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_center.png"));
    this.load.image("gang_right", assetUrl("assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_right.png"));
    this.load.image("flag_tree", assetUrl("assets/traffic_chase_sprite_pack/environment/sri_lanka_flag_and_tree.png"));
    this.load.image("market_stall", assetUrl("assets/traffic_chase_sprite_pack/environment/market_stall.png"));
    this.load.image("schoolchildren", assetUrl("assets/traffic_chase_sprite_pack/environment/schoolchildren_sidewalk.png"));
    this.load.image("flower_strip", assetUrl("assets/traffic_chase_sprite_pack/environment/flower_roadside_strip.png"));
    this.load.image("flag_awning", assetUrl("assets/sri_lanka_traffic_game_assets/environment/sri_lanka_flag_and_awning.png"));
    this.load.image("sidewalk", assetUrl("assets/sri_lanka_traffic_game_assets/environment/left_sidewalk_and_pedestrians.png"));
    // shadow_soft is code-generated (textureFactory) - no loader entry needed
    this.load.image("shadow", assetUrl("assets/tuktuk_separate_sprites/vehicle/ground_shadow.png"));
    // queue UI icons used in menu/screens
    queueUIIcons(this, [
      "play", "continue", "high_score", "settings", "how_to_play", "garage",
      "pause", "resume", "restart", "home", "retry",
      "music_on", "music_off", "sound_on", "sound_off", "vibration", "language", "information", "help",
      "star_rating", "race_flag", "back", "skip", "next_mission", "speed_boost", "nitro_bar", "coin_counter"
    ]);
  }

  // Queue a loader batch and report per-file progress. Failed files are kept
  // for the retry gate; each one is logged exactly once.
  _loadBatch(progress, stageId, queueFn) {
    return new Promise((resolve) => {
      queueFn();
      const total = this.load.list.size; // totalToLoad is only assigned by start()
      if (!total) { progress.set(stageId, 1, '0/0'); resolve({ failed: [] }); return; }
      let done = 0;
      const failed = [];
      const onFile = () => { done++; progress.set(stageId, done / total, `${done}/${total}`); };
      const onError = (file) => {
        done++;
        failed.push({ key: file.key, type: file.type, url: file.url });
        if (!this._loggedFailures.has(file.key)) {
          this._loggedFailures.add(file.key);
          console.warn(`[loading] failed to load ${file.type} "${file.key}" (${file.url}) - using placeholder`);
        }
        progress.set(stageId, done / total, `${done}/${total}`);
      };
      this.load.on('filecomplete', onFile);
      this.load.on('loaderror', onError);
      this.load.once('complete', () => {
        this.load.off('filecomplete', onFile);
        this.load.off('loaderror', onError);
        this._totalFiles += total;
        this._failures.push(...failed);
        resolve({ failed });
      });
      this.load.start();
    });
  }

  // Stage 2: images.
  async _stageImages(progress) {
    progress.set('images', 0, '0/0');
    setupUIIconFallback(this);
    await this._loadBatch(progress, 'images', () => this._queueImages());
  }

  // Stage 3: audio - only files listed in AUDIO_AVAILABLE.
  async _stageAudio(progress) {
    progress.set('audio', 0, '0/0');
    await this._loadBatch(progress, 'audio', () => {
      AUDIO_KEYS.forEach((k) => {
        if (!AUDIO_AVAILABLE[k]) return;
        if (this.cache.audio.exists(k)) return;
        this.load.audio(k, assetUrl('assets/audio/' + AUDIO_AVAILABLE[k]));
      });
    });
  }

  // Placeholders for whatever is still missing after the retry gate.
  _createFailedPlaceholders() {
    this._failures.filter((f) => f.type !== 'audio').forEach((f) => {
      if (this.textures.exists(f.key)) return;
      makeCanvasTexture(this, f.key, 32, 32, (ctx) => {
        ctx.fillStyle = '#d9d0bb'; ctx.fillRect(0, 0, 32, 32);
        ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3;
        ctx.strokeRect(2, 2, 28, 28);
        ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(30, 30); ctx.moveTo(30, 2); ctx.lineTo(2, 30); ctx.stroke();
      });
    });
    const failedAudio = this._failures.filter((f) => f.type === 'audio').map((f) => f.key);
    const invalid = AUDIO_KEYS.filter((k) => !AUDIO_AVAILABLE[k] || failedAudio.includes(k));
    if (invalid.length) setupAudioPlaceholders(this, { valid: {}, invalid });
  }

  // Retry gate UI: shown when more than 25% of the files failed.
  _showConnectionProblem() {
    return new Promise((resolve) => {
      const build = () => {
        this._hideRetryPanel();
        this._retryPanel = this._buildRetryPanel(() => { retry(); });
      };
      const retry = async () => {
        this._hideRetryPanel();
        const { failed } = await this._retryFiles(this._failures.slice());
        this._failures = failed;
        if (this._totalFiles > 0 && this._failures.length / this._totalFiles > 0.25) { build(); return; }
        resolve(undefined);
      };
      build();
    });
  }

  _retryFiles(files) {
    return new Promise((resolve) => {
      if (!files.length) { resolve({ failed: [] }); return; }
      const failed = [];
      const onFile = () => {};
      const onError = (file) => { failed.push({ key: file.key, type: file.type, url: file.url }); };
      this.load.on('filecomplete', onFile);
      this.load.on('loaderror', onError);
      this.load.once('complete', () => {
        this.load.off('filecomplete', onFile);
        this.load.off('loaderror', onError);
        resolve({ failed });
      });
      files.forEach((f) => {
        if (f.type === 'audio') this.load.audio(f.key, f.url);
        else this.load.image(f.key, f.url);
      });
      this.load.start();
    });
  }

  _buildRetryPanel(onRetry) {
    const w = this.scale.width, h = this.scale.height;
    const c = this.add.container(w / 2, h / 2).setDepth(50);
    if (this._classic) {
      const bg = this.add.rectangle(0, 0, Math.min(460, w - 40), 180, 0x111111, 0.95).setStrokeStyle(3, 0xffffff);
      const t1 = this.add.text(0, -48, 'Connection problem', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
      const t2 = this.add.text(0, -14, 'Some files could not be loaded.', { fontSize: '15px', color: '#cccccc' }).setOrigin(0.5);
      const btn = this.add.rectangle(0, 48, 180, 52, 0x222222, 1).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
      const bt = this.add.text(0, 48, 'RETRY', { fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
      btn.on('pointerdown', onRetry);
      c.add([bg, t1, t2, btn, bt]);
      return c;
    }
    const pw = Math.min(460, w * 0.8), ph = Math.min(240, h * 0.5);
    const g = this.add.graphics();
    g.fillStyle(COMIC.paperColor, 1); g.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 10);
    g.lineStyle(6, COMIC.inkColor, 1); g.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 10);
    const title = this.add.text(0, -ph * 0.28, 'CONNECTION PROBLEM', { fontFamily: COMIC.fontDisplay, fontSize: '28px', color: '#111111' }).setOrigin(0.5);
    const msg = this.add.text(0, -ph * 0.05, 'Some files could not be loaded.', { fontFamily: COMIC.fontCaption, fontSize: '16px', color: '#333333' }).setOrigin(0.5);
    const bw = Math.min(220, pw - 80), bh = 52;
    const bg = this.add.graphics();
    bg.fillStyle(COMIC.accentYellow, 1); bg.fillRoundedRect(-bw / 2, ph * 0.14, bw, bh, 8);
    bg.lineStyle(4, COMIC.inkColor, 1); bg.strokeRoundedRect(-bw / 2, ph * 0.14, bw, bh, 8);
    const bt = this.add.text(0, ph * 0.14 + bh / 2, 'RETRY', { fontFamily: COMIC.fontDisplay, fontSize: '26px', color: '#111111' }).setOrigin(0.5);
    const hit = this.add.rectangle(0, ph * 0.14 + bh / 2, bw, bh, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', onRetry);
    c.add([g, title, msg, bg, bt, hit]);
    return c;
  }

  _hideRetryPanel() {
    if (this._retryPanel) { this._retryPanel.destroy(); this._retryPanel = null; }
  }

  // Stage 4: build the generated textures in small chunks over several frames
  // so the bar keeps moving and slow phones never freeze.
  async _stageTextures(progress) {
    const jobs = GENERATED_TEXTURES;
    progress.set('textures', 0, `0/${jobs.length}`);
    for (let i = 0; i < jobs.length; i++) {
      try { jobs[i].create(this); } catch (e) { console.warn('[loading] texture failed:', jobs[i].id, e); }
      progress.set('textures', (i + 1) / jobs.length, `${i + 1}/${jobs.length}`);
      await new Promise((resolve) => this.time.delayedCall(1, () => resolve(undefined)));
    }
  }

  // Stage 5: read + validate saved data.
  _stageSavedData(progress) {
    progress.set('saved', 0.2, 'reading');
    this._saved = readSavedData();
    progress.set('saved', 1, 'validated');
  }

  create() {
    this._done = false;
    this._classic = isClassicMode();
    if (this._classic) this._createClassic();
    else this._createComic();
    this._runPipeline();
  }

  // ---------------- classic flow (?classic=1) ----------------

  _createClassic() {
    const w = this.scale.width;
    const h = this.scale.height;

    // blurred cover background using an <img> tag that loads the original
    // loading.png naturally; we just display it scaled.
    const imgEl = document.createElement("img");
    imgEl.src = assetUrl("assets/loading.png");
    const waitForImg = () => {
      if (imgEl.complete && imgEl.naturalWidth && imgEl.naturalHeight) {
        this._bg = this.add.image(w / 2, h / 2, "loading");
        this._bg.setDepth(0);
        // darken 35%
        this._dark = this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.35).setDepth(1);
      } else {
        this.time.addEvent({ delay: 100, repeat: 10, callback: waitForImg });
      }
    };
    waitForImg();

    // sharp center overlay with rounded frame + shadow
    if (this.textures.exists("loading")) {
      const src = this.textures.get("loading").getSourceImage();
      if (src) {
        const containScale = Math.min(w / src.width, h / src.height) * 0.8;
        const dispW = src.width * containScale;
        const dispH = src.height * containScale;
        const cx = w / 2;
        const cy = h / 2;
        // shadow (offset copy)
        this.add.graphics().setDepth(2).fillStyle(0x000000, 0.45).fillEllipse(cx + 6, cy + 6, dispW * 0.9, dispH * 0.9);
        // rounded frame using built-in method
        const frameG = this.add.graphics().setDepth(2);
        frameG.lineStyle(4, 0xffffff, 0.9);
        // Phaser 3.90 has fillRoundedRect/strokeRoundedRect but we need only the stroke;
        // we draw a rect then manually add corner circles with arc.
        frameG.beginPath();
        const r = Math.min(24, dispH / 4);
        const x = cx - dispW / 2, y = cy - dispH / 2;
        frameG.moveTo(x + r, y);
        frameG.lineTo(x + dispW - r, y);
        frameG.arc(x + dispW - r, y + r, r, -Math.PI / 2, 0, false);
        frameG.lineTo(x + r, y + dispH);
        frameG.arc(x + r, y + dispH - r, r, Math.PI, Math.PI / 2, false);
        frameG.lineTo(x, y + r);
        frameG.arc(x + r, y + r, r, Math.PI / 2, Math.PI, false);
        frameG.closePath();
        frameG.strokePath();
        // sharp image
        const sharp = this.add.image(cx, cy, "loading");
        sharp.setScale(containScale).setOrigin(0.5).setDepth(3);
        sharp.setAlpha(0);
        this.tweens.add({ targets: [sharp, frameG], alpha: { from: 0, to: 1 }, duration: 600 });
        this._frameG = frameG;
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
    this._stageText = this.add.text(this._barX, this._barY - 50, '', { fontSize: "15px", color: "#ffffff" }).setOrigin(0, 0.5).setDepth(4);
    this._counterText = this.add.text(this._barX + this._barW, this._barY - 50, '', { fontSize: "14px", color: "#cccccc" }).setOrigin(1, 0.5).setDepth(4);
    this._tuktukTexKey = this._createTuktukTexture();
    this._tuktuk = this.add.image(this._barX, this._barY + this._barH / 2 + 8, this._tuktukTexKey).setOrigin(0.5).setDepth(4);

    const tips = ["Swipe to change lanes", "Hold W to go fast, but a hot engine stalls. Stay between the safe speeds.", "Hit a vehicle's side and the gang chases you"];
    this._tipIndex = 0;
    this._tipText = this.add.text(w / 2, h - 36, tips[0], { fontSize: "14px", color: "#cccccc" }).setOrigin(0.5).setDepth(4);
    this._tipTimer = this.time.addEvent({ delay: 2200, loop: true, callback: () => {
      this._tipIndex = (this._tipIndex + 1) % tips.length;
      if (this._tipText) this._tipText.setText(tips[this._tipIndex]);
    } });

    this.scale.off("resize", this._onResizeLoading, this);
    this.scale.on("resize", this._onResizeLoading, this);
    this.events.once("shutdown", () => { this.scale.off("resize", this._onResizeLoading, this); this._clear(); });
  }

  // ---------------- comic cover (Step 22) ----------------

  _createComic() {
    // ComicScene is a custom scene class; cast for its extra fields (book, add, ...).
    const comicScene = /** @type {any} */ (this.scene.get("ComicScene"));
    const build = () => this._buildCover(comicScene);
    if (comicScene.book) build();
    else comicScene.events.once("create", build);
    // ScenePlugin#launch exists at runtime (phaser/src/scene/ScenePlugin.js) but is missing from phaser.d.ts 3.90
    if (!comicScene.scene.isActive()) /** @type {any} */ (this.scene).launch("ComicScene");
  }

  _buildCover(comic) {
    if (this._coverBuilt || !comic || !comic.book || !this.sys.isActive()) return;
    this._coverBuilt = true;
    this._comic = comic;
    this._book = comic.book;
    const panel = this._book.getPanel("cover");
    if (!panel) return;
    const c = comic.add.container(panel.x + panel.w / 2, panel.y + panel.h / 2).setDepth(10);
    this._book.attach("cover", c);

    const H = panel.h;
    const W = panel.w;
    // --- title in big ink letters with an offset shadow ---
    const titleSize = Math.round(H * 0.19);
    const titleY = -H * 0.3;
    const titleShadow = comic.add.text(10, titleY + 12, "රටා", {
      fontFamily: COMIC.fontDisplay, fontSize: titleSize + "px", color: "#e63946"
    }).setOrigin(0.5);
    const title = comic.add.text(0, titleY, "රටා", {
      fontFamily: COMIC.fontDisplay, fontSize: titleSize + "px", color: "#111111"
    }).setOrigin(0.5);
    const rata = comic.add.text(0, titleY + titleSize * 0.56, "RATA", {
      fontFamily: COMIC.fontDisplay, fontSize: Math.round(titleSize * 0.34) + "px",
      color: "#111111", letterSpacing: 12
    }).setOrigin(0.5);
    c.add([titleShadow, title, rata]);

    // --- ink-fill loading strip that reveals the tuktuk ---
    const stripW = Math.min(1000, W * 0.74);
    const stripH = Math.round(H * 0.15);
    const stripX = -stripW / 2;
    const stripY = -H * 0.03;
    const stripG = comic.add.graphics();
    stripG.fillStyle(0xffffff, 1);
    stripG.fillRect(stripX, stripY, stripW, stripH);
    stripG.lineStyle(6, COMIC.inkColor, 1);
    stripG.strokeRect(stripX, stripY, stripW, stripH);
    c.add(stripG);

    this._tuktukTexKey = this._createTuktukTexture();
    const tScale = (stripH * 0.62) / this._tuktukSrcH;
    const tX = 0;
    const tY = stripY + stripH / 2;
    const ghost = comic.add.image(tX, tY, this._tuktukTexKey).setScale(tScale).setTint(0xd9d0bb);
    this._tuktuk = comic.add.image(tX, tY, this._tuktukTexKey).setScale(tScale);
    c.add([ghost, this._tuktuk]);

    // --- progress ink bar + percentage ---
    this._barX = stripX;
    this._barY = stripY + stripH + 22;
    this._barW = stripW;
    this._barH = 18;
    this._barFillG = comic.add.graphics();
    this._pctText = comic.add.text(0, this._barY + 46, "0%", {
      fontFamily: COMIC.fontCaption, fontSize: "26px", fontStyle: "bold", color: "#111111"
    }).setOrigin(0.5);
    this._stageText = comic.add.text(stripX, this._barY + 88, '', {
      fontFamily: COMIC.fontCaption, fontSize: "20px", color: "#111111"
    }).setOrigin(0, 0.5);
    this._counterText = comic.add.text(stripX + stripW, this._barY + 88, '', {
      fontFamily: COMIC.fontCaption, fontSize: "16px", color: "#444444"
    }).setOrigin(1, 0.5);
    c.add([this._barFillG, this._pctText, this._stageText, this._counterText]);

    // --- onomatopoeia pops at 25 / 50 / 75 ---
    const vroomDefs = [
      { at: 0.25, x: -stripW * 0.36, y: stripY - 74, label: "VROOM!", size: 46 },
      { at: 0.5, x: stripW * 0.33, y: stripY - 38, label: "VROOM!", size: 54 },
      { at: 0.75, x: -stripW * 0.12, y: stripY - 120, label: "VRRROOM!", size: 58 }
    ];
    this._vrooms = vroomDefs.map((def) => {
      const vc = comic.add.container(def.x, def.y).setVisible(false);
      burst(comic, vc, 0, 0, def.size * 1.9, def.size * 1.15, 9, def.label, {
        fill: COMIC.accentYellow, fontSize: def.size, border: 5
      });
      c.add(vc);
      return { at: def.at, c: vc, shown: false };
    });

    // --- PLAY bubble (shown when loading finishes) ---
    this._playBtn = comic.add.container(0, H * 0.34).setVisible(false);
    speechBubble(comic, this._playBtn, -140, -58, 280, 116, "PLAY", {
      fontSize: 62, tailX: 70, tailLen: 30
    });
    const hit = comic.add.rectangle(0, 0, 280, 116, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on("pointerdown", () => this._openCover());
    this._playBtn.add(hit);
    c.add(this._playBtn);

    this._book.popIn("cover");
  }

  _popVroom(container) {
    if (!container || !container.scene) return;
    container.setVisible(true).setScale(0.2).setAlpha(0).setAngle(-10);
    this.tweens.add({ targets: container, scale: 1, alpha: 1, duration: 320, ease: "Back.easeOut" });
    this.tweens.add({ targets: container, angle: -4, duration: 320, ease: "Sine.easeOut" });
  }

  _updateComicProgress() {
    const p = this._progress;
    if (this._barFillG) {
      this._barFillG.clear();
      this._barFillG.fillStyle(COMIC.accentRed, 0.9);
      this._barFillG.fillRect(this._barX, this._barY, this._barW * p, this._barH);
      this._barFillG.lineStyle(4, COMIC.inkColor, 1);
      this._barFillG.strokeRect(this._barX, this._barY, this._barW, this._barH);
    }
    if (this._tuktuk) {
      this._tuktuk.setCrop(0, 0, Math.max(1, this._tuktukSrcW * p), this._tuktukSrcH);
    }
    if (this._pctText) this._pctText.setText(Math.round(p * 100) + "%");
    this._vrooms.forEach((v) => {
      if (!v.shown && p >= v.at) { v.shown = true; this._popVroom(v.c); }
    });
  }

  async _openCover() {
    if (this._opening || !this._book) return;
    this._opening = true;
    this._unlockAudio();
    await this._book.flipPage(1);
    await this._book.goTo("menu", { duration: 700 });
    if (this.sys.isActive()) this.scene.start("MainMenuScene");
  }

  // ---------------- shared ----------------

  _createTuktukTexture() {
    const key = "loading_tuktuk";
    if (this.textures.exists(key)) return key;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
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
    if (!this.sys || !this.sys.isActive()) return;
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
    if (this._stageText) this._stageText.setPosition(this._barX, this._barY - 50);
    if (this._counterText) this._counterText.setPosition(this._barX + this._barW, this._barY - 50);
  }

  update(time, delta) {
    if (this._done) return;
    const target = this._pipeline ? this._pipeline.overall() : 0;
    const dt = delta / 1000;
    const next = this._progress + (target - this._progress) * (1 - Math.exp(-2.0 * dt));
    // progress never moves backward (AGENT_RULES Rule 7)
    this._progress = Math.max(this._progress, Math.min(1, Math.max(0, next)));

    if (this._pipeline) {
      const cur = this._pipeline.current();
      this._setStageText(cur.label, cur.counter);
    }

    if (this._classic) this._updateClassicProgress();
    else this._updateComicProgress();

    if (this._pipelineDone && !this._tapShown && this._progress >= 0.995) {
      this._progress = 1;
      this._beginDone();
    }
  }

  _setStageText(label, counter) {
    if (label !== this._lastStageText) {
      this._lastStageText = label;
      if (this._stageText) this._stageText.setText(label);
    }
    if (counter !== this._lastCounterText) {
      this._lastCounterText = counter;
      if (this._counterText) this._counterText.setText(counter);
    }
  }

  // The first tap is the audio unlock (mobile browsers block audio before it).
  _unlockAudio() {
    if (this._audioUnlocked) return;
    try {
      const snd = /** @type {any} */ (this.sound);
      if (snd && snd.locked && typeof snd.unlock === 'function') snd.unlock();
      const ctx = snd && snd.context;
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
      this._audioUnlocked = true;
    } catch (e) { /* ignore */ }
  }

  _updateClassicProgress() {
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
  }

  _beginDone() {
    if (this._done || this._tapShown) return;
    this._tapShown = true;
    this._done = true;
    if (!this._classic) {
      // comic cover: 100% reached -> "Tap to start", pulsing PLAY, wait for input
      this._setStageText('Tap to start', '');
      if (this._playBtn) {
        this._playBtn.setVisible(true);
        this.tweens.add({ targets: this._playBtn, scale: { from: 1, to: 1.08 }, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
      this.input.keyboard?.once("keydown-ENTER", () => this._openCover());
      this.input.keyboard?.once("keydown-SPACE", () => this._openCover());
      this.input.once("pointerdown", () => this._openCover());
      if (this._book) this._book.uiState.coverReady = true;
      return;
    }
    const w = this.scale.width, h = this.scale.height;
    const targets = [this._barBgG, this._barFillG, this._shimmerG, this._tuktuk, this._pctText, this._tipText].filter(Boolean);
    this.tweens.add({ targets, alpha: { from: 1, to: 0 }, duration: 400, delay: 100 });
    this.time.delayedCall(400, () => {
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
    if (this._barBgG) this._barBgG.destroy();
    if (this._barFillG) this._barFillG.destroy();
    if (this._shimmerG) this._shimmerG.destroy();
    if (this._pctText) this._pctText.destroy();
    if (this._stageText) this._stageText.destroy();
    if (this._counterText) this._counterText.destroy();
    if (this._tuktuk) this._tuktuk.destroy();
    if (this._tipText) this._tipText.destroy();
    this._bg = null; this._dark = null; this._frameG = null;
    this._barBgG = null; this._barFillG = null; this._shimmerG = null;
    this._pctText = null; this._tuktuk = null; this._tipText = null;
    this._stageText = null; this._counterText = null;
  }
}
