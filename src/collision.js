/**
 * Classify overlap between hero and a vehicle.
 * Uses axis-aligned hitboxes (tilt ignored). Returns 'HEAD_ON' or 'SIDE'.
 */
export function classifyHit(heroRect, vehicleRect, heroIsTweening) {
  const ox = Math.max(0, Math.min(heroRect.right, vehicleRect.right) - Math.max(heroRect.left, vehicleRect.left));
  const oy = Math.max(0, Math.min(heroRect.bottom, vehicleRect.bottom) - Math.max(heroRect.top, vehicleRect.top));
  if (ox <= 0 || oy <= 0) return null;

  const narrowerW = Math.min(heroRect.width, vehicleRect.width);
  const horizontalOverlapRatio = ox / Math.max(1, narrowerW);

  // If hero is tweening/lane-changing, treat side contact as SIDE (rule hint)
  if (heroIsTweening) return 'SIDE';

  // HEAD_ON: hero front (top 35% of hero hitbox) overlaps vehicle AND horizontal overlap > 50%
  const heroFrontH = heroRect.height * 0.35;
  const heroFrontBottom = heroRect.top + heroFrontH;
  const frontOverlap = Math.max(0, Math.min(heroFrontBottom, vehicleRect.bottom) - Math.max(heroRect.top, vehicleRect.top));

  if (frontOverlap > 0 && horizontalOverlapRatio > 0.5) {
    // Also ensure the overlap is meaningfully in the front region
    return 'HEAD_ON';
  }

  return 'SIDE';
}

export function getHeroHitbox(hero) {
  // hero is a Phaser Image; use display size
  const w = hero.displayWidth * 0.65;
  const h = hero.displayHeight * 0.7;
  return {
    left: hero.x - w / 2,
    right: hero.x + w / 2,
    top: hero.y - h / 2,
    bottom: hero.y + h / 2,
    width: w,
    height: h
  };
}

export function getVehicleHitbox(v) {
  const w = v.displayWidth * 0.75;
  const h = v.displayHeight * 0.8;
  return {
    left: v.x - w / 2,
    right: v.x + w / 2,
    top: v.y - h / 2,
    bottom: v.y + h / 2,
    width: w,
    height: h
  };
}
