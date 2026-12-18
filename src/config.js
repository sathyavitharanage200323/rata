export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

export const LANES_X = [160, 300, 440, 580];

export const LEVELS = {
  1: { speed: 200, spawnRate: 1800, lengthSec: 65, chaseDuration: 5000, oncomingShare: 0.2, maxBlocked: 2, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van'], theme: 'city', heatMul: 0.8 },
  2: { speed: 240, spawnRate: 1600, lengthSec: 80, chaseDuration: 4500, oncomingShare: 0.25, maxBlocked: 2, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus'], theme: 'market', heatMul: 0.9 },
  3: { speed: 280, spawnRate: 1400, lengthSec: 100, chaseDuration: 4000, oncomingShare: 0.3, maxBlocked: 3, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus', 'v_motorcycle_backpack_rider', 'v_cargo_tricycle', 'v_green_food_tricycle'], theme: 'school', heatMul: 1.0 },
  4: { speed: 320, spawnRate: 1200, lengthSec: 120, chaseDuration: 3500, oncomingShare: 0.35, maxBlocked: 3, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_motorcycle_backpack_rider', 'v_goods_truck', 'v_covered_truck', 'v_white_delivery_van', 'v_cargo_tricycle', 'v_green_food_tricycle', 'v_umbrella_fruit_cart'], theme: 'flowers', heatMul: 1.15 },
  5: { speed: 360, spawnRate: 1000, lengthSec: 140, chaseDuration: 3000, oncomingShare: 0.4, maxBlocked: 3, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_motorcycle_backpack_rider', 'v_goods_truck', 'v_covered_truck', 'v_white_delivery_van', 'v_cargo_tricycle', 'v_green_food_tricycle', 'v_umbrella_fruit_cart', 'v_bicycle_goods_cart', 'v_hand_goods_cart', 'v_bullock_cart'], theme: 'dusk', heatMul: 1.3 }
};

export const HERO_SCALE_TO_LANE = 0.8;
export const HERO_Y_RATIO = 0.8;
export const LANE_TWEEN_MS = 150;
export const HERO_TILT_DEG = 8;
export const SWIPE_MIN_PX = 40;
export const DEBUG_LANES_DEFAULT = false;
export const DEBUG_TEXT_DEFAULT = true;

// Traffic types for spawn weighting and speed modifiers
export const TRAFFIC_TYPES = {
  v_player_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_red_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_blue_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_yellow_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_white_car: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_silver_car: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_red_car: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_yellow_hatchback: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_blue_hatchback: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_black_suv: { laneWidthFrac: 0.85, speedMul: -10, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_yellow_delivery_van: { laneWidthFrac: 0.85, speedMul: -10, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_white_delivery_van: { laneWidthFrac: 0.85, speedMul: -10, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_kandy_bus: { laneWidthFrac: 0.95, speedMul: -40, weight: 1, dir: 'same', group: 'buses' },
  v_colombo_bus: { laneWidthFrac: 0.95, speedMul: -40, weight: 1, dir: 'same', group: 'buses' },
  v_white_bus: { laneWidthFrac: 0.95, speedMul: -40, weight: 1, dir: 'same', group: 'buses' },
  v_motorcycle_red_rider: { laneWidthFrac: 0.45, speedMul: -15, weight: 2, dir: 'same', group: 'motorcycles' },
  v_motorcycle_white_rider: { laneWidthFrac: 0.45, speedMul: -15, weight: 2, dir: 'same', group: 'motorcycles' },
  v_motorcycle_backpack_rider: { laneWidthFrac: 0.45, speedMul: -15, weight: 2, dir: 'same', group: 'motorcycles' },
  v_fruit_cart: { laneWidthFrac: 0.6, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_snack_cart: { laneWidthFrac: 0.6, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_tea_cart: { laneWidthFrac: 0.6, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_cargo_tricycle: { laneWidthFrac: 0.65, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_green_food_tricycle: { laneWidthFrac: 0.65, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' }
};

// Speed model: per-level idle/cruise/top/nitroTop in km/h display values
// These map to the 'speed' pixel-scroll values in LEVELS via a linear mapping.
export const SPEED_MODEL = {
  // Level 1: city
  1: { idleSpeed: 45, cruiseSpeed: 100, topSpeed: 130, nitroTopSpeed: 170 },
  // Level 2: market
  2: { idleSpeed: 55, cruiseSpeed: 120, topSpeed: 156, nitroTopSpeed: 204 },
  // Level 3: school
  3: { idleSpeed: 65, cruiseSpeed: 140, topSpeed: 182, nitroTopSpeed: 238 },
  // Level 4: flowers
  4: { idleSpeed: 75, cruiseSpeed: 160, topSpeed: 208, nitroTopSpeed: 272 },
  // Level 5: dusk
  5: { idleSpeed: 85, cruiseSpeed: 180, topSpeed: 234, nitroTopSpeed: 306 }
};

// Safe speed per level: about 85% of cruise, used for gang gap logic
export const SAFE_SPEED = {
  1: 85,   // 85% of 100
  2: 102,  // 85% of 120
  3: 119,  // 85% of 140
  4: 136,  // 85% of 160
  5: 153   // 85% of 180
};

// Gang gap parameters (seconds per cycle)
// gap goes from 100 at level start, shrinks/refills based on speed relative to safeSpeed
export const GANG_GAP = {
  // rate per second when speed < safeSpeed (shrinks faster at idle)
  shrinkRateIdle: 6,
  // rate per second when speed >= safeSpeed (refills)
  refillRate: 8,
  // while CHASED, gap shrinks 1.5x faster at low speed
  chaseShrinkMult: 1.5,
  // starting gap at level start
  start: 100,
  // gap threshold: below this, gang appears at bottom
  warningThreshold: 40
};

// Nitro bar parameters
export const NITRO = {
  // meter 0-100, starts each level at 50
  startLevel: 50,
  // drain per second while active
  drainPerSec: 35,
  // minimum to start (cannot start below 15)
  minToStart: 15,
  // refill per second when accelerating and not using nitro
  refillPerSec: 6,
  // +15 for near miss (vehicle passes very close without hit)
  nearMiss: 15,
  // +25 for ESCAPED level complete bonus
  escaped: 25,
  // while active: camera zoom out about 3%
  cameraZoom: 0.03,
  // while active: chase timer runs 1.3x faster (default true)
  shortensChase: true,
  // nitro zone red glow color
  glowColor: 0xffd54f
};

// Hitbox forgiveness: nitro does NOT change hitboxes (they stay identical)
// This is intentional: the risk is only the higher speed.

export const GANG_BOB_SPEED = 0.004;
export const GANG_FOLLOW_LERP = 0.08;

// Chase parameters
export const CHASE = {
  // while nitro active and CHASED, chase timer runs 1.3x faster
  shortensWithNitro: true
};

// Gameplay constants
export const HIT_COOLDOWN_MS = 600;
export const CHASE_GRACE_MS = 1500;
export const SCORE_PER_10PX = 1;
export const ESCAPE_BONUS = 50;
export const LEVEL_COMPLETE_BONUS = 100;
export const CRASH_SPIN_DEG = 25;
export const CRASH_SPIN_MS = 400;
export const CRASH_WHITE_MS = 200;
export const CRASH_TOTAL_WAIT_MS = 1000;
export const CRASH_FADE_MS = 400;

// Audio keys (unchanged from Step 17)
export const ANIMATION_QUALITY = 'high';
export const HERO_BOUNCE_AMP = 2.5;
export const HERO_BOUNCE_BASE_HZ = 4;
export const DUST_MAX_PARTICLES = 20;
export const SPAWN_START_DELAY_MS = 1500;
export const SPAWN_INTERVAL_VARIATION = 0.2;
export const AUDIO_KEYS = ['engine_loop', 'horn', 'crash', 'gang_siren', 'level_complete', 'escaped', 'ui_click', 'music_main', 'nitro_boost', 'side', 'whencrash'];

// Audio keys that really exist in the public folder (assets/audio), mapped to their file name.
// Keys not listed here are never requested - they keep their generated placeholder.
export const AUDIO_AVAILABLE = {
  crash: 'crash.ogg',
  engine_loop: 'engine_loop.wav',
  escaped: 'escaped.ogg',
  gang_siren: 'gang_siren.wav',
  horn: 'horn.mp3',
  level_complete: 'level_complete.mp3',
  music_main: 'music_main.ogg',
  nitro_boost: 'nitro_boost.ogg',
  side: 'side.mp3',
  ui_click: 'ui_click.ogg',
  whencrash: 'whencrash.mp3'
};

// Old boost values moved here for reference (removed from active gameplay)
export const OLD_BOOST = {
  // Original boost multiplier (removed: Space/Up/W no longer mean boost)
  // Formerly: speed x2 for 5 seconds
  // Now replaced by the gradual accelerate model above
  multiplier: 2.0,
  // Duration in seconds
  duration: 5
};

// Engine heat (overheat) system - Step 20. Every heat number lives here.
// Rates are per second. They are multiplied by LEVELS[level].heatMul.
export const HEAT = {
  max: 100,
  start: 0,
  // --- cooling (per second) ---
  coolCruise: 10,     // at or below cruiseSpeed
  coolIdle: 16,       // at or below idleSpeed
  coolBrake: 14,      // while the brake is held
  // --- heating (per second) ---
  heatAboveCruise: 8, // at topSpeed; scales linearly with how far above cruise
  heatNitro: 22,      // extra while nitro is active
  // --- instant deltas ---
  nearMissCool: 6,    // per vehicle passed very close without a hit
  escapedCool: 15,    // when the chase ends in ESCAPED
  nearMissLaneFrac: 1.2, // max |dx| in lane widths for a pass to count as a near miss
  // --- stage thresholds ---
  warmThreshold: 60,
  hotThreshold: 85,
  unlockBelow: 55,
  // --- overheat lock ---
  minLockSec: 3,
  recoverGraceSec: 1.5,
  // --- start-of-level protection ---
  startCapSec: 5,
  startCapHeat: 80,
  // --- teaching hint (one per save) ---
  hintThreshold: 60,
  hintStorageKey: 'rata_hint_heat',
  hintText: 'Easing off cools the engine',
  // --- status text ---
  hotText: 'ENGINE HOT!',
  overheatedText: 'OVERHEATED!',
  cooledText: 'ENGINE COOLED',
  lockedText: 'LOCKED',
  hotTextMs: 1200,
  cooledTextMs: 1600,
  hintTextMs: 2600,
  // --- HOT effects ---
  hotShakeMs: 120,
  hotShakeIntervalMs: 350,
  hotShakeIntensity: 0.0008, // ~1px at most on a 1280px wide window
  hotTextPulseHz: 3,
  // --- smoke / steam particles (generated texture, within DUST_MAX_PARTICLES) ---
  smokeMaxParticles: 16,
  smokeFrequencyWarm: 260,
  smokeFrequencyHot: 130,
  smokeFrequencyOverheated: 70,
  smokeLifespanMs: 700,
  smokeScaleStart: 0.35,
  smokeScaleEnd: 0.9,
  smokeSpeedMin: 6,
  smokeSpeedMax: 22,
  smokeAlphaStart: 0.32,
  smokeAlphaEnd: 0,
  smokeTintWarm: 0xcccccc,
  smokeTintOverheated: 0xff4444,
  smokeTextureSize: 24,
  // --- engine sputter placeholder (WebAudio, no new asset) ---
  sputterIntervalMs: 220,
  sputterGain: 0.02,
  sputterDurationSec: 0.09,
  sputterFreqMin: 38,
  sputterFreqMax: 64,
  // --- gauge colors (heat 0-100 -> color blend) ---
  gaugeStops: [
    { at: 0, color: 0x44cc44 },
    { at: 45, color: 0xc8dd22 },
    { at: 60, color: 0xffcc00 },
    { at: 85, color: 0xff8800 },
    { at: 100, color: 0xff2222 }
  ]
};

// HUD geometry (Step 20): the HUD is anchored to the play area from layout.js.
// All sizes are in "design units" for a play area at least HUD.baseWidth wide;
// below that the whole HUD scales down proportionally.
export const HUD = {
  baseWidth: 360,
  pad: 10,
  // top
  progressY: 4,
  progressH: 4,
  countdownY: 10,
  countdownH: 5,
  topRowY: 18,
  pauseSize: 28,
  pauseIconBarW: 3,
  pauseIconBarH: 10,
  pauseIconGap: 3,
  scoreFontSize: 18,
  scoreTopGap: 2,
  // left column
  gaugeWidth: 110,
  barH: 8,
  labelFontSize: 11,
  heatFontSize: 10,
  speedoRadius: 34,
  speedoLine: 7,
  speedoFontSize: 13,
  stackGap: 8,
  // right column
  nitroWidth: 150,
  nitroH: 10,
  nitroFontSize: 12,
  btnW: 56,
  btnH: 22,
  btnGap: 6,
  btnFontSize: 11,
  btnRadius: 5,
  // centered status texts
  statusFontSize: 22,
  overheatFontSize: 26,
  hintFontSize: 14,
  hintTopOffset: 64
};

// Comic book UI (Step 22). Shared palette, book-world layout and panel ids.
// Panel coordinates are page-local; the world position is (page-1)*pageW + x.
export const COMIC = {
  pages: 5,
  pageW: 1600,
  pageH: 1000,
  deskColor: '#241c14',
  paperColor: 0xf6efdc,
  paperBack: 0xe7dcc3,
  panelBg: 0xfbf6e8,
  inkColor: 0x111111,
  inkHex: '#111111',
  accentRed: 0xe63946,
  accentYellow: 0xffd23f,
  accentTeal: 0x2a9d8f,
  panelBorder: 7,
  panelShadow: 9,
  panelShadowAlpha: 0.35,
  panelInnerLine: 2,
  halftoneKey: 'comic_halftone',
  halftoneTile: 14,
  halftoneDotRadius: 1.6,
  halftoneAlpha: 0.09,
  halftoneDrift: 6,
  fontDisplay: '"Bangers", "Noto Sans Sinhala", "Nirmala UI", "Segoe UI", sans-serif',
  fontCaption: '"Noto Sans Sinhala", "Nirmala UI", "Segoe UI", sans-serif',
  fontLoadSpecs: ['bold 40px "Bangers"', 'bold 40px "Noto Sans Sinhala"'],
  fontTimeoutMs: 2500,
  margin: 0.06,
  goToDuration: 900,
  goToEase: 'Sine.easeInOut',
  reduceMotionMs: 150,
  pageTurnMs: 500,
  pageTurnDepth: 10000,
  entryMs: 250,
  entryStaggerMs: 60,
  idleTiltDeg: 0.3,
  idleTiltMs: 2600,
  gameplayFadeMs: 300,
  whooshSec: 0.35,
  whooshGain: 0.05,
  whooshFreqStart: 400,
  whooshFreqEnd: 2400,
  panels: {
    cover: { page: 1, x: 120, y: 100, w: 1360, h: 800, tilt: 0 },
    menu: { page: 2, x: 70, y: 70, w: 920, h: 560, tilt: -1 },
    levels: { page: 2, x: 1030, y: 70, w: 500, h: 270, tilt: 1 },
    settings: { page: 2, x: 1030, y: 370, w: 500, h: 260, tilt: -2 },
    credits: { page: 2, x: 1030, y: 660, w: 500, h: 260, tilt: 1 },
    menuBack: { page: 2, x: 70, y: 660, w: 260, h: 100, tilt: 0 },
    level1: { page: 3, x: 60, y: 60, w: 470, h: 250, tilt: -1 },
    level2: { page: 3, x: 565, y: 60, w: 470, h: 250, tilt: 1 },
    level3: { page: 3, x: 1070, y: 60, w: 470, h: 250, tilt: -1 },
    level4: { page: 3, x: 60, y: 340, w: 470, h: 250, tilt: 1 },
    level5: { page: 3, x: 565, y: 340, w: 470, h: 250, tilt: -1 },
    levelsBack: { page: 3, x: 1070, y: 340, w: 470, h: 120, tilt: 0 },
    story1: { page: 3, x: 60, y: 640, w: 470, h: 300, tilt: 0 },
    story2: { page: 3, x: 565, y: 640, w: 470, h: 300, tilt: 0 },
    story3: { page: 3, x: 1070, y: 640, w: 470, h: 300, tilt: 0 },
    gameplay: { page: 4, x: 440, y: 40, w: 720, h: 920, tilt: 0 },
    pause: { page: 5, x: 60, y: 60, w: 520, h: 380, tilt: -1 },
    gameover: { page: 5, x: 60, y: 480, w: 720, h: 460, tilt: 1 },
    levelclear: { page: 5, x: 820, y: 60, w: 720, h: 380, tilt: -1 },
    ending: { page: 5, x: 820, y: 480, w: 720, h: 460, tilt: 1 }
  }
};