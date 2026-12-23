import * as T from 'three';
import { createRng } from './materials.js';
import { createGrassTuftGeometry, createWildflowerGeometry } from './foliageGeometry.js';
import { createCobbleGeometry } from './rocks.js';
import {
  PATH_CURVES,
  PATH_HALF_WIDTH,
  SWAN_LAKE,
  FOREGROUND_STEPPING_STONES,
  KEEP_OUT_ZONES,
  pondSignedDistance,
  lakeSignedDistance,
  waterSignedDistance,
  pathCorridorSignedDistance,
  isInPalaceCourtyard,
  isOnBridge,
  isOnSwanPier
} from '../../layout.js';

const DENSITY = { low: 0.4, medium: 0.7, high: 1 };
// The islands are one big keep-out zone each, but their shores should still grow grass
const OPEN_KINDS = new Set(['island']);

/**
 * Grass tufts, wildflowers and edging cobbles. Purely decorative and never registered as obstacles:
 * they gather where lawn meets something else (path edges, shorelines, rocks, shrubs) and stay out of
 * paths, water, buildings and activity spots. Three draw calls for the whole garden.
 */
export function buildGroundCover(scene, materials, { heightAt, boulders, shrubs }) {
  const rng = createRng(90210);
  const dummy = new T.Object3D();
  const tint = new T.Color();

  const free = (x, z, pathGap) => {
    if (waterSignedDistance(x, z) < 0.12 || pathCorridorSignedDistance(x, z) < pathGap) return false;
    if (isInPalaceCourtyard(x, z) || isOnBridge(x, z, 0.3, 0.3) || isOnSwanPier(x, z, 0.3, 0.3)) return false;
    if (KEEP_OUT_ZONES.some((k) => !OPEN_KINDS.has(k.kind) && Math.hypot(x - k.x, z - k.z) < k.footprintRadius)) return false;
    if (FOREGROUND_STEPPING_STONES.some((s) => Math.hypot(x - s.x, z - s.z) < Math.max(s.rx, s.rz) + 0.05)) return false;
    return !boulders.some((b) => Math.hypot(x - b.x, z - b.z) < b.sx * 0.8) && !shrubs.some((s) => Math.hypot(x - s.x, z - s.z) < s.sx * 0.75);
  };
  // Slow noise: grass grows in drifts with bare lawn between them
  const drift = (x, z) => Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8 - 0.4) * 0.5 + Math.sin(x * 0.31 - z * 0.43) * 0.5;

  const tufts = [];
  const flowers = [];
  const cobbles = [];
  const grow = (x, z, size, pathGap = 0.06) => {
    if (!free(x, z, pathGap)) return;
    tufts.push([x, z, size * (0.75 + rng() * 0.5)]);
    if (drift(x * 1.7 + 9, z * 1.7) > 0.22 && rng() < 0.34) flowers.push([x + (rng() - 0.5) * 0.3, z + (rng() - 0.5) * 0.3]);
  };

  const p = new T.Vector3();
  const t = new T.Vector3();
  for (const curve of Object.values(PATH_CURVES)) {
    const steps = Math.round(curve.getLength() / 0.12);
    for (let i = 0; i < steps; i++) {
      const u = (i + rng()) / steps;
      curve.getPointAt(Math.min(1, u), p);
      curve.getTangentAt(Math.min(1, u), t);
      for (const side of [-1, 1]) {
        const nx = -t.z * side;
        const nz = t.x * side;
        if (drift(p.x + nx * 2, p.z + nz * 2) + rng() * 0.9 > 0.02) {
          const off = PATH_HALF_WIDTH + 0.08 + Math.pow(rng(), 1.7) * 0.95;
          grow(p.x + nx * off, p.z + nz * off, 0.34);
        }
        if (rng() < 0.15) {
          const off = PATH_HALF_WIDTH - 0.02 + rng() * 0.14;
          const x = p.x + nx * off;
          const z = p.z + nz * off;
          if (free(x, z, -0.08)) cobbles.push([x, z, 0.1 + rng() * 0.11]);
        }
      }
    }
  }

  const shore = (cx, cz, start, sdf, count, reach) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + rng()) / count) * Math.PI * 2;
      let r = start;
      for (let s = 0; s < 40; s++) {
        const d = sdf(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
        if (Math.abs(d) < 0.05) break;
        r = Math.max(0.5, r - d * 0.75);
      }
      r += 0.2 + Math.pow(rng(), 1.5) * reach;
      grow(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.5);
    }
  };
  shore(0, 0, 1, pondSignedDistance, 1000, 1.7);
  shore(SWAN_LAKE.cx, SWAN_LAKE.cz, 8, lakeSignedDistance, 520, 1.6);

  const ring = (o, count, size) => {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = o.sx * (0.95 + rng() * 0.45);
      grow(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r, size);
    }
  };
  boulders.forEach((b) => ring(b, 8, 0.42));
  shrubs.forEach((s) => ring(s, 12, 0.4));

  // Shuffled, so drawing only the first part of the list thins the grass evenly
  for (let i = tufts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [tufts[i], tufts[j]] = [tufts[j], tufts[i]];
  }

  const instanced = (geometry, material, list, place) => {
    const mesh = new T.InstancedMesh(geometry, material, Math.max(1, list.length));
    mesh.count = list.length;
    list.forEach((item, i) => {
      place(item);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint);
    });
    mesh.receiveShadow = true;
    mesh.layers.set(1); // not drawn again in the pond reflection
    scene.add(mesh);
    return mesh;
  };

  const grass = instanced(createGrassTuftGeometry({ rng, blades: 11, base: '#4a7c2c', tip: '#9cc84f' }), materials.grassMat, tufts, ([x, z, s]) => {
    dummy.position.set(x, heightAt(x, z) - 0.02, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.05, s * (0.85 + rng() * 0.35), s * 1.05);
    const v = 0.86 + rng() * 0.24;
    tint.setRGB(v * (0.94 + rng() * 0.14), v, v * 0.92);
  });
  const petalTints = ['#7ea4ec', '#8fb2f2', '#f3ecf4', '#f0a9c4'];
  const wildflowers = instanced(createWildflowerGeometry({ rng }), materials.grassMat, flowers, ([x, z]) => {
    const s = 0.42 + rng() * 0.16;
    dummy.position.set(x, heightAt(x, z) - 0.02, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    // One colour per drift, not a confetti mix
    tint.set(petalTints[Math.floor((Math.sin(x * 0.21 + z * 0.17) * 0.5 + 0.5) * 3.99)]);
  });
  const edging = instanced(createCobbleGeometry(rng), materials.boulderMat, cobbles, ([x, z, s]) => {
    dummy.position.set(x, heightAt(x, z) + s * 0.12, z);
    dummy.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI * 2, (rng() - 0.5) * 0.2);
    dummy.scale.set(s * (1 + rng() * 0.5), s * 0.62, s);
    const v = 0.9 + rng() * 0.2;
    tint.setRGB(v, v, v);
  });

  const setDensity = (level) => {
    grass.count = Math.round(tufts.length * (DENSITY[level] ?? 1));
  };
  return { grass, wildflowers, edging, setDensity };
}
