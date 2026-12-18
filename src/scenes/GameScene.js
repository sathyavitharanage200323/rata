import {
  LEVELS, HERO_SCALE_TO_LANE, HERO_Y_RATIO, LANE_TWEEN_MS, HERO_TILT_DEG,
  SWIPE_MIN_PX, DEBUG_LANES_DEFAULT, DEBUG_TEXT_DEFAULT,
  TRAFFIC_TYPES, SPAWN_START_DELAY_MS, SPAWN_INTERVAL_VARIATION,
  HIT_COOLDOWN_MS, CHASE_GRACE_MS, GANG_FOLLOW_LERP, GANG_BOB_SPEED,
  SCORE_PER_10PX, ESCAPE_BONUS, LEVEL_COMPLETE_BONUS, CRASH_SPIN_DEG, CRASH_SPIN_MS,
  CRASH_WHITE_MS, CRASH_TOTAL_WAIT_MS, CRASH_FADE_MS,
  ANIMATION_QUALITY, HERO_BOUNCE_AMP, HERO_BOUNCE_BASE_HZ, DUST_MAX_PARTICLES,
  HEAT, HUD, COMIC
} from '../config.js';
import { loadSettings, toggleMusicAndSfx, vibrate } from '../uiSettings.js';
import * as Speed from '../speed.js';
import { uiIconKey } from '../uiIcons.js';
import { createShadowTexture, createDustTexture, createSmokeTexture, createGangMarkerTexture } from '../textureFactory.js';
import { classifyHit, getHeroHitbox, getVehicleHitbox } from '../collision.js';
import { createChaseStateMachine, CHASE_STATES } from '../chaseState.js';
import { getGameplayLayout } from '../layout.js';
import { createHeatSystem, HEAT_STATES, heatColor } from '../heat.js';
import { halftoneFill, comicText, captionBox, captionButton } from '../ui/comic/comicDraw.js';
import { createTouchControls } from '../touchControls.js';
import { isTouchDevice } from '../device.js';
import { qualityCaps, createQualityMonitor } from '../quality.js';

const FONT_UI = "'Noto Sans Sinhala', 'Nirmala UI', Arial, sans-serif";

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.level = data?.level || 1;
    this.cfg = LEVELS[this.level] || LEVELS[1];
    this.baseSpeed = this.cfg.speed;
    this.scrollSpeed = this.baseSpeed;
    // Spawn state
    this._spawnPaused = false;
    this._totalSpawned = 0;
    this._currentSpawnInterval = this.cfg.spawnRate;
    this._lastRowBlockedCount = 0;
    this._hitCooldownUntil = 0;
    // Speed model state (from src/speed.js)
    const profile = Speed.SPEED_MODEL[this.level] || Speed.SPEED_MODEL[1];
    this.idleSpeed = profile.idleSpeed;
    this.cruiseSpeed = profile.cruiseSpeed;
    this.topSpeed = profile.topSpeed;
    this.nitroTopSpeed = profile.nitroTopSpeed;
    this.safeSpeed = Speed.SAFE_SPEED[this.level] || Speed.SAFE_SPEED[1];
    this._currentSpeedKmh = this.cruiseSpeed;
    this._targetSpeedKmh = this.cruiseSpeed;
    this._accelerating = false;
    this._braking = false;
    this._nitroActive = false;
    this._nitroLevel = Speed.NITRO.startLevel;
    this._nitroWhooshKey = Speed.getNitroWhooshKey();
    this._nitroSoundPlaying = false;
    this._gasStartTime = 0;
    this._inputIgnoredUntil = 0;
    // Gang gap state
    this._gangGap = Speed.GANG_GAP.start;
    this._gangGapDirection = 0;
    this._gangGapStartTime = 0;
    this._seenVehicles = new Set();
    this._lastHitType = 'none';
    this._headOnCount = 0;
    this._sideCount = 0;
    this._showHitboxes = false;
    this.chaseSM = createChaseStateMachine();
    this._frozen = false;
    this._score = 0;
    this._distanceAccum = 0;
    this._deathCause = null;
    this.levelElapsed = 0;
    this._levelComplete = false;
    this._animQuality = ANIMATION_QUALITY || 'high';
    this._debugMode = new URLSearchParams(window.location.search).get('debug') === '1';
    this._paused = false;
    this._touch = null;
    this._qualityCaps = qualityCaps();
    this._qualityMonitor = createQualityMonitor();
    // Heat system state (Step 20) - reset on every level start / retry / play again
    this._heat = createHeatSystem(this.cfg.heatMul ?? 1);
    this._heatStatusUntil = 0;
    this._heatHintUntil = 0;
    this._lastHotShake = 0;
    this._lastSputter = 0;
    const _s = loadSettings();
    this._muted = !(_s.music || _s.sfx);
    this._musicOn = _s.music; this._sfxOn = _s.sfx;
  }

  _createShadowTexture() {
    createShadowTexture(this);
  }

  _createDustTexture() {
    createDustTexture(this);
  }

  _createSmokeTexture() {
    createSmokeTexture(this);
  }

  create() {
    // Scene instances are reused on restart: clear refs to objects destroyed on the previous shutdown
    // before anything in create() touches them (this.road in particular).
    this.road = null; this.grassLeft = null; this.grassRight = null;
    this.laneGraphics = null; this.hero = null; this.heroShadow = null;
    this.trafficGroup = null; this.propGroup = null; this.gangGroup = null;
    this.dustEmitter = null; this.hitboxGfx = null; this.overlayGfx = null;
    this.countdownBarBg = null; this.countdownBarFill = null;
    this.progressBarBg = null; this.progressBarFill = null;
    this.chaseText = null; this.escapedText = null; this.levelBanner = null;
    this.levelCompleteText = null; this.scoreText = null; this.debugText = null;
    this._gradeOverlay = null; this._vignetteGfx = null; this._streakGfx = null;
    this._roadRefreshTimer = null;
    this._speedoGfx = null; this._speedoNum = null; this._speedoNeedleGfx = null;
    this._nitroBg = null; this._nitroFill = null; this._nitroText = null;
    this._gapBarBg = null; this._gapBarFill = null; this._gapLabel = null; this._gapIcon = null;
    this._heatGfx = null; this._heatLabel = null; this._heatLockText = null; this._heatIcon = null;
    this._heatStatusText = null; this._overheatText = null; this._heatHintText = null;
    this._pauseBtnBg = null; this._pauseBtnIcon = null;
    this._gasBtn = null; this._gasBtnText = null; this._nitroBtn = null; this._nitroBtnText = null;
    this._smokeEmitter = null;
    this._smokeOn = false;
    this._smokeFreq = 0;
    this._smokeTint = 0;
    this._pauseOverlay = null; this._levelCompleteTimer = null;

    // keep the comic book out of the way while the full-window game runs
    try {
      const comicScene = /** @type {any} */ (this.scene.get('ComicScene'));
      if (comicScene && comicScene.book) comicScene.book.hideForGameplay();
    } catch (e) {}

    this.cameras.main.setBackgroundColor('#6b8f4e');
    this.L = getGameplayLayout(this.scale.width, this.scale.height);
    this._createShadowTexture();
    this._createDustTexture();
    this._createSmokeTexture();
    this._applyTheme();
    if (this.sound) this.sound.mute = !!this._muted;
    this._swipeStart = null;

    const L = this.L;
    // road covers play area; grass fills sides
    const roadKey = this.createRoadTexture();
    this.road = this.add.tileSprite(L.playRect.left, 0, L.playRect.width, this.scale.height, roadKey).setOrigin(0, 0).setDepth(0);
    this.grassLeft = this.add.tileSprite(0, 0, L.playRect.left, this.scale.height, 'grass_texture').setOrigin(0, 0).setDepth(0);
    this.grassRight = this.add.tileSprite(L.playRect.right, 0, Math.max(0, this.scale.width - L.playRect.right), this.scale.height, 'grass_texture').setOrigin(0, 0).setDepth(0);
    if (this._roadTint) { this.road.setTint(this._roadTint); this.grassLeft.setTint(this._roadTint); this.grassRight.setTint(this._roadTint); }

    this.laneGraphics = this.add.graphics().setDepth(1);
    this._drawLaneLines();
    this.laneGraphics.setVisible(DEBUG_LANES_DEFAULT);

    this.heroShadow = this.add.image(L.lanesX[1], this.scale.height * HERO_Y_RATIO + 36 * L.scale, 'shadow_soft').setDepth(5).setAlpha(0.35);
    const heroSrc = this.textures.get('v_player_tuktuk').getSourceImage();
    const laneW = L.lanesX[1] - L.lanesX[0];
    const heroScale = (laneW * HERO_SCALE_TO_LANE) / heroSrc.width;
    this.hero = this.add.image(L.lanesX[1], this.scale.height * HERO_Y_RATIO, 'v_player_tuktuk').setScale(heroScale).setDepth(10);
    this._heroBaseScaleX = heroScale; this._heroBaseScaleY = heroScale; this._heroBaseY = this.scale.height * HERO_Y_RATIO;
    this.heroShadow.setScale((this.hero.displayWidth * 0.85) / 80, (this.hero.displayHeight * 0.25) / 40);

    this.currentLane = 1; this._tweening = false; this._bufferedInput = 0;

    if (this._animQuality === 'high' && this.textures.exists('dust_tex')) {
      this.dustEmitter = this.add.particles(0, 0, 'dust_tex', { speed: { min: 10, max: 30 }, angle: { min: 200, max: 340 }, scale: { start: 0.4, end: 0 }, alpha: { start: 0.5, end: 0 }, lifespan: 400, frequency: 120, maxParticles: DUST_MAX_PARTICLES });
      this.dustEmitter.setDepth(4); this.dustEmitter.stop();
    } else { this.dustEmitter = null; }
    this._baseDustFreq = this.dustEmitter ? this.dustEmitter.frequency : 0;

    // Engine smoke / red steam (Step 20), generated texture and capped particle count.
    if (this.textures.exists('smoke_puff')) {
      this._smokeEmitter = this.add.particles(0, 0, 'smoke_puff', {
        speed: { min: HEAT.smokeSpeedMin, max: HEAT.smokeSpeedMax },
        angle: { min: 250, max: 290 },
        scale: { start: HEAT.smokeScaleStart, end: HEAT.smokeScaleEnd },
        alpha: { start: HEAT.smokeAlphaStart, end: HEAT.smokeAlphaEnd },
        lifespan: HEAT.smokeLifespanMs,
        frequency: HEAT.smokeFrequencyWarm,
        maxParticles: HEAT.smokeMaxParticles
      });
      this._smokeEmitter.setDepth(9);
      this._smokeEmitter.stop();
    } else { this._smokeEmitter = null; }

    /** @type {any} */ this.trafficGroup = this.add.group();
    this._initTrafficPool(); this._initGang(); this._initProps();

    this.hitboxGfx = this.add.graphics().setDepth(200);
    this.overlayGfx = this.add.graphics().setDepth(250);
    this.countdownBarBg = this.add.graphics().setDepth(260); this.countdownBarFill = this.add.graphics().setDepth(261);
    this.progressBarBg = this.add.graphics().setDepth(260); this.progressBarFill = this.add.graphics().setDepth(261);
    this.chaseText = this.add.text(this.scale.width / 2, 160, '', { fontSize: '28px', color: '#ff3333', stroke: '#000000', strokeThickness: 6, align: 'center', wordWrap: { width: this.scale.width - 40 } }).setOrigin(0.5).setDepth(300).setVisible(false);
    this.escapedText = this.add.text(this.scale.width / 2, this.scale.height / 2 - 80, '', { fontSize: '34px', color: '#44ff44', stroke: '#000000', strokeThickness: 6 }).setOrigin(0.5).setDepth(300).setVisible(false);
    this.levelBanner = this.add.text(this.scale.width / 2, 120, `LEVEL ${this.level}`, { fontSize: '40px', color: '#ffffff', stroke: '#000000', strokeThickness: 6 }).setOrigin(0.5).setDepth(300).setAlpha(0);
    this.levelCompleteText = this.add.text(this.scale.width / 2, this.scale.height / 2, '', { fontSize: '30px', color: '#ffff66', stroke: '#000000', strokeThickness: 6, align: 'center', wordWrap: { width: this.scale.width - 40 } }).setOrigin(0.5).setDepth(300).setVisible(false);
    const coinKey = uiIconKey('coin_counter');
    this._coinIcon = null;
    this._coinSrcH = 28;
    if (this.textures.exists(coinKey)) { this._coinIcon = this.add.image(this.scale.width - 12 - 36, 18, coinKey).setOrigin(1, 0.5).setDepth(300); const src = this.textures.get(coinKey).getSourceImage(); if (src && src.width && src.height) { this._coinIcon.setScale(Math.min(1, 28 / src.height)); this._coinSrcH = src.height; } }
    this.scoreText = this.add.text(this.scale.width - 12, 12, 'Score: 0', { fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(1, 0).setDepth(300);
    this.debugText = this.add.text(12, 12, '', { fontSize: '11px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.55)', padding: { x: 6, y: 4 } }).setDepth(100).setVisible(this._debugMode);

    // visual overlays
    this._gradeOverlay = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, this._gradeColor || 0xffffff, this._gradeAlpha || 0).setDepth(350);
    this._vignetteGfx = this.add.graphics().setDepth(351);
    if (this._animQuality !== 'low') {
      const vw = this.scale.width, vh = this.scale.height;
      this._vignetteGfx.fillStyle(0x000000, 0.18);
      this._vignetteGfx.fillRect(0, 0, vw, 40);
      this._vignetteGfx.fillRect(0, vh - 40, vw, 40);
      this._vignetteGfx.fillStyle(0x000000, 0.12);
      this._vignetteGfx.fillRect(0, 0, 30, vh);
      this._vignetteGfx.fillRect(vw - 30, 0, 30, vh);
    }
    this._streakGfx = this.add.graphics().setDepth(352);

    this.tweens.add({ targets: this.levelBanner, alpha: 1, duration: 400, ease: 'Back.easeOut' });
    this.time.delayedCall(1500, () => this.tweens.add({ targets: this.levelBanner, alpha: 0, y: 80, duration: 400 }));

    this.input.keyboard.on('keydown-L', () => this.laneGraphics.setVisible(!this.laneGraphics.visible));
    this.input.keyboard.on('keydown-D', () => this.debugText.setVisible(!this.debugText.visible));
    this.input.keyboard.on('keydown-H', () => { this._showHitboxes = !this._showHitboxes; if (!this._showHitboxes) this.hitboxGfx.clear(); });
    this.input.keyboard.on('keydown-Q', () => { this._animQuality = this._animQuality === 'high' ? 'low' : 'high'; if (this.dustEmitter && this._animQuality === 'low') this.dustEmitter.stop(); });
    this.input.keyboard.on('keydown-LEFT', () => this._queueLane(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this._queueLane(1));
    this.input.keyboard.on('keydown-A', () => this._queueLane(-1));
    this.input.keyboard.on('keydown-S', () => this._queueLane(1));
    this.input.keyboard.on('keydown-ESC', () => this._togglePause());
    this.input.keyboard.on('keydown-P', () => this._togglePause());
    this.input.keyboard.on('keydown-X', () => this.scene.start('GameOverScene', { level: this.level, finalScore: this._score, cause: 'HEAD_ON' }));
    this.input.keyboard.on('keydown-ONE', () => { this._spawnPaused = !this._spawnPaused; if (this._spawnTimer) this._spawnTimer.paused = this._spawnPaused; });
    this.input.keyboard.on('keydown-TWO', () => this.spawnTrafficRow(true));
    this.input.keyboard.on('keydown-THREE', () => this._spawnTestAhead());
    this.input.keyboard.on('keydown-FOUR', () => this._spawnTestSide());
    this.input.keyboard.on('keydown-FIVE', () => this._forceChase());
    this.input.keyboard.on('keydown-SIX', () => this._endChaseEarly());
    // Heat debug keys (Step 20)
    this.input.keyboard.on('keydown-Y', () => this._heat.setHeat(90));
    this.input.keyboard.on('keydown-U', () => this._heat.setHeat(100));
    this.input.keyboard.on('keydown-I', () => this._heat.setHeat(0));
    this.input.keyboard.on('keydown-E', () => this.scene.start('EndingScene', { finalScore: 12345 }));
    this.input.keyboard.on('keydown-M', () => this._toggleMute());
    this.input.keyboard.on('keydown-F', () => { if (window.__rataToggleFullscreen) window.__rataToggleFullscreen(); });
    // GAS (accelerate) / NITRO / brake keys
    this.input.keyboard.on('keydown-W', () => { if (this.time.now < this._inputIgnoredUntil) return; this._accelerating = true; });
    this.input.keyboard.on('keydown-UP', () => { if (this.time.now < this._inputIgnoredUntil) return; this._accelerating = true; });
    this.input.keyboard.on('keydown-SHIFT', () => { if (this.time.now < this._inputIgnoredUntil) return; if (this._heat.overheated) return; this._nitroActive = true; });
    this.input.keyboard.on('keydown-S', () => { this._braking = true; });
    this.input.keyboard.on('keyup-W', () => this._accelerating = false);
    this.input.keyboard.on('keyup-UP', () => this._accelerating = false);
    this.input.keyboard.on('keyup-SHIFT', () => this._nitroActive = false);
    this.input.keyboard.on('keyup-S', () => this._braking = false);
    // Horn (tuk-tuk peep)
    this.input.keyboard.on('keydown-SPACE', () => this._playSfx('horn', { volume: 0.5 }));

    // Engine loop follows the displayed speed (rate + volume).
    this._startEngineSound();
    this._startGameMusic();

    // Touch controls (touch devices only): big hold buttons + optional lane buttons.
    this._touch = createTouchControls(this, {
      onGas: (on) => { this._accelerating = on; },
      onBrake: (on) => { this._braking = on; },
      onNitro: (on) => { this._nitroActive = on; },
      onLane: (dir) => this._queueLane(dir),
      onPause: () => this._togglePause()
    });
    if (this._touch) {
      // Multi-touch: holding GAS while swiping needs at least 3 pointers.
      try { /** @type {any} */ (this.input).addPointer(2); } catch (e) {}
    }

    // Swipe to change lanes (anywhere on the road, 30px, horizontal-dominant).
    this.input.on('pointerdown', (p) => {
      if (this._touch && this._touch.hitTest(p.x, p.y)) return;
      this._swipeStart = { x: p.x, y: p.y };
      // Mouse/pen fallback keeps the old right-half hold-to-gas when there are no touch buttons.
      if (!this._touch && p.x > this.scale.width / 2) { this._accelerating = true; }
    });
    this.input.on('pointerup', (p) => {
      if (!this._touch && p.x > this.scale.width / 2) { this._accelerating = false; }
      if (!this._swipeStart) return;
      const dx = p.x - this._swipeStart.x;
      const dy = p.y - this._swipeStart.y;
      const threshold = this._touch ? 30 : SWIPE_MIN_PX;
      if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy)) {
        this._queueLane(dx > 0 ? 1 : -1);
      }
      this._swipeStart = null;
    });

    // Auto-pause when the tab is hidden or the window loses focus.
    this._onVisibility = () => { if (document.hidden) this._autoPause(); };
    this._onBlur = () => this._autoPause();
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('blur', this._onBlur);

    // Initialize HUD: speedometer, nitro bar, gang gap indicator
    this._initSpeedHUD();

    this._inputIgnoredUntil = this.time.now + 1500; // 1.5s get-ready delay
    this.scale.on('resize', this._onResize, this);
    this.time.delayedCall(SPAWN_START_DELAY_MS, () => { this._spawnTimer = this.time.addEvent({ delay: this._currentSpawnInterval, loop: true, callback: () => { if (!this._spawnPaused && !this._frozen && !this._levelComplete && !this._paused) this.spawnTrafficRow(); } }); });
    this.events.once('shutdown', () => {
      this.scale.off('resize', this._onResize, this);
      document.removeEventListener('visibilitychange', this._onVisibility);
      window.removeEventListener('blur', this._onBlur);
      if (this._touch) { this._touch.destroy(); this._touch = null; }
      this._stopEngineSound(); this._stopGameMusic(); this._cleanupAll();
    });
    this.events.once('destroy', () => { this.scale.off('resize', this._onResize, this); this._cleanupAll(); });
  }

  _autoPause() {
    if (this._paused || this._levelComplete || this._frozen || !this.sys.isActive()) return;
    this._togglePause();
  }

  // Apply the current quality caps (vehicle count, particles, shadows).
  _applyQualityCaps() {
    this._qualityCaps = qualityCaps();
    const caps = this._qualityCaps;
    if (this.dustEmitter && this._baseDustFreq) {
      try { this.dustEmitter.frequency = Math.round(this._baseDustFreq / Math.max(0.25, caps.particleScale)); } catch (e) {}
    }
    if (this.trafficGroup) {
      this.trafficGroup.getChildren().forEach((v) => { if (v.shadow) v.shadow.setVisible(caps.shadows); });
    }
  }

  _initSpeedHUD() {
    // Every HUD piece is anchored to the play area by _layoutHUD() (never the window edges).
    // Comic ink frames are drawn once per layout underneath the live HUD graphics.
    this._hudInkGfx = this.add.graphics().setDepth(199);
    // --- speedometer (bottom left) ---
    this._speedoGfx = this.add.graphics().setDepth(200);
    this._speedoNeedleGfx = this.add.graphics().setDepth(201);
    this._speedoNum = this.add.text(0, 0, '-- km/h', {
      fontFamily: COMIC.fontDisplay, fontSize: '13px', color: '#111111'
    }).setOrigin(0.5).setDepth(202);

    // --- gang gap bar (left column, above the speedometer) ---
    this._gapBarBg = this.add.graphics().setDepth(200);
    this._gapBarFill = this.add.graphics().setDepth(201);
    this._gapLabel = this.add.text(0, 0, 'GANG GAP', {
      fontFamily: COMIC.fontDisplay, fontSize: '11px', color: '#111111'
    }).setOrigin(0, 1).setDepth(202);
    createGangMarkerTexture(this);
    this._gapIcon = this.add.image(0, 0, 'gang_marker').setOrigin(0, 0.5).setDepth(203).setVisible(false);

    // --- heat gauge (left column, above the gang gap bar) ---
    this._heatGfx = this.add.graphics().setDepth(200);
    this._heatLabel = this.add.text(0, 0, 'HEAT', {
      fontFamily: COMIC.fontDisplay, fontSize: '10px', color: '#111111'
    }).setOrigin(0, 1).setDepth(202);
    this._heatLockText = this.add.text(0, 0, HEAT.lockedText, {
      fontFamily: COMIC.fontDisplay, fontSize: '10px', color: '#555555'
    }).setOrigin(1, 1).setDepth(203).setVisible(false);
    // ui_repair_tools may only be used if it is already loaded - never load it here.
    this._heatIcon = null;
    const heatIconKey = uiIconKey('repair_tools');
    if (this.textures.exists(heatIconKey)) {
      this._heatIcon = this.add.image(0, 0, heatIconKey).setOrigin(0, 0.5).setDepth(203);
    }

    // --- nitro bar (bottom right) ---
    this._nitroBg = this.add.graphics().setDepth(200);
    this._nitroFill = this.add.graphics().setDepth(201);
    this._nitroText = this.add.text(0, 0, 'NITRO 50%', {
      fontFamily: COMIC.fontDisplay, fontSize: '12px', color: '#111111'
    }).setOrigin(0.5, 1).setDepth(202);

    // --- GAS / NITRO hold buttons (bottom right, above the nitro bar) ---
    const mkHold = (label) => {
      const rect = this.add.rectangle(0, 0, HUD.btnW, HUD.btnH, COMIC.accentYellow, 0.95)
        .setStrokeStyle(3, COMIC.inkColor, 1).setDepth(210).setInteractive({ useHandCursor: true });
      const txt = this.add.text(0, 0, label, { fontFamily: COMIC.fontDisplay, fontSize: '12px', color: '#111111' }).setOrigin(0.5).setDepth(211);
      return { rect, txt };
    };
    const gas = mkHold('GAS');
    this._gasBtn = gas.rect; this._gasBtnText = gas.txt;
    const nb = mkHold('NITRO');
    this._nitroBtn = nb.rect; this._nitroBtnText = nb.txt;
    this._gasBtn.on('pointerdown', () => { if (this._heat.overheated) return; this._accelerating = true; });
    this._gasBtn.on('pointerup', () => { this._accelerating = false; });
    this._gasBtn.on('pointerout', () => { this._accelerating = false; });
    this._nitroBtn.on('pointerdown', () => { if (this._heat.overheated) return; this._nitroActive = true; });
    this._nitroBtn.on('pointerup', () => { this._nitroActive = false; });
    this._nitroBtn.on('pointerout', () => { this._nitroActive = false; });

    // --- pause button (top left) ---
    this._pauseBtnBg = this.add.circle(0, 0, HUD.pauseSize / 2, COMIC.paperColor, 0.95)
      .setStrokeStyle(3, COMIC.inkColor, 1).setDepth(210).setInteractive({ useHandCursor: true });
    this._pauseBtnIcon = this.add.graphics().setDepth(211);
    this._pauseBtnBg.on('pointerdown', () => this._togglePause());

    // --- centered status texts (inside the play area) ---
    this._heatStatusText = this.add.text(0, 0, '', {
      fontFamily: FONT_UI, fontSize: '22px', color: '#ff8844', stroke: '#000000', strokeThickness: 5
    }).setOrigin(0.5).setDepth(300).setVisible(false);
    this._overheatText = this.add.text(0, 0, '', {
      fontFamily: FONT_UI, fontSize: '26px', color: '#ff3333', stroke: '#000000', strokeThickness: 6
    }).setOrigin(0.5).setDepth(300).setVisible(false);
    this._heatHintText = this.add.text(0, 0, HEAT.hintText, {
      fontFamily: FONT_UI, fontSize: '14px', color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.55)', padding: { x: 8, y: 5 }
    }).setOrigin(0.5).setDepth(300).setVisible(false);

    this._layoutHUD();
  }

  // Anchor the whole HUD to the play area from layout.js and recompute on resize.
  _layoutHUD() {
    if (!this.L) return;
    const P = this.L.playRect;
    const hs = Math.min(1, P.width / HUD.baseWidth);
    this._hudScale = hs;
    const pad = Math.max(4, HUD.pad * hs);
    const left = P.left + pad;
    const right = P.right - pad;
    const top = P.top;
    const bottom = P.bottom - pad;
    const cx = (P.left + P.right) / 2;
    const fs = (n) => Math.max(8, Math.round(n * hs));

    // ---- top row ----
    const progX = left;
    const progY = top + HUD.progressY * hs;
    const progW = Math.max(20, right - left);
    const progH = Math.max(2, HUD.progressH * hs);
    const cdY = top + HUD.countdownY * hs;
    const cdH = Math.max(2, HUD.countdownH * hs);
    const pauseR = Math.max(8, (HUD.pauseSize * hs) / 2);
    const pauseX = left + pauseR;
    const pauseY = top + HUD.topRowY * hs + pauseR;
    const scoreSize = fs(HUD.scoreFontSize);
    const scoreY = top + HUD.topRowY * hs + HUD.scoreTopGap * hs;

    this._pauseBtnBg.setPosition(pauseX, pauseY).setScale(hs);
    this._pauseBtnIcon.clear();
    const pBarW = Math.max(2, HUD.pauseIconBarW * hs);
    const pBarH = Math.max(4, HUD.pauseIconBarH * hs);
    const barGap = HUD.pauseIconGap * hs;
    this._pauseBtnIcon.fillStyle(COMIC.inkColor, 1);
    this._pauseBtnIcon.fillRect(pauseX - barGap / 2 - pBarW, pauseY - pBarH / 2, pBarW, pBarH);
    this._pauseBtnIcon.fillRect(pauseX + barGap / 2, pauseY - pBarH / 2, pBarW, pBarH);

    this.scoreText.setPosition(right, scoreY).setFontSize(scoreSize);
    if (this._coinIcon) {
      const coinS = Math.min(hs, (scoreSize * 1.2) / Math.max(1, this._coinSrcH || 28));
      this._coinIcon.setScale(coinS).setPosition(right - this.scoreText.width - 6 * hs, scoreY + scoreSize * 0.5);
    }

    // ---- left column: speedometer -> gang gap -> heat (stacked upward) ----
    const line = Math.max(3, HUD.speedoLine * hs);
    const sr = Math.max(14, HUD.speedoRadius * hs);
    const speedoX = left + sr + line / 2;
    const speedoY = bottom - sr - line / 2;
    const gaugeW = Math.max(40, Math.min(HUD.gaugeWidth * hs, (right - left) * 0.5));
    const barH = Math.max(3, HUD.barH * hs);
    const labelSize = fs(HUD.labelFontSize);
    const heatLabelSize = fs(HUD.heatFontSize);
    const stackGap = Math.max(3, HUD.stackGap * hs);
    const gapBarY = speedoY - sr - stackGap - barH;
    const gapLabelY = gapBarY - 2 * hs;
    const heatBarY = gapLabelY - labelSize - stackGap - barH;
    const heatLabelY = heatBarY - 2 * hs;

    this._speedoNum.setFontSize(fs(HUD.speedoFontSize));
    this._gapLabel.setPosition(left + 22 * hs, gapLabelY).setFontSize(labelSize);
    this._gapIcon.setPosition(left, gapBarY + barH / 2).setScale(hs);
    this._heatLabel.setPosition(left + 12 * hs, heatLabelY).setFontSize(heatLabelSize);
    this._heatLockText.setPosition(left + gaugeW, heatLabelY).setFontSize(heatLabelSize);
    if (this._heatIcon) {
      this._heatIcon.setPosition(left, heatLabelY - heatLabelSize / 2)
        .setScale(Math.min(hs, (heatLabelSize * 1.3) / Math.max(1, this._heatIcon.height)));
    }

    // ---- right column: nitro bar + GAS/NITRO buttons ----
    const nitroW = Math.max(50, Math.min(HUD.nitroWidth * hs, (right - left) * 0.45));
    const nitroH = Math.max(4, HUD.nitroH * hs);
    const nitroX = right - nitroW;
    const nitroY = bottom - nitroH;
    const nitroFont = fs(HUD.nitroFontSize);
    this._nitroText.setFontSize(nitroFont).setPosition(nitroX + nitroW / 2, nitroY - 2 * hs);

    const btnW = Math.max(28, HUD.btnW * hs);
    const btnH = Math.max(12, HUD.btnH * hs);
    const btnGap = HUD.btnGap * hs;
    const gasX = right - btnW / 2;
    const nitroBtnX = right - btnW - btnGap - btnW / 2;
    const btnY = nitroY - nitroFont - 8 * hs - btnH / 2;
    const btnFont = fs(HUD.btnFontSize);
    /** @type {any[]} */
    const btnDefs = [[this._gasBtn, this._gasBtnText, gasX], [this._nitroBtn, this._nitroBtnText, nitroBtnX]];
    // The touch controls replace the on-screen HUD buttons on touch devices.
    const touch = !!this._touch;
    btnDefs.forEach(([rect, txt, x]) => {
      rect.setPosition(x, btnY).setScale(hs).setVisible(!touch);
      txt.setPosition(x, btnY).setFontSize(btnFont).setVisible(!touch);
    });

    // ---- centered texts and overlays ----
    const statusSize = fs(HUD.statusFontSize);
    this._heatStatusText.setPosition(cx, top + P.height * 0.3).setFontSize(statusSize);
    this._overheatText.setPosition(cx, top + P.height * 0.3 + statusSize * 1.6).setFontSize(fs(HUD.overheatFontSize));
    this._heatHintText.setPosition(cx, top + HUD.hintTopOffset * hs).setFontSize(fs(HUD.hintFontSize)).setWordWrapWidth(P.width - 24, true);

    if (this.chaseText) this.chaseText.setPosition(cx, top + P.height * 0.18).setWordWrapWidth(P.width - 40, true);
    if (this.escapedText) this.escapedText.setPosition(cx, top + P.height * 0.42);
    if (this.levelBanner) this.levelBanner.setPosition(cx, top + P.height * 0.1);
    if (this.levelCompleteText) this.levelCompleteText.setPosition(cx, top + P.height * 0.5).setWordWrapWidth(P.width - 40, true);
    if (this.debugText) this.debugText.setPosition(left, pauseY + pauseR + 8 * hs);

    // ---- rects (design boxes) used by the automated overlap check ----
    const rr = (x, y, w, h) => ({ x, y, w: Math.max(0, w), h: Math.max(0, h) });
    this._hudRects = {
      progress: rr(progX, progY, progW, progH),
      countdown: rr(progX, cdY, progW, cdH),
      pause: rr(pauseX - pauseR, pauseY - pauseR, pauseR * 2, pauseR * 2),
      score: rr(right - this.scoreText.width, scoreY, this.scoreText.width, scoreSize),
      speedo: rr(speedoX - sr - line / 2, speedoY - sr - line / 2, (sr + line / 2) * 2, (sr + line / 2) * 2),
      gap: rr(left, gapLabelY - labelSize, gaugeW, gapBarY + barH - (gapLabelY - labelSize)),
      heat: rr(left, heatLabelY - heatLabelSize, gaugeW, heatBarY + barH - (heatLabelY - heatLabelSize)),
      nitro: rr(nitroX, nitroY - nitroFont, nitroW, nitroH + nitroFont),
      ...(this._touch ? {} : {
        gasBtn: rr(gasX - btnW / 2, btnY - btnH / 2, btnW, btnH),
        nitroBtn: rr(nitroBtnX - btnW / 2, btnY - btnH / 2, btnW, btnH)
      })
    };

    // ---- geometry used by the per-frame drawing ----
    this._hud = {
      hs, pad, left, right, top, bottom, cx,
      progX, progY, progW, progH, cdY, cdH,
      speedoX, speedoY, sr, line,
      gapX: left, gapBarY, gapBarW: gaugeW, barH,
      heatX: left, heatBarY, heatBarW: gaugeW, heatLabelY,
      nitroX, nitroY, nitroW, nitroH,
      scoreX: right, scoreY, scoreSize,
      scoreBoxW: Math.max(this.scoreText.width, 110 * hs),
      nitroTextH: this._nitroText.height
    };

    this._drawHudInk();
  }

  // Static comic ink frames for the HUD (thick borders, halftone, slanted edges).
  // Redrawn only on layout/resize - the live bars stay separate per-frame graphics.
  _drawHudInk() {
    const g = this._hudInkGfx;
    const hud = this._hud;
    if (!g || !hud) return;
    g.clear();
    const skew = 3 * hud.hs;
    const box = (x, y, w, h) => {
      const pts = [
        { x: x + skew, y },
        { x: x + w, y: y + skew * 0.5 },
        { x: x + w - skew, y: y + h },
        { x, y: y + h - skew * 0.5 }
      ];
      g.fillStyle(COMIC.paperColor, 0.94);
      g.fillPoints(pts, true);
      g.lineStyle(Math.max(2, 3 * hud.hs), COMIC.inkColor, 1);
      g.strokePoints(pts, true);
      halftoneFill(g, x + 4, y + 3, Math.min(w - 8, 30), Math.min(h - 6, 10), { spacing: 6, radius: 1, alpha: 0.14 });
    };
    // left column: gang gap + heat gauge
    box(hud.gapX - 4, hud.gapBarY - 16 * hud.hs, hud.gapBarW + 8, hud.barH + 22 * hud.hs);
    box(hud.heatX - 4, hud.heatBarY - 16 * hud.hs, hud.heatBarW + 8, hud.barH + 22 * hud.hs);
    // right column: nitro bar
    box(hud.nitroX - 4, hud.nitroY - hud.nitroTextH - 4 * hud.hs, hud.nitroW + 8, hud.nitroH + hud.nitroTextH + 10 * hud.hs);
    // speedometer dial
    g.fillStyle(COMIC.paperColor, 0.88);
    g.fillCircle(hud.speedoX, hud.speedoY, hud.sr + hud.line / 2 + 3);
    g.lineStyle(Math.max(2, 3 * hud.hs), COMIC.inkColor, 1);
    g.strokeCircle(hud.speedoX, hud.speedoY, hud.sr + hud.line / 2 + 3);
    // progress strip
    g.fillStyle(COMIC.paperColor, 0.8);
    g.fillRect(hud.progX - 2, hud.progY - 2, hud.progW + 4, hud.progH + 4);
    g.lineStyle(2, COMIC.inkColor, 1);
    g.strokeRect(hud.progX - 2, hud.progY - 2, hud.progW + 4, hud.progH + 4);
    // score caption
    box(hud.scoreX - hud.scoreBoxW - 2, hud.scoreY - 3, hud.scoreBoxW + 4, hud.scoreSize + 6);
  }

  _updateSpeedHUD(time) {
    const hud = this._hud;
    if (!hud || !this._heat) return;

    // --- speedometer: unchanged arc, plus a needle colored by heat ---
    const speed = this._currentSpeedKmh;
    const startA = Math.PI * 0.75;
    const endA = Math.PI * 2.25;
    const maxSpeed = Math.max(1, this.nitroTopSpeed);
    const pct = Math.max(0, Math.min(1, speed / maxSpeed));
    const speedColor = speed < this.safeSpeed ? 0xff4444 : (speed < this.topSpeed ? 0xffd700 : 0xff8800);
    const g = this._speedoGfx;
    g.clear();
    g.lineStyle(hud.line, 0x111111, 1);
    g.beginPath();
    g.arc(hud.speedoX, hud.speedoY, hud.sr, startA, endA, false);
    g.strokePath();
    g.lineStyle(Math.max(2, hud.line * 0.7), speedColor, 1);
    g.beginPath();
    g.arc(hud.speedoX, hud.speedoY, hud.sr, startA, startA + (endA - startA) * pct, false);
    g.strokePath();
    this._speedoNum.setPosition(hud.speedoX, hud.speedoY + hud.sr * 0.35).setText(`${speed.toFixed(0)} km/h`);
    this._speedoNum.setColor('#111111');

    const needleA = startA + (endA - startA) * pct;
    const needleColor = this._heat.overheated ? 0xff2222 : (this._heat.heat > HEAT.warmThreshold ? 0xff8800 : 0x111111);
    const ng = this._speedoNeedleGfx;
    ng.clear();
    ng.lineStyle(Math.max(1, hud.line * 0.3), needleColor, 1);
    ng.beginPath();
    ng.moveTo(hud.speedoX, hud.speedoY);
    ng.lineTo(hud.speedoX + Math.cos(needleA) * (hud.sr - hud.line), hud.speedoY + Math.sin(needleA) * (hud.sr - hud.line));
    ng.strokePath();

    // --- nitro bar (bottom right) ---
    const nitroPct = Math.max(0, Math.min(100, this._nitroLevel));
    this._nitroBg.clear();
    this._nitroBg.fillStyle(COMIC.inkColor, 1);
    this._nitroBg.fillRect(hud.nitroX - 2, hud.nitroY - 2, hud.nitroW + 4, hud.nitroH + 4);
    this._nitroBg.fillStyle(COMIC.paperColor, 1);
    this._nitroBg.fillRect(hud.nitroX, hud.nitroY, hud.nitroW, hud.nitroH);
    this._nitroFill.clear();
    this._nitroFill.fillStyle(this._nitroActive ? 0xffd700 : 0x44dd44, 1);
    this._nitroFill.fillRect(hud.nitroX, hud.nitroY, hud.nitroW * nitroPct / 100, hud.nitroH);
    this._nitroText.setText(`NITRO ${nitroPct.toFixed(0)}%`);

    // --- gang gap bar (left column) ---
    const gapPct = Math.max(0, Math.min(1, this._gangGap / Speed.GANG_GAP.start));
    const gapColor = this._gangGapDirection < 0 ? 0xff2222 : (this._gangGapDirection > 0 ? 0x44dd44 : 0xffff00);
    this._gapBarBg.clear();
    this._gapBarBg.fillStyle(COMIC.inkColor, 1);
    this._gapBarBg.fillRect(hud.gapX - 2, hud.gapBarY - 2, hud.gapBarW + 4, hud.barH + 4);
    this._gapBarBg.fillStyle(COMIC.paperColor, 1);
    this._gapBarBg.fillRect(hud.gapX, hud.gapBarY, hud.gapBarW, hud.barH);
    this._gapBarFill.clear();
    this._gapBarFill.fillStyle(gapColor, 0.95);
    this._gapBarFill.fillRect(hud.gapX, hud.gapBarY, hud.gapBarW * gapPct, hud.barH);

    // --- heat gauge ---
    this._updateHeatHUD(time);

    // --- dim the GAS/NITRO buttons while locked ---
    const dim = this._heat.overheated ? 0.35 : 1;
    [this._gasBtn, this._gasBtnText, this._nitroBtn, this._nitroBtnText].forEach((o) => o.setAlpha(dim));
  }

  _updateHeatHUD(time) {
    const hud = this._hud;
    const g = this._heatGfx;
    if (!hud || !g) return;
    const value = this._heat.heat;
    const col = heatColor(value);
    const x = hud.heatX;
    const y = hud.heatBarY;
    const w = hud.heatBarW;
    const h = hud.barH;

    g.clear();
    // ink frame + cream backing
    g.fillStyle(COMIC.inkColor, 1);
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(COMIC.paperColor, 1);
    g.fillRect(x, y, w, h);
    // safe band (below WARM) + tick where the safe band ends
    g.fillStyle(0x44cc44, 0.28);
    g.fillRect(x, y, w * (HEAT.warmThreshold / HEAT.max), h);
    // fill
    g.fillStyle(col, 1);
    g.fillRect(x, y, w * (value / HEAT.max), h);
    const tickX = x + w * (HEAT.warmThreshold / HEAT.max);
    g.fillStyle(COMIC.inkColor, 0.9);
    g.fillRect(tickX - 1, y - 2, 2, h + 4);
    // border: flashing red above the HOT threshold
    if (value >= HEAT.hotThreshold) {
      const pulse = this._animQuality === 'low' ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(time * 0.001 * Math.PI * HEAT.hotTextPulseHz));
      g.lineStyle(2, 0xff2222, pulse);
      g.strokeRect(x - 3, y - 3, w + 6, h + 6);
    }
    // thermometer icon (code-drawn unless ui_repair_tools was already loaded)
    if (!this._heatIcon) {
      const ix = x + 4;
      const iy = hud.heatLabelY;
      g.fillStyle(COMIC.inkColor, 0.9);
      g.fillRect(ix, iy - 8, 3, 6);
      g.fillCircle(ix + 1.5, iy - 9, 2.5);
      g.fillStyle(col, 1);
      g.fillRect(ix + 0.8, iy - 7, 1.4, 5);
      g.fillCircle(ix + 1.5, iy - 9, 1.4);
    }
    // grey LOCKED text while overheated
    this._heatLockText.setVisible(this._heat.overheated);
  }

  _updateGangGapIndicator(belowThreshold) {
    if (!this._gapIcon) return;
    this._gapIcon.setVisible(belowThreshold);
    if (belowThreshold) {
      const pulse = Math.abs(Math.sin(this.time.now * 0.01)) * 0.3 + 0.7;
      this._gapIcon.setAlpha(pulse);
    } else {
      this._gapIcon.setAlpha(1);
    }
  }

  _applyTheme() {
    const theme = this.cfg.theme || 'city';
    const tintMap = { city: 0xffffff, market: 0xfff5e6, school: 0xf0fff0, flowers: 0xe8ffe8, dusk: 0x99aacc };
    this._roadTint = tintMap[theme] || 0xffffff;
    const gradeMap = { city: 0xfff2cc, market: 0xffd9a6, school: 0xd8f5dc, flowers: 0xe0ffe0, dusk: 0x6b7fa3 };
    this._gradeColor = gradeMap[theme] || 0xffffff;
    this._gradeAlpha = theme === 'dusk' ? 0.14 : 0.05;
  }

  _initProps() {
    /** @type {any[]} */ this.propGroup = [];
    const keysByTheme = { city: ['flag_awning', 'sidewalk'], market: ['market_stall', 'flag_awning'], school: ['schoolchildren', 'sidewalk'], flowers: ['flower_strip', 'flag_tree'], dusk: ['flower_strip', 'flag_tree', 'market_stall'] };
    this._propKeysPool = keysByTheme[this.cfg.theme] || ['flag_tree'];
    this._lastPropKey = null;
    const firstKey = this.textures.exists(this._propKeysPool[0]) ? this._propKeysPool[0] : 'shadow_soft';
    for (let i = 0; i < 6; i++) {
      const p = /** @type {any} */ (this.add.image(-300, -300, firstKey).setDepth(2).setVisible(false));
      p.shadow = this.add.image(-300, -300, 'shadow_soft').setDepth(1).setVisible(false).setAlpha(0.22);
      p._propKey = null;
      this.propGroup.push(p);
    }
    this._propSpawnT = 0;
    this._propSpawnInterval = 2200;
  }

  _initGang() {
    /** @type {any[]} */ this.gangGroup = [];
    const keys = ['gang_left', 'gang_center', 'gang_right'];
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const laneW = L.lanesX[1] - L.lanesX[0];
    keys.forEach((k) => {
      const src = this.textures.exists(k) ? this.textures.get(k).getSourceImage() : null;
      const g = /** @type {any} */ (this.add.image(-300, this.scale.height + 200, k).setDepth(7).setVisible(false));
      if (src) g.setScale((laneW * 0.7) / src.width);
      g._bobPhase = Math.random() * Math.PI * 2; g._wobblePhase = Math.random() * Math.PI * 2;
      this.gangGroup.push(g);
    });
  }

  _forceChase() { if (this.chaseSM.getState() === CHASE_STATES.NORMAL && !this._levelComplete) this._startChase(); }
  _endChaseEarly() { if (this.chaseSM.getState() === CHASE_STATES.CHASED) this._endChaseSuccess(); }

  _startChase() {
    this.chaseSM.startChase(this.cfg.chaseDuration);
    this.chaseText.setText('THE GANG IS CHASING!').setVisible(true);
    this.time.delayedCall(1500, () => this.chaseText.setVisible(false));
    this.cameras.main.shake(250, 0.006);
    try { if (this.sound && this.cache.audio.exists('gang_siren')) { this.sound.stopByKey('gang_siren'); this.sound.play('gang_siren', { loop: true, volume: 0.5 }); } } catch(e) {}
    this.gangGroup.forEach((g, i) => { g.setVisible(true); g.setPosition(this.hero.x + (i - 1.5) * 55, this.scale.height + 80 + i * 25); });
  }

  _endChaseSuccess() {
    this.chaseSM.endChaseToNormal(CHASE_GRACE_MS);
    this._score += ESCAPE_BONUS; this.scoreText.setText(`Score: ${this._score}`);
    if (this._heat) this._heat.applyDelta(-HEAT.escapedCool);
    try { if (this.sound) this.sound.stopByKey('gang_siren'); } catch(e) {}
    this._playSfx('escaped');
    try { vibrate(60); } catch (e) {}
    this.escapedText.setText(`ESCAPED! +${ESCAPE_BONUS}`).setVisible(true);
    this.time.delayedCall(1000, () => this.escapedText.setVisible(false));
  }

  _triggerGameOver(cause) {
    if (this.chaseSM.getState() === CHASE_STATES.GAME_OVER || this._frozen) return;
    this._deathCause = cause; this.chaseSM.setGameOver(); this._frozen = true;
    if (this._spawnTimer) this._spawnTimer.paused = true;
    this._onHeatRunEnd();
    try { if (this.sound) this.sound.stopByKey('gang_siren'); } catch(e) {}
    this._stopNitroSound();
    this._stopEngineSound();
    this._stopGameMusic();
    this._playSfx('whencrash');
    this.gangGroup.forEach((g) => g.setVisible(false));
    if (this.dustEmitter) this.dustEmitter.stop();
    this.tweens.add({ targets: this.hero, angle: CRASH_SPIN_DEG, x: this.hero.x + 10, duration: CRASH_SPIN_MS, ease: 'Quad.easeOut' });
    this.time.delayedCall(CRASH_SPIN_MS, () => this.cameras.main.flash(CRASH_WHITE_MS, 255, 255, 255));
    this.time.delayedCall(CRASH_TOTAL_WAIT_MS, () => { this.cameras.main.fade(CRASH_FADE_MS, 0, 0, 0); this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.start('GameOverScene', { level: this.level, finalScore: this._score, cause: this._deathCause }); }); });
  }

  _onLevelComplete() {
    if (this._levelComplete) return;
    this._levelComplete = true; this._frozen = true;
    if (this._spawnTimer) this._spawnTimer.paused = true;
    this._stopEngineSound();
    this._stopGameMusic();
    this._onHeatRunEnd();
    // persist progression so Continue / the level select unlock the next level
    try {
      const cur = parseInt(localStorage.getItem('rata_maxlevel') || '1', 10) || 1;
      if (this.level + 1 > cur) localStorage.setItem('rata_maxlevel', String(Math.min(5, this.level + 1)));
    } catch (e) {}
    this.chaseSM.setGameOver();
    try { if (this.sound) this.sound.stopByKey('gang_siren'); } catch (e) {}
    this._stopNitroSound();
    this._playSfx('level_complete');
    this.gangGroup.forEach((g) => g.setVisible(false));
    if (this.dustEmitter) this.dustEmitter.stop();
    this._score += LEVEL_COMPLETE_BONUS; this.scoreText.setText('Score: ' + this._score);
    const book = this._comicBook();
    if (book) { this._comicLevelComplete(book); return; }
    this.levelCompleteText.setText('LEVEL ' + this.level + ' COMPLETE!\n+' + LEVEL_COMPLETE_BONUS + '\nScore: ' + this._score).setVisible(true);
    const nextK = uiIconKey('next_mission');
    if (this.textures.exists(nextK)) {
      const nx = this.add.image(this.scale.width / 2, this.scale.height / 2 + 120, nextK).setDepth(400).setInteractive({ useHandCursor: true });
      const s = this.textures.get(nextK).getSourceImage();
      if (s && s.width && s.height) nx.setScale(Math.min(1, 220 / s.width));
      nx.on('pointerdown', () => { if (this._levelCompleteTimer) { this._levelCompleteTimer.remove(false); this._levelCompleteTimer = null; } nx.destroy(); this._goNextLevel(); });
    }
    this._levelCompleteTimer = this.time.delayedCall(2000, () => { this._goNextLevel(); });
  }

  _goNextLevel() {
    if (this.level >= 5) this.scene.start('EndingScene', { finalScore: this._score });
    else this.scene.start('LevelIntroScene', { level: this.level + 1 });
  }

  // ---------- comic level-clear panel (Step 22, phase 6) ----------

  _comicBook() {
    try {
      const comic = /** @type {any} */ (this.scene.get('ComicScene'));
      return comic && comic.book ? comic.book : null;
    } catch (e) {
      return null;
    }
  }

  async _comicLevelComplete(book) {
    this._comicBuildLevelClear(book);
    // fade the frozen game to black, then hand the screen to the comic book
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', async () => {
      this.cameras.main.setVisible(false);
      await book.exitGameplay('levelclear');
    });
  }

  _comicBuildLevelClear(book) {
    const comic = /** @type {any} */ (this.scene.get('ComicScene'));
    if (!comic || !comic.book) return;
    const P = book.getPanel('levelclear');
    if (!P) return;
    const c = comic.add.container(P.x + P.w / 2, P.y + P.h / 2).setDepth(10);
    book.attach('levelclear', c);
    /** @type {string[]} */ this._comicPanelIds = ['levelclear'];
    this.events.once('shutdown', () => {
      (this._comicPanelIds || []).forEach((id) => book.detach(id));
      this._comicPanelIds = [];
    });

    comicText(comic, c, 0, -P.h * 0.34, 'LEVEL CLEARED!', Math.round(P.h * 0.15), { color: '#e63946' });
    captionBox(comic, c, -P.w * 0.4, -P.h * 0.06, P.w * 0.8, 44,
      `SCORE ${this._score}  ·  LEVEL BONUS +${LEVEL_COMPLETE_BONUS}`, { fontSize: 19 });
    comicText(comic, c, 0, P.h * 0.16, `LEVEL ${this.level} OF 5`, 18, { fontFamily: COMIC.fontCaption });
    captionButton(comic, c, 0, P.h * 0.38, 220, 44, 'NEXT ▶', () => this._goNextLevel(), { fontSize: 22 });
  }

  _scheduleRoadTextureRefresh() {
    if (!this.road || !this.road.scene) return;
    if (this._roadRefreshTimer) this._roadRefreshTimer.remove(false);
    this._roadRefreshTimer = this.time.delayedCall(120, () => {
      this._roadRefreshTimer = null;
      if (!this.road || !this.road.scene) return;
      const prevKey = this.road.texture && this.road.texture.key;
      const key = this.createRoadTexture();
      if (this.road.texture.key !== key) this.road.setTexture(key);
      const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
      this.road.setPosition(L.playRect.left, 0);
      this.road.setSize(L.playRect.width, this.scale.height);
      // release the texture generated for the previous width (only the road uses these keys)
      if (prevKey && prevKey !== key && prevKey.indexOf('road_texture_') === 0 && this.textures.exists(prevKey)) {
        this.textures.remove(prevKey);
      }
    });
  }

  _onResize(gameSize) {
    const w = gameSize?.width ?? this.scale.width;
    const h = gameSize?.height ?? this.scale.height;
    this.L = getGameplayLayout(w, h);
    const L = this.L;
    // Cheap, immediate reflow with the current texture. The road texture itself is regenerated
    // once resizing settles (_scheduleRoadTextureRefresh), so dragging the window does not
    // allocate one texture per pixel width.
    if (this.road && this.road.scene) { this.road.setPosition(L.playRect.left, 0); this.road.setSize(L.playRect.width, h); }
    if (this.grassLeft && this.grassLeft.scene) { this.grassLeft.setPosition(0, 0); this.grassLeft.setSize(L.playRect.left, h); }
    if (this.grassRight && this.grassRight.scene) { this.grassRight.setPosition(L.playRect.right, 0); this.grassRight.setSize(Math.max(0, w - L.playRect.right), h); }
    if (this.laneGraphics && this.laneGraphics.scene) this._drawLaneLines();
    this._scheduleRoadTextureRefresh();
    // reset dynamic position-sensitive objects to avoid glitches
    try {
      if (this.trafficGroup) {
        /** @type {any[]} */ (this.trafficGroup.getChildren()).forEach((v) => {
          if (v.active) { v.setActive(false).setVisible(false).setPosition(-100,-100); }
          if (v.shadow) v.shadow.setActive(false).setVisible(false).setPosition(-100,-100);
        });
      }
      this._seenVehicles && this._seenVehicles.clear && this._seenVehicles.clear();
    } catch (e) {}
    try {
      if (this.propGroup) {
        this.propGroup.forEach((p) => { p.setVisible(false); if (p.shadow) p.shadow.setVisible(false); });
      }
    } catch (e) {}
    try {
      if (this.gangGroup) {
        this.gangGroup.forEach((g, i) => {
          if (g.visible) g.setPosition(this.hero.x + (i - 1.5) * 55 * L.scale, h + 80 + i * 25);
        });
      }
    } catch (e) {}
    if (this.hero && typeof this.currentLane === 'number') {
      const tx = L.lanesX[this.currentLane] ?? L.lanesX[1];
      this._heroBaseY = h * HERO_Y_RATIO;
      if (this.textures.exists('v_player_tuktuk')) {
        const heroSrc = this.textures.get('v_player_tuktuk').getSourceImage();
        const laneW = L.lanesX[1] - L.lanesX[0];
        if (heroSrc && laneW > 0) {
          const heroScale = (laneW * HERO_SCALE_TO_LANE) / heroSrc.width;
          this.hero.setScale(heroScale);
          this._heroBaseScaleX = heroScale;
          this._heroBaseScaleY = heroScale;
        }
      }
      this.hero.setPosition(tx, this._heroBaseY);
      if (this.heroShadow) {
        this.heroShadow.setPosition(tx + 2 * L.scale, this._heroBaseY + 36 * L.scale);
        if (this.hero.displayWidth > 0) {
          this.heroShadow.setScale((this.hero.displayWidth * 0.85) / 80, (this.hero.displayHeight * 0.25) / 40);
        }
      }
    }
    if (this._hud) this._layoutHUD();
    if (this._touch) this._touch.layout();
    if (this._gradeOverlay) { this._gradeOverlay.setPosition(w/2,h/2); this._gradeOverlay.setSize(w,h); }
    if (this._vignetteGfx && this._animQuality !== 'low') {
      this._vignetteGfx.clear();
      this._vignetteGfx.fillStyle(0x000000, 0.18);
      this._vignetteGfx.fillRect(0, 0, w, 40);
      this._vignetteGfx.fillRect(0, h - 40, w, 40);
      this._vignetteGfx.fillStyle(0x000000, 0.12);
      this._vignetteGfx.fillRect(0, 0, 30, h);
      this._vignetteGfx.fillRect(w - 30, 0, 30, h);
    }
    if (this._streakGfx) this._streakGfx.clear();
  }

  _cleanupAll() {
    this.chaseSM.reset();
    try { if (this.sound) this.sound.stopByKey('gang_siren'); } catch(e) {}
    this._stopNitroSound();
    if (this._spawnTimer) this._spawnTimer.remove(false);
    if (this._roadRefreshTimer) { this._roadRefreshTimer.remove(false); this._roadRefreshTimer = null; }
    if (this._levelCompleteTimer) { this._levelCompleteTimer.remove(false); this._levelCompleteTimer = null; }
    if (this.dustEmitter) { this.dustEmitter.stop(); this.dustEmitter.destroy(); this.dustEmitter = null; }
    if (this._smokeEmitter) { this._smokeEmitter.stop(); this._smokeEmitter.destroy(); this._smokeEmitter = null; this._smokeOn = false; }
  }

  _stopNitroSound() {
    if (this._nitroSoundPlaying) {
      try { if (this.sound) this.sound.stopByKey(this._nitroWhooshKey); } catch (e) {}
      this._nitroSoundPlaying = false;
    }
  }

  createRoadTexture() {
    // Pure texture factory: builds (or reuses) the road texture for the current play area width
    // and returns its key. It must never touch this.road - a restart can leave this.road pointing
    // at a TileSprite that was already destroyed by the previous shutdown.
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const W = Math.max(64, Math.floor(L.playRect.width));
    const key = `road_texture_${W}`;
    if (this.textures.exists(key)) {
      this._roadTexKey = key;
      return key;
    }
    const H = 256;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x2e3238, 1);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1200; i++) {
      const c = Phaser.Math.RND.pick([0x3a3f46, 0x282c31, 0x333840]);
      g.fillStyle(c, Phaser.Math.FloatBetween(0.12, 0.4));
      g.fillRect(Phaser.Math.Between(0, W - 1), Phaser.Math.Between(0, H - 1), Phaser.Math.Between(1, 3), Phaser.Math.Between(1, 3));
    }
    // positions in texture space: map from layout (relative to playRect.left) to 0..W
    const edgeL = L.edgeL - L.playRect.left;
    const edgeR = L.edgeR - L.playRect.left;
    const lanesX = L.lanesX.map(x => x - L.playRect.left);
    g.fillStyle(0x8a8a82, 1);
    g.fillRect(edgeL - 10, 0, 10, H);
    g.fillRect(edgeR, 0, 10, H);
    g.fillStyle(0xbdbdb5, 0.6);
    g.fillRect(edgeL - 10, 0, 2, H);
    g.fillRect(edgeR + 8, 0, 2, H);
    g.fillStyle(0x4a4a44, 0.5);
    g.fillRect(edgeL - 2, 0, 2, H);
    g.fillRect(edgeR, 0, 2, H);
    g.fillStyle(0xeeeeee, 0.95);
    g.fillRect(edgeL, 0, 4, H);
    g.fillRect(edgeR - 4, 0, 4, H);
    for (let l = 0; l < 3; l++) {
      const x = (lanesX[l] + lanesX[l + 1]) / 2;
      for (let y = 0; y < H; y += 64) {
        g.fillStyle(0xd8d8d8, Phaser.Math.FloatBetween(0.55, 0.9));
        g.fillRect(x - 3, y + Phaser.Math.Between(0, 2), 6, 28);
      }
    }
    g.generateTexture(key, W, H);
    g.destroy();
    this._roadTexKey = key;
    // grass textures (once)
    if (!this.textures.exists('grass_texture')) {
      const gg = this.make.graphics({ x: 0, y: 0 }, false);
      gg.fillStyle(0x6b8f4e, 1);
      gg.fillRect(0, 0, 160, H);
      for (let i = 0; i < 500; i++) {
        const c = Phaser.Math.RND.pick([0x7ba05b, 0x587a3c, 0x6f9950, 0x4f6f38]);
        gg.fillStyle(c, Phaser.Math.FloatBetween(0.3, 0.7));
        gg.fillRect(Phaser.Math.Between(0, 159), Phaser.Math.Between(0, H - 1), Phaser.Math.Between(2, 5), Phaser.Math.Between(2, 5));
      }
      for (let i = 0; i < 80; i++) {
        gg.fillStyle(Phaser.Math.RND.pick([0xffe082, 0xffffff, 0x8d6e63]), 0.6);
        gg.fillCircle(Phaser.Math.Between(5, 155), Phaser.Math.Between(0, H - 1), Phaser.Math.Between(1, 2));
      }
      gg.generateTexture('grass_texture', 160, H);
      gg.destroy();
    }
    if (!this.textures.exists('grass_edge_tex')) {
      const ge = this.make.graphics({ x: 0, y: 0 }, false);
      ge.fillStyle(0x5a7a42, 1);
      ge.fillRect(0, 0, 24, H);
      for (let i = 0; i < 120; i++) { ge.fillStyle(0x4e6b38, 0.5); ge.fillRect(Phaser.Math.Between(0, 23), Phaser.Math.Between(0, H - 1), 3, 3); }
      ge.generateTexture('grass_edge_tex', 24, H);
      ge.destroy();
    }
    return key;
  }

  _drawLaneLines() {
    this.laneGraphics.clear();
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    this.laneGraphics.lineStyle(2, 0xffffff, 0.25);
    L.lanesX.forEach((x) => { this.laneGraphics.beginPath(); this.laneGraphics.moveTo(x, 0); this.laneGraphics.lineTo(x, this.scale.height); this.laneGraphics.strokePath(); });
  }

  _initTrafficPool() { for (let i = 0; i < 24; i++) { const img = /** @type {any} */ (this.add.image(-100, -100, 'v_kandy_bus').setActive(false).setVisible(false).setDepth(6)); img.shadow = this.add.image(-100, -100, 'shadow_soft').setActive(false).setVisible(false).setDepth(5).setAlpha(0.35); img.trafficKey = null; img.vehicleSpeed = 0; img.lane = -1; img._hitId = i; this.trafficGroup.add(img); } }
  _pickTrafficKey() { const allowed = this.cfg.variety || ['cars_tuktuks', 'buses', 'motorcycles', 'carts']; const entries = Object.entries(TRAFFIC_TYPES).filter(([, v]) => allowed.includes(v.group)); const pool = entries.length ? entries : Object.entries(TRAFFIC_TYPES); const total = pool.reduce((s, [, v]) => s + v.weight, 0); let r = Phaser.Math.FloatBetween(0, total); for (const [key, v] of pool) { r -= v.weight; if (r <= 0) return key; } return pool[0][0]; }
  spawnTrafficRow(forceSingle = false) {
    if (this.trafficGroup) {
      const activeCount = this.trafficGroup.getChildren().filter((v) => v.active).length;
      if (activeCount >= this._qualityCaps.maxVehicles) return;
    }
    const maxB = this.cfg.maxBlocked || 2; const maxBlocked = forceSingle ? 1 : (this._lastRowBlockedCount >= maxB ? Phaser.Math.Between(1, Math.max(1, maxB - 1)) : Phaser.Math.Between(1, maxB)); const lanes = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]).slice(0, Math.min(maxBlocked, 3)); lanes.forEach((lane) => this._spawnVehicle(lane, this._pickTrafficKey())); this._lastRowBlockedCount = lanes.length; this._currentSpawnInterval = this.cfg.spawnRate * Phaser.Math.FloatBetween(1 - SPAWN_INTERVAL_VARIATION, 1 + SPAWN_INTERVAL_VARIATION); if (this._spawnTimer) /** @type {any} */ (this._spawnTimer).delay = this._currentSpawnInterval; }

  _spawnVehicle(lane, key, y = -120) {
    const v = this.trafficGroup.getFirstDead(false);
    if (!v || !this.textures.exists(key)) return null;
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const src = this.textures.get(key).getSourceImage();
    const laneW = L.lanesX[1] - L.lanesX[0];
    const scale = (laneW * TRAFFIC_TYPES[key].laneWidthFrac) / src.width;
    v.setTexture(key).setScale(scale).setPosition(L.lanesX[lane], y).setActive(true).setVisible(true).setAngle(0).setAlpha(1);
    v.lane = lane; v.trafficKey = key; v._passedHero = false;
    v.vehicleSpeed = this.scrollSpeed + TRAFFIC_TYPES[key].speedMul;
    const sw = (v.displayWidth * 0.8) / 80;
    const sh = (v.displayHeight * 0.22) / 40;
    v.shadow.setTexture('shadow_soft').setScale(sw, sh).setPosition(L.lanesX[lane] + 2 * L.scale, y + v.displayHeight * 0.34).setActive(true).setVisible(true);
    this._seenVehicles.delete(v._hitId); this._totalSpawned++; return v;
  }

  _spawnTestAhead() {
    if (this._frozen || this._levelComplete) return;
    this._spawnVehicle(this.currentLane, this._pickTrafficKey(), this.hero.y - 420);
  }

  _spawnTestSide() {
    if (this._frozen || this._levelComplete) return;
    const lane = this.currentLane > 0 ? this.currentLane - 1 : 1;
    this._spawnVehicle(lane, this._pickTrafficKey(), this.hero.y - 300);
  }

  _queueLane(dir) { if (dir === 0 || this._frozen || this._levelComplete) return; if (this._tweening) { this._bufferedInput = dir; return; } this._changeLane(dir); }

  _changeLane(dir) {
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const next = this.currentLane + dir;
    if (next < 0 || next >= L.lanesX.length) { this._bump(dir); return; }
    this.currentLane = next; this._tweening = true;
    const targetX = L.lanesX[next];
    this.tweens.add({
      targets: this.hero, x: targetX, duration: LANE_TWEEN_MS, ease: 'Sine.easeInOut',
      onUpdate: () => {
        const tw = this.tweens.getTweensOf(this.hero)[0];
        const p = tw ? tw.progress : 0;
        const ang = Math.sin(p * Math.PI) * HERO_TILT_DEG * dir;
        this.hero.setAngle(ang);
        this.hero.setScale(this._heroBaseScaleX * (1 - 0.04 * Math.sin(p * Math.PI)), this._heroBaseScaleY * (1 + 0.04 * Math.sin(p * Math.PI)));
        this.heroShadow.x = this.hero.x + 2 * L.scale;
        this.heroShadow.y = this._heroBaseY + 36 * L.scale;
      },
      onComplete: () => {
        this.hero.setAngle(0);
        this.hero.setScale(this._heroBaseScaleX, this._heroBaseScaleY);
        this.heroShadow.x = this.hero.x + 2 * L.scale;
        this.heroShadow.y = this._heroBaseY + 36 * L.scale;
        this._tweening = false;
        if (this._bufferedInput !== 0) { const d = this._bufferedInput; this._bufferedInput = 0; this._changeLane(d); }
      }
    });
    this.tweens.add({ targets: this.heroShadow, x: targetX + 2 * L.scale, duration: LANE_TWEEN_MS, ease: 'Sine.easeInOut' });
  }

  _bump(dir) {
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const ox = this.hero.x;
    this.tweens.add({ targets: this.hero, x: ox + dir * 8 * L.scale, duration: 70, yoyo: true, ease: 'Sine.easeInOut', onUpdate: () => { this.heroShadow.x = this.hero.x + 2 * L.scale; }, onComplete: () => { this.hero.setX(ox); this.heroShadow.x = ox + 2 * L.scale; } });
  }

  update(time, delta) {
    const dt = delta / 1000; const dtMs = delta;
    if (!this._frozen && !this._levelComplete && !this._paused) {
      this.levelElapsed += dt;

      // -------- SPEED MODEL: accelerate/brake/nitro/gang gap ----------
      if (time >= this._inputIgnoredUntil) {
        const safeSpeed = Speed.SAFE_SPEED[this.level] || Speed.SAFE_SPEED[1];
        this.safeSpeed = safeSpeed;
        // OVERHEATED locks accelerate + nitro (steering and braking stay responsive)
        const locked = this._heat.overheated;
        if (this._nitroActive && (this._nitroLevel <= Speed.NITRO.minToStart || locked)) this._nitroActive = false;
        const nitroEngaged = !locked && this._nitroActive && this._nitroLevel > Speed.NITRO.minToStart;

        let target;
        if (locked) target = this.idleSpeed; // pushed down smoothly even while W is held
        else if (nitroEngaged) target = this.nitroTopSpeed;
        else if (this._braking) target = this.idleSpeed;
        else if (this._accelerating) target = this.topSpeed;
        else target = this.cruiseSpeed;

        const timeConst = this._braking
          ? Math.max(0.1, Speed.DECEL_TIME_SEC * 0.5)
          : (target > this._currentSpeedKmh ? Speed.ACCEL_TIME_SEC : Speed.DECEL_TIME_SEC);
        const k = 1 - Math.exp(-dt * 3 / Math.max(0.1, timeConst));
        this._currentSpeedKmh += (target - this._currentSpeedKmh) * k;
        this._targetSpeedKmh = target;
        this._currentSpeedKmh = Speed.clampSpeedKmh(
          this._currentSpeedKmh, this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed
        );

        if (nitroEngaged) {
          this._nitroLevel = Math.max(0, this._nitroLevel - Speed.NITRO.drainPerSec * dt);
          if (!this._nitroSoundPlaying) {
            try {
              if (this.sound && this.cache && this.cache.audio && this.cache.audio.exists(this._nitroWhooshKey)) {
                this.sound.play(this._nitroWhooshKey, { loop: true, volume: 0.3 });
                this._nitroSoundPlaying = true;
              }
            } catch (e) {}
          }
        } else {
          if (this._nitroSoundPlaying) this._stopNitroSound();
          if (this._accelerating && this._nitroLevel < Speed.NITRO.startLevel) {
            this._nitroLevel = Math.min(Speed.NITRO.startLevel, this._nitroLevel + Speed.NITRO.refillPerSec * dt);
          }
        }
        try { this.cameras.main.setZoom(nitroEngaged ? 1 - Speed.NITRO.cameraZoom : 1); } catch (e) {}

        // --- GANG GAP (0-100) ---
        const speedBelowSafe = this._currentSpeedKmh < safeSpeed;
        if (speedBelowSafe) {
          const speedRatio = Math.max(0, (safeSpeed - this._currentSpeedKmh) / Math.max(1, safeSpeed - this.idleSpeed));
          let shrinkRate = Speed.GANG_GAP.shrinkRateIdle * (1 + speedRatio);
          if (this.chaseSM.getState() === CHASE_STATES.CHASED) shrinkRate *= Speed.GANG_GAP.chaseShrinkMult;
          this._gangGap = Math.max(0, this._gangGap - shrinkRate * dt);
          this._gangGapDirection = -1;
        } else {
          this._gangGap = Math.min(Speed.GANG_GAP.start, this._gangGap + Speed.GANG_GAP.refillRate * dt);
          this._gangGapDirection = 1;
        }

        // -------- WORLD SPEED from displayed speed --------
        const worldSpeedFactor = this._currentSpeedKmh / this.cruiseSpeed;
        this.scrollSpeed = this.baseSpeed * worldSpeedFactor;
        if (this.chaseSM.getState() === CHASE_STATES.CHASED) {
          this.scrollSpeed *= 1.1;
        }

        // -------- ENGINE HEAT (overheat) --------
        const heatEv = this._heat.update(dt, {
          speed: this._currentSpeedKmh,
          idleSpeed: this.idleSpeed,
          cruiseSpeed: this.cruiseSpeed,
          topSpeed: this.topSpeed,
          nitroActive: nitroEngaged,
          braking: this._braking,
          levelElapsedSec: this.levelElapsed
        });
        this._handleHeatEvents(heatEv, time);
      } else {
        this.scrollSpeed = this.baseSpeed;
      }

      this.road.tilePositionY -= this.scrollSpeed * dt;
      this.grassLeft.tilePositionY -= this.scrollSpeed * dt;
      this.grassRight.tilePositionY -= this.scrollSpeed * dt;
      this._distanceAccum += this.scrollSpeed * dt;
      const pts = Math.floor(this._distanceAccum / 10) * SCORE_PER_10PX;
      if (pts > 0) { this._score += pts; this._distanceAccum -= pts / SCORE_PER_10PX * 10; this.scoreText.setText(`Score: ${this._score}`); }

      this._propSpawnT += dtMs;
      if (this._propSpawnT > this._propSpawnInterval) {
        this._propSpawnT = 0;
        this._propSpawnInterval = Phaser.Math.Between(1800, 2800);
        const free = this.propGroup.find((p) => !p.visible);
        if (free) {
          let k = Phaser.Utils.Array.GetRandom(this._propKeysPool || ['flag_tree']);
          if (this._propKeysPool && this._propKeysPool.length > 1) {
            let tries = 0;
            while (k === this._lastPropKey && tries < 6) { k = Phaser.Utils.Array.GetRandom(this._propKeysPool); tries++; }
          }
          this._lastPropKey = k;
          if (!this.textures.exists(k)) k = this._propKeysPool[0];
          if (this.textures.exists(k)) {
            const side = Math.random() < 0.5 ? 'left' : 'right';
            const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
            const x = side === 'left'
              ? Phaser.Math.Between(10, Math.max(10, L.edgeL - 160 * L.scale))
              : Phaser.Math.Between(Math.min(this.scale.width - 10, L.edgeR + 160 * L.scale), this.scale.width - 10);
            free.setTexture(k);
            free._propKey = k;
            const src = this.textures.get(k).getSourceImage();
            const baseS = src ? Math.min(1, 120 / src.width) : 1;
            const s = baseS * Phaser.Math.FloatBetween(0.85, 1.15);
            free.setScale(s);
            free.setPosition(x, -90).setVisible(true);
            if (free.shadow) {
              free.shadow.setPosition(x + 3, -90 + (free.displayHeight || 60) * 0.4);
              free.shadow.setScale((free.displayWidth * 0.7) / 80, (free.displayHeight * 0.15) / 40);
              free.shadow.setVisible(true);
            }
          }
        }
      }

      if (this.levelElapsed >= (this.cfg.lengthSec || 60)) this._onLevelComplete();
      if (this._gangGap <= 0) this._triggerGameOver('CAUGHT');
    }

    // progress bar (anchored to the play area, comic ink strip)
    const prog = Math.min(1, this.levelElapsed / (this.cfg.lengthSec || 60));
    this.progressBarBg.clear(); this.progressBarFill.clear();
    if (this._hud) {
      const hud = this._hud;
      this.progressBarBg.fillStyle(COMIC.inkColor, 1);
      this.progressBarBg.fillRect(hud.progX - 2, hud.progY - 2, hud.progW + 4, hud.progH + 4);
      this.progressBarBg.fillStyle(COMIC.paperColor, 1);
      this.progressBarBg.fillRect(hud.progX, hud.progY, hud.progW, hud.progH);
      this.progressBarFill.fillStyle(COMIC.accentTeal, 1);
      this.progressBarFill.fillRect(hud.progX, hud.progY, hud.progW * prog, hud.progH);
    }

    // speed streaks
    if (this._streakGfx) {
      if (this._animQuality !== 'low' && !this._frozen && !this._levelComplete) {
        this._streakGfx.clear();
        const spd = this.scrollSpeed || this.baseSpeed;
        const intensity = Math.min(0.35, Math.max(0, (spd - 200) / 400));
        if (intensity > 0.02) {
          this._streakGfx.fillStyle(0xffffff, intensity * 0.5);
          const Ls = this.L || getGameplayLayout(this.scale.width, this.scale.height);
          const edgeL = Ls.edgeL;
          const edgeR = Ls.edgeR;
          for (let i = 0; i < 5; i++) {
            const y = (time * 0.4 + i * 220) % (this.scale.height + 40) - 20;
            this._streakGfx.fillRect(edgeL - 14 * Ls.scale, y, 2 * Ls.scale, 26 * Ls.scale);
            this._streakGfx.fillRect(edgeR + 12 * Ls.scale, y + 80, 2 * Ls.scale, 26 * Ls.scale);
          }
        }
      } else {
        this._streakGfx.clear();
      }
    }

    this.propGroup.forEach((p) => {
      if (!p.visible) return;
      p.y += (this.scrollSpeed || this.baseSpeed) * dt * 0.6;
      if (p.shadow) { p.shadow.x = p.x + 3; p.shadow.y = p.y + (p.displayHeight || 60) * 0.4; }
      if (p.y > this.scale.height + 120) { p.setVisible(false); if (p.shadow) p.shadow.setVisible(false); }
    });

    // hero bounce
    if (!this._frozen && !this._levelComplete && this._animQuality === 'high' && !this._tweening) {
      const bob = Math.sin(time * 0.001 * HERO_BOUNCE_BASE_HZ * (this.scrollSpeed / this.baseSpeed)) * HERO_BOUNCE_AMP;
      this.hero.y = this._heroBaseY + bob;
      this.heroShadow.y = this._heroBaseY + 36 + bob * 0.5;
      this.heroShadow.x = this.hero.x + 2;
    } else if (!this._tweening) {
      this.hero.y = this._heroBaseY;
      this.heroShadow.y = this._heroBaseY + 36;
      this.heroShadow.x = this.hero.x + 2;
    }

    // dust
    if (this.dustEmitter && this._animQuality === 'high' && !this._frozen && !this._levelComplete) {
      this.dustEmitter.setPosition(this.hero.x, this.hero.y + this.hero.displayHeight * 0.35);
      this.dustEmitter.frequency = Math.max(60, 200 - this.scrollSpeed * 0.2);
      if (!this.dustEmitter.on) this.dustEmitter.start();
    } else if (this.dustEmitter) {
      this.dustEmitter.stop();
    }

    /** @type {any[]} */
    const active = /** @type {any[]} */ (this.trafficGroup.getChildren()).filter((v) => v.active);
    if (!this._frozen && !this._levelComplete) {
      active.forEach((v) => {
        const mul = (TRAFFIC_TYPES[v.trafficKey] && TRAFFIC_TYPES[v.trafficKey].speedMul) || 0;
        v.vehicleSpeed = (this.scrollSpeed || this.baseSpeed) + mul;
        v.y += v.vehicleSpeed * dt;
        this._checkNearMiss(v);
        v.shadow.x = v.x + 2;
        v.shadow.y = v.y + v.displayHeight * 0.34;
        v.shadow.setVisible(this._qualityCaps.shadows);
        if (v.y - v.displayHeight > this.scale.height + 40) { this._seenVehicles.delete(v._hitId); v.setActive(false).setVisible(false).setPosition(-100, -100); v.shadow.setActive(false).setVisible(false).setPosition(-100, -100); v.trafficKey = null; v.lane = -1; }
      });
    }

    const chaseNitroBoost = (this._nitroActive && this.chaseSM.getState() === CHASE_STATES.CHASED && Speed.CHASE.shortensWithNitro) ? 1.3 : 1;
    const chaseEvt = this.chaseSM.update(dtMs * chaseNitroBoost);
    if (chaseEvt === 'CHASE_EXPIRED') this._endChaseSuccess();
    if (this.chaseSM.getState() === CHASE_STATES.CHASED) {
      const t = time * GANG_BOB_SPEED;
      this.gangGroup.forEach((g, i) => { if (!g.visible) return; const targetX = this.hero.x + (i - 1.5) * 55; const targetY = this.hero.y + 140 + i * 25; g.x += (targetX - g.x) * GANG_FOLLOW_LERP; g.y += (targetY - g.y) * GANG_FOLLOW_LERP; g.y += Math.sin(t + g._bobPhase) * 0.6; g.angle = Math.sin(t * 1.3 + g._wobblePhase) * (this._animQuality === 'high' ? 3 : 1); });
    } else {
      this.gangGroup.forEach((g) => { g.angle = 0; if (g.visible && g.y > this.scale.height + 60) g.setVisible(false); });
    }

    if (!this._frozen && !this._levelComplete && time >= this._hitCooldownUntil) {
      const heroRect = getHeroHitbox(this.hero);
      for (const v of active) {
        if (this._seenVehicles.has(v._hitId)) continue;
        const vRect = getVehicleHitbox(v);
        const hitType = classifyHit(heroRect, vRect, this._tweening);
        if (hitType) {
          this._seenVehicles.add(v._hitId);
          this._hitCooldownUntil = time + HIT_COOLDOWN_MS;
          this._lastHitType = hitType;
          if (hitType === 'HEAD_ON') {
            try { vibrate(120); } catch (e) {}
            this._headOnCount++;
            this._triggerGameOver('HEAD_ON');
          } else {
            try { vibrate(40); } catch (e) {}
            this._playSfx('side', { volume: 0.7 });
            this._sideCount++;
            const st = this.chaseSM.getState();
            if (st === CHASE_STATES.NORMAL && this.chaseSM.getGraceLeft() <= 0) this._startChase();
            else if (st === CHASE_STATES.CHASED) this._triggerGameOver('SECOND_SIDE_HIT');
          }
          break;
        }
      }
    }
    const heroRectNow = getHeroHitbox(this.hero);
    active.forEach((v) => {
      if (!this._seenVehicles.has(v._hitId)) return;
      const vr = getVehicleHitbox(v);
      const ox = Math.max(0, Math.min(heroRectNow.right, vr.right) - Math.max(heroRectNow.left, vr.left));
      const oy = Math.max(0, Math.min(heroRectNow.bottom, vr.bottom) - Math.max(heroRectNow.top, vr.top));
      if (ox <= 0 || oy <= 0) this._seenVehicles.delete(v._hitId);
    });

    this.overlayGfx.clear(); this.countdownBarBg.clear(); this.countdownBarFill.clear();
    if (this.chaseSM.getState() === CHASE_STATES.CHASED) {
      const tLeft = this.chaseSM.getChaseTimeLeft();
      const pct = Math.max(0, tLeft / this.cfg.chaseDuration);
      const pulse = 0.5 + 0.5 * Math.sin(time * 0.01);
      const P = this.L ? this.L.playRect : { left: 0, top: 0, width: this.scale.width, height: this.scale.height };
      this.overlayGfx.lineStyle(6, 0xff0000, 0.4 + 0.4 * pulse);
      this.overlayGfx.strokeRect(P.left + 3, P.top + 3, P.width - 6, P.height - 6);
      const hud = this._hud;
      if (hud) {
        this.countdownBarBg.fillStyle(COMIC.inkColor, 0.9);
        this.countdownBarBg.fillRect(hud.progX - 2, hud.cdY - 2, hud.progW + 4, hud.cdH + 4);
        this.countdownBarFill.fillStyle(0xff2222, 1);
        this.countdownBarFill.fillRect(hud.progX, hud.cdY, hud.progW * pct, hud.cdH);
      }
    }

    this.hitboxGfx.clear();
    if (this._showHitboxes) {
      const hr = getHeroHitbox(this.hero);
      this.hitboxGfx.lineStyle(2, 0x00ff00, 1);
      this.hitboxGfx.strokeRect(hr.left, hr.top, hr.width, hr.height);
      active.forEach((v) => {
        const vr = getVehicleHitbox(v);
        const ox = Math.max(0, Math.min(hr.right, vr.right) - Math.max(hr.left, vr.left));
        const oy = Math.max(0, Math.min(hr.bottom, vr.bottom) - Math.max(hr.top, vr.top));
        const overlap = ox > 0 && oy > 0;
        this.hitboxGfx.lineStyle(2, overlap ? 0xff0000 : 0xffff00, 1);
        this.hitboxGfx.strokeRect(vr.left, vr.top, vr.width, vr.height);
      });
    }

    // HUD: speedometer, nitro bar, gang gap bar, heat gauge + heat effects
    this._updateHeatEffects(time);
    this._updateSpeedHUD(time);
    this._updateGangGapIndicator(this._gangGap < Speed.GANG_GAP.warningThreshold);
    this._updateEngineSound();
    if (this._touch) this._touch.setNitroReady(this._nitroLevel > Speed.NITRO.minToStart && !this._heat.overheated);
    if (this._qualityMonitor.sample(delta)) this._applyQualityCaps();

    if (this.debugText.visible) {
      const st = this.chaseSM.getState(); const tLeft = Math.ceil(this.chaseSM.getChaseTimeLeft() / 100) / 10;
      const fps = Math.round(this.game.loop.actualFps || 0);
      const de = /** @type {any} */ (this.dustEmitter);
      const parts = de ? (de.getAliveParticleCount ? de.getAliveParticleCount() : 0) : 0;
      const hs = this._heat;
      this.debugText.setText(`L${this.level} ${st} Chase:${tLeft.toFixed(1)}s Prog:${Math.round(prog * 100)}%\nAnimQ:${this._animQuality} FPS:${fps} Dust:${parts}\nSpeed:${this._currentSpeedKmh.toFixed(1)} worldS:${this.scrollSpeed.toFixed(0)} gangG:${this._gangGap.toFixed(1)} safeS:${this.safeSpeed.toFixed(1)} nitro:${this._nitroActive}\nHeat:${hs.heat.toFixed(1)} ${hs.state} rate:${hs.rate.toFixed(1)}/s lock:${hs.lockTimeLeft.toFixed(1)}s`);
    }
  }

  _handleHeatEvents(ev, time) {
    if (!ev) return;
    if (ev.enteredHot) this._setHeatStatus(HEAT.hotText, '#ff6644', time + HEAT.hotTextMs);
    if (ev.overheatStarted) {
      this._nitroActive = false;
      this._stopNitroSound();
      this._overheatText.setText(HEAT.overheatedText).setVisible(true);
    }
    if (ev.recovered) {
      this._overheatText.setVisible(false);
      this._setHeatStatus(HEAT.cooledText, '#44ff44', time + HEAT.cooledTextMs);
    }
    if (ev.hintTriggered && !this._heatHintShownInSave()) {
      this._markHeatHintShown();
      this._heatHintText.setVisible(true);
      this._heatHintUntil = time + HEAT.hintTextMs;
    }
  }

  _setHeatStatus(text, color, until) {
    if (!this._heatStatusText) return;
    this._heatStatusText.setText(text).setColor(color).setVisible(true);
    this._heatStatusUntil = until;
  }

  _heatHintShownInSave() {
    try { return localStorage.getItem(HEAT.hintStorageKey) === '1'; } catch (e) { return false; }
  }

  _markHeatHintShown() {
    try { localStorage.setItem(HEAT.hintStorageKey, '1'); } catch (e) {}
  }

  _updateHeatEffects(time) {
    if (!this._heat) return;
    const active = !this._paused && !this._frozen && !this._levelComplete;
    const st = this._heat.state;

    // smoke (WARM) / heavy smoke (HOT) / red steam (OVERHEATED)
    const em = this._smokeEmitter;
    if (em) {
      const showSmoke = active && this._animQuality === 'high' && st !== HEAT_STATES.NORMAL;
      if (!showSmoke) {
        if (this._smokeOn) { em.stop(); this._smokeOn = false; }
      } else {
        const freq = st === HEAT_STATES.OVERHEATED ? HEAT.smokeFrequencyOverheated : (st === HEAT_STATES.HOT ? HEAT.smokeFrequencyHot : HEAT.smokeFrequencyWarm);
        const tint = st === HEAT_STATES.OVERHEATED ? HEAT.smokeTintOverheated : HEAT.smokeTintWarm;
        em.setPosition(this.hero.x, this.hero.y + this.hero.displayHeight * 0.25);
        // setFrequency() resets the emitter's flow counter, so only call it on change.
        if (this._smokeFreq !== freq) { em.setFrequency(freq); this._smokeFreq = freq; }
        if (this._smokeTint !== tint) { em.setParticleTint(tint); this._smokeTint = tint; }
        // Track it ourselves: ParticleEmitter#on is not reliable at runtime and
        // calling start() every frame resets emission.
        if (!this._smokeOn) { em.start(); this._smokeOn = true; }
      }
    }

    // short-lived texts
    if (this._heatStatusText.visible && time > this._heatStatusUntil) this._heatStatusText.setVisible(false);
    if (this._heatHintText.visible && time > this._heatHintUntil) this._heatHintText.setVisible(false);
    if (this._overheatText.visible && !this._heat.overheated) this._overheatText.setVisible(false);

    if (!active) return;

    // 1px at most, only while HOT and only in high quality
    if (st === HEAT_STATES.HOT && this._animQuality === 'high' && time - this._lastHotShake >= HEAT.hotShakeIntervalMs) {
      this._lastHotShake = time;
      this.cameras.main.shake(HEAT.hotShakeMs, HEAT.hotShakeIntensity);
    }
    // rough engine sputter placeholder
    if ((st === HEAT_STATES.HOT || st === HEAT_STATES.OVERHEATED) && time - this._lastSputter >= HEAT.sputterIntervalMs) {
      this._lastSputter = time;
      this._sputter();
    }
  }

  _sputter() {
    if (this._animQuality === 'low' || this._muted || !this._sfxOn) return;
    try {
      const snd = /** @type {any} */ (this.sound);
      const ctx = snd && snd.context;
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(HEAT.sputterFreqMin + Math.random() * (HEAT.sputterFreqMax - HEAT.sputterFreqMin), now);
      gain.gain.setValueAtTime(HEAT.sputterGain, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + HEAT.sputterDurationSec);
      osc.start(now);
      osc.stop(now + HEAT.sputterDurationSec);
    } catch (e) {}
  }

  _onHeatRunEnd() {
    if (this._heat) this._heat.unlockAll();
    if (this._smokeEmitter) { this._smokeEmitter.stop(); this._smokeOn = false; }
    if (this._overheatText) this._overheatText.setVisible(false);
    if (this._heatStatusText) this._heatStatusText.setVisible(false);
  }

  _checkNearMiss(v) {
    if (!v.active || v._passedHero || !this.hero) return;
    if (v.y <= this.hero.y + this.hero.displayHeight * 0.5) return;
    v._passedHero = true;
    if (this._seenVehicles.has(v._hitId)) return;
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const laneW = Math.max(1, L.lanesX[1] - L.lanesX[0]);
    if (Math.abs(v.x - this.hero.x) <= laneW * HEAT.nearMissLaneFrac) {
      this._heat.applyDelta(-HEAT.nearMissCool);
    }
  }

  _toggleMute() {
    toggleMusicAndSfx();
    const st = loadSettings();
    this._muted = !(st.music || st.sfx);
    this._musicOn = st.music; this._sfxOn = st.sfx;
    if (this.sound) this.sound.mute = this._muted;
  }

  _togglePause() {
    if (this._levelComplete) return;
    this._paused = !this._paused;
    if (this._paused) {
      // Pause releases everything; the heat value itself is kept.
      this._accelerating = false;
      this._braking = false;
      this._nitroActive = false;
      this._swipeStart = null;
      this._stopNitroSound();
      this._stopEngineSound();
      this._pauseGameMusic(true);
      this._showPauseOverlay();
    } else {
      this._hidePauseOverlay();
      this._startEngineSound();
      this._pauseGameMusic(false);
    }
  }

  _showPauseOverlay() {
    if (this._pauseOverlay) return;
    const w = this.scale.width, h = this.scale.height;
    this._pauseOverlay = this.add.container(0, 0).setDepth(500);

    // halftone dim over the running game
    const dim = this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.42).setInteractive();
    this._pauseOverlay.add(dim);
    if (this.textures.exists(COMIC.halftoneKey)) {
      const dots = this.add.tileSprite(0, 0, w, h, COMIC.halftoneKey).setOrigin(0, 0).setAlpha(0.22);
      this._pauseOverlay.add(dots);
    }

    // tilted comic panel that pops in
    const pw = Math.min(460, w * 0.82);
    const ph = Math.min(430, h * 0.74);
    const panel = this.add.container(w / 2, h / 2).setAngle(-2);
    const g = this.add.graphics();
    const skew = 6;
    const pts = [
      { x: -pw / 2 + skew, y: -ph / 2 },
      { x: pw / 2, y: -ph / 2 + skew * 0.6 },
      { x: pw / 2 - skew, y: ph / 2 },
      { x: -pw / 2, y: ph / 2 - skew * 0.6 }
    ];
    g.fillStyle(COMIC.paperColor, 0.98);
    g.fillPoints(pts, true);
    g.lineStyle(6, COMIC.inkColor, 1);
    g.strokePoints(pts, true);
    halftoneFill(g, -pw / 2 + 12, -ph / 2 + 10, pw - 24, 28, { spacing: 9, radius: 1.4, alpha: 0.12 });
    const title = this.add.text(0, -ph / 2 + 60, 'PAUSED', {
      fontFamily: COMIC.fontDisplay, fontSize: '54px', color: '#111111'
    }).setOrigin(0.5);
    panel.add([g, title]);

    const mkBtn = (label, y, cb) => {
      const bw = Math.min(320, pw - 60);
      const bh = Math.min(52, ph * 0.13);
      const bg = this.add.graphics();
      bg.fillStyle(COMIC.accentYellow, 1);
      bg.fillRoundedRect(-bw / 2, y - bh / 2, bw, bh, 8);
      bg.lineStyle(4, COMIC.inkColor, 1);
      bg.strokeRoundedRect(-bw / 2, y - bh / 2, bw, bh, 8);
      const txt = this.add.text(0, y, label, { fontFamily: COMIC.fontDisplay, fontSize: Math.round(bh * 0.55) + 'px', color: '#111111' }).setOrigin(0.5);
      const hit = this.add.rectangle(0, y, bw, bh, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', cb);
      panel.add([bg, txt, hit]);
    };
    const y3 = ph / 2 - 60;
    mkBtn('RESUME', y3 - Math.min(140, ph * 0.34), () => this._togglePause());
    mkBtn('RESTART LEVEL', y3 - Math.min(70, ph * 0.17), () => { this._hidePauseOverlay(); this.scene.start('LevelIntroScene', { level: this.level }); });
    mkBtn('MENU', y3, () => { this._hidePauseOverlay(); this.scene.start('MainMenuScene'); });

    this._pauseOverlay.add(panel);
    panel.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  }

  _hidePauseOverlay() { if (this._pauseOverlay) { this._pauseOverlay.destroy(); this._pauseOverlay = null; } }

  _playSfx(key, opts = {}) {
    try {
      if (this._muted) return;
      if (this.sound && this.cache && this.cache.audio && this.cache.audio.exists(key)) {
        this.sound.play(key, opts);
      }
    } catch (e) {}
  }

  // Engine loop: pitch and volume follow the displayed speed.
  _startEngineSound() {
    try {
      if (this._engineSound) return;
      if (!this.sound || !this.cache.audio.exists('engine_loop')) return;
      this._engineSound = this.sound.add('engine_loop', { loop: true, volume: 0 });
      this._engineSound.play();
    } catch (e) { this._engineSound = null; }
  }

  _updateEngineSound() {
    if (!this._engineSound) return;
    try {
      const range = Math.max(1, this.nitroTopSpeed - this.idleSpeed);
      const norm = Phaser.Math.Clamp((this._currentSpeedKmh - this.idleSpeed) / range, 0, 1);
      this._engineSound.setRate(0.75 + norm * 0.9);
      this._engineSound.setVolume(this._muted ? 0 : 0.1 + norm * 0.14);
    } catch (e) {}
  }

  _stopEngineSound() {
    try {
      if (this._engineSound) { this._engineSound.stop(); this._engineSound.destroy(); }
    } catch (e) {}
    this._engineSound = null;
  }

  // Background music: plays while the level is running, pauses with the pause menu,
  // and stops on game over / level complete / scene exit.
  _startGameMusic() {
    try {
      if (!this.sound || !this.cache.audio.exists('music_main')) return;
      const existing = /** @type {any} */ (this.sound.get('music_main'));
      if (existing) {
        existing.setVolume(0.3);
        if (!existing.isPlaying) existing.play();
        return;
      }
      this.sound.play('music_main', { loop: true, volume: 0.3 });
    } catch (e) {}
  }

  _pauseGameMusic(paused) {
    try {
      const m = this.sound ? this.sound.get('music_main') : null;
      if (!m) return;
      if (paused) m.pause();
      else if (!m.isPlaying) m.resume();
    } catch (e) {}
  }

  _stopGameMusic() {
    try { if (this.sound) this.sound.stopByKey('music_main'); } catch (e) {}
  }
}
