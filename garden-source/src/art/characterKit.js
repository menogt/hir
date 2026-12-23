import * as T from 'three';

/**
 * Tools for characters that are modelled in code (characterHerbalist.js, characterSeonbi.js):
 *  - ModelBuilder collects grids, tubes and ellipsoids into ONE skinned mesh with one painted texture
 *  - createAvatarSkeleton makes the bones that createRiggedCharacterAvatar() animates
 *  - the painters draw gold embroidery (cranes, lotuses, blossoms, vines) onto a canvas
 */
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const { lerp, clamp, smoothstep } = T.MathUtils;

/** Reads a smooth curve through [[key, value...], ...] (keys ascending or descending). */
export function curve(table) {
  const t = table[0][0] <= table[table.length - 1][0] ? table : [...table].reverse();
  return (k, col = 1) => {
    if (k <= t[0][0]) return t[0][col];
    const n = t.length - 1;
    if (k >= t[n][0]) return t[n][col];
    let i = 0;
    while (k > t[i + 1][0]) i++;
    const u = (k - t[i][0]) / (t[i + 1][0] - t[i][0]);
    const p = (j) => t[clamp(j, 0, n)][col];
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  };
}

/** Bones by name with bind positions in model space: { Name: [parent, x, y, z] }. */
export function createAvatarSkeleton(spec) {
  const bones = {};
  const list = [];
  for (const [name, [parent, x, y, z]] of Object.entries(spec)) {
    const b = new T.Bone();
    b.name = name;
    b.userData.at = V(x, y, z);
    if (parent) {
      b.position.copy(b.userData.at).sub(bones[parent].userData.at);
      bones[parent].add(b);
    } else b.position.copy(b.userData.at);
    bones[name] = b;
    list.push(b);
  }
  return { root: list[0], list, index: Object.fromEntries(list.map((b, i) => [b.name, i])) };
}

export class ModelBuilder {
  constructor(boneIndex, textureSize) {
    this.bone = boneIndex;
    this.size = textureSize;
    this.position = [];
    this.uv = [];
    this.color = [];
    this.skinIndex = [];
    this.skinWeight = [];
    this.index = [];
    this.part = [];
    this.parts = 0;
    this.cloth = []; // when sitting on the floor: 1 spreads out with the skirt, 2 is its lining and stays just below
    this.onSkirt = 0;
  }

  /** `uv` in texture pixels, `weights` as { BoneName: amount } (the strongest four count), `shade` darkens. */
  vertex(p, uv, weights, shade = 1) {
    this.position.push(p.x, p.y, p.z);
    this.uv.push(uv[0] / this.size, 1 - uv[1] / this.size);
    this.color.push(shade, shade, shade);
    const w = Object.entries(weights).filter((e) => e[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((s, e) => s + e[1], 0);
    for (let i = 0; i < 4; i++) {
      this.skinIndex.push(w[i] ? this.bone[w[i][0]] : 0);
      this.skinWeight.push(w[i] ? w[i][1] / sum : 0);
    }
    this.part.push(this.parts);
    this.cloth.push(this.onSkirt);
    return this.part.length - 1;
  }

  /** Surface from fn(u, v) → { p, uv, w, shade }. Faces are turned outward by the part's own volume. */
  grid(nu, nv, fn, { flip = null } = {}) {
    const first = this.part.length;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const v = fn(i / nu, j / nv, i, j);
        this.vertex(v.p, v.uv, v.w, v.shade ?? 1);
      }
    }
    const tris = [];
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = first + j * (nu + 1) + i;
        const c = a + nu + 1;
        tris.push([a, c, a + 1], [a + 1, c, c + 1]);
      }
    }
    this.close(first, tris, flip);
  }

  close(first, tris, flip) {
    const P = (i) => V(this.position[i * 3], this.position[i * 3 + 1], this.position[i * 3 + 2]);
    const mid = V(0, 0, 0);
    for (let i = first; i < this.part.length; i++) mid.add(P(i));
    mid.divideScalar(this.part.length - first);
    let volume = 0;
    const kept = tris.filter(([a, b, c]) => {
      const [pa, pb, pc] = [P(a).sub(mid), P(b).sub(mid), P(c).sub(mid)];
      const n = pb.clone().sub(pa).cross(pc.clone().sub(pa));
      volume += pa.dot(n);
      return n.lengthSq() > 1e-16;
    });
    const turn = flip ?? volume < 0;
    for (const [a, b, c] of kept) this.index.push(a, turn ? c : b, turn ? b : c);
    this.parts++;
  }

  /**
   * Tube along `path`. `radius(t)` gives [across, thick]; `side` is the direction of "across".
   * uv: fn(u around, t along) in pixels. Ends are closed.
   */
  tube(path, radius, side, uv, w, { nu = 10, shade = () => 1, caps = true } = {}) {
    const n = path.length - 1;
    const rings = path.map((p, i) => {
      const tan = path[Math.min(n, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
      const s = (typeof side === 'function' ? side(i / n) : side).clone();
      s.addScaledVector(tan, -s.dot(tan)).normalize();
      return { p, s, up: tan.clone().cross(s), tan };
    });
    const rows = [];
    rings.forEach((r, i) => rows.push([r, i / n, 1]));
    if (caps) {
      rows.unshift([rings[0], 0, 0]);
      rows.push([rings[n], 1, 0]);
    }
    this.grid(nu, rows.length - 1, (u, _, i, j) => {
      const [r, t, open] = rows[j];
      const a = u * Math.PI * 2;
      const [across, thick] = [radius(t)].flat().length > 1 ? radius(t) : [radius(t), radius(t)];
      const p = r.p.clone().addScaledVector(r.s, Math.cos(a) * across * open).addScaledVector(r.up, Math.sin(a) * thick * open);
      return { p, uv: uv(u, t), w: typeof w === 'function' ? w(p, t) : w, shade: shade(u, t) };
    });
  }

  ellipsoid(center, radii, uv, w, { quat = null, nu = 12, nv = 8, shade = () => 1, warp = null } = {}) {
    this.grid(nu, nv, (u, v) => {
      const a = u * Math.PI * 2;
      const e = v * Math.PI;
      const d = V(Math.sin(e) * Math.sin(a), Math.cos(e), Math.sin(e) * Math.cos(a));
      const p = V(d.x * radii[0], d.y * radii[1], d.z * radii[2]);
      if (warp) warp(p, d);
      if (quat) p.applyQuaternion(quat);
      p.add(center);
      return { p, uv: typeof uv === 'function' ? uv(d, u, v) : uv, w: typeof w === 'function' ? w(p) : w, shade: shade(d) };
    });
  }

  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.skinIndex, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.skinWeight, 4));
    g.setAttribute('aCloth', new T.Float32BufferAttribute(this.cloth, 1));
    g.setIndex(this.index);
    g.computeVertexNormals();
    // Weld the normals where a part meets itself, so that no seam shows
    const n = g.attributes.normal;
    const at = new Map();
    for (let i = 0; i < this.part.length; i++) {
      const key = `${this.part[i]}|${Math.round(this.position[i * 3] * 2e4)}|${Math.round(this.position[i * 3 + 1] * 2e4)}|${Math.round(this.position[i * 3 + 2] * 2e4)}`;
      if (!at.has(key)) at.set(key, []);
      at.get(key).push(i);
    }
    const sum = V(0, 0, 0);
    for (const ids of at.values()) {
      if (ids.length < 2) continue;
      sum.set(0, 0, 0);
      for (const i of ids) sum.add(V(n.getX(i), n.getY(i), n.getZ(i)));
      if (sum.lengthSq() < 1e-8) continue;
      sum.normalize();
      for (const i of ids) n.setXYZ(i, sum.x, sum.y, sum.z);
    }
    return g;
  }
}

// ---------------------------------------------------------------------------- painting
/** Square canvas with two helpers: draw inside one region [x, y, w, h], and make a linear gradient. */
export function createPainter(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  return {
    canvas,
    g,
    inRegion([x, y, w, h], draw) {
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.translate(x, y);
      draw(w, h);
      g.restore();
    },
    fade(x0, y0, x1, y1, stops) {
      const f = g.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(([at, col]) => f.addColorStop(at, col));
      return f;
    }
  };
}

// Embroidery
const GOLD = ['#f1d27c', '#d9ab4a', '#b98a35'];
export function goldInk(g, x, y, h, colours = GOLD) {
  const ink = g.createLinearGradient(x, y - h, x, y + h);
  colours.forEach((c, i) => ink.addColorStop(i / (colours.length - 1), c));
  return ink;
}

/** Flying crane, wings up; `s` is about half its width, `dir` 1 faces right, `gap` parts the feathers. */
export function paintCrane(g, x, y, s, dir = 1, ink = goldInk(g, x, y, s), gap = null) {
  g.save();
  g.translate(x, y);
  g.scale(dir * s, s);
  g.fillStyle = g.strokeStyle = ink;
  g.lineCap = g.lineJoin = 'round';
  const feather = (ax, ay, bx, by, w) => {
    const [mx, my] = [(ax + bx) / 2 + (by - ay) * 0.12, (ay + by) / 2 - (bx - ax) * 0.12];
    for (const [colour, width] of gap ? [[gap, w + 0.05], [ink, w]] : [[ink, w]]) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo(mx, my, bx, by);
      g.stroke();
    }
    g.strokeStyle = ink;
  };
  // far wing, near wing: feathers fan out from the shoulder
  for (let i = 0; i < 6; i++) feather(0.1 - i * 0.03, 0, 0.44 - i * 0.14, -0.92 + i * 0.07, 0.075);
  for (let i = 0; i < 7; i++) feather(-0.02 - i * 0.04, 0.05, -0.62 - i * 0.05, -0.68 + i * 0.145, 0.075);
  g.beginPath(); // body
  g.ellipse(0.02, 0.1, 0.34, 0.13, -0.24, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 0.075; // neck, head, beak
  g.beginPath();
  g.moveTo(0.28, 0.02);
  g.bezierCurveTo(0.52, -0.02, 0.44, -0.3, 0.64, -0.36);
  g.stroke();
  g.beginPath();
  g.ellipse(0.67, -0.37, 0.07, 0.055, 0, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(0.72, -0.37);
  g.lineTo(0.94, -0.33);
  g.stroke();
  g.lineWidth = 0.035; // trailing legs
  for (const k of [0, 0.07]) {
    g.beginPath();
    g.moveTo(-0.24, 0.18);
    g.quadraticCurveTo(-0.5, 0.36 + k, -0.86, 0.5 + k * 2);
    g.stroke();
  }
  g.restore();
}

/** Open lotus seen from the side; fine gaps between the petals keep it readable. */
export function paintLotus(g, x, y, s, gap, ink = goldInk(g, x, y - s * 0.3, s * 0.7)) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = ink;
  g.strokeStyle = gap;
  g.lineWidth = 0.05;
  const petal = (angle, len, w) => {
    g.save();
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-w, -len * 0.35, -w * 0.8, -len * 0.75, 0, -len);
    g.bezierCurveTo(w * 0.8, -len * 0.75, w, -len * 0.35, 0, 0);
    g.fill();
    g.stroke();
    g.restore();
  };
  for (const a of [1.32, 0.98, 0.62]) for (const d of [-1, 1]) petal(a * d, 0.92 - a * 0.08, 0.24);
  for (const a of [0.34]) for (const d of [-1, 1]) petal(a * d, 0.94, 0.26);
  petal(0, 0.98, 0.27);
  g.restore();
}

export function paintBlossom(g, x, y, r, fill, heart = null) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fill;
  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate((i / 5) * Math.PI * 2);
    g.beginPath();
    g.ellipse(0, -r * 0.58, r * 0.38, r * 0.46, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  if (heart) {
    g.fillStyle = heart;
    g.beginPath();
    g.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function paintLeaf(g, x, y, len, angle, fill) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.34, len, 0);
  g.quadraticCurveTo(len * 0.5, len * 0.34, 0, 0);
  g.fill();
  g.restore();
}

/** Curling stem through `points` with a leaf on alternating sides. */
export function paintVine(g, points, width, ink, leaf = 0) {
  g.strokeStyle = ink;
  g.lineWidth = width;
  g.lineCap = 'round';
  const path = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)));
  const pts = path.getPoints(points.length * 10);
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.stroke();
  if (!leaf) return;
  for (let i = 5, k = 0; i < pts.length - 2; i += 6, k++) {
    const a = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
    paintLeaf(g, pts[i].x, pts[i].y, leaf, a + (k % 2 ? 0.9 : -0.9), ink);
  }
}
