// Balance check for the engine heat system (Step 20).
// Simulates the heat model headlessly with the same speed integration as GameScene:
//   node scripts/balance.mjs
import { LEVELS, HEAT } from '../src/config.js';
import { SPEED_MODEL, ACCEL_TIME_SEC, DECEL_TIME_SEC, clampSpeedKmh } from '../src/speed.js';
import { createHeatSystem } from '../src/heat.js';

const LEVEL = 1;
const DT = 1 / 60;
const profile = SPEED_MODEL[LEVEL];
const heatMul = LEVELS[LEVEL].heatMul ?? 1;

function stepSpeed(speed, target) {
  const tc = target > speed ? ACCEL_TIME_SEC : DECEL_TIME_SEC;
  const k = 1 - Math.exp(-DT * 3 / Math.max(0.1, tc));
  const next = speed + (target - speed) * k;
  return clampSpeedKmh(next, profile.idleSpeed, profile.cruiseSpeed, profile.topSpeed, profile.nitroTopSpeed);
}

// targetSpeed: what the speed converges to; nitro: whether nitro heat is applied.
function run({ targetSpeed, nitro = false, startHeat = 0, startSpeed = profile.cruiseSpeed, stopWhen, maxSec = 120 }) {
  const heat = createHeatSystem(heatMul);
  heat.setHeat(startHeat);
  let speed = startSpeed;
  let t = 0;
  while (t < maxSec) {
    speed = stepSpeed(speed, targetSpeed);
    heat.update(DT, {
      speed,
      idleSpeed: profile.idleSpeed,
      cruiseSpeed: profile.cruiseSpeed,
      topSpeed: profile.topSpeed,
      nitroActive: nitro,
      braking: false,
      levelElapsedSec: t
    });
    t += DT;
    if (stopWhen(heat)) break;
  }
  return { t, heat: heat.heat, overheated: heat.overheated };
}

const toOverheatW = run({ targetSpeed: profile.topSpeed, stopWhen: (h) => h.overheated });
const toOverheatNitro = run({ targetSpeed: profile.nitroTopSpeed, nitro: true, stopWhen: (h) => h.overheated });
const coolFrom90 = run({ targetSpeed: profile.cruiseSpeed, startHeat: 90, stopWhen: (h) => h.heat < HEAT.unlockBelow });

const fmt = (r) => `${r.t.toFixed(1)}s (heat ${r.heat.toFixed(0)}${r.overheated ? ', OVERHEATED' : ''})`;
console.log(`[balance] Level ${LEVEL} (heatMul ${heatMul})`);
console.log(`[balance] Overheat holding W:        ${fmt(toOverheatW)}   target 12-18s`);
console.log(`[balance] Overheat holding W+nitro:  ${fmt(toOverheatNitro)}   target ~5s (nitro kept full for the measurement)`);
console.log(`[balance] Cool 90 -> below 55 at cruise: ${fmt(coolFrom90)}   target ~5s`);
