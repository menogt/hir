import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Weathered granite with bevelled edges.
 *
 * A rock is a convex solid bounded by a handful of cleave planes. Points are pushed out from the
 * centre to a "soft" maximum of those planes: faces stay flat, and the edges between them round off.
 * Normals come from the same formula, so the bevels shade smoothly at a low triangle count.
 */
function createStone({ rng, detail, planes, bevel, centre, size, floor }) {
  const cuts = [];
  // One broad, slightly tilted top for moss to sit on, then steep sides in rough strata, then the odd chip
  cuts.push({ n: new T.Vector3((rng() - 0.5) * 0.3, 1, (rng() - 0.5) * 0.3).normalize(), d: 0.72 });
  for (let i = 0; i < planes; i++) {
    const a = (i / planes) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const ny = i % 3 === 2 ? 0.5 + rng() * 0.25 : -0.04 + rng() * 0.34;
    const s = Math.sqrt(1 - ny * ny);
    cuts.push({ n: new T.Vector3(Math.cos(a) * s, ny, Math.sin(a) * s), d: 0.72 + rng() * 0.24 });
  }
  cuts.push({ n: new T.Vector3(0, -1, 0), d: 0.6 });
  cuts.forEach((c) => {
    c.tone = 0.86 + rng() * 0.24;
    c.warm = rng();
    c.u = new T.Vector3().crossVectors(Math.abs(c.n.y) > 0.8 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), c.n).normalize();
    c.v = new T.Vector3().crossVectors(c.n, c.u);
    c.shift = rng();
  });

  const base = new T.IcosahedronGeometry(1, detail);
  const bp = base.attributes.position;
  const position = [];
  const normal = [];
  const color = [];
  const uv = [];
  const dir = new T.Vector3();
  const n = new T.Vector3();
  const mid = new T.Vector3();
  const c = new T.Color();
  const cDeep = new T.Color('#4b515c');
  const cStone = new T.Color('#87929a');
  const cLight = new T.Color('#bfc8ca');
  const place = (i) => {
    dir.fromBufferAttribute(bp, i).normalize();
    let sum = 0;
    for (const k of cuts) sum += Math.pow(Math.max(0, dir.dot(k.n)) / k.d, bevel);
    return dir.multiplyScalar(Math.pow(sum, -1 / bevel));
  };
  const tri = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  for (let i = 0; i < bp.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(tri[k].copy(place(i + k)));
    mid.multiplyScalar(1 / 3);
    if (Math.max(tri[0].y, tri[1].y, tri[2].y) < floor) continue; // buried in the bank
    let face = cuts[0];
    for (const k of cuts) if (mid.dot(k.n) / k.d > mid.dot(face.n) / face.d) face = k;
    for (const p of tri) {
      n.set(0, 0, 0);
      let first = 0;
      let second = 0;
      for (const k of cuts) {
        const t = Math.max(0, p.dot(k.n)) / k.d;
        n.addScaledVector(k.n, Math.pow(t, bevel - 1) / k.d);
        if (t > first) [first, second] = [t, first];
        else if (t > second) second = t;
      }
      n.normalize();
      const edge = T.MathUtils.smoothstep(second / first, 0.86, 1); // worn, paler ridges
      const h = T.MathUtils.clamp((p.y - floor) / 0.95, 0, 1);
      const t = T.MathUtils.clamp(h * 0.62 + n.y * 0.3 + 0.1 + edge * 0.16, 0, 1);
      if (t < 0.5) c.lerpColors(cDeep, cStone, t * 2);
      else c.lerpColors(cStone, cLight, t * 2 - 1);
      c.multiplyScalar(face.tone);
      position.push(p.x * size[0] + centre[0], p.y * size[1] + centre[1], p.z * size[2] + centre[2]);
      n.set(n.x / size[0], n.y / size[1], n.z / size[2]).normalize();
      normal.push(n.x, n.y, n.z);
      color.push(c.r * (0.96 + face.warm * 0.06), c.g, c.b * (1.05 - face.warm * 0.07));
      uv.push(p.dot(face.u) * 0.42 + face.shift, p.dot(face.v) * 0.42 + face.shift * 1.7);
    }
  }
  base.dispose();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}

/** A boulder about 1 unit in radius: one main block with two smaller ones split off its flank. */
export function createBoulderGeometry(rng) {
  const parts = [
    createStone({ rng, detail: 4, planes: 8, bevel: 22, centre: [-0.1, 0.08, 0.02], size: [0.88, 1.0, 0.84], floor: -0.55 }),
    createStone({ rng, detail: 2, planes: 6, bevel: 14, centre: [0.58, -0.14, 0.3], size: [0.48, 0.58, 0.46], floor: -0.62 }),
    createStone({ rng, detail: 2, planes: 6, bevel: 14, centre: [0.28, -0.18, -0.6], size: [0.4, 0.48, 0.36], floor: -0.62 })
  ];
  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return g;
}

/** Small worn cobble for path edges. */
export function createCobbleGeometry(rng) {
  return createStone({ rng, detail: 1, planes: 5, bevel: 8, centre: [0, 0, 0], size: [1, 1, 1], floor: -0.2 });
}
