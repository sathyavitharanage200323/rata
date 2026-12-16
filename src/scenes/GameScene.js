import {
  LEVELS, HERO_SCALE_TO_LANE, HERO_Y_RATIO, LANE_TWEEN_MS, HERO_TILT_DEG,
  SWIPE_MIN_PX, DEBUG_LANES_DEFAULT, DEBUG_TEXT_DEFAULT,
  TRAFFIC_TYPES, SPAWN_START_DELAY_MS, SPAWN_INTERVAL_VARIATION,
  HIT_COOLDOWN_MS, CHASE_GRACE_MS, GANG_FOLLOW_LERP, GANG_BOB_SPEED,
  SCORE_PER_10PX, ESCAPE_BONUS, LEVEL_COMPLETE_BONUS, CRASH_SPIN_DEG, CRASH_SPIN_MS,
  CRASH_WHITE_MS, CRASH_TOTAL_WAIT_MS, CRASH_FADE_MS,
  ANIMATION_QUALITY, HERO_BOUNCE_AMP, HERO_BOUNCE_BASE_HZ, DUST_MAX_PARTICLES
} from '../config.js';
import { loadSettings, saveSettings, toggleMusicAndSfx, vibrate } from '../uiSettings.js';
import * as Speed from '../speed.js';
import { uiIconKey } from '../uiIcons.js';
import { makeCanvasTexture } from '../utils.js';
import { classifyHit, getHeroHitbox, getVehicleHitbox } from '../collision.js';
import { createChaseStateMachine, CHASE_STATES } from '../chaseState.js';
import { getGameplayLayout } from '../layout.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.level = data?.level || 1;
    this.cfg = LEVELS[this.level] || LEVELS[1];
    this.baseSpeed = this.cfg.speed;
    this.scrollSpeed = this.baseSpeed;
    // Speed model state (from src/speed.js)
    const profile = Speed.SPEED_MODEL[this.level] || Speed.SPEED_MODEL[1];
    this.idleSpeed = profile.idleSpeed;
    this.cruiseSpeed = profile.cruiseSpeed;
    this.topSpeed = profile.topSpeed;
    this.nitroTopSpeed = profile.nitroTopSpeed;
    this.safeSpeed = Speed.SAFE_SPEED[this.level] || Speed.SAFE_SPEED[1];
    // Acceleration state
    this._currentSpeedKmh = this.cruiseSpeed;
    this._targetSpeedKmh = this.cruiseSpeed;
    this._accelerating = false;
    this._braking = false;
    this._nitroActive = false;
    this._nitroLevel = Speed.NITRO.startLevel;
    this._gasStartTime = 0;
    this._inputIgnoredUntil = 0;
    // Gang gap state
    this._gangGap = Speed.GANG_GAP.start;
    this._gangGapDirection = 0;
    this._gangGapStartTime = 0;
    this._nitroWhooshKey = Speed.getNitroWhooshKey();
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
    const _s = loadSettings();
    this._muted = !(_s.music || _s.sfx);
    this._musicOn = _s.music; this._sfxOn = _s.sfx;
  }

  _createShadowTexture() {
    // Create a soft shadow texture for the hero (ellipse shadow)
    // Layout is already computed in create() before this is called via this.L
    makeCanvasTexture(this, 'shadow_soft', 80, 80, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(40, 40, 40, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  create() {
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

    this.cameras.main.setBackgroundColor('#6b8f4e');
    this.L = getGameplayLayout(this.scale.width, this.scale.height);
    this._createShadowTexture();
    this._createDustTexture();
    this._applyTheme();
    if (this.sound) this.sound.mute = !!this._muted;
    this._swipeStart = null;

    const L = this.L;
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

    this.trafficGroup = this.add.group();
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
    if (this.textures.exists(coinKey)) { this._coinIcon = this.add.image(this.scale.width - 12 - 36, 18, coinKey).setOrigin(1, 0.5).setDepth(300); const src = this.textures.get(coinKey).getSourceImage(); if (src && src.width && src.height) this._coinIcon.setScale(Math.min(1, 28 / src.height)); }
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
    this.input.keyboard.on('keydown-E', () => this.scene.start('EndingScene', { finalScore: 12345 }));
    this.input.keyboard.on('keydown-M', () => this._toggleMute());
    // New: GAS (accelerate) and NITRO keys
    this.input.keyboard.on('keydown-W', () => { if (this._inputIgnoredUntil > this.game.time.now) return; this._accelerating = true; });
    this.input.keyboard.on('keydown-UP', () => { if (this._inputIgnoredUntil > this.game.time.now) return; this._accelerating = true; });
    this.input.keyboard.on('keydown-SHIFT', () => { if (this._inputIgnoredUntil > this.game.time.now) return; this._nitroActive = true; });
    this.input.keyboard.on('keydown-S', () => { this._braking = true; });
    this.input.keyboard.on('keyup-W', () => this._accelerating = false);
    this.input.keyboard.on('keyup-UP', () => this._accelerating = false);
    this.input.keyboard.on('keyup-SHIFT', () => this._nitroActive = false);
    this.input.keyboard.on('keyup-S', () => this._braking = false);
    // Multi-touch: left-half swipe for lane change, right-half triggers GAS hold on pointerup
    this.input.on('pointerdown', (p) => { this._swipeStart = { x: p.x, y: p.y };
      if (p.x > this.scale.width / 2) { this._accelerating = true; }
    });
    this.input.on('pointerup', (p) => {
      if (!this._swipeStart) return;
      const dx = p.x - this._swipeStart.x;
      if (Math.abs(dx) >= SWIPE_MIN_PX) {
        if (p.x < this.scale.width / 2) {
          this._queueLane(dx > 0 ? 1 : -1);
        }
        // Right half: GAS is held via pointerdown, no extra action needed
      }
      this._swipeStart = null;
    });
    this.input.on('pointermove', (p) => {
      // Track right-side pointer for multi-touch GAS
      if (p.x > this.scale.width / 2 && this._accelerating === false) {
        // could trigger on pointerup, handled there
      }
    });

    // Initialize HUD: speedometer, nitro bar, gang gap indicator
    this._initSpeedHUD();

    this._inputIgnoredUntil = this.game.time.now + 1500; // 1.5s get-ready delay
    this.scale.on('resize', this._onResize, this);
    this.time.delayedCall(SPAWN_START_DELAY_MS, () => { this._spawnTimer = this.time.addEvent({ delay: this._currentSpawnInterval, loop: true, callback: () => { if (!this._spawnPaused && !this._frozen && !this._levelComplete) this.spawnTrafficRow(); } }); });
    this.events.once('shutdown', () => { this.scale.off('resize', this._onResize, this); this._cleanupAll(); });
    this.events.once('destroy', () => { this.scale.off('resize', this._onResize, this); this._cleanupAll(); });
  }

  _initSpeedHUD() {
    const w = this.scale.width;
    const h = this.scale.height;

    // Speedometer: bottom left, 130px wide semi-circle gauge
    const speedoX = 30;
    const speedoY = h - 30;
    const speedoW = 130;
    const speedoH = 100;
    this._speedoGfx = this.add.graphics().setDepth(200);
    this._speedoBg = this.add.image(speedoX + speedoW / 2, speedoY + speedoH / 2, 'ui_speed_boost')
      .setOrigin(0.5, 0.5).setVisible(false);
    this._speedoNum = this.add.text(speedoX + speedoW / 2, speedoY + speedoH + 30, '-- km/h', {
      fontFamily: "'Noto Sans Sinhala', 'Nirmala UI', Arial, sans-serif",
      fontSize: '18px', color: '#ffffff', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setVisible(false);

    // Nitro bar: bottom right
    const nitroBarX = w - 200;
    const nitroBarY = h - 30;
    const nitroBarW = 150;
    const nitroBarH = 20;
    this._nitroBg = this.add.graphics().setDepth(200);
    this._nitroFill = this.add.graphics().setDepth(201);
    this._nitroText = this.add.text(nitroBarX + nitroBarW / 2, nitroBarY, 'Nitro: 50%', {
      fontFamily: "'Noto Sans Sinhala', 'Nirmala UI', Arial, sans-serif",
      fontSize: '16px', color: '#ffffff', stroke: '#000000', strokeThickness: 2
    }).setOrigin(0.5).setVisible(false);

    // Gang gap indicator: thin bar inside play area
    const gapBarY = h - 80;
    const gapBarX = 30;
    const gapBarW = w - 80;
    const gapBarH = 8;
    this._gapBarBg = this.add.graphics().setDepth(200);
    this._gapBarFill = this.add.graphics().setDepth(201);
    this._gapIcon = this.add.image(gapBarX + 10, gapBarY + gapBarH / 2, 'gang_left')
      .setOrigin(0, 0.5).setVisible(false);
  }

  _updateSpeedHUD() {
    // Update speedometer display
    const speed = this._currentSpeedKmh;
    const speedX = 30 + 65; // center x
    const speedY = this.scale.height - 30 + 100 + 30; // below speedo graphic
    // Update digital number
    const color = speed < this.cruiseSpeed ? '#44ff44' : (speed < this.topSpeed ? '#ffd700' : '#ff0000');
    this._speedoNum.setText(`${speed.toFixed(1)} km/h`);
    this._speedoNum.setColor(color);

    // Nitro bar update
    const nitroPct = Math.max(0, Math.min(100, this._nitroLevel));
    this._nitroFill.clear();
    this._nitroBg.clear();
    this._nitroBg.fillStyle(0x333333, 0.9);
    this._nitroBg.fillRect( this.scale.width - 200, this.scale.height - 30, 150, 20);
    this._nitroFill.fillStyle(nitroPct > 50 ? '#ffd700' : '#44ff44');
    this._nitroFill.fillRect(this.scale.width - 200, this.scale.height - 30, 150 * nitroPct / 100, 20);
    this._nitroText.setText(`Nitro: ${nitroPct.toFixed(0)}%`);

    // Gang gap indicator update
    const gapPct = this._gangGap / Speed.GANG_GAP.start * 100;
    this._gapBarBg.clear();
    this._gapBarFill.clear();
    this._gapBarBg.fillStyle(0x333333, 0.9);
    this._gapBarBg.fillRect(30, this.scale.height - 80, this.scale.width - 60, 8);
    if (this._gangGapDirection < 0) {
      this._gapFill.fillStyle('#ff0000', 0.8);
    } else if (this._gangGapDirection > 0) {
      this._gapFill.fillStyle('#44ff44', 0.8);
    } else {
      this._gapBarFill.fillStyle('#ffff00', 0.8);
    }
    this._gapBarFill.fillRect(30, this.scale.height - 80, (this.scale.width - 60) * this._gangGap / Speed.GANG_GAP.start, 8);
    // Show gang icon when gap below threshold
    this._gapIcon.setVisible(this._gangGap < Speed.GANG_GAP.warningThreshold);
    this._gapIcon.setPosition(30, this.scale.height - 80 + 4);
  }

  _updateGangGapIndicator(belowThreshold) {
    // Show/hide gang icon and pulse when gap < 40
    this._gapIcon.setVisible(belowThreshold);
    if (belowThreshold) {
      // Pulse the gang icon
      const pulse = Math.abs(Math.sin(this.game.time.now * 0.01)) * 0.3 + 0.7;
      this._gapIcon.setAlpha(pulse);
      // Play gang siren if not already playing
      // (the siren is played when gap stays low; here we just indicate)
    } else {
      this._gapIcon.setAlpha(1);
    }
  }

  _bump(dir) {
    const L = this.L || getGameplayLayout(this.scale.width, this.scale.height);
    const ox = this.hero.x;
    this.tweens.add({ targets: this.hero, x: ox + dir * 8 * L.scale, duration: 70, yoyo: true, ease: 'Sine.easeInOut', onUpdate: () => { this.heroShadow.x = this.hero.x + 2 * L.scale; }, onComplete: () => { this.hero.setX(ox); this.heroShadow.x = ox + 2 * L.scale; } });
  }
  update(time, delta) {
    const dt = delta / 1000; const dtMs = delta;
    if (!this._frozen && !this._levelComplete && time >= this._inputIgnoredUntil) {
      // -------- SPEED MODEL: accelerate/brakes/nitro/gang gap ----------
      const profile = Speed.SPEED_MODEL[this.level] || Speed.SPEED_MODEL[1];
      const safeSpeed = Speed.SAFE_SPEED[this.level] || Speed.SAFE_SPEED[1];

      // --- Acceleration / deceleration ---
      const accelTime = Speed.ACCEL_TIME_SEC;
      const decelTime = Speed.DECEL_TIME_SEC;
      const brakeFactor = 0.6;

      if (this._accelerating) {
        this._targetSpeedKmh = Speed.clampSpeedKmh(
          this._targetSpeedKmh,
          this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed
        );
        const progress = 1 - Math.exp(-dt / accelTime * 2);
        this._currentSpeedKmh = Speed.clampSpeedKmh(
          this.idleSpeed + (this._targetSpeedKmh - this.idleSpeed) * progress,
          this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed
        );
      } else if (this._braking) {
        const targetBrake = this.idleSpeed * brakeFactor;
        const progress = 1 - Math.exp(-dt / decelTime);
        this._currentSpeedKmh = Speed.clampSpeedKmh(
          this.idleSpeed + (targetBrake - this.idleSpeed) * progress,
          this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed
        );
      } else {
        const progress = 1 - Math.exp(-dt / decelTime);
        this._currentSpeedKmh = Speed.clampSpeedKmh(
          this.idleSpeed + (this._targetSpeedKmh - this.idleSpeed) * (1 - progress),
          this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed
        );
        if (this._targetSpeedKmh > this.cruiseSpeed) {
          this._targetSpeedKmh = this.cruiseSpeed;
        }
      }

      // --- NITRO ---
      if (this._nitroActive && this._nitroLevel > Speed.NITRO.minToStart) {
        this._nitroLevel -= Speed.NITRO.drainPerSec * dt;
        if (this._nitroLevel < 0) this._nitroLevel = 0;
        this._targetSpeedKmh = Speed.clampSpeedKmh(this.nitroTopSpeed, this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed);
        const nitroProgress = 1 - Math.exp(-dt / accelTime);
        this._currentSpeedKmh = Speed.clampSpeedKmh(
          this.idleSpeed + (this.nitroTopSpeed - this.idleSpeed) * nitroProgress,
          this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed
        );
        try { if (this.sound && this.cache && this.cache.audio && this.cache.audio.exists(this._nitroWhooshKey)) { this.sound.play(this._nitroWhooshKey, { loop: true, volume: 0.3 }); } } catch (e) {}
        try { this.cameras.main.setZoom(this.cameras.main.zoom - Speed.NITRO.cameraZoom * dt); } catch (e) {}
        if (Speed.CHASE.shortensWithNitro && this.chaseSM.getState() === CHASE_STATES.CHASED) {
          this.chaseSM._chaseTimeLeft = this.chaseSM._chaseTimeLeft * (1 / 1.3);
        }
        this._nitroActive = true;
      } else {
        if (!this._accelerating && this._nitroLevel < Speed.NITRO.startLevel) {
          this._nitroLevel += Speed.NITRO.refillPerSec * dt;
          if (this._nitroLevel > Speed.NITRO.startLevel) this._nitroLevel = Speed.NITRO.startLevel;
        }
        this._nitroActive = false;
        try { if (this.sound && this.cache && this.cache.audio && this.cache.audio.exists(this._nitroWhooshKey)) { this.sound.stopByKey(this._nitroWhooshKey); } } catch (e) {}
        try { this.cameras.main.setZoom(1); } catch (e) {}
      }

      this._currentSpeedKmh = Speed.clampSpeedKmh(this._currentSpeedKmh, this.idleSpeed, this.cruiseSpeed, this.topSpeed, this.nitroTopSpeed);

      // --- GANG GAP (0-100) ---
      if (time > this._gangGapStartTime) {
        const speedBelowSafe = this._currentSpeedKmh < this.safeSpeed;
        if (speedBelowSafe) {
          const speedRatio = Math.max(0, (this.safeSpeed - this._currentSpeedKmh) / Math.max(1, this.safeSpeed - this.idleSpeed));
          const shrinkRate = Speed.GANG_GAP.shrinkRateIdle * (1 + speedRatio);
          this._gangGap -= shrinkRate * dt;
          if (this._gangGap < 0) this._gangGap = 0;
          this._gangGapDirection = -1;
        } else {
          this._gangGap += Speed.GANG_GAP.refillRate * dt;
          if (this._gangGap > Speed.GANG_GAP.start) this._gangGap = Speed.GANG_GAP.start;
          this._gangGapDirection = 1;
        }
        if (this.chaseSM.getState() === CHASE_STATES.CHASED && speedBelowSafe) {
          this._gangGap -= (Speed.GANG_GAP.chaseShrinkMult - 1) * dt;
        }
      }
      const gangBelowThreshold = this._gangGap < Speed.GANG_GAP.warningThreshold;

      this._updateSpeedHUD();
      this._updateGangGapIndicator(gangBelowThreshold);

      // -------- WORLD SPEED from displayed speed --------
      const worldSpeedFactor = this._currentSpeedKmh / this.cruiseSpeed;
      this.scrollSpeed = this.baseSpeed * worldSpeedFactor;

      if (this.chaseSM.getState() === CHASE_STATES.CHASED) {
        this.scrollSpeed *= Speed.CHASE.CHASE_SPEED_FACTOR;
      }

      this.road.tilePositionY -= this.scrollSpeed * dt;
      this.grassLeft.tilePositionY -= this.scrollSpeed * dt;
      this.grassRight.tilePositionY -= this.scrollSpeed * dt;
      this._distanceAccum += this.scrollSpeed * dt;

      const active = this.trafficGroup.getChildren().filter((v) => v.active);
      active.forEach((v) => {
        const oldVF = v.vehicleSpeed;
        v.vehicleSpeed = oldVF * worldSpeedFactor;
        v.shadow.x = v.x + 2;
        v.shadow.y = v.y + v.displayHeight * 0.34;
        if (v.y - v.displayHeight > this.scale.height + 40) { this._seenVehicles.delete(v._hitId); v.setActive(false).setVisible(false).setPosition(-100, -100); v.shadow.setActive(false).setVisible(false).setPosition(-100, -100); v.trafficKey = null; v.lane = -1; }
      });

      if (!this._frozen && !this._levelComplete && this._animQuality === 'high' && !this._tweening) {
        const bounceMult = Math.max(1, this._currentSpeedKmh / this.cruiseSpeed);
        const bob = Math.sin(time * 0.001 * HERO_BOUNCE_BASE_HZ * bounceMult) * HERO_BOUNCE_AMP;
        this.hero.y = this._heroBaseY + bob;
        this.heroShadow.y = this._heroBaseY + 36 + bob * 0.5;
        this.heroShadow.x = this.hero.x + 2;
      } else if (!this._tweening) {
        this.hero.y = this._heroBaseY;
        this.heroShadow.y = this._heroBaseY + 36;
        this.heroShadow.x = this.hero.x + 2;
      }

      if (this.dustEmitter && this._animQuality === 'high' && !this._frozen && !this._levelComplete) {
        this.dustEmitter.setPosition(this.hero.x, this.hero.y + this.hero.displayHeight * 0.35);
        this.dustEmitter.frequency = Math.max(60, 200 - this.scrollSpeed * 0.2);
        if (!this.dustEmitter.on) this.dustEmitter.start();
      } else if (this.dustEmitter) { this.dustEmitter.stop(); }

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
        p.y += this.scrollSpeed * dt * 0.6;
        if (p.shadow) { p.shadow.x = p.x + 3; p.shadow.y = p.y + (p.displayHeight || 60) * 0.4; }
        if (p.y > this.scale.height + 120) { p.setVisible(false); if (p.shadow) p.shadow.setVisible(false); }
      });

      if (this.levelElapsed >= (this.cfg.lengthSec || 60)) this._onLevelComplete();

      if (this._gangGap <= 0) {
        this._triggerGameOver('CAUGHT');
      }
    } else if (!this._frozen && !this._levelComplete) {
      this.scrollSpeed = this.baseSpeed;
    }

    // --- Existing code below (kept unchanged) ---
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
    } else if (this.dustEmitter) { this.dustEmitter.stop(); }

    const active = this.trafficGroup.getChildren().filter((v) => v.active);
    if (!this._frozen && !this._levelComplete) {
      active.forEach((v) => {
        v.y += v.vehicleSpeed * dt;
        v.shadow.x = v.x + 2;
        v.shadow.y = v.y + v.displayHeight * 0.34;
        if (v.y - v.displayHeight > this.scale.height + 40) { this._seenVehicles.delete(v._hitId); v.setActive(false).setVisible(false).setPosition(-100, -100); v.shadow.setActive(false).setVisible(false).setPosition(-100, -100); v.trafficKey = null; v.lane = -1; }
      });
    }
    const chaseEvt = this.chaseSM.update(dtMs);
    if (chaseEvt === 'CHASE_EXPIRED') this._endChaseSuccess();
    if (this.chaseSM.getState() === CHASE_STATES.CHASED) {
      const t = time * GANG_BOB_SPEED;
      this.gangGroup.forEach((g, i) => { if (!g.visible) return; const targetX = this.hero.x + (i - 1.5) * 55; const targetY = this.hero.y + 140 + i * 25; g.x += (targetX - g.x) * GANG_FOLLOW_LERP; g.y += (targetY - g.y) * GANG_FOLLOW_LERP; g.y += Math.sin(t + g._bobPhase) * 0.6; g.angle = Math.sin(t * 1.3 + g._wobblePhase) * (this._animQuality === 'high' ? 3 : 1); });
    } else { this.gangGroup.forEach((g) => { g.angle = 0; if (g.visible && g.y > this.scale.height + 60) g.setVisible(false); }); }

    if (!this._frozen && !this._levelComplete && time >= this._hitCooldownUntil) {
      const heroRect = getHeroHitbox(this.hero);
      for (const v of active) { if (this._seenVehicles.has(v._hitId)) continue; const vRect = getVehicleHitbox(v); const hitType = classifyHit(heroRect, vRect, this._tweening); if (hitType) { this._seenVehicles.add(v._hitId); this._hitCooldownUntil = time + HIT_COOLDOWN_MS; this._lastHitType = hitType; if (hitType === 'HEAD_ON') { try { vibrate(120); } catch (e) {} this._headOnCount++; this._triggerGameOver('HEAD_ON'); } else { try { vibrate(40); } catch (e) {} this._sideCount++; const st = this.chaseSM.getState(); if (st === CHASE_STATES.NORMAL && this.chaseSM.getGraceLeft() <= 0) this._startChase(); else if (st === CHASE_STATES.CHASED) this._triggerGameOver('SECOND_SIDE_HIT'); } break; } }
    }
    const heroRectNow = getHeroHitbox(this.hero);
    active.forEach((v) => { if (!this._seenVehicles.has(v._hitId)) return; const vr = getVehicleHitbox(v); const ox = Math.max(0, Math.min(heroRectNow.right, vr.right) - Math.max(heroRectNow.left, vr.left)); const oy = Math.max(0, Math.min(heroRectNow.bottom, vr.bottom) - Math.max(heroRectNow.top, vr.top)); if (ox <= 0 || oy <= 0) this._seenVehicles.delete(v._hitId); });

    this.overlayGfx.clear(); this.countdownBarBg.clear(); this.countdownBarFill.clear();
    if (this.chaseSM.getState() === CHASE_STATES.CHASED) { const tLeft = this.chaseSM.getChaseTimeLeft(); const pct = Math.max(0, tLeft / this.cfg.chaseDuration); const pulse = 0.5 + 0.5 * Math.sin(time * 0.01); this.overlayGfx.lineStyle(6, 0xff0000, 0.4 + 0.4 * pulse); this.overlayGfx.strokeRect(3, 3, this.scale.width - 6, this.scale.height - 6); const bw = this.scale.width - 40; this.countdownBarBg.fillStyle(0x333333, 0.9); this.countdownBarBg.fillRect(20, 50, bw, 10); this.countdownBarFill.fillStyle(0xff2222, 1); this.countdownBarFill.fillRect(20, 50, bw * pct, 10); }
    const prog = Math.min(1, this.levelElapsed / (this.cfg.lengthSec || 60));
    const pbw = this.scale.width - 40; this.progressBarBg.clear(); this.progressBarFill.clear(); this.progressBarBg.fillStyle(0x222222, 0.8); this.progressBarFill.fillStyle(0x66ccff, 1); this.progressBarFill.fillRect(20, 70, pbw * prog, 8);

    this.hitboxGfx.clear();
    if (this._showHitboxes) { const hr = getHeroHitbox(this.hero); this.hitboxGfx.lineStyle(2, 0x00ff00, 1); this.hitboxGfx.strokeRect(hr.left, hr.top, hr.width, hr.height); active.forEach((v) => { const vr = getVehicleHitbox(v); const ox = Math.max(0, Math.min(hr.right, vr.right) - Math.max(hr.left, vr.left)); const oy = Math.max(0, Math.min(hr.bottom, vr.bottom) - Math.max(hr.top, vr.top)); const overlap = ox > 0 && oy > 0; this.hitboxGfx.lineStyle(2, overlap ? 0xff0000 : 0xffff00, 1); this.hitboxGfx.strokeRect(vr.left, vr.top, vr.width, vr.height); }); }

    if (this.debugText.visible) {
      const st = this.chaseSM.getState(); const tLeft = Math.ceil(this.chaseSM.getChaseTimeLeft() / 100) / 10;
      const fps = Math.round(this.game.loop.actualFps || 0);
      const parts = this.dustEmitter && this.dustEmitter.manager ? (this.dustEmitter.getAliveParticleCount ? this.dustEmitter.getAliveParticleCount() : 0) : 0;
      this.debugText.setText(`L${this.level} ${st} Chase:${tLeft.toFixed(1)}s Prog:${Math.round(prog * 100)}%\nAnimQ:${this._animQuality} FPS:${fps} Dust:${parts}\nSpeed:${this._currentSpeedKmh.toFixed(1)} worldS:${this.scrollSpeed.toFixed(0)} gangG:${this._gangGap.toFixed(1)} safeS:${this.safeSpeed.toFixed(1)} nitro:${this._nitroActive}`);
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
    if (this._paused) this._showPauseOverlay(); else this._hidePauseOverlay();
  }
  _showPauseOverlay() {
    if (this._pauseOverlay) return;
    this._pauseOverlay = this.add.container(0, 0).setDepth(500);
    const w = this.scale.width, h = this.scale.height;
    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.6);
    const t = this.add.text(w / 2, h / 2 - 140, 'PAUSED', { fontSize: '48px', color: '#fff', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5);
    this._pauseOverlay.add([bg, t]);

    const mkBtn = (iconKey, label, yOff, cb) => {
      const icon = this.add.image(w / 2 - 80, h / 2 + yOff, iconKey).setOrigin(0, 0.5);
      const txt = this.add.text(w / 2 - 30, h / 2 + yOff, label, { fontSize: '24px', color: '#ffffff' }).setOrigin(0, 0.5);
      const hit = this.add.rectangle(w / 2, h / 2 + yOff, Math.min(320, w * 0.8), 64, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', cb);
      this._pauseOverlay.add([icon, txt, hit]);
    };
    const resumeK = uiIconKey('resume');
    const restartK = uiIconKey('restart');
    const homeK = uiIconKey('home');
    if (this.textures.exists(resumeK)) mkBtn(resumeK, 'Resume', 0, () => this._togglePause());
    else { const b = this.add.text(w / 2, h / 2, 'Resume (P/Esc)', { fontSize: '24px', color: '#ffdd44' }).setOrigin(0.5).setInteractive({ useHandCursor: true }); b.on('pointerdown', () => this._togglePause()); this._pauseOverlay.add(b); }
    if (this.textures.exists(restartK)) mkBtn(restartK, 'Restart Level', 80, () => { this._hidePauseOverlay(); this.scene.start('LevelIntroScene', { level: this.level }); });
    else { const b = this.add.text(w / 2, h / 2 + 80, 'Restart Level', { fontSize: '24px', color: '#fff' }).setOrigin(0.5).setInteractive({ useHandCursor: true }); b.on('pointerdown', () => { this._hidePauseOverlay(); this.scene.start('LevelIntroScene', { level: this.level }); }); this._pauseOverlay.add(b); }
    if (this.textures.exists(homeK)) mkBtn(homeK, 'Menu', 160, () => { this._hidePauseOverlay(); this.scene.start('MainMenuScene'); });
    else { const b = this.add.text(w / 2, h / 2 + 160, 'Menu', { fontSize: '24px', color: '#fff' }).setOrigin(0.5).setInteractive({ useHandCursor: true }); b.on('pointerdown', () => { this._hidePauseOverlay(); this.scene.start('MainMenuScene'); }); this._pauseOverlay.add(b); }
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
}