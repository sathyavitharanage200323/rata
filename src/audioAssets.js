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
