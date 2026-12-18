// Global UI scale (Step 23): readable text on phones, not tiny on desktops.
// uiScale = clamp(min(w, h) / 720, 0.8, 1.4)
export function uiScale(width, height) {
  const min = Math.min(width || 0, height || 0);
  return Math.max(0.8, Math.min(1.4, min / 720));
}
