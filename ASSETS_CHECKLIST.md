# Assets Checklist

## Audio (AUDIO_KEYS)
All files under `assets/audio/` (or `public/assets/audio/`) are currently **missing/invalid** in this repo, so the game uses **generated WebAudio placeholders** (no decode spam beyond a single warning per key from the loader, plus a global guard for EncodingError).

| Key | Expected files | Status |
|-----|----------------|--------|
| engine_loop | `assets/audio/engine_loop.mp3`, `assets/audio/engine_loop.ogg` | placeholder (missing/invalid) |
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

## UI Icons (rata_game_ui_icon_pack)
- Loaded as texture keys `ui_*` via `src/uiIcons.js` (e.g. `ui_play`, `ui_resume`).
- **Used in UI (queued in LoadingScene / referenced in code):** play, continue, high_score, settings, how_to_play, garage, pause, resume, restart, home, retry, music_on, music_off, sound_on, sound_off, vibration, language, information, help, star_rating, race_flag, back, skip, next_mission, speed_boost, nitro_bar, coin_counter.
- **Not shipped/queued in build flow (unused):** shield, magnet, repair_tools, fuel_can, extra_life, coin_bonus, stop, forward, gem_counter, lives_counter, location_pin, map, shop, achievement_badge. These are listed for reference but not preloaded in the main flow (and may be optimized/excluded later).
- Missing or failed icon loads trigger a console warning `[ui_icon] ... - using placeholder (generated placeholder)` and a small grey placeholder texture is created.
