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

## Vehicle Sprites (Step 18)
New vehicle keys are loaded with the `v_<name>` prefix from `public/assets/rata_vehicle_png_assets/`. Only the 25 confirmed rear-view sprites are loaded; the 7 flagged sprites (black_van, white_van, umbrella_fruit_cart, bicycle_goods_cart, hand_goods_cart, bullock_cart, motorcycle_dark_rider) are **excluded from traffic** until visual confirmation.

| Category | Key | Source file | Lane width frac | Speed type |
|----------|-----|-------------|-----------------|------------|
| Hero | v_player_tuktuk | player_tuktuk.png | 0.75 | same_dir |
| Tuk-tuks | v_red_tuktuk, v_blue_tuktuk, v_yellow_tuktuk | red_tuktuk.png, blue_tuktuk.png, yellow_tuktuk.png | 0.75 | same_dir |
| Cars | v_white_car, v_silver_car, v_red_car | white_car.png, silver_car.png, red_car.png | 0.8 | same_dir |
| Hatchbacks | v_yellow_hatchback, v_blue_hatchback | yellow_hatchback.png, blue_hatchback.png | 0.8 | same_dir |
| SUV/Vans | v_black_suv, v_yellow_delivery_van, v_white_delivery_van | black_suv.png, yellow_delivery_van.png, white_delivery_van.png | 0.85 | same_dir |
| Buses | v_kandy_bus, v_colombo_bus, v_white_bus | kandy_bus.png, colombo_bus.png, white_bus.png | 0.95 | same_dir |
| Motorcycles | v_motorcycle_red_rider, v_motorcycle_white_rider, v_motorcycle_backpack_rider | motorcycle_red_rider.png, motorcycle_white_rider.png, motorcycle_backpack_rider.png | 0.45 | same_dir (slightly faster than other same_dir) |
| Carts | v_fruit_cart, v_snack_cart, v_tea_cart | fruit_cart.png, snack_cart.png, tea_cart.png | 0.6 | slow |
| Tricycles | v_cargo_tricycle, v_green_food_tricycle | cargo_tricycle.png, green_food_tricycle.png | 0.65 | slow |

**Loaded in LoadingScene** (v_* keys from `public/assets/rata_vehicle_png_assets/`):
v_player_tuktuk, v_red_tuktuk, v_blue_tuktuk, v_yellow_tuktuk, v_white_car, v_silver_car, v_red_car, v_yellow_hatchback, v_blue_hatchback, v_black_suv, v_yellow_delivery_van, v_white_delivery_van, v_kandy_bus, v_colombo_bus, v_white_bus, v_motorcycle_red_rider, v_motorcycle_white_rider, v_motorcycle_backpack_rider, v_fruit_cart, v_snack_cart, v_tea_cart, v_cargo_tricycle, v_green_food_tricycle, v_black_van, v_white_van, v_umbrella_fruit_cart, v_bicycle_goods_cart, v_hand_goods_cart, v_bullock_cart

**Excluded from traffic** (flagged as possibly not rear-view):
black_van, white_van, umbrella_fruit_cart, bicycle_goods_cart, hand_goods_cart, bullock_cart, motorcycle_dark_rider

Hitbox percentages (config.js): HITBOX_VEHICLE_W = 0.75, HITBOX_VEHICLE_H = 0.8 (re-check with H key per vehicle; adjust only percentages).

Old removed keys (no longer loaded, kept on disk for reference):
hero, bus_kandy, bus_colombo, yellow_tuk_tuk, grey_car, dark_car, motorcycle (old), pickup_gang

## Images
Runtime image checklist is printed by `StoryScene` to the console (see "Loaded image sizes" table). Run `npm run dev`, go through StoryScene once, then copy from console if you want to persist it here.

## UI Icons (rata_game_ui_icon_pack)
- Loaded as texture keys `ui_*` via `src/uiIcons.js` (e.g. `ui_play`, `ui_resume`).
- **Used in UI (queued in LoadingScene / referenced in code):** play, continue, high_score, settings, how_to_play, garage, pause, resume, restart, home, retry, music_on, music_off, sound_on, sound_off, vibration, language, information, help, star_rating, race_flag, back, skip, next_mission, speed_boost, nitro_bar, coin_counter.
- **Not shipped/queued in build flow (unused):** shield, magnet, repair_tools, fuel_can, extra_life, coin_bonus, stop, forward, gem_counter, lives_counter, location_pin, map, shop, achievement_badge. These are listed for reference but not preloaded in the main flow (and may be optimized/excluded later).
- Missing or failed icon loads trigger a console warning `[ui_icon] ... - using placeholder (generated placeholder)` and a small grey placeholder texture is created.

## Favicon
- `public/favicon.png` (64x64) linked in `index.html`


## Build
- `npm run build` passes (only pre-existing chunk-size warnings)
- TypeScript check: `npm run check` (typecheck + smoke test skeleton)
- Pre-commit hook: runs typecheck before every commit