// Device capabilities and CSS safe-area insets (Step 23).

export function isTouchDevice() {
  try { return ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0; } catch (e) { return false; }
}

export function isIOS() {
  try {
    if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true;
    return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  } catch (e) { return false; }
}

export function isStandalone() {
  try {
    const nav = /** @type {any} */ (navigator);
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || nav.standalone === true;
  } catch (e) { return false; }
}

export function canFullscreen() {
  try {
    if (isIOS()) return false; // iPhone Safari has no element fullscreen
    const de = document.documentElement;
    return !!(de.requestFullscreen || de.webkitRequestFullscreen);
  } catch (e) { return false; }
}

// Safe-area insets come from env(safe-area-inset-*) exposed as CSS variables in index.html.
export function readSafeArea() {
  const zero = { top: 0, right: 0, bottom: 0, left: 0 };
  try {
    const cs = getComputedStyle(document.documentElement);
    const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
    return {
      top: px(cs.getPropertyValue('--sat')),
      right: px(cs.getPropertyValue('--sar')),
      bottom: px(cs.getPropertyValue('--sab')),
      left: px(cs.getPropertyValue('--sal'))
    };
  } catch (e) { return zero; }
}
