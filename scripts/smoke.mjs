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

    // LoadingScene -> comic cover -> MainMenuScene
    await waitForScene(page, 'LoadingScene', 15000).catch(() => {});
    // Comic cover (Step 22): the PLAY bubble appears when loading finishes.
    const coverReady = await page.waitForFunction(
      () => !!(window.__comic && window.__comic.uiState && window.__comic.uiState.coverReady),
      null, { timeout: 25000 }
    ).then(() => true).catch(() => false);
    if (!coverReady) errors.push({ type: 'comic-check', text: 'Comic cover never became ready (PLAY)' });
    await sleep(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'comic_cover.png') });
    await page.keyboard.press('Enter');
    await waitForScene(page, 'MainMenuScene', 15000);
    console.log('✓ LoadingScene -> comic cover -> MainMenuScene');
    await sleep(400);

    // Comic menu + level-select page are built inside ComicScene, and camera glides resolve.
    const comicMenuCheck = await page.evaluate(async () => {
      const book = window.__comic;
      const ids = ['menu', 'levels', 'settings', 'credits', 'level1', 'level2', 'level3', 'level4', 'level5', 'levelsBack'];
      const missing = ids.filter((id) => !book.getContent(id));
      const a = await book.goTo('menu', { duration: 60 });
      const b = await book.goTo('levels', { duration: 60 });
      const c = await book.goTo('menu', { duration: 60 });
      return { missing, glides: [a, b, c] };
    });
    console.log('Comic menu check:', JSON.stringify(comicMenuCheck));
    if (comicMenuCheck.missing.length) errors.push({ type: 'comic-check', text: 'Comic page content missing: ' + comicMenuCheck.missing.join(',') });
    if (!comicMenuCheck.glides.every(Boolean)) errors.push({ type: 'comic-check', text: 'ComicBook.goTo did not resolve: ' + JSON.stringify(comicMenuCheck.glides) });

    // Main menu: Enter activates the focused Play button
    await page.keyboard.press('Enter');
    await waitForScene(page, 'StoryScene', 8000);
    console.log('✓ StoryScene');
    await sleep(1200);
    await page.keyboard.press('Space'); // advance to story panel 2
    await sleep(1400);
    const storyIndex = await page.evaluate(() => window.__game.scene.getScene('StoryScene')._comicIndex);
    if (storyIndex !== 1) errors.push({ type: 'comic-check', text: 'Story panel did not advance (index ' + storyIndex + ')' });
    // SKIP: the book zooms into the gameplay panel and hands off to the full-window game
    await page.evaluate(() => window.__game.scene.getScene('StoryScene')._comicSkip());
    await waitForScene(page, 'GameScene', 15000);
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

    // Audio: every sound key must be a real loaded file (not a generated placeholder)
    const audioCheck = await page.evaluate(() => {
      const g = window.__game;
      const keys = ['engine_loop', 'horn', 'crash', 'gang_siren', 'level_complete', 'escaped', 'ui_click', 'music_main', 'nitro_boost', 'side', 'whencrash'];
      const s = g.scene.getScene('GameScene');
      return {
        missing: keys.filter((k) => !g.cache.audio.exists(k)),
        engineSound: !!(s && s._engineSound),
      };
    });
    console.log('Audio check:', JSON.stringify(audioCheck));
    if (audioCheck.missing.length) errors.push({ type: 'audio-check', text: 'Missing audio: ' + audioCheck.missing.join(', ') });
    if (!audioCheck.engineSound) errors.push({ type: 'audio-check', text: 'Engine loop sound not started' });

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
    const pausedCheck = await page.evaluate(() => {
      const s = window.__game.scene.getScene('GameScene');
      return { paused: !!s._paused, overlay: !!s._pauseOverlay };
    });
    await page.keyboard.press('KeyP');
    await sleep(300);
    if (!pausedCheck.paused || !pausedCheck.overlay) errors.push({ type: 'scene-check', text: 'Pause overlay missing: ' + JSON.stringify(pausedCheck) });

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

    // ---------------- Step 20: HUD anchoring at 4 sizes ----------------
    const hudSizes = [[1920, 1080], [1366, 768], [390, 844], [844, 390]];
    const hudChecks = {};
    for (const [vw, vh] of hudSizes) {
      await page.setViewportSize({ width: vw, height: vh });
      await sleep(300);
      await page.evaluate(() => window.dispatchEvent(new Event('resize')));
      await sleep(700);
      const check = await page.evaluate(() => {
        const g = window.__game;
        const s = g.scene.getScene('GameScene');
        if (!s || !s.L || !s._hudRects) return null;
        const P = s.L.playRect;
        const rects = s._hudRects;
        const names = Object.keys(rects);
        const overlaps = [];
        for (let i = 0; i < names.length; i++) {
          for (let j = i + 1; j < names.length; j++) {
            const a = rects[names[i]], b = rects[names[j]];
            const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (ox > 1 && oy > 1) overlaps.push(names[i] + '+' + names[j]);
          }
        }
        const outside = names.filter((n) => {
          const r = rects[n];
          return r.x < P.left - 1 || r.y < P.top - 1 || r.x + r.w > P.right + 1 || r.y + r.h > P.bottom + 1;
        });
        return {
          playRect: [Math.round(P.left), Math.round(P.top), Math.round(P.width), Math.round(P.height)],
          hudScale: +s._hudScale.toFixed(3),
          overlaps, outside,
          rects: Object.fromEntries(names.map((n) => [n, [Math.round(rects[n].x), Math.round(rects[n].y), Math.round(rects[n].w), Math.round(rects[n].h)]]))
        };
      });
      hudChecks[`${vw}x${vh}`] = check;
      console.log(`HUD ${vw}x${vh}:`, check ? `scale=${check.hudScale} play=${check.playRect.join('x')} overlaps=[${check.overlaps.join(',')}] outside=[${check.outside.join(',')}]` : 'no HUD');
      if (!check) {
        errors.push({ type: 'hud-check', text: `HUD check failed at ${vw}x${vh}: no HUD data` });
        continue;
      }
      if (check.overlaps.length) errors.push({ type: 'hud-check', text: `HUD elements overlap at ${vw}x${vh}: ${check.overlaps.join(', ')}` });
      if (check.outside.length) errors.push({ type: 'hud-check', text: `HUD elements outside the play area at ${vw}x${vh}: ${check.outside.join(', ')}` });
      await page.screenshot({ path: path.join(OUT_DIR, `hud_${vw}x${vh}.png`) });
    }
    // back to desktop for the heat run
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(300);
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await sleep(700);

    // ---------------- Step 20: heat / overheat ----------------
    // Isolate the heat system: stop spawning and clear traffic so the run cannot
    // end in a traffic crash while we are measuring heat.
    await page.evaluate(() => {
      const s = window.__game.scene.getScene('GameScene');
      s._spawnPaused = true;
      s.trafficGroup.getChildren().forEach((v) => {
        v.setActive(false).setVisible(false).setPosition(-100, -100);
        if (v.shadow) v.shadow.setActive(false).setVisible(false).setPosition(-100, -100);
      });
      s._gangGap = 100;
      // give the heat scenario a full level window (past the 5s start cap)
      s.levelElapsed = 10;
    });
    const readHeat = () => page.evaluate(() => {
      const g = window.__game;
      if (g.scene.isActive('GameScene')) {
        const s = g.scene.getScene('GameScene');
        if (!s || !s._heat) return null;
        const em = s._smokeEmitter;
        return {
          level: s.level,
          heat: +s._heat.heat.toFixed(1), state: s._heat.state, locked: s._heat.overheated,
          speed: +s._currentSpeedKmh.toFixed(1), gap: +s._gangGap.toFixed(1),
          smoke: em && em.getAliveParticleCount ? em.getAliveParticleCount() : 0
        };
      }
      const go = g.scene.getScene('GameOverScene');
      if (g.scene.isActive('GameOverScene') && go) return { gameOver: true, cause: go.cause, causeText: go._goCauseTxt ? go._goCauseTxt.text : null };
      return { other: g.scene.getScenes(true).map((x) => x.scene.key) };
    });

    await page.keyboard.down('KeyW');
    let heat15 = null;
    const heatStart = Date.now();
    while (Date.now() - heatStart < 15000) {
      heat15 = await readHeat();
      if (!heat15 || heat15.gameOver) break;
      await sleep(300);
    }
    console.log('Heat after ~15s holding W:', JSON.stringify(heat15));
    if (!heat15 || (heat15.state !== 'HOT' && heat15.state !== 'OVERHEATED')) {
      errors.push({ type: 'heat-check', text: 'Heat did not reach HOT/OVERHEATED after 15s of W: ' + JSON.stringify(heat15) });
    }

    // keep holding W until the overheat lock engages
    let lockedState = heat15;
    for (let i = 0; i < 50 && !(lockedState && lockedState.locked); i++) { await sleep(200); lockedState = await readHeat(); }
    console.log('Overheat lock:', JSON.stringify(lockedState));
    if (!lockedState || !lockedState.locked) errors.push({ type: 'heat-check', text: 'Controls did not lock at overheat: ' + JSON.stringify(lockedState) });
    const fpsWithSmoke = await page.evaluate(() => Math.round(window.__game.loop.actualFps || 0));
    console.log(`FPS with heat smoke particles on: ${fpsWithSmoke} (alive smoke: ${lockedState ? lockedState.smoke : '?'})`);
    await page.keyboard.up('KeyW');

    // release W: heat must fall and the lock must end
    let cooled = null;
    const prevHeatValue = lockedState ? lockedState.heat : 100;
    for (let i = 0; i < 80; i++) {
      await sleep(250);
      cooled = await readHeat();
      if (cooled && !cooled.locked && cooled.heat < 60) break;
    }
    console.log('After releasing W:', JSON.stringify(cooled));
    if (!cooled || cooled.locked || cooled.heat >= prevHeatValue) {
      errors.push({ type: 'heat-check', text: 'Heat did not fall / unlock after releasing W: ' + JSON.stringify(cooled) });
    }

    // press U: force overheat again and again until the gang catches us
    let goInfo = null;
    let uPresses = 0;
    const catchStart = Date.now();
    while (Date.now() - catchStart < 30000) {
      const st = await readHeat();
      if (st && st.gameOver) { goInfo = st; break; }
      if (st && st.locked === false && st.heat < 90) { await page.keyboard.press('KeyU'); uPresses++; }
      await sleep(300);
    }
    console.log('Game over after U:', JSON.stringify(goInfo), 'U presses:', uPresses);
    if (!goInfo || goInfo.cause !== 'CAUGHT') errors.push({ type: 'heat-check', text: 'Expected CAUGHT game over, got: ' + JSON.stringify(goInfo) });
    if (goInfo && goInfo.causeText !== 'Caught by the gang') errors.push({ type: 'heat-check', text: 'Wrong game over text for CAUGHT: ' + goInfo.causeText });

    // retry: heat and lock must reset
    await sleep(900);
    await page.keyboard.press('KeyR');
    await waitForScene(page, 'LevelIntroScene', 8000);
    await sleep(900);
    await page.keyboard.press('Space');
    await waitForScene(page, 'GameScene', 8000);
    await sleep(300);
    const retryHeat = await readHeat();
    console.log('Heat after retry:', JSON.stringify(retryHeat));
    if (!retryHeat || retryHeat.heat !== 0 || retryHeat.locked) errors.push({ type: 'heat-check', text: 'Heat/lock not reset on retry: ' + JSON.stringify(retryHeat) });
    if (retryHeat && retryHeat.level !== 1) errors.push({ type: 'heat-check', text: 'Retry did not restart level 1: ' + JSON.stringify(retryHeat) });

    // ---------------- Step 22: level-clear and ending panels ----------------
    await page.evaluate(() => window.__game.scene.getScene('GameScene')._onLevelComplete());
    await sleep(2800);
    const levelClearCheck = await page.evaluate(() => {
      const book = window.__comic;
      return { content: !!book.getContent('levelclear'), current: book.currentId };
    });
    console.log('Level clear check:', JSON.stringify(levelClearCheck));
    if (!levelClearCheck.content || levelClearCheck.current !== 'levelclear') {
      errors.push({ type: 'comic-check', text: 'Level clear panel not shown: ' + JSON.stringify(levelClearCheck) });
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'comic_levelclear.png') });

    await page.evaluate(() => window.__game.scene.getScene('GameScene').scene.start('EndingScene', { finalScore: 1234 }));
    await waitForScene(page, 'EndingScene', 8000);
    await sleep(1800);
    const endingCheck = await page.evaluate(() => {
      const book = window.__comic;
      return { content: !!book.getContent('ending'), current: book.currentId, active: window.__game.scene.isActive('EndingScene') };
    });
    console.log('Ending check:', JSON.stringify(endingCheck));
    if (!endingCheck.content || !endingCheck.active) {
      errors.push({ type: 'comic-check', text: 'Ending panel not shown: ' + JSON.stringify(endingCheck) });
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'comic_ending.png') });

    const realErrors = errors.filter((e) => !isNoise(e.text));
    const realWarnings = warnings.filter((w) => !isNoise(w.text));
    const realFailed = failedRequests.filter((f) => !isNoise(f.url + ' ' + f.error));

    writeFileSync(path.join(OUT_DIR, 'smoke_report.json'), JSON.stringify({
      ok: realErrors.length === 0,
      errors: realErrors,
      warnings: realWarnings,
      failedRequests: realFailed,
      checks: { initialCheck, playCheck, resizeCheck, hudChecks, heat15, lockedState, cooled, goInfo, retryHeat }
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
