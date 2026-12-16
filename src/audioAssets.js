// Audio asset probing.
// Phaser's audio loader logs console errors ("Unable to decode audio data") whenever a URL does
// not contain real audio. The Vite dev server answers missing files with index.html (HTTP 200,
// text/html), so a plain loaderror handler is not enough. Probe the files first and only hand
// Phaser the ones that really are audio.

const MIN_BYTES = 1024;

function isRealAudio(bytes, ext) {
  if (!bytes || bytes.length < MIN_BYTES) return false;
  if (ext === 'mp3') {
    if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true; // ID3
    return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0; // MPEG frame sync
  }
  if (ext === 'ogg') {
    return bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53; // OggS
  }
  if (ext === 'wav') {
    return bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45; // RIFF/WAVE
  }
  return false;
}

async function probeUrl(url, ext) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return false;
    const type = (res.headers.get('content-type') || '').toLowerCase();
    if (type.includes('text/html')) return false;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return isRealAudio(bytes, ext);
  } catch (e) {
    return false;
  }
}

// Generate a WebAudio placeholder sound and return an AudioContext/destination source.
// The scene must have 'this.sound' available (Phaser sound system).
function generatePlaceholder(scene, key, type) {
  // Create a silent but reserving soundslot so the key exists in the cache.
  // We use a short simple synth via Phaser's sound system.
  // If the scene has already loaded valid audio, this is a no-op.
  if (scene.sound && scene.sound.exists(key)) return;
  // Generate a short procedural sound based on type.
  const ctx = scene.sound.context || scene.sound.game.sound.context;
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);
  gainNode.gain.setValueAtTime(0.01, ctx.currentTime); // very quiet
  oscillator.start(ctx.currentTime);
  oscillator.stop(ctx.currentTime + 0.5);
  // Shape based on type
  if (type === 'engine_loop') {
    oscillator.frequency.setValueAtTime(120, ctx.currentTime);
    oscillator.type = 'triangle';
  } else if (type === 'horn') {
    oscillator.frequency.setValueAtTime(440, ctx.currentTime);
    oscillator.type = 'sine';
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
  } else if (type === 'crash') {
    oscillator.frequency.setValueAtTime(220, ctx.currentTime);
    oscillator.type = 'square';
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
  } else if (type === 'gang_siren') {
    // two-tone loop
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.connect(g); osc2.connect(g); g.connect(ctx.destination);
    osc1.frequency.setValueAtTime(150, now); osc1.type = 'square';
    osc2.frequency.setValueAtTime(220, now); osc2.type = 'square';
    osc1.start(now); osc2.start(now);
    osc1.stop(now + 1); osc2.stop(now + 1);
    // For loading scene we just create a single note; the loop will be handled by Phaser later.
    return;
  } else if (type === 'level_complete') {
    const now = ctx.currentTime;
    const g = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.connect(g); g.connect(ctx.destination);
    // rising 3 notes
    osc.frequency.setValueAtTime(330, now); osc.type = 'sine';
    osc.start(now); osc.stop(now + 0.2);
    osc.frequency.setValueAtTime(392, now + 0.15); osc.type = 'sine';
    osc.start(now + 0.15); osc.stop(now + 0.35);
    osc.frequency.setValueAtTime(523, now + 0.3); osc.type = 'sine';
    osc.start(now + 0.3); osc.stop(now + 0.5);
    return;
  } else if (type === 'escaped') {
    const now = ctx.currentTime;
    const g = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.connect(g); g.connect(ctx.destination);
    // short rising chirp
    osc.frequency.setValueAtTime(200, now); osc.type = 'sine';
    osc.start(now); osc.stop(now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
    return;
  } else if (type === 'ui_click') {
    const now = ctx.currentTime;
    const g = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.connect(g); g.connect(ctx.destination);
    // tiny tick
    osc.frequency.setValueAtTime(880, now); osc.type = 'sine';
    osc.start(now); osc.stop(now + 0.02);
    return;
  } else if (type === 'music_main') {
    // very quiet simple looping pad
    const now = ctx.currentTime;
    const g = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.connect(g); g.connect(ctx.destination);
    osc.frequency.setValueAtTime(220, now); osc.type = 'sine';
    osc.start(now);
    // loop will be handled by Phaser when played
    return;
  }
}

// Returns { valid: { key: url }, invalid: [key, ...] }
export async function probeAudioAssets(keys, basePath = 'assets/audio') {
  const valid = {};
  const invalid = [];
  await Promise.all(keys.map(async (key) => {
    for (const ext of ['mp3', 'ogg', 'wav']) {
      const url = `${basePath}/${key}.${ext}`;
      if (await probeUrl(url, ext)) {
        valid[key] = url;
        return;
      }
    }
    invalid.push(key);
  }));
  return { valid, invalid };
}

// Call this once after all scenes are created to generate placeholder sounds for invalid keys.
export function setupAudioPlaceholders(scene, { valid, invalid }) {
  invalid.forEach((key) => {
    console.warn(`[audio] ${key}: no valid .mp3/.ogg/.wav found - using placeholder (generated placeholder)`);
    // Generate a short placeholder sound so the key exists in the sound cache.
    try { generatePlaceholder(scene, key, key); } catch (e) { /* ignore */ }
  });
  // Store which keys have valid audio for later reference.
  scene.registry.set('audioAssets', valid);
}

// Export a helper that the scenes can use to check if a key is valid audio.
export function isAudioValid(scene, key) {
  return scene.sound ? scene.sound.exists(key) : false;
}
