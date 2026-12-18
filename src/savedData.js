// Validated reads of persisted game data (best score, unlocked level, settings).
// Corrupt or out-of-range values are reset to defaults and rewritten cleanly.
import { loadSettings } from './uiSettings.js';

export const SAVED_LIMITS = {
  best: { min: 0, max: 1000000000 },
  maxLevel: { min: 1, max: 5 }
};

function readRaw(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function writeRaw(key, value) {
  try { localStorage.setItem(key, String(value)); } catch (e) { /* ignore */ }
}

// Accepts plain numbers ("12"), numeric strings, or JSON payloads like {"best":12}.
// Anything corrupt/out of range falls back to the default.
function parseNumber(raw, min, max, fallback) {
  if (raw == null || raw === '') return fallback;
  const text = String(raw).trim();
  let v = NaN;
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    v = Number(text);
  } else if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const json = JSON.parse(text);
      if (typeof json === 'number') v = json;
      else if (json && typeof json === 'object') v = Number(json.value ?? json.best ?? json.level);
    } catch (e) { v = NaN; }
  } else {
    v = Number(text);
  }
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.round(v)));
}

export function readSavedData() {
  const best = parseNumber(readRaw('rata_best'), SAVED_LIMITS.best.min, SAVED_LIMITS.best.max, 0);
  const maxLevel = parseNumber(readRaw('rata_maxlevel'), SAVED_LIMITS.maxLevel.min, SAVED_LIMITS.maxLevel.max, 1);
  const rawCompleted = readRaw('rata_completed');
  const completed = rawCompleted === 'true' || rawCompleted === '1';
  const settings = loadSettings(); // validates its own keys (lang whitelist, boolean flags)

  // Write the validated values back so corrupt entries do not persist.
  writeRaw('rata_best', best);
  writeRaw('rata_maxlevel', maxLevel);
  writeRaw('rata_completed', completed ? 'true' : 'false');

  return { best, maxLevel, completed, settings };
}
