// Quality setting (Step 23): Auto / High / Low.
// Auto starts at High and drops to Low when the average frame time stays
// above 24 ms for 3 seconds. Caps are read by GameScene.
import { isTouchDevice } from './device.js';

const KEY = 'rata_quality';
export const QUALITY_MODES = ['auto', 'high', 'low'];

export function loadQualityMode() {
  try {
    const v = localStorage.getItem(KEY);
    return QUALITY_MODES.includes(v) ? v : null;
  } catch (e) { return null; }
}

export function saveQualityMode(mode) {
  try { localStorage.setItem(KEY, mode); } catch (e) { /* ignore */ }
}

// HIGH on desktop, AUTO on touch devices.
export function defaultQualityMode() {
  return isTouchDevice() ? 'auto' : 'high';
}

export function qualityMode() {
  return loadQualityMode() || defaultQualityMode();
}

export function cycleQualityMode() {
  const m = qualityMode();
  const next = m === 'auto' ? 'high' : m === 'high' ? 'low' : 'auto';
  saveQualityMode(next);
  return next;
}

// Runtime level for AUTO mode (session only).
let autoLevel = 'high';
export function resetAutoLevel() { autoLevel = 'high'; }
export function downgradeAutoLevel() {
  if (qualityMode() !== 'auto' || autoLevel === 'low') return false;
  autoLevel = 'low';
  return true;
}

export function qualityLevel() {
  const m = qualityMode();
  if (m === 'low') return 'low';
  if (m === 'high') return 'high';
  return autoLevel;
}

export function qualityCaps() {
  if (qualityLevel() === 'low') {
    return { maxVehicles: 10, particleScale: 0.5, shadows: false, halftoneDrift: false };
  }
  return { maxVehicles: 24, particleScale: 1, shadows: true, halftoneDrift: true };
}

// Samples frame times; returns true when AUTO quality should drop a level.
export function createQualityMonitor() {
  let acc = 0;
  let count = 0;
  return {
    sample(deltaMs) {
      acc += deltaMs;
      count++;
      if (acc < 3000) return false;
      const avg = acc / count;
      acc = 0;
      count = 0;
      return avg > 24 ? downgradeAutoLevel() : false;
    }
  };
}
