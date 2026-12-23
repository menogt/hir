import * as T from 'three';
import {
  BRIDGE_CONFIG,
  FOREGROUND_STEPPING_STONES,
  HERO_SITES,
  KEEP_OUT_ZONES,
  PALACE_LAYOUT,
  PATH_CURVES,
  PATH_HALF_WIDTH,
  SWAN_LAKE,
  WINTER_FIRS,
  XMAS_TREE,
  getBridgeDeckHeight,
  getGroundHeight,
  getRopeFenceRuns,
  isInPalaceCourtyard,
  pathCorridorSignedDistance,
  pondSignedDistance,
  waterSignedDistance
} from '../../layout.js';
import { createRng, moodUniforms } from './materials.js';

/**
 * Christmas in the garden and the palace. Everything here shows only in the Winter mood.
 *
 * Garlands, wreaths, bows, firs, lanterns, presents, icicles and snow banks are modelled straight into
 * one vertex-coloured mesh per area, and every bulb into one Points per area: four draw calls in all,
 * and the area that is out of view costs none. Vertex alpha below 1 makes a part glow by itself.
 */
const C = Object.fromEntries(
  Object.entries({
    firDeep: '#21483a', fir: '#3c7255', firTip: '#74a374', snow: '#e6ecf4', snowShade: '#b9c6de',
    berry: '#a8352d', ribbon: '#b0332b', ribbonDeep: '#74201b', champagne: '#e3b254', pearl: '#efe5d5', cone: '#5a3c2b',
    sage: '#7d9a78', slate: '#5d7796', timber: '#4b3834', lantern: '#c8402b', ice: '#c4dcf0'
  }).map(([k, v]) => [k, new T.Color(v)])
);
// Bulbs: mostly warm candle light, with muted berry, sage and ice accents
const WARM = ['#ffd08a', '#ffdba6', '#ffc978'];
const UP = new T.Vector3(0, 1, 0);

/** Collects triangles and bulbs for one area. */
class Sculpture {
  constructor(seed) {
    this.rng = createRng(seed);
    this.position = [];
    this.normal = [];
    this.color = [];
    this.bulbs = [];
  }

  vertex(p, n, c, glow = 0) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.color.push(c.r, c.g, c.b, 1 - glow);
  }

  tri(a, b, c, n, ca, cb, cc) {
    this.vertex(a, n, ca);
    this.vertex(b, n, cb);
    this.vertex(c, n, cc);
  }

  /** A ready-made shape in one colour; `snowy` whitens whatever faces up. */
  shape(geometry, matrix, color, { glow = 0, snowy = 0 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const nm = new T.Matrix3().getNormalMatrix(matrix);
    const p = new T.Vector3();
    const n = new T.Vector3();
    const c = new T.Color();
    for (let i = 0; i < g.attributes.position.count; i++) {
      p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize();
      this.vertex(p, n, c.copy(color).lerp(C.snow, snowy * T.MathUtils.smoothstep(n.y, 0.4, 0.8)), glow);
    }
  }

  bulb(p, palette, size = 1) {
    this.bulbs.push([p.x, p.y, p.z, palette[Math.floor(this.rng() * palette.length)], size * (0.85 + this.rng() * 0.3)]);
  }

  build(scene, material, bulbMaterial, name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 4));
    const mesh = new T.Mesh(g, material);
    mesh.name = `${name}Decor`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const b = new T.BufferGeometry();
    const tint = new T.Color();
    b.setAttribute('position', new T.Float32BufferAttribute(this.bulbs.flatMap((v) => v.slice(0, 3)), 3));
    b.setAttribute('aTint', new T.Float32BufferAttribute(this.bulbs.flatMap((v) => tint.set(v[3]).toArray()), 3));
    b.setAttribute('aBulb', new T.Float32BufferAttribute(this.bulbs.flatMap((v) => [v[4], this.rng() * 6.28]), 2));
    const lights = new T.Points(b, bulbMaterial);
    lights.name = `${name}Lights`;
    scene.add(mesh, lights);
    return [mesh, lights];
  }
}

const at = (x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(UP, yaw), new T.Vector3(sx, sy, sz));

const BOX = new T.BoxGeometry(1, 1, 1);
const BERRY = new T.OctahedronGeometry(1, 0);
const BAUBLE = new T.IcosahedronGeometry(1, 1);
const ICICLE = new T.ConeGeometry(1, 1, 5, 1, true).rotateX(Math.PI).translate(0, -0.5, 0);
const LOOP = new T.TorusGeometry(1, 0.36, 5, 10);
const RING = new T.TorusGeometry(1, 0.12, 5, 20).rotateX(Math.PI / 2);
const BELL = new T.LatheGeometry([[0.08, 1], [0.34, 0.92], [0.46, 0.6], [0.56, 0.24], [0.8, 0], [0.7, 0.02], [0, 0.3]].map(([x, y]) => new T.Vector2(x, y - 1)), 10);

/** Evenly spaced points (with direction) along a polyline. */
function walk(points, step) {
  const out = [];
  let carry = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const len = a.distanceTo(b);
    if (len < 1e-5) continue;
    const dir = b.clone().sub(a).divideScalar(len);
    for (let d = carry; d < len; d += step) out.push({ p: a.clone().addScaledVector(dir, d), dir });
    carry = (carry - len) % step;
    if (carry < 0) carry += step;
  }
  return out;
}

/** Hanging curve between two points. */
function swagPoints(a, b, sag, n = 12) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const p = a.clone().lerp(b, u);
    p.y -= sag * 4 * u * (1 - u);
    return p;
  });
}

/** Pine rope: a ring of needle sprays every few centimetres, snow on the upper ones. */
function garland(s, points, r, { bulbs = 0.32, palette = WARM, berries = 0.7, bulbSize = 1 } = {}) {
  const side = new T.Vector3();
  const up = new T.Vector3();
  const out = new T.Vector3();
  const [a, b, tip, n] = [0, 1, 2, 3].map(() => new T.Vector3());
  const cBase = new T.Color();
  const cTip = new T.Color();
  walk(points, r * 0.55).forEach(({ p, dir }, i) => {
    side.crossVectors(dir, Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : UP).normalize();
    up.crossVectors(side, dir);
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + i * 0.9;
      out.copy(side).multiplyScalar(Math.cos(ang)).addScaledVector(up, Math.sin(ang));
      const len = r * (0.95 + s.rng() * 0.4);
      a.copy(p).addScaledVector(dir, -r * 0.34).addScaledVector(out, r * 0.12);
      b.copy(p).addScaledVector(dir, r * 0.34).addScaledVector(out, r * 0.12);
      tip.copy(p).addScaledVector(out, len).addScaledVector(dir, r * (s.rng() - 0.5) * 1.1);
      n.copy(out).addScaledVector(UP, 0.35).normalize();
      cBase.lerpColors(C.firDeep, C.fir, s.rng() * 0.8);
      cTip.lerpColors(C.fir, C.firTip, s.rng()).lerp(C.snow, T.MathUtils.smoothstep(out.y, 0.15, 0.8) * (0.55 + s.rng() * 0.4));
      s.tri(a, b, tip, n, cBase, cBase, cTip);
    }
  });
  if (berries) {
    walk(points, berries).forEach(({ p }, i) => {
      const near = (k) => p.clone().add(new T.Vector3(s.rng() - 0.5, s.rng() - 0.45, s.rng() - 0.5).multiplyScalar(r * k));
      if (i % 3 === 1) {
        const q = near(1.8);
        s.shape(BAUBLE, at(q.x, q.y, q.z, 0, r * 0.4), C.champagne, { glow: 0.12 });
      } else if (i % 3 === 2 && r > 0.12) {
        const q = near(1.8);
        s.shape(BERRY, at(q.x, q.y, q.z, s.rng() * 6, r * 0.34, r * 0.55, r * 0.34), C.cone, { snowy: 0.7 });
      } else {
        for (let k = 0; k < 3; k++) {
          const q = near(1.7);
          s.shape(BERRY, at(q.x, q.y, q.z, s.rng() * 6, r * 0.22), C.berry);
        }
      }
    });
  }
  if (bulbs) {
    walk(points, bulbs).forEach(({ p }) => {
      const q = p.clone().add(new T.Vector3(s.rng() - 0.5, s.rng() - 0.6, s.rng() - 0.5).multiplyScalar(r * 1.9));
      s.bulb(q, palette, bulbSize);
    });
  }
}

/** Ribbon bow facing `yaw` (0 = +z). */
function bow(s, p, yaw, size, color = C.ribbon) {
  const base = at(p.x, p.y, p.z, yaw, size);
  const part = (x, y, z, turn, sx, sy, sz) =>
    base.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), turn), new T.Vector3(sx, sy, sz)));
  for (const d of [-1, 1]) {
    s.shape(LOOP, part(d * 0.34, 0.1, 0.05, d * 0.35, 0.27, 0.17, 0.2), color, { snowy: 0.35 });
    s.shape(BOX, part(d * 0.15, -0.36, 0.03, d * 0.3, 0.15, 0.62, 0.05), C.ribbonDeep.clone().lerp(color, 0.5));
  }
  s.shape(BAUBLE, part(0, 0.06, 0.1, 0, 0.14, 0.13, 0.12), C.champagne);
}

/** A pair of golden bells hanging from `p`. */
function bells(s, p, yaw, size) {
  const base = at(p.x, p.y, p.z, yaw, size);
  for (const d of [-1, 1]) {
    const m = new T.Matrix4().compose(new T.Vector3(d * 0.3, 0, 0.12), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), d * 0.32), new T.Vector3(0.44, 0.62, 0.44));
    s.shape(BELL, base.clone().multiply(m), C.champagne, { glow: 0.15 });
    m.compose(new T.Vector3(d * 0.5, -0.6, 0.12), new T.Quaternion(), new T.Vector3(0.09, 0.09, 0.09));
    s.shape(BAUBLE, base.clone().multiply(m), C.cone);
  }
}

function wreath(s, p, yaw, radius, opts = {}) {
  const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const ring = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return p.clone().addScaledVector(right, Math.cos(a) * radius).addScaledVector(UP, Math.sin(a) * radius);
  });
  garland(s, ring, radius * 0.3, { bulbs: radius * 0.55, berries: radius * 0.75, ...opts });
  const front = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const top = p.clone().addScaledVector(UP, radius).addScaledVector(front, radius * 0.34);
  bow(s, top, yaw, radius * 0.95);
  if (opts.bells) bells(s, top.addScaledVector(UP, -radius * 0.22).addScaledVector(front, radius * 0.1), yaw, radius * 0.75);
}

/** Round red silk lantern with golden caps and a tassel, lit from inside. */
const LANTERN = new T.LatheGeometry([[0.09, -0.24], [0.2, -0.17], [0.255, 0], [0.2, 0.17], [0.09, 0.24]].map(([x, y]) => new T.Vector2(x, y)), 12);
function silkLantern(s, p, size = 1) {
  s.shape(LANTERN, at(p.x, p.y, p.z, 0, size), C.lantern, { glow: 0.42 });
  const cap = (y, r, h) => s.shape(new T.CylinderGeometry(r, r, h, 10), at(p.x, p.y + y * size, p.z, 0, size), C.champagne, { glow: 0.1 });
  cap(0.255, 0.1, 0.05);
  cap(-0.255, 0.1, 0.05);
  cap(-0.4, 0.018, 0.26);
  cap(0.5, 0.008, 0.5);
}

/** Five-pointed star, slightly domed on both faces. */
function star(s, x, y, z, r) {
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const d = i % 2 ? r * 0.42 : r;
    return new T.Vector3(x + Math.cos(a) * d, y + Math.sin(a) * d, z);
  });
  for (const side of [-1, 1]) {
    const mid = new T.Vector3(x, y, z + side * r * 0.3);
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % 10];
      const n = new T.Vector3().crossVectors(b.clone().sub(a), mid.clone().sub(a)).normalize();
      if (n.z * side < 0) n.negate();
      s.tri(a, b, mid, n, C.champagne, C.champagne, C.pearl);
      for (let k = s.color.length - 1; k > s.color.length - 13; k -= 4) s.color[k] = 0.25;
    });
  }
}

/**
 * Snowy fir: tiers of drooping, serrated boughs; `snow` is the share of boughs that carry a pad of snow.
 * `lit` adds a spiral of lights, a ribbon, baubles and the star; without it the tree simply stands in the snow.
 */
const firReach = (h, u) => h * (0.33 * Math.pow(1 - u, 0.9) + 0.016);
function fir(s, x, y, z, h, { lit = true, snow = lit ? 0.5 : 0.85 } = {}) {
  s.shape(new T.CylinderGeometry(h * 0.02, h * 0.04, h * 0.5, 7), at(x, y + h * 0.22, z), C.timber);
  const tiers = Math.round(7 + h * 1.35);
  const reach = (u) => firReach(h, u);
  const TEETH = 4;
  const n = new T.Vector3();
  const cIn = new T.Color();
  const cOut = new T.Color();
  const cSnow = new T.Color();
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1);
    const y0 = y + h * (0.13 + 0.83 * u);
    const boughs = Math.max(5, Math.round(12 - u * 6));
    for (let k = 0; k < boughs; k++) {
      const a = ((k + s.rng() * 0.5) / boughs) * Math.PI * 2 + t * 0.7;
      const len = reach(u) * (0.84 + s.rng() * 0.3);
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const wide = len * 0.36 + h * 0.008;
      const droop = len * (0.34 + s.rng() * 0.12);
      // A point of the bough: v along it, w across it (-1..1), up above it
      const on = (v, w, up = 0) =>
        new T.Vector3(x + dx * len * v - dz * wide * w, y0 + h * 0.035 - droop * v * v - Math.abs(w) * wide * 0.42 + up, z + dz * len * v + dx * wide * w);
      cIn.copy(C.firDeep);
      cOut.lerpColors(C.fir, C.firTip, 0.15 + s.rng() * 0.6);
      for (const side of [-1, 1]) {
        n.set(dx * 0.55 - dz * 0.45 * side, 0.8, dz * 0.55 + dx * 0.45 * side).normalize();
        for (let j = 0; j < TEETH; j++) {
          const v0 = j / (TEETH + 0.6);
          const v1 = (j + 1) / (TEETH + 0.6);
          const w = (0.5 + 0.5 * Math.sin(Math.PI * (0.12 + 0.72 * v1))) * (1 - v1 * 0.35) * side;
          s.tri(on(v0, 0), on(v1 + 0.13, w), on(v1, 0), n, cIn, cOut, cIn);
        }
        s.tri(on(0.8, 0), on(0.86, 0.3 * side), on(1.04, 0), n, cIn, cOut, cOut);
      }
      if (s.rng() < snow) {
        // Snow lies as a soft lobed pad along the middle of the bough
        const lift = h * 0.007 + len * 0.045;
        const [from, to] = [0.22 + s.rng() * 0.14, 0.82 + s.rng() * 0.14];
        const at4 = (q) => from + (to - from) * q;
        const ridge = [0, 0.34, 0.7, 1].map((q) => on(at4(q), 0, q % 1 ? lift : lift * 0.35));
        cSnow.lerpColors(C.snowShade, C.snow, 0.55 + s.rng() * 0.45);
        for (const side of [-1, 1]) {
          const rim = [0.12, 0.42, 0.78].map((q, i) => on(at4(q), side * [0.34, 0.5, 0.36][i] * (0.8 + s.rng() * 0.5), lift * 0.4));
          n.set(dx * 0.3 - dz * 0.35 * side, 0.9, dz * 0.3 + dx * 0.35 * side).normalize();
          s.tri(ridge[0], rim[0], ridge[1], n, C.snowShade, C.snowShade, cSnow);
          s.tri(ridge[1], rim[0], rim[1], n, cSnow, C.snowShade, C.snowShade);
          s.tri(ridge[1], rim[1], ridge[2], n, cSnow, C.snowShade, cSnow);
          s.tri(ridge[2], rim[1], rim[2], n, cSnow, C.snowShade, C.snowShade);
          s.tri(ridge[2], rim[2], ridge[3], n, cSnow, C.snowShade, C.snowShade);
        }
      }
      if (lit && u < 0.92 && s.rng() < 0.5) {
        const r = 0.035 + h * 0.011;
        s.shape(BAUBLE, at(x + dx * len * 0.98, y0 + h * 0.03 - droop * 0.96 - r * 1.2, z + dz * len * 0.98, 0, r), s.rng() < 0.5 ? C.berry : C.champagne, { glow: 0.08 });
      }
    }
  }
  if (!lit) return;
  const turns = 3 + Math.round(h * 0.45);
  const spiral = (offset, out) =>
    Array.from({ length: turns * 22 + 1 }, (_, i) => {
      const u = (i / (turns * 22)) * 0.93;
      const a = (i / 22) * Math.PI * 2 + offset;
      const r = reach(u) * out;
      return new T.Vector3(x + Math.cos(a) * r, y + h * (0.14 + 0.83 * u) - r * 0.3, z + Math.sin(a) * r);
    });
  walk(spiral(0, 1.0), 0.09 + h * 0.012).forEach(({ p }) => s.bulb(p, WARM, 0.8 + h * 0.09));
  const band = spiral(Math.PI, 0.95);
  const [half, n2] = [new T.Vector3(0, 0.022 + h * 0.006, 0), new T.Vector3()];
  for (let i = 0; i < band.length - 1; i++) {
    const [a, b] = [band[i], band[i + 1]];
    n2.set(a.x - x, h * 0.12, a.z - z).normalize();
    const [a0, a1, b0, b1] = [a.clone().sub(half), a.clone().add(half), b.clone().sub(half), b.clone().add(half)];
    s.tri(a0, b0, b1, n2, C.ribbonDeep, C.ribbonDeep, C.ribbon);
    s.tri(a0, b1, a1, n2, C.ribbonDeep, C.ribbon, C.ribbon);
  }
  star(s, x, y + h * 1.03, z, 0.09 + h * 0.045);
}

function present(s, x, y, z, size, turn, wrap, ribbon) {
  const h = size * (0.7 + s.rng() * 0.4);
  const put = (w, hh, d, oy, c, snowy = 0) => s.shape(BOX, at(x, y + oy, z, turn, w, hh, d), c, { snowy });
  put(size, h, size, h / 2, wrap, 0.8);
  put(size * 1.02, h * 1.01, size * 0.16, h / 2, ribbon);
  put(size * 0.16, h * 1.01, size * 1.02, h / 2, ribbon);
  bow(s, new T.Vector3(x, y + h + size * 0.1, z), turn, size * 0.55, ribbon);
}

function presentPile(s, x, y, z, turn = 0) {
  const wraps = [[C.ribbon, C.champagne], [C.pearl, C.ribbon], [C.fir, C.champagne], [C.ribbon, C.pearl]];
  [[0, 0, 0.46], [0.46, 0.12, 0.34], [-0.4, 0.2, 0.3], [0.14, 0.42, 0.26]].forEach(([ox, oz, size], i) => {
    const c = Math.cos(turn);
    const d = Math.sin(turn);
    present(s, x + ox * c + oz * d, y, z - ox * d + oz * c, size, turn + (s.rng() - 0.5) * 0.7, ...wraps[i]);
  });
}

function candyCane(s, x, y, z, yaw, h = 1.1) {
  const r = h * 0.17;
  const line = [];
  for (let i = 0; i <= 10; i++) line.push(new T.Vector3(0, (i / 10) * (h - r), 0));
  for (let i = 1; i <= 8; i++) line.push(new T.Vector3(r - Math.cos((i / 8) * Math.PI * 0.95) * r, h - r + Math.sin((i / 8) * Math.PI * 0.95) * r, 0));
  const m = new T.Matrix4();
  const place = at(x, y, z, yaw);
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    m.compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), new T.Vector3(1, a.distanceTo(b) * 1.12, 1));
    s.shape(new T.CylinderGeometry(h * 0.045, h * 0.045, 1, 7), m.premultiply(place), i % 2 ? C.pearl : C.ribbon, { snowy: 0.4 });
  }
  const front = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  bow(s, new T.Vector3(x, y + h * 0.62, z).addScaledVector(front, h * 0.06), yaw, h * 0.28, C.sage);
}

// ---------------------------------------------------------------- roofs
/** Points along the four eaves of a roof (`eave` is recorded by the roof builders). */
function eaveLines({ matrix, eave }, drop, out) {
  const { halfW, halfD, y, lift, pow, flare = 0 } = eave;
  const lines = [];
  for (const [axis, sign] of [['z', 1], ['x', 1], ['z', -1], ['x', -1]]) {
    const half = axis === 'z' ? halfW : halfD;
    const n = Math.max(8, Math.round(half * 4));
    lines.push(
      Array.from({ length: n + 1 }, (_, i) => {
        const e = (i / n) * 2 - 1;
        const push = flare * Math.pow(Math.abs(e), 4);
        const along = e * half + Math.sign(e) * push;
        const across = sign * ((axis === 'z' ? halfD : halfW) + push + out);
        const h = y + lift * Math.pow(Math.abs(e), pow) - drop;
        return (axis === 'z' ? new T.Vector3(along, h, across) : new T.Vector3(across, h, along)).applyMatrix4(matrix);
      })
    );
  }
  return lines;
}

/** Bulbs along `line`, hanging in shallow loops. */
function lightString(s, line, { spacing, size, span, sag }) {
  const total = line.slice(1).reduce((sum, p, i) => sum + p.distanceTo(line[i]), 0);
  const loop = total / Math.max(1, Math.round(total / span));
  walk(line, spacing).forEach(({ p }, i) => {
    const u = ((i * spacing) / loop) % 1;
    s.bulb(p.setY(p.y - sag * 4 * u * (1 - u)), WARM, size);
  });
}

/** Icicles in clusters along `line`. */
function icicles(s, line, size) {
  const phase = s.rng() * 6;
  walk(line, 0.13).forEach(({ p }, i) => {
    const cluster = Math.sin(i * 0.21 + phase) + Math.sin(i * 0.083 + phase * 2);
    if (cluster < 0.35 || s.rng() < 0.2) return;
    const len = size * (0.35 + Math.pow(s.rng(), 1.6) * 1.1) * Math.min(1, cluster);
    s.shape(ICICLE, at(p.x, p.y, p.z, 0, 0.016 + len * 0.055, len, 0.016 + len * 0.055), C.ice, { glow: 0.14 });
  });
}

function dressRoof(s, roof, { ice = 0, ...string }) {
  for (const line of eaveLines(roof, 0.1, 0.02)) lightString(s, line, string);
  if (ice) for (const line of eaveLines(roof, 0.03, -0.03)) icicles(s, line, ice);
}

// ---------------------------------------------------------------- ground
/** Low banks of cleared snow along both sides of every path. */
function snowBanks(s, heightAt) {
  const profile = [[-0.12, 0], [0.12, 0.72], [0.42, 1], [0.8, 0.5], [1.15, 0]]; // offset from the path edge, height
  const skip = new Set(['architecture', 'bridge', 'pier', 'balloon', 'festival', 'discovery']);
  const open = (x, z) =>
    pathCorridorSignedDistance(x, z) > 0.1 &&
    waterSignedDistance(x, z) > 0.9 &&
    !isInPalaceCourtyard(x, z) &&
    !KEEP_OUT_ZONES.some((k) => Math.hypot(x - k.x, z - k.z) < (skip.has(k.kind) ? k.footprintRadius : 1.7)) &&
    !FOREGROUND_STEPPING_STONES.some((o) => Math.hypot(x - o.x, z - o.z) < 1.1);
  const p = new T.Vector3();
  const t = new T.Vector3();
  const [ab, ac, n] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  for (const [name, curve] of Object.entries(PATH_CURVES)) {
    if (name === 'bridge') continue;
    const steps = Math.round(curve.getLength() / 0.45);
    for (const side of [-1, 1]) {
      const rows = [];
      for (let i = 0; i <= steps; i++) {
        curve.getPointAt(i / steps, p);
        curve.getTangentAt(i / steps, t);
        const [nx, nz] = [-t.z * side, t.x * side];
        const peak = PATH_HALF_WIDTH + 0.42;
        rows.push({ x: p.x, z: p.z, nx, nz, ok: open(p.x + nx * peak, p.z + nz * peak) && open(p.x + nx * (peak + 0.6), p.z + nz * (peak + 0.6)) ? 1 : 0 });
      }
      rows.forEach((r, i) => {
        // Banks taper off over three steps instead of ending in a wall
        const near = [-2, -1, 0, 1, 2].reduce((sum, d) => sum + (rows[i + d]?.ok ?? 0), 0) / 5;
        const lump = 0.62 + 0.38 * Math.sin(i * 0.83 + side) * Math.cos(i * 0.31);
        r.h = r.ok * near * near * 0.24 * lump;
        r.points = profile.map(([off, k]) => {
          const d = PATH_HALF_WIDTH + off + Math.sin(i * 0.57 + side * 2) * 0.08;
          const [x, z] = [r.x + r.nx * d, r.z + r.nz * d];
          return new T.Vector3(x, heightAt(x, z) - 0.03 + r.h * k, z);
        });
      });
      for (let i = 0; i < steps; i++) {
        if (rows[i].h + rows[i + 1].h < 0.01) continue;
        for (let k = 0; k < profile.length - 1; k++) {
          const [a, b, c, d] = [rows[i].points[k], rows[i + 1].points[k], rows[i + 1].points[k + 1], rows[i].points[k + 1]];
          n.crossVectors(ab.subVectors(c, a), ac.subVectors(d, b)).normalize();
          if (n.y < 0) n.negate();
          const tone = (q) => (q === 1 || q === 2 ? C.snow : C.snowShade);
          s.tri(a, b, c, n, tone(k), tone(k), tone(k + 1));
          s.tri(a, c, d, n, tone(k), tone(k + 1), tone(k + 1));
        }
      }
    }
  }
}

// ---------------------------------------------------------------- areas
function decorateGarden(s, { teaHouse, jeongja, heightAt, lanternSites, festivalTree }) {
  // Tea house: lights and icicles under the eaves, pine ropes between the posts, a wreath on each middle post
  const th = teaHouse.matrixWorld;
  const v = (m, x, y, z) => new T.Vector3(x, y, z).applyMatrix4(m);
  dressRoof(s, { matrix: th, eave: teaHouse.userData.eave }, { spacing: 0.2, size: 0.95, span: 1.05, sag: 0.16, ice: 0.42 });
  const postX = [-3.05, -1.05, 0.95, 2.95];
  const thYaw = HERO_SITES.teaHouse.rotY;
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 3; i++) garland(s, swagPoints(v(th, postX[i], 3.08, sz * 2.66), v(th, postX[i + 1], 3.08, sz * 2.66), 0.3), 0.1);
    for (const px of [postX[1], postX[2]]) wreath(s, v(th, px, 2.45, sz * 2.68), thYaw + (sz > 0 ? 0 : Math.PI), 0.27);
    for (const px of [postX[0], postX[3]]) bow(s, v(th, px, 3.06, sz * 2.72), thYaw + (sz > 0 ? 0 : Math.PI), 0.42);
  }
  garland(s, swagPoints(v(th, 3.2, 3.12, -2.4), v(th, 3.2, 3.12, 2.4), 0.32, 18), 0.11);
  const steps = v(th, 3.72, 0, 1.95);
  presentPile(s, steps.x, heightAt(steps.x, steps.z), steps.z, 0.5);

  // Pavilion
  const jj = jeongja.matrixWorld;
  const jYaw = HERO_SITES.jeongja.rotY;
  dressRoof(s, { matrix: jj, eave: jeongja.userData.eave }, { spacing: 0.2, size: 0.9, span: 1.0, sag: 0.14, ice: 0.32 });
  const o = 1.6;
  [[-o, o, o, o, 0], [o, o, o, -o, Math.PI / 2], [o, -o, -o, -o, Math.PI], [-o, -o, -o, o, -Math.PI / 2]].forEach(([x0, z0, x1, z1, turn]) => {
    garland(s, swagPoints(v(jj, x0, 2.62, z0), v(jj, x1, 2.62, z1), 0.3), 0.09);
    bow(s, v(jj, x0 * 1.03, 2.6, z0 * 1.03), jYaw + turn - Math.PI / 4, 0.36);
  });

  // Stone bridge: ropes along both curbs, looped over the parapet
  for (const side of [-1, 1]) {
    const z = BRIDGE_CONFIG.z + side * (BRIDGE_CONFIG.deckHalfWidth + 0.03);
    const spans = 8;
    for (let i = 0; i < spans; i++) {
      const [x0, x1] = [i, i + 1].map((k) => -BRIDGE_CONFIG.spanHalfX + 0.15 + (k / spans) * (BRIDGE_CONFIG.spanHalfX * 2 - 0.3));
      garland(s, swagPoints(new T.Vector3(x0, getBridgeDeckHeight(x0) + 0.17, z), new T.Vector3(x1, getBridgeDeckHeight(x1) + 0.17, z), 0.12, 6), 0.07, { bulbs: 0.24 });
      if (i) bow(s, new T.Vector3(x0, getBridgeDeckHeight(x0) + 0.15, z + side * 0.06), side > 0 ? 0 : Math.PI, 0.26);
    }
  }

  // Stone lanterns wear a little collar of pine
  lanternSites.forEach(({ x, z, scale }) => {
    const y = getGroundHeight(x, z);
    const ring = Array.from({ length: 13 }, (_, i) => new T.Vector3(x + Math.cos((i / 12) * 6.2832) * 0.2 * scale, y + 0.62 * scale, z + Math.sin((i / 12) * 6.2832) * 0.2 * scale));
    garland(s, ring, 0.075 * scale, { bulbs: 0, berries: 0.3 });
    bow(s, new T.Vector3(x, y + 0.6 * scale, z + 0.27 * scale), 0, 0.3 * scale);
  });

  // Pier rails
  const { pierX0, pierX1, pierZ, pierHalfW, pierY } = SWAN_LAKE;
  const posts = [pierX0 + 0.8, pierX0 + 2.35, pierX0 + 3.9, pierX1 - 0.25];
  for (const side of [-1, 1]) {
    const z = pierZ + side * (pierHalfW - 0.02);
    for (let i = 0; i < 3; i++) garland(s, swagPoints(new T.Vector3(posts[i], pierY + 0.6, z), new T.Vector3(posts[i + 1], pierY + 0.6, z), 0.2, 8), 0.075, { bulbs: 0.26 });
    for (const x of posts) bow(s, new T.Vector3(x, pierY + 0.56, z + side * 0.07), side > 0 ? 0 : Math.PI, 0.28);
  }

  // Rope fences around the pond: pine along every rope, a bow on every post
  getRopeFenceRuns().forEach((run) => {
    const posts = run.map(([x, z]) => new T.Vector3(x, getGroundHeight(x, z) + 0.47, z));
    posts.forEach((post, i) => {
      if (i < posts.length - 1) garland(s, swagPoints(post, posts[i + 1], 0.13, 10), 0.075, { bulbs: 0.2, bulbSize: 0.95, berries: 0.9 });
      const along = posts[Math.min(i + 1, posts.length - 1)].clone().sub(posts[Math.max(i - 1, 0)]);
      const face = new T.Vector3(along.z, 0, -along.x).normalize();
      if (pondSignedDistance(post.x + face.x, post.z + face.z) < pondSignedDistance(post.x - face.x, post.z - face.z)) face.negate();
      bow(s, post.clone().addScaledVector(face, 0.1), Math.atan2(face.x, face.z), 0.3);
    });
  });

  if (festivalTree) {
    // Candy canes and presents around the festival tree, open on the garden side
    const y = getGroundHeight(XMAS_TREE.x, XMAS_TREE.z);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.28 + (i / 8) * 1.44);
      const r = XMAS_TREE.plazaRadius + 0.12;
      candyCane(s, XMAS_TREE.x - Math.cos(a) * r, y, XMAS_TREE.z + Math.sin(a) * r, -a + Math.PI / 2);
    }
  }
  snowBanks(s, heightAt);
}

function decoratePalace(s, roofs) {
  const P = PALACE_LAYOUT;
  const base = 0.06;
  const V = (x, y, z) => new T.Vector3(x, base + y, z);
  roofs.forEach((roof) => dressRoof(s, roof, { spacing: 0.36, size: 1.7, span: 2.6, sag: 0.32 }));

  // Gwanghwamun: pine around the three arches, wreaths above them, ropes along the parapet
  const gz = P.fortress.gateHalfZ;
  for (const side of [-1, 1]) {
    const face = P.fortress.wallZ + side * (gz + 0.16);
    const yaw = side > 0 ? 0 : Math.PI;
    for (const [x, r, y] of [[0, 2.25, 2.65], [-6.4, 1.5, 2.95], [6.4, 1.5, 2.95]]) {
      const arc = Array.from({ length: 25 }, (_, i) => V(x + Math.cos((i / 24) * Math.PI) * (r + 0.36), y + Math.sin((i / 24) * Math.PI) * (r + 0.36), face + side * 0.12));
      garland(s, [V(x + r + 0.36, 0.5, face + side * 0.12), ...arc, V(x - r - 0.36, 0.5, face + side * 0.12)], 0.17, { bulbs: 0.34, bulbSize: 1.4 });
      wreath(s, V(x, y + r - 0.1, face + side * 0.2), yaw, x ? 0.46 : 0.66, { bulbSize: 1.4, bells: true });
    }
    for (const x of [-9.6, -3.6, 3.6, 9.6]) icicles(s, [V(x - 0.8, 7.0, face + side * 0.05), V(x + 0.8, 7.0, face + side * 0.05)], 0.9);
    for (let i = 0; i < 6; i++) {
      const [x0, x1] = [i, i + 1].map((k) => -10.8 + k * 3.6);
      garland(s, swagPoints(V(x0, 7.42, P.fortress.wallZ + side * (gz + 0.3)), V(x1, 7.42, P.fortress.wallZ + side * (gz + 0.3)), 0.42), 0.15, { bulbs: 0.4, bulbSize: 1.4 });
      if (i) bow(s, V(x0, 7.42, P.fortress.wallZ + side * (gz + 0.42)), yaw, 0.7);
    }
  }

  // Silk lanterns under the great arch; ribbons, wreaths and presents for the Haetae
  for (const z of [-1.9, 1.9]) for (const x of [-0.95, 0.95]) silkLantern(s, V(x, 3.9, P.fortress.wallZ + z), 1.5);
  for (const side of [-1, 1]) {
    const turn = side * -0.25;
    const beast = at(side * P.fortress.haetaeX, base, P.fortress.haetaeZ, turn, 1.15);
    const on = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(beast);
    s.shape(RING, beast.clone().multiply(new T.Matrix4().compose(new T.Vector3(0, 2.46, 0.34), new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.35), new T.Vector3(0.44, 0.7, 0.42))), C.ribbon);
    bow(s, on(0, 2.3, 0.86), turn, 0.85);
    s.shape(BOX, beast.clone().multiply(at(0, 1.12, 0, 0, 1.58, 0.13, 1.98)), C.ribbon);
    wreath(s, on(0, 0.84, 1.04), turn, 0.34, { bells: true, bulbSize: 1.1 });
    const px = side * 3.1;
    s.shape(new T.CylinderGeometry(0.27, 0.2, 0.36, 10), at(px, base + 0.18, 134.3), C.timber);
    bow(s, V(px, 0.32, 134.6), 0, 0.42);
    presentPile(s, side * 4.1, base, 134.2, side * -0.3);
  }

  // The two inner gates
  for (const gate of [P.heungnyemun, P.geunjeongmun]) {
    const piers = [-gate.halfX + 0.85, -2.55, 2.55, gate.halfX - 0.85];
    for (const side of [-1, 1]) {
      const z = gate.z + side * (gate.halfZ * 0.92 + 0.14);
      const yaw = side > 0 ? 0 : Math.PI;
      for (let i = 0; i < 3; i++) garland(s, swagPoints(V(piers[i], 4.12, z), V(piers[i + 1], 4.12, z), 0.42), 0.14, { bulbs: 0.36, bulbSize: 1.3 });
      piers.forEach((x) => wreath(s, V(x, 4.2, z + side * 0.1), yaw, 0.4, { bulbSize: 1.2 }));
    }
  }

  // Throne hall: ropes between the front and back columns, great wreaths on the walls, pine on the terrace rails
  const hall = P.throneHall;
  const cols = [-8.8, -5.8, -2.55, 2.55, 5.8, 8.8];
  for (const side of [-1, 1]) {
    const z = hall.z + side * 5.32;
    const yaw = side > 0 ? 0 : Math.PI;
    for (let i = 0; i < cols.length - 1; i++) garland(s, swagPoints(V(cols[i], hall.floorY + 4.55, z), V(cols[i + 1], hall.floorY + 4.55, z), 0.5), 0.17, { bulbs: 0.34, bulbSize: 1.5 });
    cols.forEach((x) => bow(s, V(x, hall.floorY + 4.5, z + side * 0.12), yaw, 0.7));
    for (const x of [-7.3, -4.2, 4.2, 7.3]) wreath(s, V(x, hall.floorY + 2.5, hall.z + side * 5.24), yaw, 0.72, { bulbSize: 1.4 });
    const wz = P.woldae.z + side * (P.woldae.upperHalfZ - 0.02);
    for (const d of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const [x0, x1] = [i, i + 1].map((k) => d * (4.3 + k * 2.2));
        garland(s, swagPoints(V(x0, P.woldae.upperY + 0.86, wz + side * 0.05), V(x1, P.woldae.upperY + 0.86, wz + side * 0.05), 0.26, 8), 0.1, { bulbs: 0.32, bulbSize: 1.2 });
      }
    }
  }
  for (const x of [-4.9, 4.9]) presentPile(s, x, base + P.woldae.upperY, hall.z + 6.1, x > 0 ? 0.3 : -0.3);

  // Courtyard galleries, bay by bay
  const hg = P.haenggak;
  for (const [x, dir] of [[hg.westX, 1], [hg.eastX, -1]]) {
    const front = x + dir * (hg.corridorHalfW - 0.02);
    for (const [z0, z1] of [[hg.zStart, hg.sideArchZ - hg.sideArchHalfZ], [hg.sideArchZ + hg.sideArchHalfZ, hg.zEnd]]) {
      const bays = Math.max(3, Math.round((z1 - z0) / hg.bayLen));
      for (let i = 0; i < bays; i++) {
        const [a, b] = [i, i + 1].map((k) => z0 + (k / bays) * (z1 - z0));
        garland(s, swagPoints(V(front, 3.3, a), V(front, 3.3, b), 0.34, 9), 0.1, { bulbs: 0.4, bulbSize: 1.2 });
        wreath(s, V(front + dir * 0.04, 3.05, b), (dir * Math.PI) / 2, 0.26, { bulbs: 0 });
      }
    }
  }

  // Royal canal bridge
  const gc = P.geumcheon;
  for (const side of [-1, 1]) {
    const line = Array.from({ length: 19 }, (_, i) => {
      const u = i / 18;
      return new T.Vector3(side * (gc.bridgeHalfX - 0.16), 0.08 + Math.pow(Math.sin(u * Math.PI), 1.15) * gc.bridgeArchRise + 0.76, gc.z - gc.bridgeHalfZ + u * gc.bridgeHalfZ * 2);
    });
    garland(s, line, 0.13, { bulbs: 0.28, bulbSize: 1.3 });
  }

  WINTER_FIRS.forEach(({ x, z, h }) => {
    if (z < P.huwonGate.z) return;
    if (h < 2) return void fir(s, x, base + 0.24, z, h); // in the pots beside the Haetae
    fir(s, x, base, z, h);
    presentPile(s, x + (x > 0 ? -1 : 1) * h * 0.34, base, z + 0.9, x > 0 ? -0.6 : 0.6);
  });
}

function createDecorMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: T.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWinter = moodUniforms.uWinter;
    shader.fragmentShader =
      'uniform float uWinter;\n' +
      shader.fragmentShader
        // Fades in and out through a fine grain, so nothing pops when the mood changes
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > uWinter) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * (1.0 - vColor.a) * 1.25;')
        // Leaves and ribbons are thin: light both sides alike
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
  };
  return m;
}

function createBulbMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Premultiplied: the bulb itself covers what is behind it (so it reads on snow), its halo only adds light
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uWinter: moodUniforms.uWinter },
    vertexShader: /* glsl */ `
      attribute vec3 aTint;
      attribute vec2 aBulb; // size, phase
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vTint;
      varying float vGlow;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(0.6, -mv.z);
        gl_Position = projectionMatrix * mv;
        float px = aBulb.x * 150.0 * uPixelRatio / dist;
        gl_PointSize = clamp(px, 4.2 * uPixelRatio, 48.0 * uPixelRatio);
        vTint = aTint;
        // Slow breathing; far away the bulbs keep a steady, dimmer light
        vGlow = (0.78 + 0.22 * sin(uTime * 1.7 + aBulb.y)) * clamp(px / (4.2 * uPixelRatio), 0.42, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWinter;
      varying vec3 vTint;
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = smoothstep(0.27, 0.13, d);
        float halo = pow(1.0 - d, 2.4) * 0.8;
        float on = vGlow * uWinter;
        vec3 light = mix(vTint, vec3(1.0, 0.97, 0.88), core * 0.5) * core * 1.6 + vTint * halo;
        gl_FragColor = vec4(light * on, core * uWinter);
      }
    `
  });
}

/**
 * @param {object} site { teaHouse, jeongja: building groups, palace: palace group (before batching), heightAt: lawn height,
 *   lanternSites, festivalTree: whether the festival tree stands }
 */
/** The festival tree's needles, standing on the origin: the garland and ornaments are added by christmas.js. */
export function festivalFirGeometry(h) {
  const s = new Sculpture(1225);
  fir(s, 0, 0, 0, h, { lit: false, snow: 0.6 });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(s.position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(s.normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(s.color.filter((_, i) => i % 4 !== 3), 3));
  return g;
}
/** Outline of that tree at height `y` above its foot. */
export const festivalFirRadius = (h, y) => firReach(h, T.MathUtils.clamp((y - 0.13 * h) / (0.83 * h), 0, 1));

export function buildWinterDecor(scene, site) {
  const material = createDecorMaterial();
  const bulbMaterial = createBulbMaterial();
  for (const g of [site.teaHouse, site.jeongja, site.palace]) g.updateMatrixWorld(true);
  const roofs = [];
  site.palace.traverse((o) => {
    if (o.geometry?.userData.eave) roofs.push({ matrix: o.matrixWorld.clone(), eave: o.geometry.userData.eave });
  });

  const garden = new Sculpture(1225);
  decorateGarden(garden, site);
  WINTER_FIRS.forEach(({ x, z, h }) => {
    if (z < PALACE_LAYOUT.huwonGate.z) fir(garden, x, getGroundHeight(x, z) - 0.05, z, h, { lit: false });
  });
  const palace = new Sculpture(2412);
  decoratePalace(palace, roofs);
  const objects = [...garden.build(scene, material, bulbMaterial, 'Garden'), ...palace.build(scene, material, bulbMaterial, 'Palace')];

  // Firs are solid, but only while they are there
  const solids = WINTER_FIRS.map(({ x, z, r }) => ({ x, z, r: -1, solid: r }));
  let shown = null;

  return {
    objects,
    colliders: solids,
    setPixelRatio(v) {
      bulbMaterial.uniforms.uPixelRatio.value = v;
    },
    /** @returns {boolean} true when the decorations just appeared or disappeared (shadows need a refresh) */
    update(t, player) {
      bulbMaterial.uniforms.uTime.value = t;
      const show = moodUniforms.uWinter.value > 0.01;
      const solid = moodUniforms.uWinter.value > 0.5;
      for (const c of solids) {
        // Never close on somebody standing where a tree appears
        if (!solid) c.r = -1;
        else if (c.r < 0 && Math.hypot(player.x - c.x, player.z - c.z) > c.solid + 0.4) c.r = c.solid;
      }
      if (show === shown) return false;
      shown = show;
      objects.forEach((o) => (o.visible = show));
      return true;
    }
  };
}
