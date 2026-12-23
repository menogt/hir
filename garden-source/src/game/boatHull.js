// ============================================================================
// SWAN BOAT HULL — where the boat fits on the lake, and how it slides off a shore.
// The hull is checked at its centre, bow, stern and both sides.
// ============================================================================
import { isSwanBoatWaterValid } from '../../layout.js';

const BOW = 1.45;
const SIDE = 0.72;
const NUDGE_SPEED = 1.8; // m/s the shore pushes the hull back into open water

const samples = (yaw) => {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return [
    [s * BOW, c * BOW],
    [-s * BOW, -c * BOW],
    [c * SIDE, -s * SIDE],
    [-c * SIDE, s * SIDE]
  ];
};

export function isHullWaterValid(x, z, yaw) {
  return isSwanBoatWaterValid(x, z) && samples(yaw).every(([dx, dz]) => isSwanBoatWaterValid(x + dx, z + dz));
}

/** Nearest spot where the hull fits with this heading, or null within `maxR` metres. */
function nearestFit(x, z, yaw, maxR = 8) {
  for (let r = 0.25; r <= maxR; r += 0.25) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const nx = x + Math.cos(a) * r;
      const nz = z + Math.sin(a) * r;
      if (isHullWaterValid(nx, nz, yaw)) return { x: nx, z: nz };
    }
  }
  return null;
}

/**
 * Turning beside a shore swings the bow or stern over land. Every move from such a pose would be
 * refused, so the shore gently pushes the hull back out. Changes pose.x / pose.z in place.
 */
export function slideOffShore(pose, dt) {
  if (isHullWaterValid(pose.x, pose.z, pose.yaw)) return false;
  let px = 0;
  let pz = 0;
  for (const [dx, dz] of samples(pose.yaw)) {
    if (isSwanBoatWaterValid(pose.x + dx, pose.z + dz)) continue;
    px -= dx;
    pz -= dz;
  }
  const step = NUDGE_SPEED * dt;
  let len = Math.hypot(px, pz);
  if (len > 0.1) {
    const nx = pose.x + (px / len) * step;
    const nz = pose.z + (pz / len) * step;
    if (isSwanBoatWaterValid(nx, nz)) {
      pose.x = nx;
      pose.z = nz;
      return true;
    }
  }
  // land on both ends, or the centre itself is out of the water: head for the nearest open spot
  const fit = nearestFit(pose.x, pose.z, pose.yaw);
  if (!fit) return false;
  px = fit.x - pose.x;
  pz = fit.z - pose.z;
  len = Math.hypot(px, pz);
  const k = Math.min(1, step / Math.max(len, 1e-6));
  pose.x += px * k;
  pose.z += pz * k;
  return true;
}
