import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const PORT = Number(process.env.SMOKE_PORT || 5173);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.join(root, 'tests', 'output');

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function findBrowser() {
  const candidates = [
    process.env.SMOKE_BROWSER,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error('No Chromium-based browser found. Set SMOKE_BROWSER to chrome/msedge executable.');
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Timed out waiting for Vite dev server at ' + url);
}

async function activeScenes(page) {
  return page.evaluate(() => {
    const g = window.__game;
    if (!g || !g.scene) return [];
    try {
      return g.scene.getScenes(true).map((s) => s.scene.key);
    } catch { return []; }
  });
}

async function waitForScene(page, key, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const scenes = await activeScenes(page);
    if (scenes.includes(key)) return true;
    await sleep(200);
  }
  const scenes = await activeScenes(page);
  throw new Error(`Timed out waiting for scene ${key} (active: ${scenes.join(', ') || 'none'})`);
}

const isNoise = (text) => /requestAnimationFrame|audioAssets|placeholder|generated placeholder|No valid audio|invalid audio|missing audio/i.test(text);

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const errors = [];
  const warnings = [];
  const failedRequests = [];

  let server = null;
  let browser = null;

  try {
    console.log('Starting Vite dev server...');
    server = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let serverLog = '';
    server.stdout.on('data', (d) => { serverLog += d.toString(); });
    server.stderr.on('data', (d) => { serverLog += d.toString(); });
    server.on('exit', (code) => { if (code && code !== 0) errors.push({ type: 'vite-exit', text: `Vite exited with ${code}: ${serverLog.slice(-500)}` }); });

    await waitForServer(BASE_URL);

    const { chromium } = await import('playwright-core');
    browser = await chromium.launch({
      executablePath: findBrowser(),
      headless: true,
      args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      const text = msg.text();
      if (msg.type() === 'error') errors.push({ type: 'console.error', text });
      else if (msg.type() === 'warning') warnings.push({ type: 'console.warn', text });
    });
    page.on('pageerror', (err) => errors.push({ type: 'pageerror', text: err.message }));
    page.on('requestfailed', (req) => failedRequests.push({ url: req.url(), error: req.failure()?.errorText || 'failed' }));

    await page.goto(`${BASE_URL}/?debug=1`, { waitUntil: 'domcontentloaded' });

    // LoadingScene -> MainMenuScene
    await waitForScene(page, 'LoadingScene', 15000).catch(() => {});
    await waitForScene(page, 'MainMenuScene', 20000);
    console.log('✓ LoadingScene -> MainMenuScene');
    await sleep(400);

    // Main menu: Enter activates focused Play button
    await page.keyboard.press('Enter');
    await waitForScene(page, 'StoryScene', 8000);
    console.log('✓ StoryScene');

    await page.keyboard.press('Space');
    await waitForScene(page, 'LevelIntroScene', 8000);
    console.log('✓ LevelIntroScene');
    await sleep(900);
    await page.keyboard.press('Space');

    await waitForScene(page, 'GameScene', 10000);
    await sleep(500);
    console.log('✓ GameScene active');

    // Verify GameScene actually built its world/HUD (catches silent create() failures)
    const initialCheck = await page.evaluate(() => {
      const g = window.__game;
      const s = g.scene.getScene('GameScene');
      const textures = g.textures;
      return {
        active: g.scene.isActive('GameScene'),
        hasRoad: !!(s && s.road && s.road.scene),
        hasHero: !!(s && s.hero && s.hero.scene),
        hasTrafficPool: !!(s && s.trafficGroup && s.trafficGroup.getLength() >= 20),
        hasShadowTex: textures.exists('shadow_soft'),
        hasDustTex: textures.exists('dust_tex'),
        hasSpeedo: !!(s && s._speedoGfx && s._speedoNum),
        hasGapBar: !!(s && s._gapBarBg && s._gapBarFill),
        hasNitro: !!(s && s._nitroBg && s._nitroFill),
        hasHudMethods: !!(s && typeof s._updateSpeedHUD === 'function' && typeof s._createDustTexture === 'function'),
        speed: s ? s._currentSpeedKmh : null,
        gap: s ? s._gangGap : null,
      };
    });
    console.log('GameScene check:', JSON.stringify(initialCheck));
    const required = ['active', 'hasRoad', 'hasHero', 'hasTrafficPool', 'hasShadowTex', 'hasDustTex', 'hasSpeedo', 'hasGapBar', 'hasNitro', 'hasHudMethods'];
    for (const k of required) {
      if (!initialCheck[k]) errors.push({ type: 'scene-check', text: `GameScene check failed: ${k}` });
    }

    // Play a bit: hold gas, change lanes, pause/resume
    await page.keyboard.down('KeyW');
    await sleep(1500);
    await page.keyboard.press('ArrowLeft');
    await sleep(400);
    await page.keyboard.press('ArrowRight');
    await sleep(1200);
    await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyP');
    await sleep(300);
    await page.keyboard.press('KeyP');
    await sleep(300);

    const playCheck = await page.evaluate(() => {
      const g = window.__game;
      const s = g.scene.getScene('GameScene');
      if (!s) return { active: false };
      const activeVehicles = s.trafficGroup ? s.trafficGroup.getChildren().filter((v) => v.active).length : -1;
      return {
        active: g.scene.isActive('GameScene'),
        activeVehicles,
        speed: s._currentSpeedKmh,
        gap: s._gangGap,
        lane: s.currentLane,
        elapsed: s.levelElapsed,
        heroX: s.hero ? s.hero.x : null,
        speedoText: s._speedoNum ? s._speedoNum.text : null,
        speedoVisible: s._speedoNum ? s._speedoNum.visible : false,
      };
    });
    console.log('Gameplay check:', JSON.stringify(playCheck));
    if (!playCheck.active) errors.push({ type: 'scene-check', text: 'GameScene stopped being active during play' });
    if (playCheck.activeVehicles < 1) errors.push({ type: 'scene-check', text: 'No traffic spawned in GameScene' });
    if (!playCheck.speedoVisible) errors.push({ type: 'scene-check', text: 'Speedometer text not visible' });
    if (!playCheck.speedoText || !/km\/h/.test(playCheck.speedoText)) errors.push({ type: 'scene-check', text: 'Speedometer text not updated: ' + playCheck.speedoText });

    await page.screenshot({ path: path.join(OUT_DIR, 'game_scene_desktop.png') });

    // Resize while in GameScene (portrait mobile) => must not crash
    await page.setViewportSize({ width: 390, height: 844 });
    await sleep(400);
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await sleep(800);
    const resizeCheck = await page.evaluate(() => {
      const g = window.__game;
      const s = g.scene.getScene('GameScene');
      return {
        active: g.scene.isActive('GameScene'),
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight,
        width: g.scale.width,
        height: g.scale.height,
        cameraWidth: s && s.cameras.main ? s.cameras.main.width : null,
        cameraHeight: s && s.cameras.main ? s.cameras.main.height : null,
        layoutWidth: s && s.L ? s.L.playRect.width : null,
        layoutHeight: s && s.L ? s.L.playRect.height : null,
        roadWidth: s && s.road ? s.road.width : null,
        heroVisible: !!(s && s.hero && s.hero.visible),
        heroInView: !!(s && s.hero && s.hero.x > 0 && s.hero.x < 390 && s.hero.y > 0 && s.hero.y < 844),
      };
    });
    console.log('Resize check:', JSON.stringify(resizeCheck));
    if (!resizeCheck.active || resizeCheck.width !== 390 || resizeCheck.height !== 844) {
      errors.push({ type: 'scene-check', text: 'GameScene resize check failed' });
    }
    if (resizeCheck.cameraWidth !== resizeCheck.width || resizeCheck.cameraHeight !== resizeCheck.height) {
      errors.push({ type: 'scene-check', text: `GameScene camera did not resize with the viewport (${resizeCheck.cameraWidth}x${resizeCheck.cameraHeight})` });
    }
    if (resizeCheck.layoutWidth !== resizeCheck.width || resizeCheck.layoutHeight !== resizeCheck.height) {
      errors.push({ type: 'scene-check', text: `GameScene layout did not resize with the viewport (${resizeCheck.layoutWidth}x${resizeCheck.layoutHeight})` });
    }
    if (resizeCheck.roadWidth !== resizeCheck.width) {
      errors.push({ type: 'scene-check', text: `GameScene road did not resize with the viewport (${resizeCheck.roadWidth})` });
    }
    if (!resizeCheck.heroVisible || !resizeCheck.heroInView) {
      errors.push({ type: 'scene-check', text: 'Hero is not visible inside the resized viewport' });
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'game_scene_mobile.png') });

    const realErrors = errors.filter((e) => !isNoise(e.text));
    const realWarnings = warnings.filter((w) => !isNoise(w.text));
    const realFailed = failedRequests.filter((f) => !isNoise(f.url + ' ' + f.error));

    writeFileSync(path.join(OUT_DIR, 'smoke_report.json'), JSON.stringify({
      ok: realErrors.length === 0,
      errors: realErrors,
      warnings: realWarnings,
      failedRequests: realFailed,
      checks: { initialCheck, playCheck, resizeCheck },
    }, null, 2));

    if (realErrors.length || realWarnings.length || realFailed.length) {
      console.log('Errors:', JSON.stringify(realErrors, null, 2));
      console.log('Warnings:', JSON.stringify(realWarnings, null, 2));
      if (realFailed.length) console.log('Failed requests:', JSON.stringify(realFailed, null, 2));
    }
    if (realErrors.length) {
      throw new Error(`Smoke test found ${realErrors.length} error(s)`);
    }

    console.log('✓ Smoke test passed (reached GameScene, played, resized)');
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) {
      try {
        if (process.platform === 'win32') {
          spawn('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
        } else {
          server.kill('SIGTERM');
        }
      } catch {}
      await sleep(500);
    }
  }
}

main().catch((err) => {
  console.error('Smoke test failed:', err.message || err);
  process.exit(1);
});
