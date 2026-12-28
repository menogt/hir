import * as T from 'three';

/**
 * Soft sculpting: shapes are distance functions that melt into each other, turned into one smooth skin.
 * A shape is (x, y, z) => distance (negative inside).
 */
export const blend = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const carve = (a, b, k) => {
  const h = Math.max(k - Math.abs(a + b), 0) / k;
  return Math.max(a, -b) + h * h * k * 0.25;
};

/** Ellipsoid at c with radii r, optionally turned by Euler angles. */
export function egg(c, r, turn = null) {
  const m = turn && new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)).invert().elements;
  const small = Math.min(...r);
  return (x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    if (m) [x, y, z] = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
    const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]);
    if (k0 < 1e-4) return -small;
    return (k0 * (k0 - 1)) / Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  };
}

/** Limb from a to b that changes thickness. */
export function limb(a, b, ra, rb) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  return (x, y, z) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l2));
    return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - (ra + (rb - ra) * t);
  };
}

/** Skin of a shape inside a box, as an indexed geometry with exact normals (surface nets). */
export function skin(shape, min, max, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const field = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) field[at(i, j, k)] = shape(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const id = new Int32Array(field.length).fill(-1);
  const position = [];
  const index = [];
  for (let k = 0; k < n[2] - 1; k++) {
    for (let j = 0; j < n[1] - 1; j++) {
      for (let i = 0; i < n[0] - 1; i++) {
        let count = 0;
        const sum = [0, 0, 0];
        const edge = (a, b) => {
          const fa = field[at(i + a[0], j + a[1], k + a[2])];
          const fb = field[at(i + b[0], j + b[1], k + b[2])];
          if (fa < 0 === fb < 0) return;
          const t = fa / (fa - fb);
          for (let q = 0; q < 3; q++) sum[q] += a[q] + (b[q] - a[q]) * t;
          count++;
        };
        for (const [p, q] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
          edge([0, p, q], [1, p, q]);
          edge([p, 0, q], [p, 1, q]);
          edge([p, q, 0], [p, q, 1]);
        }
        if (!count) continue;
        id[at(i, j, k)] = position.length / 3;
        position.push(min[0] + (i + sum[0] / count) * cell, min[1] + (j + sum[1] / count) * cell, min[2] + (k + sum[2] / count) * cell);
      }
    }
  }
  const quad = (a, b, c, d, flip) => (flip ? index.push(a, b, c, a, c, d) : index.push(a, c, b, a, d, c));
  for (let k = 1; k < n[2] - 1; k++) {
    for (let j = 1; j < n[1] - 1; j++) {
      for (let i = 1; i < n[0] - 1; i++) {
        const inside = field[at(i, j, k)] < 0;
        if (inside !== field[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], inside);
        if (inside !== field[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], inside);
        if (inside !== field[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], inside);
      }
    }
  }
  const normal = new Float32Array(position.length);
  const v = new T.Vector3();
  const e = cell * 0.5;
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i], position[i + 1], position[i + 2]];
    v.set(shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)).normalize().toArray(normal, i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new T.BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/**
 * Short fur: thin blades scattered over a surface, each lit like the skin it grows from, so together they
 * soften the outline without looking like spikes.
 * lengthAt(p, n) in metres (0 = bald), flow(p, n, out) = direction the fur lies in, colorAt(p, n, out)
 */
export function fur(rng, geometry, count, { lengthAt, flow, colorAt, width = 0.007 }) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const idx = geometry.index;
  const tris = idx.count / 3;
  const area = new Float32Array(tris);
  const [a, b, c, ab, ac] = Array.from({ length: 5 }, () => new T.Vector3());
  let total = 0;
  for (let i = 0; i < tris; i++) {
    a.fromBufferAttribute(pos, idx.getX(i * 3));
    ab.fromBufferAttribute(pos, idx.getX(i * 3 + 1)).sub(a);
    ac.fromBufferAttribute(pos, idx.getX(i * 3 + 2)).sub(a);
    total += ab.cross(ac).length();
    area[i] = total;
  }
  const position = [];
  const normal = [];
  const color = [];
  const [p, n, dir, side, tip] = Array.from({ length: 5 }, () => new T.Vector3());
  const col = new T.Color();
  for (let k = 0; k < count; k++) {
    const want = rng() * total;
    let lo = 0;
    let hi = tris - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (area[mid] < want) lo = mid + 1;
      else hi = mid;
    }
    let u = rng();
    let v = rng();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const ids = [0, 1, 2].map((q) => idx.getX(lo * 3 + q));
    p.set(0, 0, 0);
    n.set(0, 0, 0);
    [1 - u - v, u, v].forEach((w, q) => {
      p.addScaledVector(a.fromBufferAttribute(pos, ids[q]), w);
      n.addScaledVector(b.fromBufferAttribute(nor, ids[q]), w);
    });
    n.normalize();
    const long = lengthAt(p, n) * (0.75 + rng() * 0.5);
    if (long < 0.004) continue;
    flow(p, n, dir);
    dir.x += (rng() - 0.5) * 0.35;
    dir.y += (rng() - 0.5) * 0.35;
    dir.z += (rng() - 0.5) * 0.35;
    dir.addScaledVector(n, -dir.dot(n)).normalize().addScaledVector(n, 0.42).normalize();
    side.crossVectors(dir, n).normalize().multiplyScalar(width * (0.8 + rng() * 0.5));
    tip.copy(p).addScaledVector(dir, long);
    p.addScaledVector(n, -0.004);
    colorAt(p, n, col);
    const tone = 0.9 + rng() * 0.2;
    // Both sides are drawn, each with the skin's normal: a blade seen from behind must not turn dark or shiny
    const root = [a.copy(p).add(side), 0.94];
    const other = [b.copy(p).sub(side), 0.94];
    const end = [tip, 1.08];
    for (const [q, shade] of [root, other, end, other, root, end]) {
      position.push(q.x, q.y, q.z);
      normal.push(n.x, n.y, n.z);
      color.push(col.r * tone * shade, col.g * tone * shade, col.b * tone * shade);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return g;
}

/** Colours every vertex of a sculpted skin and gives it plain texture coordinates. Returns the same geometry. */
export function paintSkin(geometry, colorAt) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const color = new Float32Array(pos.count * 3);
  const uv = new Float32Array(pos.count * 2);
  const p = new T.Vector3();
  const n = new T.Vector3();
  const c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    colorAt(p, n, c);
    c.toArray(color, i * 3);
    uv.set([p.x * 1.7 + p.z * 1.1, p.y * 1.7], i * 2);
  }
  geometry.setAttribute('color', new T.BufferAttribute(color, 3));
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return geometry;
}
