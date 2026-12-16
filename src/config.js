export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

export const LANES_X = [160, 300, 440, 580];

export const LEVELS = {
  1: { speed: 200, spawnRate: 1800, lengthSec: 65, chaseDuration: 5000, oncomingShare: 0.2, maxBlocked: 2, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van'], theme: 'city' },
  2: { speed: 240, spawnRate: 1600, lengthSec: 80, chaseDuration: 4500, oncomingShare: 0.25, maxBlocked: 2, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus'], theme: 'market' },
  3: { speed: 280, spawnRate: 1400, lengthSec: 100, chaseDuration: 4000, oncomingShare: 0.3, maxBlocked: 3, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus', 'v_motorcycle_backpack_rider', 'v_cargo_tricycle', 'v_green_food_tricycle'], theme: 'school' },
  4: { speed: 320, spawnRate: 1200, lengthSec: 120, chaseDuration: 3500, oncomingShare: 0.35, maxBlocked: 3, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_white_delivery_van', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_motorcycle_backpack_rider', 'v_goods_truck', 'v_covered_truck', 'v_white_delivery_van', 'v_cargo_tricycle', 'v_green_food_tricycle', 'v_umbrella_fruit_cart'], theme: 'flowers' },
  5: { speed: 360, spawnRate: 1000, lengthSec: 140, chaseDuration: 3000, oncomingShare: 0.4, maxBlocked: 3, variety: ['v_player_tuktuk', 'v_red_tuktuk', 'v_blue_tuktuk', 'v_yellow_tuktuk', 'v_white_car', 'v_silver_car', 'v_red_car', 'v_yellow_hatchback', 'v_blue_hatchback', 'v_black_suv', 'v_yellow_delivery_van', 'v_kandy_bus', 'v_colombo_bus', 'v_white_bus', 'v_motorcycle_red_rider', 'v_motorcycle_white_rider', 'v_motorcycle_backpack_rider', 'v_goods_truck', 'v_covered_truck', 'v_white_delivery_van', 'v_cargo_tricycle', 'v_green_food_tricycle', 'v_umbrella_fruit_cart', 'v_bicycle_goods_cart', 'v_hand_goods_cart', 'v_bullock_cart'], theme: 'dusk' }
};

export const HERO_SCALE_TO_LANE = 0.8;
export const HERO_Y_RATIO = 0.8;
export const LANE_TWEEN_MS = 150;
export const HERO_TILT_DEG = 8;
export const SWIPE_MIN_PX = 40;
export const DEBUG_LANES_DEFAULT = false;
export const DEBUG_TEXT_DEFAULT = true;

export const TRAFFIC_TYPES = {
  v_player_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_red_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_blue_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_yellow_tuktuk: { laneWidthFrac: 0.75, speedMul: -20, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_white_car: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_silver_car: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_red_car: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_yellow_hatchback: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_blue_hatchback: { laneWidthFrac: 0.8, speedMul: -10, weight: 4, dir: 'same', group: 'cars_tuktuks' },
  v_black_suv: { laneWidthFrac: 0.85, speedMul: -10, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_yellow_delivery_van: { laneWidthFrac: 0.85, speedMul: -10, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_white_delivery_van: { laneWidthFrac: 0.85, speedMul: -10, weight: 3, dir: 'same', group: 'cars_tuktuks' },
  v_kandy_bus: { laneWidthFrac: 0.95, speedMul: -40, weight: 1, dir: 'same', group: 'buses' },
  v_colombo_bus: { laneWidthFrac: 0.95, speedMul: -40, weight: 1, dir: 'same', group: 'buses' },
  v_white_bus: { laneWidthFrac: 0.95, speedMul: -40, weight: 1, dir: 'same', group: 'buses' },
  v_motorcycle_red_rider: { laneWidthFrac: 0.45, speedMul: -15, weight: 2, dir: 'same', group: 'motorcycles' },
  v_motorcycle_white_rider: { laneWidthFrac: 0.45, speedMul: -15, weight: 2, dir: 'same', group: 'motorcycles' },
  v_motorcycle_backpack_rider: { laneWidthFrac: 0.45, speedMul: -15, weight: 2, dir: 'same', group: 'motorcycles' },
  v_fruit_cart: { laneWidthFrac: 0.6, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_snack_cart: { laneWidthFrac: 0.6, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_tea_cart: { laneWidthFrac: 0.6, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_cargo_tricycle: { laneWidthFrac: 0.65, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' },
  v_green_food_tricycle: { laneWidthFrac: 0.65, speedMul: 0, weight: 2, dir: 'slow', group: 'carts' }
};

export const SPAWN_START_DELAY_MS = 1500;
export const SPAWN_INTERVAL_VARIATION = 0.2;
export const HITBOX_HERO_W = 0.65;
export const HITBOX_HERO_H = 0.7;
export const HITBOX_VEHICLE_W = 0.75;
export const HITBOX_VEHICLE_H = 0.8;
export const HIT_COOLDOWN_MS = 600;

export const CHASE_GRACE_MS = 1500;
export const GANG_FOLLOW_LERP = 0.08;
export const GANG_BOB_SPEED = 0.004;

export const SCORE_PER_10PX = 1;
export const ESCAPE_BONUS = 50;
export const LEVEL_COMPLETE_BONUS = 100;
export const SPEED_RAMP_MIN = 0.9;
export const SPEED_RAMP_MAX = 1.1;

export const CRASH_SPIN_DEG = 25;
export const CRASH_SPIN_MS = 400;
export const CRASH_WHITE_MS = 200;
export const CRASH_TOTAL_WAIT_MS = 1000;
export const CRASH_FADE_MS = 400;

export const ANIMATION_QUALITY = 'high';
export const HERO_BOUNCE_AMP = 2.5;
export const HERO_BOUNCE_BASE_HZ = 4;
export const DUST_MAX_PARTICLES = 20;

export const AUDIO_KEYS = ['engine_loop', 'horn', 'crash', 'gang_siren', 'level_complete', 'escaped', 'ui_click', 'music_main'];