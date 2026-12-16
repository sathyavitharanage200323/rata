# Assets Checklist

## Audio (AUDIO_KEYS)
All files under `assets/audio/` (or `public/assets/audio/`) are currently **missing/invalid** in this repo, so the game uses **generated WebAudio placeholders** (no decode spam beyond a single warning per key from the loader, plus a global guard for EncodingError).

| Key | Expected files | Status |
|-----|----------------|--------|
| engine_loop | `assets/audio/engine_loop.mp3`, `assets/audio/engine_loop.ogg` | placeholder (missing) |
| horn | `assets/audio/horn.mp3`, `assets/audio/horn.ogg` | placeholder (missing) |
| crash | `assets/audio/crash.mp3`, `assets/audio/crash.ogg` | placeholder (missing) |
| gang_siren | `assets/audio/gang_siren.mp3`, `assets/audio/gang_siren.ogg` | placeholder (missing) |
| level_complete | `assets/audio/level_complete.mp3`, `assets/audio/level_complete.ogg` | placeholder (missing) |
| escaped | `assets/audio/escaped.mp3`, `assets/audio/escaped.ogg` | placeholder (missing) |
| ui_click | `assets/audio/ui_click.mp3`, `assets/audio/ui_click.ogg` | placeholder (missing) |
| music_main | `assets/audio/music_main.mp3`, `assets/audio/music_main.ogg` | placeholder (missing) |

To use real audio: add valid audio files at those paths (do not rename keys). The loader will attempt to load them; invalid/corrupt files should still be avoided.

## Images
Runtime image checklist is printed by `StoryScene` to the console (see “Loaded image sizes” table). Run `npm run dev`, go through StoryScene once, then copy from console if you want to persist it here.