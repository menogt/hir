import * as T from 'three';
import { growSkeleton, createWood, addWood, addRoots, woodGeometry } from './branches.js';
import { CLUSTERS, EXTRAS, HEAD } from './atlases.js';

/**
 * The garden's plants, each as { wood, leaves } geometry about its real size, standing on y = 0.
 * Leaves are small cards that always face the viewer (see the `foliage` option in materials.js). What makes
 * them read as a round, deep crown is baked here: normals that point out of their bough's cloud, and light
 * that fades toward the inside and the underside.
 */
const TAU = Math.PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);

function ramp(stops) {
  const cols = stops.map(([t, hex]) => [t, new T.Color(hex)]);
  return (t, out) => {
    let i = 1;
    while (i < cols.length - 1 && t > cols[i][0]) i++;
    const [a, ca] = cols[i - 1];
    const [b, cb] = cols[i];
    return out.lerpColors(ca, cb, T.MathUtils.clamp((t - a) / (b - a), 0, 1));
  };
}

/** Cards: [{ p, n, size, light 0..1, roll, tile, tint?: Color }] */
function leafGeometry(cards, colorAt, rng) {
  const position = new Float32Array(cards.length * 12);
  const normal = new Float32Array(cards.length * 12);
  const color = new Float32Array(cards.length * 12);
  const card = new Float32Array(cards.length * 12);
  const uv = new Float32Array(cards.length * 8);
  const index = [];
  const c = new T.Color();
  const sphere = new T.Sphere();
  cards.forEach((k, i) => {
    const cos = Math.cos(k.roll) * k.size;
    const sin = Math.sin(k.roll) * k.size;
    const phase = rng();
    const flip = rng() < 0.5;
    const jitter = 0.93 + rng() * 0.13;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], q) => {
      const o = i * 12 + q * 3;
      k.p.toArray(position, o);
      k.n.toArray(normal, o);
      const oy = sx * sin + sy * cos;
      card[o] = sx * cos - sy * sin;
      card[o + 1] = oy;
      card[o + 2] = phase;
      if (k.tint) c.copy(k.tint).multiplyScalar(0.72 + 0.34 * k.light);
      else colorAt(T.MathUtils.clamp(k.light + (oy / k.size) * 0.09, 0, 1), c);
      color[o] = c.r * jitter;
      color[o + 1] = c.g * jitter;
      color[o + 2] = c.b * jitter;
      uv[i * 8 + q * 2] = sx > 0 !== flip ? k.tile.u1 : k.tile.u0;
      uv[i * 8 + q * 2 + 1] = sy > 0 ? k.tile.v0 : k.tile.v1;
    });
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(position, 3));
  g.setAttribute('normal', new T.BufferAttribute(normal, 3));
  g.setAttribute('color', new T.BufferAttribute(color, 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setAttribute('aCard', new T.BufferAttribute(card, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  sphere.copy(g.boundingSphere);
  g.boundingSphere.radius = sphere.radius + 0.8; // cards open up in the shader
  return g;
}

/** 0 = buried under other cards, 1 = free toward the sky and the outside. */
function openness(cards, reach, out) {
  const d = new T.Vector3();
  const r2 = reach * reach;
  return cards.map((a) => {
    let cover = 0;
    for (const b of cards) {
      if (a === b) continue;
      d.subVectors(b.p, a.p);
      const l2 = d.lengthSq();
      if (l2 > r2 || l2 < 1e-6) continue;
      const facing = d.dot(out(a)) / Math.sqrt(l2);
      if (facing > 0.15) cover += facing * (1 - l2 / r2);
    }
    return cover;
  }).map((v, _, all) => {
    const sorted = [...all].sort((x, y) => x - y);
    const hi = sorted[Math.floor(sorted.length * 0.92)] || 1;
    return 1 - Math.min(1, v / hi);
  });
}

/** Cards along the twigs: normals out of the nearest cloud, light from openness and height. */
function dress({ rng, nodes, clouds, count, size, twig, spread, upTilt = 0.3, roll = Math.PI, reach = 1.0, shift = 0, tiles = CLUSTERS, tipBias = 0.6 }) {
  const thin = nodes.filter((n) => n.r < twig);
  const tips = nodes.filter((n) => !n.kids.length);
  const crown = new T.Vector3();
  clouds.forEach((c) => crown.add(c.c));
  crown.multiplyScalar(1 / clouds.length);
  const low = Math.min(...clouds.map((c) => c.c.y - c.ry));
  const high = Math.max(...clouds.map((c) => c.c.y + c.ry));
  const cards = [];
  for (let i = 0; i < count; i++) {
    const from = rng() < tipBias ? tips[i % tips.length] : thin[Math.floor(rng() * thin.length)];
    const p = from.p.clone().add(V((rng() - 0.5) * 2 * spread, (rng() - 0.5) * 2 * spread * 0.8 + shift, (rng() - 0.5) * 2 * spread));
    let near = clouds[0];
    let best = Infinity;
    for (const c of clouds) {
      const d = Math.hypot((p.x - c.c.x) / c.rx, (p.y - c.c.y) / c.ry, (p.z - c.c.z) / c.rx);
      if (d < best) {
        best = d;
        near = c;
      }
    }
    const n = V((p.x - near.c.x) / near.rx, (p.y - near.c.y) / near.ry, (p.z - near.c.z) / near.rx).normalize();
    n.addScaledVector(p.clone().sub(crown).normalize(), 0.85); // the crown is one body, not a pile of balls
    n.y += upTilt;
    n.normalize();
    cards.push({ p, n, size: size * (0.8 + rng() * 0.42), roll: (rng() * 2 - 1) * roll, tile: tiles[Math.floor(rng() * tiles.length)] });
  }
  const open = openness(cards, reach, (a) => a.n);
  cards.forEach((c, i) => {
    const h = T.MathUtils.clamp((c.p.y - low) / (high - low), 0, 1);
    c.light = T.MathUtils.clamp(open[i] * 0.56 + h * 0.26 + Math.max(0, c.n.y) * 0.22 - 0.02, 0, 1);
  });
  return cards;
}

/** Bark tint: shade under the crown, moss on the upward side of the foot. */
function barkPaint(low, high, crownY, moss = 0.6, glow = '#e0a4bb') {
  const a = new T.Color(low);
  const b = new T.Color(high);
  const m = new T.Color('#8c9c50');
  const g = new T.Color(glow).multiplyScalar(1.5); // light coming through the leaves: gaps in the crown stay soft
  return (p, n, r, out) => {
    const up = T.MathUtils.clamp(p.y / crownY, 0, 1);
    out.lerpColors(a, b, up);
    out.multiplyScalar(0.7 + 0.3 * T.MathUtils.smoothstep(p.y, -0.1, 0.55));
    out.lerp(g, 0.8 * T.MathUtils.smoothstep(p.y, crownY * 0.75, crownY * 1.1));
    const patch = 0.5 + 0.5 * Math.sin(p.x * 5.1 + p.z * 4.3 + p.y * 2.7);
    out.lerp(m, moss * (1 - T.MathUtils.smoothstep(p.y, 0.05, 0.95)) * T.MathUtils.clamp(n.y * 0.9 + 0.4, 0, 1) * patch);
  };
}

const flare = (amount, ribs, twist, flute = 0.04) => (t, th, p) => {
  const foot = Math.exp(-Math.max(0, p.y) * 3.4);
  return 1 + foot * amount + Math.sin(th * ribs + twist + p.y * 1.7) * (flute + foot * 0.16);
};

// ------------------------------------------------------------------ cherry
const cherryRamp = ramp([[0, '#c983a8'], [0.3, '#e5a3c1'], [0.62, '#f6c8d9'], [1, '#ffeaef']]);

/** Spreading cherry, about 6 high and 7 wide; it leans toward +x. */
export function createCherry(rng, { cards = 1000 } = {}) {
  const lean = 0.55 + rng() * 0.35;
  const side = (rng() < 0.5 ? -1 : 1) * (0.16 + rng() * 0.14);
  const trunk = [V(0, -0.12, 0), V(-0.14, 0.45, side * 0.8), V(-0.02, 0.95, side * 1.3), V(lean * 0.34, 1.4, side * 0.3), V(lean * 0.6, 1.85, -side * 0.7), V(lean * 0.7, 2.45, -side * 0.4)];
  const clouds = [];
  const turn = rng() * TAU;
  const outer = 6;
  for (let i = 0; i < outer; i++) {
    const a = turn + ((i + (rng() - 0.5) * 0.45) / outer) * TAU;
    const d = 2.15 + rng() * 0.5;
    clouds.push({ c: V(lean + Math.cos(a) * d, 3.25 + rng() * 0.75, Math.sin(a) * d), rx: 1.02 + rng() * 0.24, ry: 0.6 + rng() * 0.14 });
  }
  for (let i = 0; i < 4; i++) {
    const a = turn + 0.5 + ((i + (rng() - 0.5) * 0.5) / 4) * TAU;
    clouds.push({ c: V(lean + Math.cos(a) * 1.2, 4.45 + rng() * 0.5, Math.sin(a) * 1.2), rx: 1.05 + rng() * 0.2, ry: 0.62 + rng() * 0.12 });
  }
  clouds.push({ c: V(lean * 1.1, 5.35, 0), rx: 1.0, ry: 0.55 });
  const nodes = growSkeleton({ rng, trunk, clouds, points: 480, step: 0.2, kill: 0.42, influence: 3, growFrom: 0.46, lift: 0.05, wander: 0.3, trunkRadius: 0.3, pipe: 2.05 });
  const wood = createWood();
  const paint = barkPaint('#c0aea4', '#a89790', 3.6);
  addWood(wood, nodes, { paint, trunkShape: flare(0.55, 5, rng() * TAU, 0.085), barkWidth: 0.95, barkLength: 0.95, minRadius: 0.0135 });
  addRoots(wood, { rng, foot: V(0, 0, 0), radius: 0.33, count: 6, reach: 1.15, paint, barkWidth: 0.95, barkLength: 0.95 });
  const shape = { rng, nodes, clouds, twig: 0.03, shift: 0.02, reach: 1.15 };
  const leaves = [
    ...dress({ ...shape, count: Math.round(cards * 0.82), size: 0.3, spread: 0.26 }),
    // Loose sprigs around the edge let the sky in
    ...dress({ ...shape, count: Math.round(cards * 0.34), size: 0.15, spread: 0.44, tipBias: 0.9, tiles: [EXTRAS[1]] })
  ];
  return { wood: woodGeometry(wood), leaves: leafGeometry(leaves, cherryRamp, rng) };
}

// ------------------------------------------------------------------ pine
const pineRamp = ramp([[0, '#1d4036'], [0.35, '#356a49'], [0.7, '#6a9a50'], [1, '#b4cb70']]);

/** Korean red pine: a winding trunk with flat, well-separated needle clouds. */
export function createPine(rng, { cards = 620 } = {}) {
  const dir = rng() * TAU;
  const at = (y, a, d) => V(Math.cos(dir + a) * d, y, Math.sin(dir + a) * d);
  const trunk = [at(-0.12, 0, 0), at(0.8, 0, 0.26), at(1.7, 0.5, 0.62), at(2.7, 2.2, 0.32), at(3.7, 3.2, 0.62), at(4.7, 4.6, 0.26), at(5.6, 0.3, 0.2)];
  const curve = new T.CatmullRomCurve3(trunk, false, 'centripetal');
  const clouds = [];
  const tiers = 8;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const p = curve.getPointAt(0.42 + u * 0.5);
    const a = dir + 1.2 + i * 2.4 + (rng() - 0.5) * 0.4;
    const d = 1.75 - u * 0.95 + rng() * 0.25;
    clouds.push({ c: V(p.x + Math.cos(a) * d, p.y + 0.12 + rng() * 0.25, p.z + Math.sin(a) * d), rx: 1.08 - u * 0.3 + rng() * 0.12, ry: 0.2 });
  }
  const top = curve.getPointAt(1);
  clouds.push({ c: V(top.x, top.y + 0.22, top.z), rx: 1.0, ry: 0.3 });
  const nodes = growSkeleton({ rng, trunk, clouds, points: 330, step: 0.2, kill: 0.38, influence: 3, growFrom: 0.36, lift: 0.02, wander: 0.16, momentum: 0.7, trunkRadius: 0.27, pipe: 2.0 });
  const wood = createWood();
  const paint = barkPaint('#b4998a', '#cf9478', 4.4, 0.5, '#a08a62');
  addWood(wood, nodes, { paint, trunkShape: flare(0.5, 4, rng() * TAU), barkWidth: 0.8, barkLength: 1.3, minRadius: 0.0135 });
  addRoots(wood, { rng, foot: V(0, 0, 0), radius: 0.3, count: 5, reach: 1.0, paint, barkWidth: 0.8, barkLength: 1.3 });
  const leaves = dress({ rng, nodes: nodes.filter((n) => clouds.some((c) => Math.hypot((n.p.x - c.c.x) / c.rx, (n.p.z - c.c.z) / c.rx) < 1.15 && Math.abs(n.p.y - c.c.y) < c.ry + 0.3)), clouds, count: cards, size: 0.25, twig: 0.05, spread: 0.2, shift: 0.1, upTilt: 0.75, roll: 0.42, reach: 0.7, tipBias: 0.55 });
  return { wood: woodGeometry(wood), leaves: leafGeometry(leaves, pineRamp, rng) };
}

// ------------------------------------------------------------------ maple
const MAPLE_RAMPS = {
  red: ramp([[0, '#5e1226'], [0.35, '#a3202e'], [0.7, '#d8452f'], [1, '#ff9a55']]),
  amber: ramp([[0, '#8a3a18'], [0.35, '#cf6a22'], [0.7, '#f0a033'], [1, '#ffdc78']]),
  green: ramp([[0, '#2c5a2a'], [0.35, '#5a8f38'], [0.7, '#93bf4c'], [1, '#d6e67e']])
};

/** Japanese maple: low forks and leaves in floating layers. */
export function createMaple(rng, { cards = 720, tone = 'red' } = {}) {
  const lean = 0.3 + rng() * 0.3;
  const trunk = [V(0, -0.12, 0), V(-0.06, 0.4, 0.05), V(0.08, 0.85, -0.05), V(lean * 0.5, 1.3, 0.04)];
  const clouds = [];
  const turn = rng() * TAU;
  [[5, 1.85, 2.15, 1.0], [5, 1.35, 3.0, 0.98], [3, 0.7, 3.8, 0.9]].forEach(([n, d, y, rx], layer) => {
    for (let i = 0; i < n; i++) {
      const a = turn + layer * 0.63 + ((i + (rng() - 0.5) * 0.4) / n) * TAU;
      const k = d * (0.88 + rng() * 0.26);
      clouds.push({ c: V(lean + Math.cos(a) * k, y + (rng() - 0.5) * 0.4, Math.sin(a) * k), rx: rx * (0.9 + rng() * 0.2), ry: 0.26 + rng() * 0.05 });
    }
  });
  clouds.push({ c: V(lean, 4.35, 0), rx: 0.75, ry: 0.28 });
  const nodes = growSkeleton({ rng, trunk, clouds, points: 430, step: 0.18, kill: 0.36, growFrom: 0.45, lift: 0.1, wander: 0.2, trunkRadius: 0.21, pipe: 2.15 });
  const wood = createWood();
  const paint = barkPaint('#b8a598', '#a08d84', 3, 0.5, '#b0554a');
  addWood(wood, nodes, { paint, trunkShape: flare(0.5, 5, rng() * TAU), barkWidth: 0.7, barkLength: 0.9, minRadius: 0.0125 });
  addRoots(wood, { rng, foot: V(0, 0, 0), radius: 0.23, count: 5, reach: 0.85, paint, barkWidth: 0.7, barkLength: 0.9 });
  const leaves = dress({ rng, nodes, clouds, count: cards, size: 0.265, twig: 0.028, spread: 0.2, shift: 0.03, upTilt: 0.6, roll: 0.5, reach: 0.9 });
  return { wood: woodGeometry(wood), leaves: leafGeometry(leaves, MAPLE_RAMPS[tone], rng) };
}

// ------------------------------------------------------------------ shrubs
const azaleaRamp = ramp([[0, '#24492b'], [0.35, '#4a8039'], [0.7, '#80ad4a'], [1, '#c2d874']]);
const hydrangeaRamp = ramp([[0, '#173b2c'], [0.4, '#336b3c'], [0.75, '#5f9a4a'], [1, '#a4c76a']]);

/** Points on a mound made of several uneven lobes; the plant is about 1 in radius. */
function mound(rng, lobes, flat) {
  const parts = [{ c: V(0, 0.34, 0), r: 0.66 }];
  const turn = rng() * TAU;
  for (let i = 0; i < lobes; i++) {
    const a = turn + ((i + (rng() - 0.5) * 0.5) / lobes) * TAU;
    const d = 0.42 + rng() * 0.2;
    parts.push({ c: V(Math.cos(a) * d, 0.24 + rng() * 0.26, Math.sin(a) * d), r: 0.36 + rng() * 0.14 });
  }
  return (count, put) => {
    for (let i = 0, tries = 0; i < count && tries < count * 14; tries++) {
      const part = parts[Math.floor(rng() * parts.length)];
      const y = 1 - rng() * 1.5;
      const s = Math.sqrt(Math.max(0, 1 - y * y));
      const a = rng() * TAU;
      const n = V(Math.cos(a) * s, y, Math.sin(a) * s);
      const p = n.clone().multiplyScalar(part.r).add(part.c);
      if (p.y < 0.03 || parts.some((o) => o !== part && p.distanceTo(o.c) < o.r * 0.9)) continue;
      p.y *= flat;
      put(p, n, i++);
    }
  };
}

function shrub(rng, { leaves, size, tiles, roll, flat, lobes, flowers, colors }) {
  const cards = [];
  const each = mound(rng, lobes, flat);
  each(leaves, (p, n) => {
    p.addScaledVector(n, -rng() * 0.12);
    const m = n.clone();
    m.y += 0.35;
    cards.push({ p, n: m.normalize(), size: size * (0.8 + rng() * 0.4), roll: (rng() * 2 - 1) * roll, tile: tiles[Math.floor(rng() * tiles.length)] });
  });
  const open = openness(cards, 0.4, (a) => a.n);
  cards.forEach((c, i) => (c.light = T.MathUtils.clamp(open[i] * 0.42 + (c.p.y / flat) * 0.55 + c.n.y * 0.14 - 0.08, 0, 1)));
  if (flowers) flowers(each, cards, colors.map((h) => new T.Color(h)));
  return cards;
}

/** Azalea cushion with flowers gathered in drifts. */
export function createAzalea(rng, { colors = ['#f08ab4', '#f7a9c8', '#ea6f9f'] } = {}) {
  const cards = shrub(rng, {
    leaves: 170, size: 0.235, tiles: CLUSTERS.slice(0, 2), roll: Math.PI, flat: 0.92, lobes: 6, colors,
    flowers: (each, list, tints) => {
      const drift = Array.from({ length: 4 }, () => V(rng() * 2 - 1, 0.5 + rng() * 0.5, rng() * 2 - 1).normalize());
      each(340, (p, n) => {
        const near = Math.max(...drift.map((d) => d.dot(n)));
        if (n.y < -0.05 || near < 0.72 + rng() * 0.26) return;
        const m = n.clone();
        m.y += 0.5;
        list.push({ p: p.addScaledVector(n, 0.05), n: m.normalize(), size: 0.082 + rng() * 0.036, roll: rng() * TAU, tile: EXTRAS[rng() < 0.6 ? 1 : 0], light: 0.62 + 0.38 * n.y, tint: tints[Math.floor(rng() * tints.length)] });
      });
    }
  });
  return { leaves: leafGeometry(cards, azaleaRamp, rng) };
}

/** Hydrangea: broad leaves under round flower heads. */
export function createHydrangea(rng, { colors = ['#8aa6f4', '#9ab6f8', '#8c97ee'] } = {}) {
  const cards = shrub(rng, {
    leaves: 120, size: 0.27, tiles: [CLUSTERS[2]], roll: Math.PI, flat: 0.98, lobes: 5, colors,
    flowers: (each, list, tints) => {
      const heads = [];
      each(120, (p, n) => {
        if (n.y < 0.08 || heads.length > 16 || heads.some((h) => h.distanceTo(p) < 0.31)) return;
        heads.push(p.clone());
        const m = n.clone();
        m.y += 0.4;
        p.addScaledVector(n, 0.2);
        for (let i = list.length - 1; i >= 0; i--) if (list[i].tile !== HEAD && list[i].p.distanceTo(p) < 0.3) list.splice(i, 1);
        list.push({ p, n: m.normalize(), size: 0.15 + rng() * 0.05, roll: (rng() - 0.5) * 2, tile: HEAD, light: 0.55 + 0.4 * n.y, tint: tints[Math.floor(rng() * tints.length)] });
      });
    }
  });
  return { leaves: leafGeometry(cards, hydrangeaRamp, rng) };
}
