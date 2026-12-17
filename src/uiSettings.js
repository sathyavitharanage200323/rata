// Persistent UI/audio settings.
// Keys: rata_music ('1'/'0'), rata_sfx ('1'/'0'), rata_vibration ('1'/'0'), rata_reduce_motion ('1'/'0'), rata_lang ('en'/'si').
// Migration: the old single 'rata_muted' value is applied once (true -> both off).

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch (e) { return fallback; }
}

function write(key, value) {
  try { localStorage.setItem(key, String(value)); } catch (e) { /* ignore */ }
}

export function loadSettings() {
  const legacyMuted = read('rata_muted', null);
  const hasNewMusic = read('rata_music', null) !== null;
  const hasNewSfx = read('rata_sfx', null) !== null;
  if (legacyMuted !== null && !hasNewMusic && !hasNewSfx) {
    const off = legacyMuted === '1' || legacyMuted === 'true';
    write('rata_music', off ? '0' : '1');
    write('rata_sfx', off ? '0' : '1');
    try { localStorage.removeItem('rata_muted'); } catch (e) { /* ignore */ }
  }
  return {
    music: read('rata_music', '1') !== '0',
    sfx: read('rata_sfx', '1') !== '0',
    vibration: read('rata_vibration', '1') !== '0',
    reduceMotion: read('rata_reduce_motion', '0') === '1',
    lang: read('rata_lang', 'en') === 'si' ? 'si' : 'en'
  };
}

export function saveSettings(s) {
  write('rata_music', s.music ? '1' : '0');
  write('rata_sfx', s.sfx ? '1' : '0');
  write('rata_vibration', s.vibration ? '1' : '0');
  write('rata_reduce_motion', s.reduceMotion ? '1' : '0');
  write('rata_lang', s.lang === 'si' ? 'si' : 'en');
}

export function setMusic(on) { const s = loadSettings(); s.music = !!on; saveSettings(s); return s; }
export function setSfx(on) { const s = loadSettings(); s.sfx = !!on; saveSettings(s); return s; }
export function setVibration(on) { const s = loadSettings(); s.vibration = !!on; saveSettings(s); return s; }
export function setReduceMotion(on) { const s = loadSettings(); s.reduceMotion = !!on; saveSettings(s); return s; }
export function setLang(lang) { const s = loadSettings(); s.lang = lang === 'si' ? 'si' : 'en'; saveSettings(s); return s; }

// M key: toggles both together (off if either is on, otherwise on).
export function toggleMusicAndSfx() {
  const s = loadSettings();
  const next = (s.music || s.sfx) ? false : true;
  s.music = next;
  s.sfx = next;
  saveSettings(s);
  return s;
}

export function hasVibration() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function vibrate(ms) {
  const s = loadSettings();
  if (!s.vibration || !hasVibration()) return;
  try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
}

export function playUIClick(scene) {
  try {
    const s = loadSettings();
    if (!s.sfx) return;
    if (scene && scene.sound && scene.cache && scene.cache.audio && scene.cache.audio.exists('ui_click')) {
      scene.sound.play('ui_click', { volume: 0.6 });
    }
  } catch (e) { /* ignore */ }
}

// Stop/start looping music based on the saved setting.
export function applyMusicSetting(scene) {
  try {
    const s = loadSettings();
    if (!scene || !scene.sound) return;
    if (!s.music) {
      if (scene.cache && scene.cache.audio && scene.cache.audio.exists('music_main')) {
        scene.sound.stopByKey('music_main');
      }
    }
  } catch (e) { /* ignore */ }
}
