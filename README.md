# Rata (Tuk-Tuk Escape)

Web game built with **Vite + Phaser 3 (plain JavaScript)**. Portrait arcade runner: escape by driving a tuk-tuk through traffic, survive chases, clear levels 1–5.

## Run (development)

```bash
npm install
npm run dev
```

Open the URL shown by Vite (usually http://localhost:5173).

## Build

```bash
npm run build
npm run preview
```

Production build output is in `dist/`. Deploy `dist/` to any static host (Netlify, GitHub Pages, etc.). `vite.config.js` uses `base: './'` for relative paths.

## Debug mode

Add `?debug=1` to the URL (e.g. `http://localhost:5173/?debug=1`) to show debug overlays/text and enable debug keys (D/H/L/Q/E/X etc., as implemented).

## Assets

Original assets live under `rata/assets/` in this repo. The app serves copies from `public/assets/` during development/build (do not move/rename originals).

## Audio (optional)

Place audio files in `public/assets/audio/` (or `assets/audio/` source tree copied appropriately) with names matching keys in `src/config.js` (`AUDIO_KEYS`), e.g. `engine_loop.mp3`/`.ogg`, `horn.mp3`, `crash.mp3`, `gang_siren.mp3`, `level_complete.mp3`, `escaped.mp3`, `ui_click.mp3`, `music_main.mp3`. If files are missing, the game still runs (warnings in console).

## Optimize script

Run:
```bash
npm install
npm run optimize
```
This writes optimized copies of `public/assets/*` to `public/assets-optimized/` (originals under `rata/assets/` and `public/assets/` are unchanged). Review outputs, then manually swap/copy into `public/assets` if you want to use them (update any paths only if filenames change).

## Controls (summary)

- Move lanes: Left/Right or A/S, swipe/touch drag
- Pause: P or Esc (in-game)
- Mute: M
- Fullscreen: F (toggle)
- Debug: `?debug=1` then D/H/L/Q etc. (see in-game behavior)
