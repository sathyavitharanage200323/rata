import {
  LANES_X, LEVELS, HERO_SCALE_TO_LANE, HERO_Y_RATIO, LANE_TWEEN_MS, HERO_TILT_DEG,
  SWIPE_MIN_PX, DEBUG_LANES_DEFAULT, DEBUG_TEXT_DEFAULT,
  TRAFFIC_TYPES, SPAWN_START_DELAY_MS, SPAWN_INTERVAL_VARIATION,
  HIT_COOLDOWN_MS, CHASE_GRACE_MS, GANG_FOLLOW_LERP, GANG_BOB_SPEED,
  SCORE_PER_10PX, ESCAPE_BONUS, LEVEL_COMPLETE_BONUS, SPEED_RAMP_MIN, SPEED_RAMP_MAX,
  CRASH_SPIN_DEG, CRASH_SPIN_MS, CRASH_WHITE_MS, CRASH_TOTAL_WAIT_MS, CRASH_FADE_MS,
  ANIMATION_QUALITY, HERO_BOUNCE_AMP, HERO_BOUNCE_BASE_HZ, DUST_MAX_PARTICLES
} from '../config.js';
import { classifyHit, getHeroHitbox, getVehicleHitbox } from '../collision.js';
import { createChaseStateMachine, CHASE_STATES } from '../chaseState.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.level = data?.level || 1;
    this.cfg = LEVELS[this.level] || LEVELS[1];
    this.baseSpeed = this.cfg.speed;
    this.scrollSpeed = this.baseSpeed;
    this._spawnPaused = false;
    this._totalSpawned = 0;
    this._currentSpawnInterval = this.cfg.spawnRate;
    this._lastRowBlockedCount = 0;
    this._hitCooldownUntil = 0;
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
    try { this._muted = localStorage.getItem('rata_muted') === '1'; } catch(e) { this._muted = false; }
  }

  create() {
    this.cameras.main.setBackgroundColor('#6b8f4e');
    this.createRoadTexture();
    this._createDustTexture();
    this._applyTheme();
    this._swipeStart = null;

    this.road = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'road_texture').setOrigin(0, 0).setDepth(0);
    this.grassLeft = this.add.tileSprite(0, 0, LANES_X[0] - 60, this.scale.height, 'grass_texture').setOrigin(0, 0).setDepth(0);
    this.grassRight = this.add.tileSprite(LANES_X[3] + 60, 0, this.scale.width - (LANES_X[3] + 60), this.scale.height, 'grass_texture').setOrigin(0, 0).setDepth(0);
    if (this._roadTint) { this.road.setTint(this._roadTint); this.grassLeft.setTint(this._roadTint); this.grassRight.setTint(this._roadTint); }

    this.laneGraphics = this.add.graphics().setDepth(1);
    this._drawLaneLines();
    this.laneGraphics.setVisible(DEBUG_LANES_DEFAULT);

    this.heroShadow = this.add.image(LANES_X[1], this.scale.height * HERO_Y_RATIO + 34, 'shadow').setDepth(5).setAlpha(0.5);
    const heroSrc = this.textures.get('hero').getSourceImage();
    const heroScale = (LANES_X[1] - LANES_X[0]) * HERO_SCALE_TO_LANE / heroSrc.width;
    this.hero = this.add.image(LANES_X[1], this.scale.height * HERO_Y_RATIO, 'hero').setScale(heroScale).setDepth(10);
    this._heroBaseScaleX = heroScale; this._heroBaseScaleY = heroScale; this._heroBaseY = this.scale.height * HERO_Y_RATIO;
    this.heroShadow.setScale(Math.min((this.hero.displayWidth * 0.9) / this.heroShadow.width, 1));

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
    this.scoreText = this.add.text(this.scale.width - 12, 12, 'Score: 0', { fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(1, 0).setDepth(300);
    this.debugText = this.add.text(12, 12, '', { fontSize: '11px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.55)', padding: { x: 6, y: 4 } }).setDepth(100).setVisible(this._debugMode);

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

    this.input.on('pointerdown', (p) => { this._swipeStart = { x: p.x, y: p.y }; });
    this.input.on('pointerup', (p) => { if (!this._swipeStart) return; const dx = p.x - this._swipeStart.x; if (Math.abs(dx) >= SWIPE_MIN_PX) this._queueLane(dx > 0 ? 1 : -1); this._swipeStart = null; });

    this.time.delayedCall(SPAWN_START_DELAY_MS, () => { this._spawnTimer = this.time.addEvent({ delay: this._currentSpawnInterval, loop: true, callback: () => { if (!this._spawnPaused && !this._frozen && !this._levelComplete) this.spawnTrafficRow(); } }); });
    this.events.once('shutdown', () => this._cleanupAll());
    this.events.once('destroy', () => this._cleanupAll());
  }

  _createDustTexture() { if (this.textures.exists('dust_tex')) return; const g = this.make.graphics({ x: 0, y: 0, add: false }); g.fillStyle(0xddddcc, 0.8); g.fillCircle(8, 8, 8); g.generateTexture('dust_tex', 16, 16); g.destroy(); }
  _cleanupAll() { this.chaseSM.reset(); if (this._spawnTimer) this._spawnTimer.remove(false); if (this.dustEmitter) { this.dustEmitter.stop(); this.dustEmitter.destroy(); this.dustEmitter = null; } }
  _applyTheme() { const theme = this.cfg.theme || 'city'; const tintMap = { city: 0xffffff, market: 0xfff5e6, school: 0xf0fff0, flowers: 0xe8ffe8, dusk: 0x99aacc }; this._roadTint = tintMap[theme] || 0xffffff; }
  _initProps() { this.propGroup = []; const keysByTheme = { city: ['flag_awning', 'sidewalk'], market: ['market_stall', 'flag_awning'], school: ['schoolchildren', 'sidewalk'], flowers: ['flower_strip', 'flag_tree'], dusk: ['flower_strip', 'flag_tree', 'market_stall'] }; const keys = keysByTheme[this.cfg.theme] || ['flag_tree']; for (let i = 0; i < 6; i++) { const k = Phaser.Utils.Array.GetRandom(keys); const p = this.add.image(-300, -300, k).setDepth(2).setVisible(false); p._propKey = k; this.propGroup.push(p); } this._propSpawnT = 0; }
  _initGang() { this.gangGroup = []; const keys = ['gang_left', 'gang_center', 'gang_right', 'pickup_gang']; const laneW = LANES_X[1] - LANES_X[0]; keys.forEach((k) => { const src = this.textures.exists(k) ? this.textures.get(k).getSourceImage() : null; const g = this.add.image(-300, this.scale.height + 200, k).setDepth(7).setVisible(false); if (src) g.setScale((laneW * 0.7) / src.width); g._bobPhase = Math.random() * Math.PI * 2; g._wobblePhase = Math.random() * Math.PI * 2; this.gangGroup.push(g); }); }
  _forceChase() { if (this.chaseSM.getState() === CHASE_STATES.NORMAL && !this._levelComplete) this._startChase(); }
  _endChaseEarly() { if (this.chaseSM.getState() === CHASE_STATES.CHASED) this._endChaseSuccess(); }
  _startChase() { this.chaseSM.startChase(this.cfg.chaseDuration); this.chaseText.setText('THE GANG IS CHASING!').setVisible(true); this.time.delayedCall(1500, () => this.chaseText.setVisible(false)); this.cameras.main.shake(250, 0.006); this.gangGroup.forEach((g, i) => { g.setVisible(true); g.setPosition(this.hero.x + (i - 1.5) * 55, this.scale.height + 80 + i * 25); }); }
  _endChaseSuccess() { this.chaseSM.endChaseToNormal(CHASE_GRACE_MS); this._score += ESCAPE_BONUS; this.scoreText.setText(`Score: ${this._score}`); this.escapedText.setText(`ESCAPED! +${ESCAPE_BONUS}`).setVisible(true); this.time.delayedCall(1000, () => this.escapedText.setVisible(false)); }
  _triggerGameOver(cause) { if (this.chaseSM.getState() === CHASE_STATES.GAME_OVER || this._frozen) return; this._deathCause = cause; this.chaseSM.setGameOver(); this._frozen = true; if (this._spawnTimer) this._spawnTimer.paused = true; this.gangGroup.forEach((g) => g.setVisible(false)); if (this.dustEmitter) this.dustEmitter.stop(); this.tweens.add({ targets: this.hero, angle: CRASH_SPIN_DEG, x: this.hero.x + 10, duration: CRASH_SPIN_MS, ease: 'Quad.easeOut' }); this.time.delayedCall(CRASH_SPIN_MS, () => this.cameras.main.flash(CRASH_WHITE_MS, 255, 255, 255)); this.time.delayedCall(CRASH_TOTAL_WAIT_MS, () => { this.cameras.main.fade(CRASH_FADE_MS, 0, 0, 0); this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.start('GameOverScene', { level: this.level, finalScore: this._score, cause: this._deathCause }); }); }); }
  _onLevelComplete() { if (this._levelComplete) return; this._levelComplete = true; this._frozen = true; if (this._spawnTimer) this._spawnTimer.paused = true; this.chaseSM.setGameOver(); this.gangGroup.forEach((g) => g.setVisible(false)); if (this.dustEmitter) this.dustEmitter.stop(); this._score += LEVEL_COMPLETE_BONUS; this.scoreText.setText(`Score: ${this._score}`); this.levelCompleteText.setText(`LEVEL ${this.level} COMPLETE!\n+${LEVEL_COMPLETE_BONUS}\nScore: ${this._score}`).setVisible(true); this.time.delayedCall(2000, () => { if (this.level >= 5) this.scene.start('EndingScene', { finalScore: this._score }); else this.scene.start('LevelIntroScene', { level: this.level + 1 }); }); }
  createRoadTexture() { if (this.textures.exists('road_texture')) return; const W = this.scale.width; const H = 256; const g = this.make.graphics({ x: 0, y: 0, add: false }); g.fillStyle(0x2e3238, 1); g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { g.fillStyle(Phaser.Math.RND.pick([0x3a3f46, 0x282c31]), 0.35); g.fillRect(Phaser.Math.Between(0, W - 1), Phaser.Math.Between(0, H - 1), 2, 2); } const edgeL = LANES_X[0] - 48; const edgeR = LANES_X[3] + 48; g.fillStyle(0xdddddd, 0.9); g.fillRect(edgeL, 0, 5, H); g.fillRect(edgeR - 5, 0, 5, H); for (let l = 0; l < 3; l++) { const x = (LANES_X[l] + LANES_X[l + 1]) / 2; for (let y = 0; y < H; y += 64) g.fillRect(x - 3, y, 6, 32); } g.generateTexture('road_texture', W, H); g.destroy(); const gg = this.make.graphics({ x: 0, y: 0, add: false }); gg.fillStyle(0x6b8f4e, 1); gg.fillRect(0, 0, 160, H); for (let i = 0; i < 300; i++) { gg.fillStyle(Phaser.Math.RND.pick([0x7ba05b, 0x587a3c]), 0.5); gg.fillRect(Phaser.Math.Between(0, 159), Phaser.Math.Between(0, H - 1), 3, 3); } gg.generateTexture('grass_texture', 160, H); gg.destroy(); }
  _drawLaneLines() { this.laneGraphics.clear(); this.laneGraphics.lineStyle(2, 0xffffff, 0.25); LANES_X.forEach((x) => { this.laneGraphics.beginPath(); this.laneGraphics.moveTo(x, 0); this.laneGraphics.lineTo(x, this.scale.height); this.laneGraphics.strokePath(); }); }
  _initTrafficPool() { for (let i = 0; i < 24; i++) { const img = this.add.image(-100, -100, 'bus_kandy').setActive(false).setVisible(false).setDepth(6); img.shadow = this.add.image(-100, -100, 'shadow').setActive(false).setVisible(false).setDepth(5).setAlpha(0.45); img.trafficKey = null; img.vehicleSpeed = 0; img.lane = -1; img._hitId = i; this.trafficGroup.add(img); } }
  _pickTrafficKey() { const allowed = this.cfg.variety || ['cars_tuktuks', 'buses', 'motorcycles']; const entries = Object.entries(TRAFFIC_TYPES).filter(([, v]) => allowed.includes(v.group)); const pool = entries.length ? entries : Object.entries(TRAFFIC_TYPES); const total = pool.reduce((s, [, v]) => s + v.weight, 0); let r = Phaser.Math.FloatBetween(0, total); for (const [key, v] of pool) { r -= v.weight; if (r <= 0) return key; } return pool[0][0]; }
  spawnTrafficRow(forceSingle = false) { const maxB = this.cfg.maxBlocked || 2; const maxBlocked = forceSingle ? 1 : (this._lastRowBlockedCount >= maxB ? Phaser.Math.Between(1, Math.max(1, maxB - 1)) : Phaser.Math.Between(1, maxB)); const lanes = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]).slice(0, Math.min(maxBlocked, 3)); lanes.forEach((lane) => this._spawnVehicle(lane, this._pickTrafficKey())); this._lastRowBlockedCount = lanes.length; this._currentSpawnInterval = this.cfg.spawnRate * Phaser.Math.FloatBetween(1 - SPAWN_INTERVAL_VARIATION, 1 + SPAWN_INTERVAL_VARIATION); if (this._spawnTimer) this._spawnTimer.delay = this._currentSpawnInterval; }
  _spawnVehicle(lane, key, y = -120) { const v = this.trafficGroup.getFirstDead(false); if (!v || !this.textures.exists(key)) return null; const src = this.textures.get(key).getSourceImage(); const laneW = LANES_X[1] - LANES_X[0]; const scale = (laneW * TRAFFIC_TYPES[key].laneWidthFrac) / src.width; v.setTexture(key).setScale(scale).setPosition(LANES_X[lane], y).setActive(true).setVisible(true).setAngle(0).setAlpha(1); v.lane = lane; v.trafficKey = key; v.vehicleSpeed = this.scrollSpeed + TRAFFIC_TYPES[key].speedMul; v.shadow.setTexture('shadow').setScale(scale * 0.9 * 0.6).setPosition(LANES_X[lane], y + v.displayHeight * 0.3).setActive(true).setVisible(true); this._seenVehicles.delete(v._hitId); this._totalSpawned++; return v; }
  _queueLane(dir) { if (dir === 0 || this._frozen || this._levelComplete) return; if (this._tweening) { this._bufferedInput = dir; return; } this._changeLane(dir); }
  _changeLane(dir) { const next = this.currentLane + dir; if (next < 0 || next >= LANES_X.length) { this._bump(dir); return; } this.currentLane = next; this._tweening = true; const targetX = LANES_X[next]; this.tweens.add({ targets: [this.hero, this.heroShadow], x: targetX, duration: LANE_TWEEN_MS, ease: 'Sine.easeInOut', onUpdate: () => { const tw = this.tweens.getTweensOf(this.hero)[0]; const p = tw ? tw.progress : 0; const ang = Math.sin(p * Math.PI) * HERO_TILT_DEG * dir; this.hero.setAngle(ang); this.hero.setScale(this._heroBaseScaleX * (1 - 0.04 * Math.sin(p * Math.PI)), this._heroBaseScaleY * (1 + 0.04 * Math.sin(p * Math.PI))); }, onComplete: () => { this.hero.setAngle(0); this.hero.setScale(this._heroBaseScaleX, this._heroBaseScaleY); this._tweening = false; if (this._bufferedInput !== 0) { const d = this._bufferedInput; this._bufferedInput = 0; this._changeLane(d); } } }); }
  _bump(dir) { const ox = this.hero.x; this.tweens.add({ targets: this.hero, x: ox + dir * 8, duration: 70, yoyo: true, ease: 'Sine.easeInOut', onComplete: () => this.hero.setX(ox) }); }
  update(time, delta) {
    const dt = delta / 1000; const dtMs = delta;
    if (!this._frozen && !this._levelComplete) {
      this.levelElapsed += dtMs / 1000;
      const progress = Math.min(1, this.levelElapsed / (this.cfg.lengthSec || 60));
      const ramp = SPEED_RAMP_MIN + (SPEED_RAMP_MAX - SPEED_RAMP_MIN) * progress;
      this.scrollSpeed = this.baseSpeed * ramp * (this.chaseSM.getState() === CHASE_STATES.CHASED ? 1.1 : 1);
      this.road.tilePositionY -= this.scrollSpeed * dt; this.grassLeft.tilePositionY -= this.scrollSpeed * dt; this.grassRight.tilePositionY -= this.scrollSpeed * dt;
      this._distanceAccum += this.scrollSpeed * dt;
      const pts = Math.floor(this._distanceAccum / 10) * SCORE_PER_10PX;
      if (pts > 0) { this._score += pts; this._distanceAccum -= pts / SCORE_PER_10PX * 10; this.scoreText.setText(`Score: ${this._score}`); }
      this._propSpawnT += dtMs;
      if (this._propSpawnT > 2200) { this._propSpawnT = 0; const free = this.propGroup.find((p) => !p.visible); if (free && free._propKey && this.textures.exists(free._propKey)) { const side = Math.random() < 0.5 ? 'left' : 'right'; const x = side === 'left' ? Phaser.Math.Between(10, LANES_X[0] - 80) : Phaser.Math.Between(LANES_X[3] + 80, this.scale.width - 20); free.setTexture(free._propKey); const src = this.textures.get(free._propKey).getSourceImage(); if (src) free.setScale(Math.min(1, 120 / src.width)); free.setPosition(x, -80).setVisible(true); } }
      if (this.levelElapsed >= (this.cfg.lengthSec || 60)) this._onLevelComplete();
    }
    this.propGroup.forEach((p) => { if (!p.visible) return; p.y += (this.scrollSpeed || this.baseSpeed) * dt * 0.6; if (p.y > this.scale.height + 120) p.setVisible(false); });
    // hero bounce
    if (!this._frozen && !this._levelComplete && this._animQuality === 'high' && !this._tweening) {
      const bob = Math.sin(time * 0.001 * HERO_BOUNCE_BASE_HZ * (this.scrollSpeed / this.baseSpeed)) * HERO_BOUNCE_AMP;
      this.hero.y = this._heroBaseY + bob;
      this.heroShadow.y = this._heroBaseY + 34 + bob * 0.5;
    } else if (!this._tweening) { this.hero.y = this._heroBaseY; this.heroShadow.y = this._heroBaseY + 34; }
    // dust
    if (this.dustEmitter && this._animQuality === 'high' && !this._frozen && !this._levelComplete) {
      this.dustEmitter.setPosition(this.hero.x, this.hero.y + this.hero.displayHeight * 0.35);
      this.dustEmitter.frequency = Math.max(60, 200 - this.scrollSpeed * 0.2);
      if (!this.dustEmitter.on) this.dustEmitter.start();
    } else if (this.dustEmitter) { this.dustEmitter.stop(); }

    const active = this.trafficGroup.getChildren().filter((v) => v.active);
    if (!this._frozen && !this._levelComplete) {
      active.forEach((v) => { v.y += v.vehicleSpeed * dt; v.shadow.y = v.y + v.displayHeight * 0.3; if (v.y - v.displayHeight > this.scale.height + 40) { this._seenVehicles.delete(v._hitId); v.setActive(false).setVisible(false).setPosition(-100, -100); v.shadow.setActive(false).setVisible(false).setPosition(-100, -100); v.trafficKey = null; v.lane = -1; } });
    }
    const chaseEvt = this.chaseSM.update(dtMs);
    if (chaseEvt === 'CHASE_EXPIRED') this._endChaseSuccess();
    if (this.chaseSM.getState() === CHASE_STATES.CHASED) {
      const t = time * GANG_BOB_SPEED;
      this.gangGroup.forEach((g, i) => { if (!g.visible) return; const targetX = this.hero.x + (i - 1.5) * 55; const targetY = this.hero.y + 140 + i * 25; g.x += (targetX - g.x) * GANG_FOLLOW_LERP; g.y += (targetY - g.y) * GANG_FOLLOW_LERP; g.y += Math.sin(t + g._bobPhase) * 0.6; g.angle = Math.sin(t * 1.3 + g._wobblePhase) * (this._animQuality === 'high' ? 3 : 1); });
    } else { this.gangGroup.forEach((g) => { g.angle = 0; if (g.visible && g.y > this.scale.height + 60) g.setVisible(false); }); }

    if (!this._frozen && !this._levelComplete && time >= this._hitCooldownUntil) {
      const heroRect = getHeroHitbox(this.hero);
      for (const v of active) { if (this._seenVehicles.has(v._hitId)) continue; const vRect = getVehicleHitbox(v); const hitType = classifyHit(heroRect, vRect, this._tweening); if (hitType) { this._seenVehicles.add(v._hitId); this._hitCooldownUntil = time + HIT_COOLDOWN_MS; this._lastHitType = hitType; if (hitType === 'HEAD_ON') { this._headOnCount++; this._triggerGameOver('HEAD_ON'); } else { this._sideCount++; const st = this.chaseSM.getState(); if (st === CHASE_STATES.NORMAL && this.chaseSM.getGraceLeft() <= 0) this._startChase(); else if (st === CHASE_STATES.CHASED) this._triggerGameOver('SECOND_SIDE_HIT'); } break; } }
    }
    const heroRectNow = getHeroHitbox(this.hero);
    active.forEach((v) => { if (!this._seenVehicles.has(v._hitId)) return; const vr = getVehicleHitbox(v); const ox = Math.max(0, Math.min(heroRectNow.right, vr.right) - Math.max(heroRectNow.left, vr.left)); const oy = Math.max(0, Math.min(heroRectNow.bottom, vr.bottom) - Math.max(heroRectNow.top, vr.top)); if (ox <= 0 || oy <= 0) this._seenVehicles.delete(v._hitId); });

    this.overlayGfx.clear(); this.countdownBarBg.clear(); this.countdownBarFill.clear();
    if (this.chaseSM.getState() === CHASE_STATES.CHASED) { const tLeft = this.chaseSM.getChaseTimeLeft(); const pct = Math.max(0, tLeft / this.cfg.chaseDuration); const pulse = 0.5 + 0.5 * Math.sin(time * 0.01); this.overlayGfx.lineStyle(6, 0xff0000, 0.4 + 0.4 * pulse); this.overlayGfx.strokeRect(3, 3, this.scale.width - 6, this.scale.height - 6); const bw = this.scale.width - 40; this.countdownBarBg.fillStyle(0x333333, 0.9); this.countdownBarBg.fillRect(20, 50, bw, 10); this.countdownBarFill.fillStyle(0xff2222, 1); this.countdownBarFill.fillRect(20, 50, bw * pct, 10); }
    const prog = Math.min(1, this.levelElapsed / (this.cfg.lengthSec || 60));
    const pbw = this.scale.width - 40; this.progressBarBg.clear(); this.progressBarFill.clear(); this.progressBarBg.fillStyle(0x222222, 0.8); this.progressBarBg.fillRect(20, 70, pbw, 8); this.progressBarFill.fillStyle(0x66ccff, 1); this.progressBarFill.fillRect(20, 70, pbw * prog, 8);

    this.hitboxGfx.clear();
    if (this._showHitboxes) { const hr = getHeroHitbox(this.hero); this.hitboxGfx.lineStyle(2, 0x00ff00, 1); this.hitboxGfx.strokeRect(hr.left, hr.top, hr.width, hr.height); active.forEach((v) => { const vr = getVehicleHitbox(v); const ox = Math.max(0, Math.min(hr.right, vr.right) - Math.max(hr.left, vr.left)); const oy = Math.max(0, Math.min(hr.bottom, vr.bottom) - Math.max(hr.top, vr.top)); const overlap = ox > 0 && oy > 0; this.hitboxGfx.lineStyle(2, overlap ? 0xff0000 : 0xffff00, 1); this.hitboxGfx.strokeRect(vr.left, vr.top, vr.width, vr.height); }); }

    if (this.debugText.visible) {
      const st = this.chaseSM.getState(); const tLeft = Math.ceil(this.chaseSM.getChaseTimeLeft() / 100) / 10;
      const fps = Math.round(this.game.loop.actualFps || 0);
      const parts = this.dustEmitter && this.dustEmitter.manager ? (this.dustEmitter.getAliveParticleCount ? this.dustEmitter.getAliveParticleCount() : 0) : 0;
      this.debugText.setText(`L${this.level} ${st} Chase:${tLeft.toFixed(1)}s Prog:${Math.round(prog * 100)}%\nAnimQ:${this._animQuality} FPS:${fps} Dust:${parts}`);
    }
  }
  _toggleMute() {
    this._muted = !this._muted;
    try { localStorage.setItem('rata_muted', this._muted ? '1' : '0'); } catch(e) {}
    if (this.sound) this.sound.mute = this._muted;
  }
  _togglePause() {
    if (this._levelComplete) return;
    this._paused = !this._paused;
    if (this._paused) this._showPauseOverlay(); else this._hidePauseOverlay();
  }
  _showPauseOverlay() {
    if (this._pauseOverlay) return;
    this._pauseOverlay = this.add.container(0,0).setDepth(500);
    const bg = this.add.rectangle(this.scale.width/2,this.scale.height/2,this.scale.width,this.scale.height,0x000000,0.6);
    const t = this.add.text(this.scale.width/2,this.scale.height/2-80,'PAUSED',{fontSize:'48px',color:'#fff',stroke:'#000',strokeThickness:6}).setOrigin(0.5);
    const resumeBtn = this.add.text(this.scale.width/2,this.scale.height/2,'Tap to Resume (P/Esc)',{fontSize:'20px',color:'#ff0'}).setOrigin(0.5).setInteractive({useHandCursor:true});
    resumeBtn.on('pointerdown',()=>this._togglePause());
    const muteTxt = this.add.text(this.scale.width/2,this.scale.height/2+50,'Mute: '+(this._muted?'ON':'OFF')+' (M)',{fontSize:'18px',color:'#ccc'}).setOrigin(0.5).setInteractive({useHandCursor:true});
    muteTxt.on('pointerdown',()=>{this._toggleMute();muteTxt.setText('Mute: '+(this._muted?'ON':'OFF')+' (M)');});
    this._pauseOverlay.add([bg,t,resumeBtn,muteTxt]);
  }
  _hidePauseOverlay() { if(this._pauseOverlay){this._pauseOverlay.destroy();this._pauseOverlay=null;} }
}


