import { AUDIO_KEYS } from '../config.js';

export default class StoryScene extends Phaser.Scene {
  constructor() {
    super('StoryScene');
    this._placeholderKeys = new Set();
    this._skipping = false;
  }

  preload() {
    const makePlaceholder = (key, color) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(color, 1);
      g.fillRect(0, 0, 160, 160);
      g.lineStyle(4, 0x000000, 1);
      g.strokeRect(2, 2, 156, 156);
      g.generateTexture(key, 160, 160);
      g.destroy();
    };

    this.load.on('loaderror', (file) => {
      const key = file?.key;
      const src = file?.src || file?.url || '(unknown)';
      if (key && AUDIO_KEYS && AUDIO_KEYS.includes(key)) {
        console.warn(`[StoryScene] audio ${key} is invalid/missing, using placeholder`);
        return;
      }
      console.warn(`[StoryScene] Failed to load asset. key="${key}" src="${src}"`);
      if (!key) return;
      let color = 0xe53935;
      if (['level1', 'level2', 'level3', 'level4', 'level5', 'gameover', 'end'].includes(key)) color = 0x1e88e5;
      else if (['flag_tree', 'market_stall', 'schoolchildren', 'flower_strip', 'flag_awning', 'sidewalk', 'bg_traffic', 'bg_chase', 'shadow'].includes(key)) color = 0x43a047;
      else if (key.startsWith('gang_') || key === 'pickup_gang') color = 0xb71c1c;
      else if (key === 'hero' || key.startsWith('wheel')) color = 0xfb8c00;
      makePlaceholder(key, color);
      this._placeholderKeys.add(key);
    });

    this.load.image('level1', 'assets/level 1.png');
    this.load.image('level2', 'assets/level 2.png');
    this.load.image('level3', 'assets/level 3.png');
    this.load.image('level4', 'assets/level 4.png');
    this.load.image('level5', 'assets/level 5.png');
    this.load.image('gameover', 'assets/game over.png');
    this.load.image('end', 'assets/end.png');
    this.load.image('hero', 'assets/traffic_chase_sprite_pack/vehicles/hero_tuk_tuk_with_couple.png');
    this.load.image('wheel1', 'assets/tuktuk_separate_sprites/animation/wheel_frame_1.png');
    this.load.image('wheel2', 'assets/tuktuk_separate_sprites/animation/wheel_frame_2.png');
    this.load.image('wheel3', 'assets/tuktuk_separate_sprites/animation/wheel_frame_3.png');
    this.load.image('wheel4', 'assets/tuktuk_separate_sprites/animation/wheel_frame_4.png');
    this.load.image('shadow', 'assets/tuktuk_separate_sprites/vehicle/ground_shadow.png');
    this.load.image('bus_kandy', 'assets/traffic_chase_sprite_pack/vehicles/bus_kandy.png');
    this.load.image('bus_colombo', 'assets/traffic_chase_sprite_pack/vehicles/bus_colombo.png');
    this.load.image('yellow_tuk_tuk', 'assets/traffic_chase_sprite_pack/vehicles/yellow_tuk_tuk.png');
    this.load.image('white_car', 'assets/traffic_chase_sprite_pack/vehicles/white_car_left.png');
    this.load.image('silver_car', 'assets/traffic_chase_sprite_pack/vehicles/silver_car_right.png');
    this.load.image('grey_car', 'assets/traffic_chase_sprite_pack/vehicles/grey_car_ahead.png');
    this.load.image('dark_car', 'assets/sri_lanka_traffic_game_assets/vehicles/car_dark_left.png');
    this.load.image('motorcycle', 'assets/sri_lanka_traffic_game_assets/vehicles/motorcycle_with_rider.png');
    this.load.image('pickup_gang', 'assets/traffic_chase_sprite_pack/vehicles/dark_pickup_with_gang.png');
    this.load.image('gang_left', 'assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_left.png');
    this.load.image('gang_center', 'assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_center.png');
    this.load.image('gang_right', 'assets/traffic_chase_sprite_pack/characters/gang_motorcyclist_right.png');
    this.load.image('flag_tree', 'assets/traffic_chase_sprite_pack/environment/sri_lanka_flag_and_tree.png');
    this.load.image('market_stall', 'assets/traffic_chase_sprite_pack/environment/market_stall.png');
    this.load.image('schoolchildren', 'assets/traffic_chase_sprite_pack/environment/schoolchildren_sidewalk.png');
    this.load.image('flower_strip', 'assets/traffic_chase_sprite_pack/environment/flower_roadside_strip.png');
    this.load.image('flag_awning', 'assets/sri_lanka_traffic_game_assets/environment/sri_lanka_flag_and_awning.png');
    this.load.image('sidewalk', 'assets/sri_lanka_traffic_game_assets/environment/left_sidewalk_and_pedestrians.png');
    this.load.image('bg_traffic', 'assets/sri_lanka_traffic_game_assets/backgrounds/full_traffic_scene.png');
    this.load.image('bg_chase', 'assets/traffic_chase_sprite_pack/background/full_traffic_chase_scene.png');
    const audioAssets = this.registry.get('audioAssets') || {};
    AUDIO_KEYS.forEach((k) => { if (audioAssets[k]) this.load.audio(k, audioAssets[k]); });

    this.load.start();
  }

  create() {
    this.cameras.main.setBackgroundColor('#000000');
    const keys = ['sence1', 'sence2', 'sence3'];
    this._storyKeys = keys;
    this._storyIndex = 0;
    this._storyBackdrop = this.add.image(this.scale.width / 2, this.scale.height / 2, keys[0]).setAlpha(0.35).setTint(0x333333).setDepth(-1);
    this._storyImage = this.add.image(this.scale.width / 2, this.scale.height / 2, keys[0]).setAlpha(0);
    this._fitBackdrop(keys[0]);
    this._fitImage(this._storyImage, keys[0]);

    this._skipText = this.add.text(this.scale.width / 2, this.scale.height - 40, 'tap to skip', { fontSize: '18px', color: '#ffffff' }).setOrigin(0.5).setAlpha(0.6);
    this.tweens.add({ targets: this._skipText, alpha: { from: 0.3, to: 0.8 }, duration: 900, yoyo: true, repeat: -1 });

    const barWidth = Math.min(520, this.scale.width - 40);
    const barHeight = 6;
    this._barX = (this.scale.width - barWidth) / 2;
    this._barY = this.scale.height - 18;
    this._barW = barWidth; this._barH = barHeight;
    const barBg = this.add.graphics(); barBg.fillStyle(0x333333, 1); barBg.fillRect(this._barX, this._barY, barWidth, barHeight);
    this._barFill = this.add.graphics();
    this.load.on('progress', (v) => { if (!this._barFill) return; this._barFill.clear(); this._barFill.fillStyle(0x4caf50, 1); this._barFill.fillRect(this._barX, this._barY, barWidth * v, barHeight); });

    const advance = () => { if (this._skipping) return; this._skipping = true; this._playNext(keys); };
    this.input.on('pointerdown', advance);
    this.input.keyboard?.on('keydown-SPACE', advance);
    this.input.keyboard?.on('keydown-ENTER', advance);

    this.scale.on('resize', this._onResizeStory, this);
    this.events.once('shutdown', () => this.scale.off('resize', this._onResizeStory, this));

    this._playSequence(keys);
  }

  _onResizeStory(gameSize) {
    const w = gameSize?.width ?? this.scale.width;
    const h = gameSize?.height ?? this.scale.height;
    if (this._storyImage && this._storyKeys && this._storyKeys[this._storyIndex]) {
      this._storyImage.setPosition(w/2, h/2);
      this._fitImage(this._storyImage, this._storyKeys[this._storyIndex]);
      this._fitBackdrop(this._storyKeys[this._storyIndex]);
    }
    if (this._skipText) this._skipText.setPosition(w/2, h-40);
    if (this._barFill) {
      this._barX = (w - this._barW) / 2; this._barY = h - 18;
    }
  }

  _fitImage(img, key) {
    if (!this.textures.exists(key)) return;
    const src = this.textures.get(key).getSourceImage();
    if (!src) return;
    const scale = Math.min(this.scale.width / src.width, this.scale.height / src.height);
    img.setScale(scale);
  }
  _fitBackdrop(key) {
    if (!this._storyBackdrop || !this.textures.exists(key)) return;
    const src = this.textures.get(key).getSourceImage();
    if (!src) return;
    const s = Math.max(this.scale.width / src.width, this.scale.height / src.height);
    this._storyBackdrop.setTexture(key).setScale(s).setPosition(this.scale.width/2, this.scale.height/2);
  }

  _playSequence(keys) {
    if (this._storyIndex >= keys.length) { this._goNext(); return; }
    const key = keys[this._storyIndex];
    this._storyImage.setTexture(key);
    this._fitImage(this._storyImage, key);
    this._fitBackdrop(key);
    this._skipping = false;
    this.tweens.add({ targets: this._storyImage, alpha: 1, duration: 600, onComplete: () => {
      this.time.delayedCall(3000, () => {
        this.tweens.add({ targets: this._storyImage, alpha: 0, duration: 600, onComplete: () => { this._storyIndex++; this._playSequence(keys); } });
      });
    }});
  }

  _playNext(keys) {
    this.tweens.killTweensOf(this._storyImage);
    this.time.removeAllEvents();
    this._storyIndex++;
    if (this._storyIndex >= keys.length) { this._storyImage.setAlpha(0); this._goNext(); return; }
    const key = keys[this._storyIndex];
    this._storyImage.setTexture(key); this._fitImage(this._storyImage, key); this._fitBackdrop(key); this._storyImage.setAlpha(1);
    this._skipping = false;
    this.time.delayedCall(3000, () => { this.tweens.add({ targets: this._storyImage, alpha: 0, duration: 600, onComplete: () => { this._storyIndex++; this._playSequence(keys); } }); });
  }

  _goNext() {
    if (this.load.isLoading()) {
      const loadingText = this.add.text(this.scale.width / 2, this.scale.height / 2, 'Loading...', { fontSize: '28px', color: '#ffffff' }).setOrigin(0.5);
      this.load.once('complete', () => { loadingText.destroy(); this.scene.start('LevelIntroScene', { level: 1 }); });
      return;
    }
    this.scene.start('LevelIntroScene', { level: 1 });
  }
}
