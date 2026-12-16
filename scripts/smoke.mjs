import { createBrowser } from 'playwright';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const DEBUG = location.search.includes('?debug=1') || process.env.DEBUG === '1';

// Scenes to visit in order
const SCENE_FLOW = [
  'LoadingScene',
  'MainMenuScene',
  'HighScoreScene',
  'HowToPlayScene',
  'SettingsScene',
  'InformationScene',
  'GameScene',
  'LevelIntroScene',
  'GameOverScene',
  'EndingScene'
];

(async () => {
  // Launch Vite dev server
  console.log('Starting Vite dev server...');
  try {
    execSync('npm run dev', { stdio: 'pipe' });
  } catch (e) {
    console.error('Failed to start dev server', e);
    process.exit(1);
  }

  // Give server time to start
  await new Promise(r => setTimeout(r, 5000));

  const browser = await createBrowser({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 724 }
  });
  const page = await context.newPage();

  // Listen for console errors
  const errors = [];
  const warnings = [];
  const failedRequests = [];

  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error') errors.push({ type: msg.type(), text });
    if (msg.type() === 'warning') warnings.push({ type: msg.type(), text });
  });

  page.on('request', req => {
    if (req.failure()) failedRequests.push({ url: req.url(), error: req.failure() });
  });

  page.on('pageerror', err => errors.push({ type: 'pageerror', text: err.message }));

  // Enable debug mode
  await page.goto('http://localhost:5173/?debug=1');

  // Wait for initial game setup
  await new Promise(r => setTimeout(r, 2000));

  // Helper to get active scene
  async function getActiveScene() {
    try {
      return page.evaluate(() => window.__game?.scene?.current?.name);
    } catch {} 
    return null;
  }

  // Go through the scene flow
  for (const expectedScene of SCENE_FLOW) {
    console.log(`Waiting for ${expectedScene}...`);

    // Poll until the scene is active
    let active = null;
    let attempts = 0;
    while (active !== expectedScene && attempts < 50) {
      await new Promise(r => setTimeout(r, 500));
      active = await getActiveScene();
      attempts++;
    }

    if (active !== expectedScene) {
      console.error(`TIMEOUT: Expected ${expectedScene}, got ${active}`);
      // Save screenshot on failure
      writeFileSync('tests/output/failed_scene.png', await page.screenshot({ path: 'tests/output/failed_scene.png' }));
      writeFileSync('tests/output/console_errors.json', JSON.stringify({
        errors, warnings, failedRequests
      }, null, 2));
      await browser.close();
      process.exit(1);
    }

    console.log(`✓ ${expectedScene} is active`);

    // If we're at the Settings scene, toggle settings
    if (expectedScene === 'SettingsScene') {
      // Toggle music off
      await page.click('button[data-toggle="music"]');
      await new Promise(r => setTimeout(r, 500));
      // Toggle sound off
      await page.click('button[data-toggle="sound"]');
      await new Promise(r => setTimeout(r, 500));
      // Toggle vibration
      await page.click('button[data-toggle="vibration"]');
      await new Promise(r => setTimeout(r, 500));
    }

    // If we're at level intro, skip or start
    if (expectedScene === 'LevelIntroScene') {
      // Press space to skip/intro done
      await page.keyboard.press(' ');
      await new Promise(r => setTimeout(r, 500));
    }

    // If we're at GameScene, do gameplay actions
    if (expectedScene === 'GameScene') {
      // Move left
      await page.keyboard.press('ArrowLeft');
      await new Promise(r => setTimeout(r, 1000));
      // Move right
      await page.keyboard.press('ArrowRight');
      await new Promise(r => setTimeout(r, 1000));
      // Boost for 2s
      await page.keyboard.press('ShiftLeft');
      await new Promise(r => setTimeout(r, 2500));
      // Pause
      await page.keyboard.press('KeyP');
      await new Promise(r => setTimeout(r, 500));
      // Resume
      await page.keyboard.press('KeyP');
      await new Promise(r => setTimeout(r, 500));
    }

    // If we're at GameOver, press Retry
    if (expectedScene === 'GameOverScene') {
      await page.click('button[data-action="retry"]');
      await new Promise(r => setTimeout(r, 500));
    }

    // If we're at MainMenu, can press Play
    if (expectedScene === 'MainMenuScene') {
      await page.click('button[data-action="play"]');
      await new Promise(r => setTimeout(r, 500));
    }
  }

  // Success
  console.log('✓ All scenes visited successfully!');
  writeFileSync('tests/output/success.json', JSON.stringify({
    errors, warnings, failedRequests
  }, null, 2));
  await browser.close();
})().catch(err => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});