import * as T from 'three';
import { createRng } from './materials.js';
import { getTerrainHeight } from './terrain.js';
import { buildProp } from './props/index.js';

/** One of the small places along the paths (places.js, SPOTS). The models live in props/. */
export function buildSpot(scene, lib, spot) {
  const { x, z } = spot.location;
  const y = getTerrainHeight(x, z);
  const g = new T.Group();
  g.position.set(x, y, z);
  scene.add(g);

  const virtualLights = [];
  const fairyLights = [];
  const turned = new T.Vector3();
  const lamps = [];
  const light = (lx, ly, lz, color, intensity, distance, decay = 1.8) => {
    const vl = { x: lx, y: ly, z: lz, color, intensity, baseIntensity: intensity, distance, decay };
    lamps.push(vl);
    virtualLights.push(vl);
    return vl;
  };
  const { glowAt, solid, ...animated } = buildProp(spot.model, { g, lib, rng: createRng(spot.seed * 137 + 31), light });
  // Lamps were given relative to the prop; the light pool works in world space
  const toWorld = (p) => g.localToWorld(turned.set(...p));
  lamps.forEach((vl) => {
    const p = toWorld([vl.x, vl.y, vl.z]);
    Object.assign(vl, { x: p.x, y: p.y, z: p.z });
  });
  if (glowAt) {
    const p = toWorld(glowAt);
    fairyLights.push({ x: p.x, y: p.y, z: p.z, size: 1.05, phase: 2.3 });
  }
  const colliders = solid.map(([lx, lz, r]) => {
    const p = toWorld([lx, 0, lz]);
    return { x: p.x, z: p.z, r };
  });
  return { group: g, animated, virtualLights, fairyLights, colliders };
}
