// Speed model: one source of truth for all speed-related values.
// All values derived from this module; nothing hardcoded in GameScene.

// Speed profiles per level: { idleSpeed, cruiseSpeed, topSpeed, nitroTopSpeed } in km/h
// Mapped from LEVELS.speed values via linear mapping.
export const SPEED_MODEL = {
  1: { idleSpeed: 45, cruiseSpeed: 100, topSpeed: 130, nitroTopSpeed: 170 }, // city
  2: { idleSpeed: 55, cruiseSpeed: 120, topSpeed: 156, nitroTopSpeed: 204 }, // market
  3: { idleSpeed: 65, cruiseSpeed: 140, topSpeed: 182, nitroTopSpeed: 238 }, // school
  4: { idleSpeed: 75, cruiseSpeed: 160, topSpeed: 208, nitroTopSpeed: 272 }, // flowers
  5: { idleSpeed: 85, cruiseSpeed: 180, topSpeed: 234, nitroTopSpeed: 306 }  // dusk
};

// Safe speed per level: about 85% of cruise, used for gang gap threshold.
export const SAFE_SPEED = {
  1: 85,
  2: 102,
  3: 119,
  4: 136,
  5: 153
};

// Time constants (seconds)
export const ACCEL_TIME_SEC = 2.5;   // from idle to topSpeed
export const DECEL_TIME_SEC = 3.0;   // from speed to idleSpeed when released

// Gang gap parameters (0-100)
// shrinkRateIdle: per second when speed < safeSpeed at idle
// refillRate: per second when speed >= safeSpeed
// chaseShrinkMult: while CHASED, gap shrinks this much faster at low speed
// start: starting gap at level start
// warningThreshold: gap below which gang appears at bottom with warning
export const GANG_GAP = {
  shrinkRateIdle: 6,
  refillRate: 8,
  chaseShrinkMult: 1.5,
  start: 100,
  warningThreshold: 40
};

// Nitro bar parameters
export const NITRO = {
  startLevel: 50,       // nitro meter starts at 50
  drainPerSec: 35,      // nitro meter drain rate per second
  minToStart: 15,       // cannot start nitro below 15
  refillPerSec: 6,      // nitro refill rate per second when accelerating, not using nitro
  nearMiss: 15,         // +15 for near miss
  escaped: 25,          // +25 for ESCAPED level complete
  cameraZoom: 0.03,     // camera zoom out about 3% while nitro active
  shortensChase: true   // chase timer runs 1.3x faster with nitro (default)
};

// Hitbox forgiveness: nitro does NOT change hitboxes (they stay identical)

// Chase parameters
export const CHASE = {
  // while nitro active and CHASED, chase timer runs 1.3x faster
  shortensWithNitro: true
};

// Return the nitro whoosh sound key (placeholder if no file)
export function getNitroWhooshKey() {
  return 'nitro_boost';
}

// Clamp displayed speed between idle and nitro top
export function clampSpeedKmh(value, idleSpeed, cruiseSpeed, topSpeed, nitroTopSpeed) {
  if (value < idleSpeed) return idleSpeed;
  if (value > nitroTopSpeed) return nitroTopSpeed;
  return value;
}