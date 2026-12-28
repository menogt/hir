import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, V, board, outline, rbox, rod, turned } from './kit.js';
import { createCobbleGeometry } from '../rocks.js';

const BARK = '#8d7a72';
const BARK_LIGHT = '#b8a498';
const RAW_BARK = '#6b4c3d';
const CUT = '#e3bd8c';
const MOSS = new T.Color('#74924a');
const PALE = new T.Color(CUT);
const CHAR = new T.Color('#2b2220');

/** Bark of a log along z: uneven, a little bent, with knots. Its texture coordinates suit the pine's bark. */
function barkGeometry(rng, r, len, { sides = 14, rows = 6, flat = null } = {}) {
  const [a1, a2] = [rng() * TAU, rng() * TAU];
  const shift = [rng(), rng()];
  const turns = Math.max(1, Math.round((TAU * r) / 0.34));
  const knots = Array.from({ length: 2 }, () => [rng() * TAU, (rng() - 0.5) * 0.7]);
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows - 0.5;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU - Math.PI / 2; // the seam lies underneath
      let k = r * (1 + 0.045 * Math.sin((j % sides) * 2.4 + a1 + t * 5) + 0.03 * Math.sin(t * 9 + a2));
      for (const [ka, kt] of knots) k += r * 0.16 * Math.exp(-((Math.sin((a - ka) / 2) * 2) ** 2 + ((t - kt) * (len / r) * 0.8) ** 2) * 9);
      const y = Math.sin(a) * k + 0.05 * r * Math.cos(t * Math.PI);
      position.push(Math.cos(a) * k, flat === null ? y : Math.min(y, flat), t * len);
      uv.push((j / sides) * turns + shift[0], (t * len) / 0.62 + shift[1]);
      if (i < rows && j < sides) {
        const p = i * (sides + 1) + j;
        const q = p + sides + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A log with pale sawn ends that show their rings, along z around the origin. `flat`: height it is planed down to. */
export function log(kit, rng, r, len, { place = {}, flat = null, char = null, moss = 0, rows, sides } = {}) {
  kit.add('bark', barkGeometry(rng, r, len, { flat, rows, sides }), BARK, { ...place, uv: true, top: BARK_LIGHT, paint: (c, k, p, n) => {
    if (moss) c.lerp(MOSS, moss * T.MathUtils.smoothstep(n.y * 0.4 - p.x / r + 0.4 * Math.sin(p.z * 9), 0.5, 1.3));
    if (char) c.lerp(CHAR, char(p));
  } });
  if (flat !== null) {
    const wide = Math.sqrt(r * r - flat * flat) * 2;
    kit.add('wood', rbox(wide * 1.03, 0.022, len * 0.995, 0.008), CUT, { ...place, at: V(...(place.at || [0, 0, 0])).add(V(0, flat, 0)).toArray(), grain: 'z' });
  }
  for (const s of [-1, 1]) {
    // The cut face: the bark's rim with growth rings inside
    const cut = new T.RingGeometry(0.0005, r * 0.985, 14, 6);
    const p = cut.attributes.position;
    if (flat !== null) for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), flat - 0.001));
    if (s < 0) cut.rotateY(Math.PI);
    cut.translate(0, 0, s * (len / 2 - 0.004));
    kit.add('wood', cut, CUT, { ...place, shade: false, paint: (c, k, q) => {
      const d = Math.hypot(q.x, q.y) / r;
      c.multiplyScalar(d > 0.9 ? 0.45 : 0.86 + 0.13 * Math.sin(d * 24 + 1));
      if (char) c.lerp(CHAR, char(q));
    } });
  }
}

/** Quarter of a split log along z: bark outside, pale wood inside. */
function splitLog(kit, r, len, place) {
  const g = board(outline((s) => {
    s.moveTo(0, 0);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI * 0.55, false);
  }), len, 0.006, 6);
  const bark = new T.Color(RAW_BARK);
  kit.add('wood', g, CUT, { ...place, grain: 'z', paint: (c, k, p) => Math.hypot(p.x, p.y) > r * 0.96 && c.copy(bark).multiplyScalar(0.85 + 0.2 * Math.sin(Math.atan2(p.y, p.x) * 14)) });
}

const euler = new T.Euler();
/** Rotation that lays a log's z axis along a direction. */
const along = (dir) => euler.setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.normalize())).toArray();

/** Ring of river stones, blackened on the side of the fire. */
function firePit(rng) {
  const parts = [];
  const add = (a, r, size, y) => {
    const g = createCobbleGeometry(rng).scale(size * (1.05 + rng() * 0.3), size * (0.78 + rng() * 0.25), size).rotateY(-a + (rng() - 0.5) * 0.6);
    const n = g.attributes.normal;
    const p = g.attributes.position;
    const c = g.attributes.color;
    const tone = 0.85 + rng() * 0.35;
    const warm = rng() * 0.1;
    for (let i = 0; i < p.count; i++) {
      const toward = -(n.getX(i) * Math.cos(a) + n.getZ(i) * Math.sin(a));
      const soot = 1 - 0.8 * T.MathUtils.smoothstep(toward + n.getY(i) * 0.25, 0.1, 0.8);
      c.setXYZ(i, c.getX(i) * tone * soot * (1 + warm), c.getY(i) * tone * soot, c.getZ(i) * tone * soot * (1 - warm));
    }
    parts.push(g.translate(Math.cos(a) * r, y, Math.sin(a) * r));
  };
  for (let i = 0; i < 12; i++) add((i / 12) * TAU + (rng() - 0.5) * 0.12, 0.57 + (rng() - 0.5) * 0.04, 0.135 + rng() * 0.04, 0.05);
  for (let i = 0; i < 12; i++) add(((i + 0.5) / 12) * TAU + (rng() - 0.5) * 0.2, 0.7 + rng() * 0.08, 0.05 + rng() * 0.035, 0.015);
  const g = mergeGeometries(parts, false);
  parts.forEach((q) => q.dispose());
  return g;
}

/**
 * The campfire clearing around the fire at the origin. benches: [x, z, height of the ground, angle],
 * wood: [x, height, z] of the pile. Returns the stones, already coloured. The bark needs the pine's bark material.
 */
export function buildCampfire({ kit, rng, benches, wood }) {
  // ---- ash bed and burning logs, charred toward the middle
  kit.add('paint', turned([[0.56, -0.05], [0.5, 0.012], [0.34, 0.03], [0.16, 0.055], [0, 0.06]], 26), '#6d625e', { shade: false, paint: (c, k, p) => c.multiplyScalar(0.62 + 0.5 * Math.abs(Math.sin(p.x * 23 + 1) * Math.sin(p.z * 19)) + 0.35 * Math.max(0, Math.hypot(p.x, p.z) - 0.2)) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3 + (rng() - 0.5) * 0.25;
    const foot = V(Math.cos(a) * 0.37, 0.05, Math.sin(a) * 0.37);
    const tip = V(Math.cos(a + 2.6) * 0.055, 0.6 + rng() * 0.1, Math.sin(a + 2.6) * 0.055);
    log(kit, rng, 0.045 + rng() * 0.014, foot.distanceTo(tip), { sides: 10, rows: 5, place: { at: foot.clone().lerp(tip, 0.5).toArray(), rot: along(tip.clone().sub(foot)) }, char: (p) => T.MathUtils.smoothstep(p.z, -0.2, 0.12) * 0.92 });
  }
  for (const [x, z, a] of [[0.12, -0.16, 0.4], [-0.15, 0.14, 2.1]]) log(kit, rng, 0.05, 0.5, { sides: 10, rows: 5, place: { at: [x, 0.09, z], rot: [0, a, 0] }, char: (p) => 0.92 - Math.abs(p.z) * 1.6 });

  // ---- log benches: the seat side is planed flat, each stands on two notched blocks
  for (const [x, z, y, turn] of benches) {
    kit.inside([x, y, z], turn, () => {
      log(kit, rng, 0.215, 1.24, { flat: 0.17, moss: 0.75, rows: 10, sides: 20, place: { at: [0, 0.219, 0] } });
      for (const s of [-1, 1]) kit.add('wood', board(outline((o) => {
        o.moveTo(-0.24, -0.04);
        o.lineTo(0.24, -0.04);
        o.lineTo(0.2, 0.13);
        o.lineTo(0.15, 0.13);
        o.quadraticCurveTo(0, -0.03, -0.15, 0.13);
        o.lineTo(-0.2, 0.13);
      }), 0.13, 0.014, 6), '#6b4a3c', { at: [0, 0, s * 0.4] });
      // Stub of a branch
      kit.inside([0.19, 0.17, 0.27], [0, Math.PI / 2 - 0.5, 0], () => log(kit, rng, 0.05, 0.15, { sides: 10, rows: 3 }));
    });
  }

  // ---- firewood between two stakes
  kit.inside(wood, 0.35, () => {
    const lay = { rot: [0, Math.PI / 2, 0] };
    for (const [x, y, r, split] of [[-0.17, 0.085, 0.082], [0.0, 0.08, 0.078], [0.165, 0.085, 0.082], [-0.085, 0.225, 0.08], [0.085, 0.215, 0.15, 0.5], [0.0, 0.34, 0.14, 2.4]]) {
      const len = 0.68 + rng() * 0.08;
      const at = [(rng() - 0.5) * 0.04, y, -x];
      if (split) kit.inside([at[0], y - 0.03, -x], [0, Math.PI / 2, 0], () => splitLog(kit, r, len, { rot: [0, 0, split] }));
      else log(kit, rng, r, len, { sides: 13, rows: 6, place: { ...lay, at } });
    }
    for (const x of [-0.24, 0.24]) for (const s of [-1, 1]) kit.add('wood', turned([[0.022, -0.1], [0.024, 0.42], [0.012, 0.47], [0, 0.48]], 7, { sharp: true }), '#8c6750', { at: [x, 0, s * 0.275], rot: [s * 0.06, 0, 0], grain: 'y' });
  });

  // ---- chopping stump with its axe
  kit.inside([wood[0] - 0.62, wood[1], wood[2] + 0.18], 0, () => {
    kit.inside([0, 0.14, 0], [-Math.PI / 2, 0, 0], () => log(kit, rng, 0.21, 0.34, { sides: 18, rows: 5 }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.4;
      kit.add('wood', rod([[Math.cos(a) * 0.15, 0.13, Math.sin(a) * 0.15], [Math.cos(a) * 0.25, 0.035, Math.sin(a) * 0.25], [Math.cos(a) * 0.34, -0.04, Math.sin(a) * 0.34]], (t) => 0.055 - 0.035 * t, { sides: 7 }), RAW_BARK, { top: '#8a6650' });
    }
    kit.inside([0.03, 0.36, 0], [0, 0.5, 0.5], () => {
      kit.add('wood', rod([[0, 0.02, 0], [0.008, 0.14, 0], [-0.002, 0.28, 0], [0.018, 0.42, 0]], (t) => 0.014 + 0.004 * Math.sin(t * 6), { sides: 8, segs: 14 }), '#c9966a', { grain: 'y' });
      kit.add('shine', board(outline((o) => {
        o.moveTo(0.035, 0.035);
        o.lineTo(-0.03, 0.03);
        o.quadraticCurveTo(-0.09, 0.05, -0.12, 0.075);
        o.quadraticCurveTo(-0.15, 0.0, -0.12, -0.075);
        o.quadraticCurveTo(-0.08, -0.03, -0.03, -0.03);
        o.lineTo(0.035, -0.035);
      }), 0.036, 0.008, 5), '#8f9cad', { at: [0, 0.03, 0], paint: (c, k, p) => p.x < -0.1 && c.set('#e4ebf2') });
    });
    for (const [x, z, a] of [[0.3, 0.16, 0.4], [0.24, 0.27, 1.6], [-0.1, 0.31, 2.3]]) kit.add('wood', rbox(0.09, 0.014, 0.03, 0.005), CUT, { at: [x, 0.012, z], rot: [0, a, 0.1] });
  });
  return firePit(rng);
}

/** Log somebody carries: along y, the way moonIsland.js turns it. */
export function buildCarriedLog({ kit, rng }) {
  log(kit, rng, 0.075, 0.6, { sides: 13, rows: 6, place: { rot: [Math.PI / 2, 0, 0] } });
}

/** Lumps of charcoal with glowing cracks, one mesh. Brightness is set through emissiveIntensity. */
export function createCoals(rng) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  c.fillStyle = '#1c0803';
  c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 20; i++) {
    let [x, y, a] = [rng() * 128, rng() * 128, rng() * TAU];
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      a += (rng() - 0.5) * 1.7;
      x += Math.cos(a) * 11;
      y += Math.sin(a) * 11;
      c.lineTo(x, y);
    }
    c.strokeStyle = 'rgba(214,52,8,0.5)';
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#ff9a3c';
    c.lineWidth = 1.1;
    c.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const parts = Array.from({ length: 19 }, (_, i) => {
    const [a, r] = [i * 2.4, 0.05 + 0.33 * Math.sqrt(i / 19)];
    const size = 0.045 + rng() * 0.035;
    return createCobbleGeometry(rng).scale(size * 1.2, size * 0.8, size).rotateY(rng() * TAU).translate(Math.cos(a) * r, 0.01 - r * 0.06, Math.sin(a) * r);
  });
  const geometry = mergeGeometries(parts, false);
  geometry.deleteAttribute('color');
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.55, uv.getY(i) * 0.55);
  parts.forEach((g) => g.dispose());
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ color: '#3b302d', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.6, roughness: 0.95 }));
}
