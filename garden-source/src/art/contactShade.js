import * as T from 'three';
import { BRIDGE_CONFIG, HERO_SITES } from '../../layout.js';

const OUT = [-0.3, 0, 0.14, 0.4, 0.85];
const DARK = [0.72, 0.7, 0.48, 0.2, 0];

/** Soft shade where stone meets the ground: one mesh for the tea house, pavilion, bridge ends and lanterns. */
export function buildContactShade(scene, heightAt, lanternSites) {
  const position = [];
  const color = [];
  const index = [];
  const shadeTint = new T.Color('#0b0f0a');

  const ring = ({ x, z, rotY = 0, halfX, halfZ, corner, reach = 1, taper = 0, wall = 0, round = false, strength = 1 }) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    // Outline of a rounded rectangle: [x, z, outward x, outward z]
    const outline = [];
    const arcs = 6;
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => {
      for (let i = 0; i <= arcs; i++) {
        const a = (q + i / arcs) * Math.PI * 0.5;
        const [nx, nz] = [Math.cos(a), Math.sin(a)];
        outline.push([sx * (halfX - corner) + nx * corner, sz * (halfZ - corner) + nz * corner, nx, nz]);
      }
    });
    // Long straight sides need extra points to follow the ground
    const path = [];
    outline.forEach((o, i) => {
      const next = outline[(i + 1) % outline.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(next[0] - o[0], next[1] - o[1]) / 0.6));
      for (let s = 0; s < steps; s++) path.push(o.map((v, k) => v + ((next[k] - v) * s) / steps));
    });
    const strip = (rows) => {
      const base = position.length / 3;
      path.forEach(([px, pz, nx, nz]) => {
        for (const [off, up, alpha] of rows) {
          const lx = px + nx * off;
          const lz = pz + nz * off;
          const wx = x + lx * cos + lz * sin;
          const wz = z - lx * sin + lz * cos;
          position.push(wx, heightAt(wx, wz) + 0.05 + up, wz);
          color.push(shadeTint.r, shadeTint.g, shadeTint.b, alpha);
        }
      });
      const n = rows.length;
      for (let i = 0; i < path.length; i++) {
        const a = base + i * n;
        const b = base + ((i + 1) % path.length) * n;
        for (let k = 0; k < n - 1; k++) index.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
      }
    };
    strip(OUT.map((o, k) => [o < 0 && round ? -corner * 0.9 : o < 0 ? o : o * reach, 0, DARK[k] * strength]));
    if (wall) strip([[0.02, -0.05, 0.4], [0.02 - taper * 0.4, wall * 0.4, 0.18], [0.02 - taper, wall, 0]]);
  };

  const tea = HERO_SITES.teaHouse;
  const jeongja = HERO_SITES.jeongja;
  // Plinth footprints at ground level (see architecture.js)
  ring({ ...tea, halfX: 3.69, halfZ: 3.04, corner: 0.05, taper: 0.125, wall: 0.3 });
  ring({ ...jeongja, halfX: 2.14, halfZ: 2.14, corner: 0.05, reach: 0.9, taper: 0.12, wall: 0.2 });
  for (const s of [-1, 1]) {
    ring({ x: s * BRIDGE_CONFIG.spanHalfX, z: BRIDGE_CONFIG.z, halfX: 0.44, halfZ: BRIDGE_CONFIG.deckHalfWidth + 0.17, corner: 0.05, reach: 0.6, round: true, strength: 0.4 });
  }
  lanternSites.forEach((l) => ring({ x: l.x, z: l.z, halfX: 0.42 * l.scale, halfZ: 0.42 * l.scale, corner: 0.42 * l.scale, reach: 0.55, round: true }));

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 4));
  g.setIndex(index);
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  );
  mesh.layers.set(1); // not drawn again in the pond reflection
  scene.add(mesh);
  return mesh;
}
