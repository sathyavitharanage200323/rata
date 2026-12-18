// On-screen touch controls for gameplay (Step 23).
// Only created on touch devices; keyboard controls keep working everywhere.
import { COMIC } from './config.js';
import { isTouchDevice, readSafeArea } from './device.js';
import { uiScale } from './uiScale.js';

export function isButtonsMode() {
  try { return localStorage.getItem('rata_controls') === 'buttons'; } catch (e) { return false; }
}

export function setControlsMode(mode) {
  try { localStorage.setItem('rata_controls', mode === 'buttons' ? 'buttons' : 'swipe'); } catch (e) { /* ignore */ }
}

export function createTouchControls(scene, handlers = {}) {
  if (!isTouchDevice()) return null;

  const state = { gas: false, brake: false, nitro: false };
  const root = scene.add.container(0, 0).setDepth(320);
  const pressed = new Map(); // kind -> pointer id
  const defs = [];
  let nitroReady = false;

  const add = (kind, label) => {
    const d = /** @type {any} */ ({
      kind, label,
      g: scene.add.graphics(),
      t: scene.add.text(0, 0, label, { fontFamily: COMIC.fontDisplay, fontSize: '20px', color: '#111111' }).setOrigin(0.5),
      zone: scene.add.zone(0, 0, 10, 10).setOrigin(0.5).setInteractive(),
      x: 0, y: 0, size: 64, visible: true
    });
    root.add([d.g, d.t, d.zone]);
    d.zone.on('pointerdown', (p) => { pressed.set(kind, p.id); fire(kind, true); });
    const release = (p) => { if (pressed.get(kind) !== p.id) return; pressed.delete(kind); fire(kind, false); };
    d.zone.on('pointerup', release);
    d.zone.on('pointerupoutside', release);
    defs.push(d);
    return d;
  };

  function fire(kind, down) {
    if (kind === 'gas') { state.gas = down; if (handlers.onGas) handlers.onGas(down); }
    else if (kind === 'brake') { state.brake = down; if (handlers.onBrake) handlers.onBrake(down); }
    else if (kind === 'nitro') { state.nitro = down; if (handlers.onNitro) handlers.onNitro(down); }
    else if (down && kind === 'left' && handlers.onLane) handlers.onLane(-1);
    else if (down && kind === 'right' && handlers.onLane) handlers.onLane(1);
    else if (down && kind === 'pause' && handlers.onPause) handlers.onPause();
  }

  // Safety: releasing a pointer anywhere clears the matching hold.
  const onAnyUp = (p) => {
    for (const d of defs) {
      if (pressed.get(d.kind) === p.id) { pressed.delete(d.kind); fire(d.kind, false); }
    }
  };
  scene.input.on('pointerup', onAnyUp);

  const d = {
    brake: add('brake', 'BRAKE'),
    gas: add('gas', 'GAS'),
    nitro: add('nitro', 'NITRO'),
    left: add('left', '◀'),
    right: add('right', '▶'),
    pause: add('pause', 'II')
  };

  function colorFor(kind) {
    if (kind === 'gas') return COMIC.accentYellow;
    if (kind === 'brake') return COMIC.accentRed;
    if (kind === 'nitro') return nitroReady ? 0x6fd3ff : 0xb9c3c8;
    return COMIC.paperColor;
  }

  function draw(d, x, y, size) {
    d.x = x; d.y = y; d.size = size;
    const r = Math.round(size * 0.28);
    d.g.clear();
    if (!d.visible) { d.g.setVisible(false); d.t.setVisible(false); d.zone.setVisible(false); return; }
    d.g.setVisible(true); d.t.setVisible(true); d.zone.setVisible(true);

    d.g.fillStyle(0x000000, 0.25);
    d.g.fillRoundedRect(-size / 2 + 4, -size / 2 + 5, size, size, r);
    d.g.fillStyle(colorFor(d.kind), d.kind === 'brake' ? 1 : 0.95);
    d.g.fillRoundedRect(-size / 2, -size / 2, size, size, r);
    d.g.lineStyle(Math.max(3, Math.round(size * 0.06)), COMIC.inkColor, 1);
    d.g.strokeRoundedRect(-size / 2, -size / 2, size, size, r);
    if (d.kind === 'nitro' && nitroReady) {
      d.g.lineStyle(3, 0xffffff, 0.9);
      d.g.strokeRoundedRect(-size / 2 + 5, -size / 2 + 5, size - 10, size - 10, r - 4);
    }
    d.g.setPosition(x, y);

    d.t.setPosition(x, y).setFontSize(Math.max(14, Math.round(size * 0.22)));
    d.t.setColor(d.kind === 'brake' ? '#ffffff' : '#111111');
    if (d.kind === 'pause') d.t.setText('II');
    d.zone.setPosition(x, y);
    d.zone.setSize(size, size);
  }

  function layout() {
    const w = scene.scale.width;
    const h = scene.scale.height;
    const s = uiScale(w, h);
    const sa = readSafeArea();
    const size = Math.max(64, Math.round(72 * s));
    const margin = Math.max(12, Math.round(16 * s));
    const landscape = w > h;
    const leftX = sa.left + margin + size / 2;
    const rightX = w - sa.right - margin - size / 2;
    const bottomY = h - sa.bottom - margin - size / 2;
    const pauseSize = Math.max(44, Math.round(48 * s));

    draw(d.pause, w - sa.right - margin - pauseSize / 2, sa.top + margin + pauseSize / 2, pauseSize);
    draw(d.brake, leftX, bottomY, size);
    draw(d.gas, rightX, bottomY, size);
    draw(d.nitro, rightX, bottomY - size - margin * 0.6, size);

    const buttons = isButtonsMode();
    d.left.visible = buttons;
    d.right.visible = buttons;
    if (landscape) {
      draw(d.left, leftX, bottomY - size - margin * 0.6, size);
      draw(d.right, leftX, bottomY - (size + margin * 0.6) * 2, size);
    } else {
      draw(d.left, leftX, bottomY - size - margin * 0.6, size);
      draw(d.right, leftX + size + margin * 0.5, bottomY - size - margin * 0.6, size);
    }
  }

  layout();

  return {
    state,
    layout,
    isButtonsMode,
    setNitroReady(ready) {
      if (nitroReady === !!ready) return;
      nitroReady = !!ready;
      layout();
    },
    // True when a screen position is on one of the visible buttons.
    hitTest(x, y) {
      return defs.some((b) => b.visible && Math.abs(x - b.x) <= b.size / 2 && Math.abs(y - b.y) <= b.size / 2);
    },
    // Button geometry (used by the automated mobile checks).
    buttons() {
      return defs.map((b) => ({ kind: b.kind, x: b.x, y: b.y, size: b.size, visible: b.visible }));
    },
    destroy() {
      try { scene.input.off('pointerup', onAnyUp); } catch (e) { /* ignore */ }
      try { root.destroy(); } catch (e) { /* ignore */ }
    }
  };
}
