import * as T from 'three';
import { createRiggedCharacterAvatar } from '../hanbokGirlAvatar.js';
import { EYE, HEAD_Y, addHairCap, addHand, headAt, kneel, onHead, toward } from '../characterParts.js';
import { V, clamp, createAvatarSkeleton, curve, lerp, smoothstep } from '../characterKit.js';

/**
 * What the four court characters share: the body on the common skeleton, hair, sleeves, shoes and boots, and the
 * cloth chains. The rig follows the usual biped plan (pelvis, spine, neck, head, arms, legs); around it hang four
 * skirt chains of two bones each and, per character, chains for hair, ribbons, tassels or a shawl. The chains are
 * springs: they lag behind when she turns or stops and settle again.
 */
export const HEAD = { Head: 1 };
export const spline = (points) => new T.CatmullRomCurve3(points);
export const angleAt = (x, half) => Math.asin(clamp(x / half, -1, 1));
export const mirrored = (list) => list.map(([x, ...rest]) => [-x, ...rest]);

/** Common bones; `leg` is the distance of a leg from the middle. */
export const skeletonOf = (leg, own = {}) => ({
  Root: [null, 0, 0, 0],
  Pelvis: ['Root', 0, 0.78, 0],
  Spine: ['Pelvis', 0, 0.875, 0],
  Neck: ['Spine', 0, 1.06, 0],
  Head: ['Neck', 0, 1.15, 0],
  LeftUpperArm: ['Spine', 0.125, 1.02, 0],
  LeftForearm: ['LeftUpperArm', 0.262, 0.905, 0],
  LeftHand: ['LeftForearm', 0.366, 0.818, 0],
  RightUpperArm: ['Spine', -0.125, 1.02, 0],
  RightForearm: ['RightUpperArm', -0.262, 0.905, 0],
  RightHand: ['RightForearm', -0.366, 0.818, 0],
  LeftThigh: ['Pelvis', leg, 0.42, 0],
  LeftFoot: ['LeftThigh', leg, 0.115, 0],
  RightThigh: ['Pelvis', -leg, 0.42, 0],
  RightFoot: ['RightThigh', -leg, 0.115, 0],
  SkirtFront: ['Pelvis', 0, 0.8, 0.055],
  SkirtBack: ['Pelvis', 0, 0.8, -0.055],
  SkirtLeft: ['Pelvis', 0.055, 0.8, 0],
  SkirtRight: ['Pelvis', -0.055, 0.8, 0],
  HemFront: ['SkirtFront', 0, 0.48, 0.2],
  HemBack: ['SkirtBack', 0, 0.48, -0.2],
  HemLeft: ['SkirtLeft', 0.22, 0.48, 0],
  HemRight: ['SkirtRight', -0.22, 0.48, 0],
  ...own
});

/** Torso surface from a table of half widths; `a` 0 at the front, growing towards the character's left. */
export function bodyOf(table, { flat = 0.82, bust = 0, hips = 0.86 } = {}) {
  const half = curve(table);
  const at = (a, y, out = 0) => {
    const r = half(y);
    const depth = lerp(flat, 0.95, smoothstep(y, 1.08, 1.14));
    return V(Math.sin(a) * (r + out), y, Math.cos(a) * (r * depth + out) + bust * Math.exp(-(((y - 1) / 0.05) ** 2)) * Math.max(0, Math.cos(a)));
  };
  const weights = (p) => {
    const low = 1 - smoothstep(p.y, hips, 0.95);
    const neck = smoothstep(p.y, 1.09, 1.16) * 0.6;
    return { Pelvis: low * 0.55, Spine: 1 - low * 0.55 - neck, Neck: neck };
  };
  return { half, at, weights, chest: (x, y, out) => at(angleAt(x, half(y)), y, out), back: (x, y, out) => at(Math.PI - angleAt(x, half(y)), y, out) };
}

/** Skirt or coat tails from a table of half widths, with soft folds. */
export function skirtOf(table, { folds, depth = 0.05, squash = [0.84, 0.84], top = 0.95 }) {
  const half = curve(table);
  const at = (a, y, out = 0) => {
    const low = smoothstep(top - y, 0.05, 0.8);
    const fold = folds(a);
    const r = half(y) * (1 + lerp(depth * 0.6, depth, low) * fold) + out;
    return V(Math.sin(a) * r, y + 0.011 * fold * low * low, Math.cos(a) * r * lerp(squash[0], squash[1], low));
  };
  /** four chains, each fading into its neighbours; the lower bone takes over below the knee */
  const weights = (p) => {
    const free = smoothstep(top - 0.07 - p.y, 0, 0.28);
    const hem = smoothstep(0.62 - p.y, 0, 0.34) * free;
    const a = Math.atan2(p.x, p.z / squash[1]);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const w = { Pelvis: 1 - free };
    const [sx, cx] = [s * s, c * c];
    w[c > 0 ? 'SkirtFront' : 'SkirtBack'] = (free - hem) * cx;
    w[c > 0 ? 'HemFront' : 'HemBack'] = hem * cx;
    w[s > 0 ? 'SkirtLeft' : 'SkirtRight'] = (free - hem) * sx;
    w[s > 0 ? 'HemLeft' : 'HemRight'] = hem * sx;
    return w;
  };
  return { half, at, weights, front: (x, y, out) => at(angleAt(x, half(y)), y, out) };
}

export const softFolds = (a) => Math.cos(11 * a + 0.9 * Math.sin(3 * a)) * 0.6 + Math.cos(18 * a + 1.3 * Math.sin(2 * a)) * 0.26;
export const coatPleats = (a) => Math.cos(9 * a + 0.8 * Math.sin(2 * a)) * 0.6 + Math.cos(15 * a + 1.1 * Math.sin(3 * a)) * 0.25;

// ---------------------------------------------------------------------------- hair
/** Texture place on `region` for hair: `along` 0 root … 1 end, `around` 0 … 1. */
const hairPlace = ([x, y, w, h], around, along) => [x + 4 + clamp(around, 0, 1) * (w - 8), y + 4 + clamp(along, 0, 1) * (h - 8)];

/**
 * Hair drawn close to the head towards `gather` (a direction); it dives under the skin along `hairline`,
 * a table of [angle from the front, height as d.y].
 */
export function addHairShell(m, region, hairline, gather, { thick = 0.032, parting = 0, behind = false, grooves = 23, wide = 0.008 } = {}) {
  const pole = V(...gather).normalize();
  const up = V(0, pole.z, -pole.y).normalize();
  if (up.y < 0) up.negate();
  const line = curve(hairline);
  const round = (d) => Math.atan2(d.x, d.dot(up));
  addHairCap(m, 96, 34, line, (d) => hairPlace(region, Math.abs(round(d)) / Math.PI, 1 - Math.acos(clamp(d.dot(pole), -1, 1)) / Math.PI), HEAD, {
    shade: (d) => 0.9 + 0.1 * Math.sin(round(d) * grooves + Math.sin(round(d) * 7)),
    warp: (p, d) => {
      const a = Math.abs(Math.atan2(d.x, d.z));
      const over = smoothstep(d.y - line(a), -0.05, 0.11);
      const r = round(d);
      const part = parting * Math.exp(-((d.x / 0.03) ** 2)) * (behind ? 1 : smoothstep(d.z + d.y * 0.8, 0.1, 0.6)) * smoothstep(d.y - line(a), 0.06, 0.16);
      p.copy(headAt(d, lerp(-0.024, thick + wide * Math.abs(d.x) + 0.0016 * Math.sin(r * grooves) + 0.0009 * Math.sin(r * grooves * 2.1 + 1) - part, over)));
    }
  });
}

/** One flat lock with a pointed end. Points are on the head as [angle, height, distance from the skin], or vectors. */
export function addLock(m, region, points, width, { thick = 0.42, start = 0.45, weights = HEAD, nu = 9, steps = 14, lit = 0.5, centre = V(0, HEAD_Y - 0.02, 0), side = null, sharp = 2.4 } = {}) {
  const path = spline(points.map((p) => (Array.isArray(p) ? onHead(...p) : p))).getPoints(steps);
  const across = (t) => {
    if (side) return typeof side === 'function' ? side(t) : side;
    const i = Math.round(t * steps);
    const tan = path[Math.min(steps, i + 1)].clone().sub(path[Math.max(0, i - 1)]);
    return tan.cross(path[i].clone().sub(centre)).normalize();
  };
  const size = (t) => lerp(start, 1, smoothstep(t, 0, 0.35)) * (1 - Math.pow(t, sharp));
  m.tube(path, (t) => [width * size(t) + 0.0008, width * thick * size(t) + 0.0008], across, (u, t) => hairPlace(region, lit * 0.6 + 0.4 * Math.abs(u * 2 - 1), 0.12 + t * 0.8), weights, { nu, shade: (u) => 0.86 + 0.14 * Math.cos(u * Math.PI * 4) });
}

/** Three-strand braid of half width `size` along a curve; `out(p)` points away from the head. */
export function addBraid(m, region, path, size, turns, out, weights = HEAD, { taper = () => 1, nu = 8, steps = 20 } = {}) {
  const n = Math.round(turns * steps);
  for (const phase of [0, 1, 2]) {
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const p = path.getPointAt(t);
      const o = out(p, t);
      const across = V(0, 0, 0).crossVectors(path.getTangentAt(t), o).normalize();
      const w = t * Math.PI * 2 * turns + (phase * Math.PI * 2) / 3;
      return p.addScaledVector(across, Math.sin(w) * size * 0.5 * taper(t)).addScaledVector(o, Math.sin(w * 2) * size * 0.27 * taper(t));
    });
    m.tube(pts, (t) => size * 0.54 * taper(t), (t) => out(pts[Math.round(t * n)], t), (u, t) => hairPlace(region, 0.2 + 0.5 * Math.abs(u * 2 - 1), 0.15 + ((t * turns * 0.5) % 1) * 0.6), weights, { nu, shade: (u) => 0.82 + 0.18 * Math.cos(u * Math.PI * 2) });
  }
}

/** Flower of five round petals facing `dir`. */
export function addFlower(m, at, dir, r, petal, heart, w = HEAD, { petals = 5, cup = 0.25, nu = 9, nv = 6 } = {}) {
  const face = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + 0.3;
    const q = face.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a)).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -cup));
    m.ellipsoid(at.clone().add(V(Math.cos(a), Math.sin(a), 0.12).multiplyScalar(r * 0.56).applyQuaternion(face)), [r * 0.52, r * 0.46, r * 0.15], petal, w, { nu, nv, quat: q, shade: (d) => 0.86 + 0.14 * clamp(d.x + 0.5, 0, 1) });
  }
  m.ellipsoid(at.clone().add(dir.clone().normalize().multiplyScalar(r * 0.2)), [r * 0.24, r * 0.24, r * 0.24], heart, w, { nu: 8, nv: 6 });
}
export const addPearl = (m, at, r, colour, w = HEAD, long = 1) => m.ellipsoid(at, [r, r * long, r], colour, w, { nu: 8, nv: 6 });
/** String of beads hanging from `top`: [[radius, colour, stretch], …] */
export function addBeads(m, top, beads, thread, w = HEAD, gap = 0.001) {
  let y = 0;
  for (const [r, colour, long = 1] of beads) {
    y += r * long;
    addPearl(m, top.clone().add(V(0, -y, 0)), r, colour, w, long);
    y += r * long + gap;
  }
  m.tube([top, top.clone().add(V(0, -y * 0.8, 0))], () => 0.0012, V(1, 0, 0), () => thread, w, { nu: 5 });
}

// ---------------------------------------------------------------------------- clothes
const armX = (p) => Math.abs(p.x) + (1 - p.y) * 0.35;
export const armSide = (s) => (s > 0 ? 'Left' : 'Right');
export const armWeights = (s) => {
  const side = armSide(s);
  return (p) => {
    const x = armX(p);
    const upper = smoothstep(x, 0.085, 0.17);
    const fore = smoothstep(x, 0.255, 0.335);
    return { Spine: 1 - upper, [`${side}UpperArm`]: upper * (1 - fore), [`${side}Forearm`]: upper * fore };
  };
};
/** Sleeve along the arm from the shoulder; `radius` table over 0…1, `uv(u, t)`. */
export function addSleeve(m, s, radius, uv, { from = 0, to = 1, out = 0, nu = 20, steps = 20, wrinkle = 0.07, weights = armWeights(s), caps = true } = {}) {
  const at = (x, y) => V(s * x, y, 0);
  const line = spline([at(0.075, 1.054), at(0.125, 1.026), at(0.19, 0.972), at(0.262, 0.905), at(0.32, 0.856), at(0.352, 0.829), at(0.376, 0.809)]);
  const r = curve(radius);
  const pts = Array.from({ length: steps + 1 }, (_, i) => line.getPoint(lerp(from, to, i / steps)));
  m.tube(pts, (t) => r(lerp(from, to, t)) + out, V(0, 0, 1), (u, t) => uv(u, t), weights, { nu, caps, shade: (u, t) => 1 - wrinkle + wrinkle * Math.sin(t * 24 + Math.sin(u * Math.PI * 2) * 2.4) * smoothstep(t, 0.12, 0.4) });
}
/** Hem of a sleeve: a ring that turns inwards, so that the arm comes out of an opening. */
export function addCuff(m, s, from, to, radius, uv, inner, { nu = 24, weights = null } = {}) {
  const at = (t) => V(s * lerp(0.333, 0.381, t), lerp(0.845, 0.805, t), 0);
  const d = to - from;
  m.tube([at(from), at(from + d * 0.12), at(to - d * 0.06), at(to), at(to - d * 0.25)], (t) => [0.97, 1, 1.02, 0.97, 0.8][Math.round(t * 4)] * radius, V(0, 0, 1), (u, t) => (t > 0.8 ? inner : uv(u, clamp(t / 0.72, 0, 1))), weights || { [`${armSide(s)}Forearm`]: 1 }, { nu, shade: (u, t) => (t > 0.9 ? 0.7 : 1) });
}
export { addHand };

const footWeights = (side) => (p) => {
  const k = smoothstep(p.y, 0.09, 0.15);
  return { [`${side}Thigh`]: k, [`${side}Foot`]: 1 - k };
};
/** White socks and silk shoes with turned-up toes. `region` is the shoe's painted side. */
export function addSilkShoes(m, leg, region, { sock, sole, tip, toe = 0.02 }) {
  for (const s of [-1, 1]) {
    const side = armSide(s);
    const x = s * leg;
    m.tube([V(x, 0.45, 0), V(x, 0.3, 0), V(x, 0.14, 0), V(x, 0.055, 0.004)], (t) => lerp(0.046, 0.04, t), V(1, 0, 0), () => sock, footWeights(side), { nu: 12 });
    const w = { [`${side}Foot`]: 1 };
    const shoe = (grow, uv, isSole) => m.ellipsoid(V(x, 0.04, 0.034), [0.047 + grow, 0.047, 0.096 + grow], uv, w, {
      nu: 22,
      nv: 12,
      warp: (p, d) => {
        const k = smoothstep(d.z, 0.25, 1);
        p.x *= 1 - 0.32 * k * k;
        if (isSole) p.y = clamp(p.y, -0.04, -0.03) + 0.6 * toe * k * k;
        else p.y = Math.max(p.y, -0.034) * (1 - 0.35 * smoothstep(d.z, -0.1, 0.75) * (d.y > 0 ? 1 : 0)) + toe * k * k * (d.y > -0.3 ? 1 : 0.4);
      }
    });
    shoe(0, (d) => [region[0] + region[2] / 2 + d.z * (region[2] / 2 - 6), region[1] + region[3] / 2 - d.y * (region[3] / 2 - 5)], false);
    shoe(0.003, sole, true);
    // the turned-up point
    m.tube(spline([V(x, 0.05, 0.112), V(x, 0.061, 0.131), V(x, 0.079, 0.138)]).getPoints(6), (t) => [0.013 * (1 - t) + 0.003, 0.009 * (1 - t) + 0.0025], V(1, 0, 0), () => tip, w, { nu: 8 });
  }
}
/** Wide trousers gathered into tall boots. `lace` draws straps around the shaft, `piping` a light seam. */
export function addBoots(m, leg, region, { trousers, sole, lace = null, piping = null, cuff = null }) {
  for (const s of [-1, 1]) {
    const side = armSide(s);
    const x = s * leg;
    const legW = footWeights(side);
    m.tube([V(x, 0.46, 0), V(x, 0.36, 0), V(x, 0.29, 0.002), V(x, 0.248, 0.002), V(x, 0.222, 0), V(x, 0.2, 0)], (t) => [0.062, 0.07, 0.074, 0.074, 0.066, 0.052][Math.round(t * 5)], V(1, 0, 0), () => trousers, legW, { nu: 16, shade: (u, t) => 0.9 + 0.1 * Math.sin(u * 44 + t * 5) });
    const uv = (u, t) => [region[0] + 4 + Math.abs(u - 0.5) * 2 * (region[2] - 8), region[1] + 4 + t * (region[3] - 8)];
    m.tube([V(x, 0.226, -0.003), V(x, 0.22, -0.003), V(x, 0.16, -0.005), V(x, 0.1, -0.006), V(x, 0.05, 0.002)], (t) => [[0.056, 0.058], [0.0605, 0.063], [0.056, 0.0595], [0.053, 0.0575], [0.054, 0.062]][Math.round(t * 4)], V(1, 0, 0), uv, legW, { nu: 20 });
    const w = { [`${side}Foot`]: 1 };
    const foot = (d, grow) => {
      const toe = smoothstep(d.z, 0.25, 1);
      const p = V(d.x * (0.058 + grow) * (1 - 0.18 * toe * toe), 0, d.z * (0.102 + grow));
      p.y = Math.max(d.y * (d.y > 0 ? lerp(0.06, 0.038, smoothstep(d.z, -0.1, 0.75)) : 0.045), -0.031) + 0.012 * toe * toe * (d.y > -0.3 ? 1 : 0.35);
      return p.add(V(x, 0.045, 0.034));
    };
    const shell = (grow, colour, low) => m.ellipsoid(V(0, 0, 0), [1, 1, 1], colour, w, { nu: 22, nv: 12, warp: (p, d) => {
      p.copy(foot(d, grow));
      if (low) p.y = clamp(p.y, 0.002, 0.0175) + 0.008 * smoothstep(d.z, 0.25, 1) ** 2;
    } });
    shell(0, (d) => [region[0] + region[2] / 2 + d.z * (region[2] / 2 - 8), region[1] + region[3] * 0.7 - d.y * region[3] * 0.2], false);
    shell(0.0045, sole, true);
    if (cuff) m.tube([V(x, 0.208, -0.003), V(x, 0.212, -0.003), V(x, 0.229, -0.003), V(x, 0.231, -0.003)], (t) => [0.06, 0.066, 0.066, 0.06][Math.round(t * 3)], V(1, 0, 0), () => cuff, legW, { nu: 20 });
    const ring = (y, tilt, r) => Array.from({ length: 21 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return V(x + Math.sin(a) * r, y + Math.cos(a) * tilt, -0.005 + Math.cos(a) * (r + 0.003));
    });
    if (lace) for (const [y, tilt, r] of [[0.192, 0.012, 0.0595], [0.192, -0.012, 0.0595], [0.148, 0.013, 0.0575], [0.148, -0.013, 0.0575], [0.106, 0.012, 0.0565]]) m.tube(ring(y, tilt, r), () => [0.0042, 0.0026], V(0, 1, 0), () => lace, legW, { nu: 6, caps: false });
    if (piping) {
      const pipe = (pts) => m.tube(spline(pts).getPoints(14), () => 0.0025, V(0, 1, 0), () => piping, legW, { nu: 5 });
      pipe([V(x, 0.216, 0.0585), V(x, 0.16, 0.0565), V(x, 0.112, 0.059), foot(V(0, 0.8, 0.6), 0.001).add(V(0, 0.003, 0)), foot(V(0, 0.5, 0.86), 0.002)]);
      for (const k of [-1, 1]) pipe([V(x, 0.1, 0.063), ...[[0.55, 0.78, 0.35], [0.9, 0.42, 0.05], [0.88, 0.3, -0.4], [0.05, 0.3, -0.97]].map(([dx, dy, dz]) => foot(V(k * dx, dy, dz).normalize(), 0.0035))]);
    }
  }
}

/** Flat ribbon along points; `width` and optional table over 0…1. */
export function addBand(m, points, width, uv, weights, { thick = 0.003, side = V(1, 0, 0), steps = 16, nu = 8, shade = (u) => 0.9 + 0.1 * Math.sin(u * Math.PI * 2) } = {}) {
  m.tube(spline(points).getPoints(steps), typeof width === 'function' ? (t) => [width(t), thick] : () => [width, thick], side, uv, weights, { nu, shade });
}

// ---------------------------------------------------------------------------- the avatar
export function swatchesOf(colours, x0, y0, perRow) {
  return Object.fromEntries(Object.keys(colours).map((k, i) => [k, [x0 + 16 + (i % perRow) * 32, y0 + 16 + Math.floor(i / perRow) * 32]]));
}
export function asTexture(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Springs along a chain of bones: the first follows the drive, each next one the bone before it, a little later. */
export function createChain(names, { stiff = 80, damp = 9, pass = 0.85 } = {}) {
  const state = names.map(() => [0, 0, 0, 0]);
  return (b, dt, x, z, base = null) => {
    let [tx, tz] = [x, z];
    names.forEach((name, i) => {
      const s = state[i];
      const k = stiff / (1 + i * 0.5);
      s[2] += ((tx - s[0]) * k - s[2] * damp) * dt;
      s[3] += ((tz - s[1]) * k - s[3] * damp) * dt;
      s[0] = clamp(s[0] + s[2] * dt, -1.1, 1.1);
      s[1] = clamp(s[1] + s[3] * dt, -0.8, 0.8);
      const bone = b[name];
      bone.rotation.x = s[0] + (base?.[i]?.[0] || 0);
      bone.rotation.z = s[1] + (base?.[i]?.[1] || 0);
      tx = s[0] * pass;
      tz = s[1] * pass;
    });
  };
}

/**
 * Builds the avatar. `spec`: { name, skeleton, geometry(index), paint(), attach(list, index), own(state) → fn,
 * pose: arms after a few quiet seconds, look, outfit, storageKey, coat: true for trousers, armRelaxZ, crownSeat }.
 */
export function createCourtAvatar(scene, spec) {
  const cache = (spec.cache ||= {});
  const buildModel = () => {
    const { root, list, index } = createAvatarSkeleton(spec.skeleton);
    cache.geometry ||= spec.geometry(index);
    cache.map ||= spec.paint();
    const mesh = new T.SkinnedMesh(cache.geometry, new T.MeshStandardMaterial({ map: cache.map, vertexColors: true }));
    mesh.name = spec.name;
    const group = new T.Group();
    group.add(root, mesh);
    group.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(list);
    mesh.bind(skeleton);
    spec.attach?.({ group, list, index, skeleton });
    return group;
  };

  const hems = ['Front', 'Back', 'Left', 'Right'].map((n) => createChain([`Hem${n}`], { stiff: 95, damp: 8 }));
  const own = spec.own?.();
  const forward = V(0, 0, 0);
  let [yaw, turn, still, rest, drag] = [null, 0, 0, 0, 0];
  const settle = (bone, [x, y, z], k) => {
    bone.rotation.x = toward(bone.rotation.x, x, k);
    bone.rotation.y = toward(bone.rotation.y, y, k);
    bone.rotation.z = toward(bone.rotation.z, z, k);
  };
  const animateExtras = (b, state) => {
    const { time, walk, speed, sit, floorSit, emote, handsFree } = state;
    const dt = Math.min(state.dt, 0.04);
    kneel(b, floorSit);
    if (spec.coat) b.LeftThigh.scale.y = b.RightThigh.scale.y = 1 - 0.32 * floorSit;
    const bench = sit - floorSit;
    // how fast the character turns: cloth and hair swing out
    b.Root.getWorldDirection(forward);
    const now = Math.atan2(forward.x, forward.z);
    const step = yaw === null || dt <= 0 ? 0 : clamp(Math.atan2(Math.sin(now - yaw), Math.cos(now - yaw)) / dt, -7, 7);
    yaw = now;
    turn = toward(turn, step, Math.min(1, dt * 8));
    drag = toward(drag, speed, Math.min(1, dt * 4));
    const air = Math.sin(time * 1.7) * 0.022 + Math.sin(time * 2.9 + 1) * 0.012;

    // skirt: sides between front and back, then the four hems behind them
    const [f, k] = [b.SkirtFront.rotation, b.SkirtBack.rotation];
    const swing = (f.z + k.z) / 2 - turn * 0.016;
    f.z = k.z = swing;
    for (const [bone, s] of [[b.SkirtLeft, 1], [b.SkirtRight, -1]]) bone.rotation.set((f.x + k.x) / 2, 0, swing + s * (0.035 * drag + 0.02 * Math.abs(turn) * 0.3) * (1 - sit));
    const narrow = 1 - (spec.coat ? 0.2 : 0.34) * bench; // on a bench or in the boat
    b.SkirtFront.scale.x = b.SkirtBack.scale.x = narrow;
    const kick = -0.1 * Math.abs(walk) * speed;
    const loose = 1 - sit;
    hems[0](b, dt, (f.x * 0.5 + kick + air) * loose, (swing * 0.9 - turn * 0.02) * loose);
    hems[1](b, dt, (k.x * 0.55 + drag * 0.12 + air) * loose, (swing * 0.9 - turn * 0.02) * loose);
    hems[2](b, dt, (drag * 0.1 + air) * loose, (swing + 0.05 * drag + Math.abs(turn) * 0.012) * loose);
    hems[3](b, dt, (drag * 0.1 + air) * loose, (swing - 0.05 * drag - Math.abs(turn) * 0.012) * loose);

    own?.(b, { ...state, dt, turn, drag, air, bench });

    // after a few quiet seconds the hands find their place
    if (!spec.pose) return;
    const idle = handsFree && speed < 0.06 && sit < 0.05 && !emote;
    still = idle ? still + dt : 0;
    rest = toward(rest, idle && still > 2.6 ? 1 : 0, Math.min(1, dt * (idle ? 3 : 8)));
    if (rest < 0.005) return;
    for (const [name, angles] of Object.entries(spec.pose)) settle(b[name], angles, smoothstep(rest, 0, 1));
  };

  return createRiggedCharacterAvatar(scene, {
    buildModel,
    animateExtras,
    skirtPools: 0.27,
    shaderKey: 'modelled',
    faceSpec: { eyeX: EYE.x + 0.002, eyeY: EYE.y + 0.002, eyeRx: 0.0585, eyeRy: 0.047, eyeMinZ: 0.08, skinCol: spec.look.skin, lashCol: '#241a1f', blushCol: spec.look.blush },
    armRelaxZ: spec.armRelaxZ ?? 0.44,
    sitDropY: 0.27,
    crownSeat: spec.crownSeat ?? { y: 0.36, scale: 1.1 },
    outfits: spec.outfits,
    storageKey: spec.storageKey,
    loadWardrobeFn: () => ({ outfitId: spec.outfits[0].id, headbandId: null })
  });
}
