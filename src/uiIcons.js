// Icon paths for the rata_game_ui_icon_pack files.
// Each icon is loaded with the texture key 'ui_<name>' (e.g. 'ui_play').
import { assetUrl } from './utils/assetUrl.js';

export const UI_ICON_PATHS = {
  "achievement_badge": "assets/rata_game_ui_icon_pack/game_features/achievement_badge.png",
  "back": "assets/rata_game_ui_icon_pack/navigation_controls/back.png",
  "coin_bonus": "assets/rata_game_ui_icon_pack/powerups/coin_bonus.png",
  "coin_counter": "assets/rata_game_ui_icon_pack/rewards_hud/coin_counter.png",
  "continue": "assets/rata_game_ui_icon_pack/menu_buttons/continue.png",
  "exit": "assets/rata_game_ui_icon_pack/menu_buttons/exit.png",
  "extra_life": "assets/rata_game_ui_icon_pack/powerups/extra_life.png",
  "forward": "assets/rata_game_ui_icon_pack/navigation_controls/forward.png",
  "fuel_can": "assets/rata_game_ui_icon_pack/powerups/fuel_can.png",
  "garage": "assets/rata_game_ui_icon_pack/menu_buttons/garage.png",
  "gem_counter": "assets/rata_game_ui_icon_pack/rewards_hud/gem_counter.png",
  "help": "assets/rata_game_ui_icon_pack/audio_controls/help.png",
  "high_score": "assets/rata_game_ui_icon_pack/menu_buttons/high_score.png",
  "home": "assets/rata_game_ui_icon_pack/navigation_controls/home.png",
  "how_to_play": "assets/rata_game_ui_icon_pack/menu_buttons/how_to_play.png",
  "information": "assets/rata_game_ui_icon_pack/audio_controls/information.png",
  "language": "assets/rata_game_ui_icon_pack/audio_controls/language.png",
  "lives_counter": "assets/rata_game_ui_icon_pack/rewards_hud/lives_counter.png",
  "location_pin": "assets/rata_game_ui_icon_pack/game_features/location_pin.png",
  "magnet": "assets/rata_game_ui_icon_pack/powerups/magnet.png",
  "map": "assets/rata_game_ui_icon_pack/game_features/map.png",
  "music_off": "assets/rata_game_ui_icon_pack/audio_controls/music_off.png",
  "music_on": "assets/rata_game_ui_icon_pack/audio_controls/music_on.png",
  "next_mission": "assets/rata_game_ui_icon_pack/mission_buttons/next_mission.png",
  "nitro_bar": "assets/rata_game_ui_icon_pack/powerups/nitro_bar.png",
  "pause": "assets/rata_game_ui_icon_pack/navigation_controls/pause.png",
  "play": "assets/rata_game_ui_icon_pack/menu_buttons/play.png",
  "race_flag": "assets/rata_game_ui_icon_pack/game_features/race_flag.png",
  "repair_tools": "assets/rata_game_ui_icon_pack/powerups/repair_tools.png",
  "restart": "assets/rata_game_ui_icon_pack/navigation_controls/restart.png",
  "resume": "assets/rata_game_ui_icon_pack/navigation_controls/resume.png",
  "retry": "assets/rata_game_ui_icon_pack/mission_buttons/retry.png",
  "settings": "assets/rata_game_ui_icon_pack/menu_buttons/settings.png",
  "shield": "assets/rata_game_ui_icon_pack/powerups/shield.png",
  "shop": "assets/rata_game_ui_icon_pack/game_features/shop.png",
  "skip": "assets/rata_game_ui_icon_pack/mission_buttons/skip.png",
  "sound_off": "assets/rata_game_ui_icon_pack/audio_controls/sound_off.png",
  "sound_on": "assets/rata_game_ui_icon_pack/audio_controls/sound_on.png",
  "speed_boost": "assets/rata_game_ui_icon_pack/powerups/speed_boost.png",
  "star_rating": "assets/rata_game_ui_icon_pack/rewards_hud/star_rating.png",
  "stop": "assets/rata_game_ui_icon_pack/navigation_controls/stop.png",
  "vibration": "assets/rata_game_ui_icon_pack/audio_controls/vibration.png",
};

export function uiIconKey(name) {
  return 'ui_' + name;
}

// Queue the given icons (names without the 'ui_' prefix) for loading.
export function queueUIIcons(scene, names) {
  (names || []).forEach((n) => {
    const key = uiIconKey(n);
    if (scene.textures.exists(key)) return;
    if (!UI_ICON_PATHS[n]) {
      console.warn('[ui_icon] ' + key + ': no file found - using placeholder');
      return;
    }
    scene.load.image(key, assetUrl(UI_ICON_PATHS[n]));
  });
}

// Called once after all scenes have been created: for any queued icon key
// whose file failed to load (fileError), create a placeholder texture.
export function setupUIIconFallback(scene) {
  const warned = new Set();
  scene.load.on('fileError', (file) => {
    const key = file && file.key;
    if (!key || key.indexOf('ui_') !== 0) return;
    if (warned.has(key)) return;
    warned.add(key);
    console.warn('[ui_icon] ' + key + ': no valid .png found - using placeholder (generated placeholder)');
    try {
      if (scene.textures.exists(key)) return;
      const g = scene.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0x888888, 1);
      g.fillRect(0, 0, 32, 32);
      g.generateTexture(key, 32, 32);
      g.destroy();
    } catch (e) { /* ignore */ }
  });
}
