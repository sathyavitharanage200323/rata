// Engine heat (overheat) system - one source of truth for all heat math.
// Pure module (no Phaser): safe to import from scenes and from node scripts.
// Every tunable number lives in HEAT (src/config.js); the per-level heat
// multiplier lives in LEVELS[level].heatMul.

import { HEAT } from './config.js';

export const HEAT_STATES = {
  NORMAL: 'NORMAL',
  WARM: 'WARM',
  HOT: 'HOT',
  OVERHEATED: 'OVERHEATED'
};

export function clampHeat(value) {
  return Math.max(0, Math.min(HEAT.max, value));
}

// Current warning stage. Overheated wins over everything.
export function getHeatState(heat, overheated) {
  if (overheated) return HEAT_STATES.OVERHEATED;
  if (heat >= HEAT.hotThreshold) return HEAT_STATES.HOT;
  if (heat >= HEAT.warmThreshold) return HEAT_STATES.WARM;
  return HEAT_STATES.NORMAL;
}

// Signed heat rate in points per second (positive = heating, negative = cooling).
export function heatRatePerSec({ speed, idleSpeed, cruiseSpeed, topSpeed, nitroActive, braking, levelMul = 1 }) {
  let rate;
  if (braking) {
    rate = -HEAT.coolBrake;
  } else if (speed <= idleSpeed) {
    rate = -HEAT.coolIdle;
  } else if (speed <= cruiseSpeed) {
    rate = -HEAT.coolCruise;
  } else {
    // More speed above cruise -> more heat (can exceed 1 at nitro speed).
    const span = Math.max(1, topSpeed - cruiseSpeed);
    const frac = Math.max(0, (speed - cruiseSpeed) / span);
    rate = HEAT.heatAboveCruise * frac;
  }
  if (nitroActive) rate += HEAT.heatNitro;
  return rate * levelMul;
}

function blendColor(c1, c2, t) {
  const r1 = (c1 >> 16) & 0xff, g1 = (c1 >> 8) & 0xff, b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff, g2 = (c2 >> 8) & 0xff, b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}

// Green -> yellow -> orange -> red blend for the gauge.
export function heatColor(heat) {
  const stops = HEAT.gaugeStops;
  const t = clampHeat(heat);
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i].at) {
      const a = stops[i - 1];
      const b = stops[i];
      const f = (t - a.at) / Math.max(1, b.at - a.at);
      return blendColor(a.color, b.color, f);
    }
  }
  return stops[stops.length - 1].color;
}

// Stateful heat tracker. GameScene feeds it the current driving context and
// reads back heat / state / lock information; it never does heat math itself.
export function createHeatSystem(levelMul = 1) {
  const sys = {
    levelMul,
    heat: HEAT.start,
    state: HEAT_STATES.NORMAL,
    overheated: false,
    lockTimeLeft: 0,
    graceLeft: 0,
    rate: 0,
    hintTriggeredThisRun: false,
    _lastState: HEAT_STATES.NORMAL,

    reset() {
      this.heat = HEAT.start;
      this.state = HEAT_STATES.NORMAL;
      this.overheated = false;
      this.lockTimeLeft = 0;
      this.graceLeft = 0;
      this.rate = 0;
      this.hintTriggeredThisRun = false;
      this._lastState = HEAT_STATES.NORMAL;
    },

    // Debug / instant changes (Y, U, I keys, near miss, escaped bonus).
    setHeat(value) {
      this.heat = clampHeat(value);
      // Hitting the max directly (debug key U) locks immediately so it can be tested.
      if (this.heat >= HEAT.max && !this.overheated) {
        this.overheated = true;
        this.lockTimeLeft = HEAT.minLockSec;
      }
      this.state = getHeatState(this.heat, this.overheated);
    },

    applyDelta(delta) {
      this.setHeat(this.heat + delta);
    },

    // Level complete / game over: drop the lock but keep the gauge value.
    unlockAll() {
      this.overheated = false;
      this.lockTimeLeft = 0;
      this.graceLeft = 0;
      this.state = getHeatState(this.heat, this.overheated);
    },

    isLocked() {
      return this.overheated;
    },

    // dt in seconds. ctx: { speed, idleSpeed, cruiseSpeed, topSpeed,
    //                       nitroActive, braking, levelElapsedSec }
    // Returns one-shot events for effects/text this frame.
    update(dt, ctx) {
      const ev = { enteredWarm: false, enteredHot: false, overheatStarted: false, recovered: false, hintTriggered: false };
      if (!(dt > 0)) return ev;

      const nitroActive = !!ctx.nitroActive && !this.overheated;
      const rate = heatRatePerSec({
        speed: ctx.speed,
        idleSpeed: ctx.idleSpeed,
        cruiseSpeed: ctx.cruiseSpeed,
        topSpeed: ctx.topSpeed,
        nitroActive,
        braking: !!ctx.braking,
        levelMul: this.levelMul
      });
      this.rate = rate;

      const prevHeat = this.heat;
      this.heat = clampHeat(this.heat + rate * dt);
      // Start-of-level protection: caps heat that is gained, never debug/instant values.
      if (ctx.levelElapsedSec < HEAT.startCapSec && rate > 0) {
        const headroom = Math.max(0, HEAT.startCapHeat - prevHeat);
        if (this.heat - prevHeat > headroom) this.heat = prevHeat + headroom;
      }

      if (!this.overheated) {
        if (this.graceLeft > 0) this.graceLeft = Math.max(0, this.graceLeft - dt);
        if (this.heat >= HEAT.max && this.graceLeft <= 0) {
          this.overheated = true;
          this.lockTimeLeft = HEAT.minLockSec;
          ev.overheatStarted = true;
        }
      } else {
        this.lockTimeLeft = Math.max(0, this.lockTimeLeft - dt);
        if (this.lockTimeLeft <= 0 && this.heat <= HEAT.unlockBelow) {
          this.overheated = false;
          this.graceLeft = HEAT.recoverGraceSec;
          ev.recovered = true;
        }
      }

      const state = getHeatState(this.heat, this.overheated);
      if (state !== this._lastState) {
        if (state === HEAT_STATES.WARM) ev.enteredWarm = true;
        if (state === HEAT_STATES.HOT) ev.enteredHot = true;
        this._lastState = state;
      }
      this.state = state;

      if (!this.hintTriggeredThisRun && this.heat >= HEAT.hintThreshold) {
        this.hintTriggeredThisRun = true;
        ev.hintTriggered = true;
      }
      return ev;
    }
  };
  return sys;
}
