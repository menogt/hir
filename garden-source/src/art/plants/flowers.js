import * as T from 'three';

/**
 * Garden flowers with real petals: every petal is a small curved sheet with its own colour run.
 * Heights run 0..1 inside the shader's wind, so stems bend and roots stay put.
 */
const TAU = Math.PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);

class Patch {
  position = [];
  normal = [];
  color = [];
  index = [];

  /**
   * A curved sheet. It starts at `at`, points along `yaw`, opens by `pitch` (0 = up, PI/2 = flat) and rolls
   * over by `curl` along its length. width(t) is its half width, tint(t, s, color) its colour.
   */
  sheet({ at, yaw, pitch, length, width, curl = 0, cup = 0, rows = 3, cols = 2, tint, soft = 0.45, ruffle = 0 }) {
    const base = this.position.length / 3;
    const out = V(Math.cos(yaw), 0, Math.sin(yaw));
    const side = V(-Math.sin(yaw), 0, Math.cos(yaw));
    const c = new T.Color();
    const p = at.clone();
    const dir = V(0, 0, 0);
    const n = V(0, 0, 0);
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const a = pitch + curl * t;
      dir.copy(out).multiplyScalar(Math.sin(a)).add(V(0, Math.cos(a), 0));
      n.copy(out).multiplyScalar(-Math.cos(a)).add(V(0, Math.sin(a), 0));
      const w = width(t);
      for (let j = 0; j <= cols; j++) {
        const s = (j / cols) * 2 - 1;
        const lift = s * s * cup * w + Math.sin(t * 5 + s * 3.4 + yaw * 3) * ruffle * t * Math.abs(s);
        const q = p.clone().addScaledVector(side, s * w).addScaledVector(n, lift);
        this.position.push(q.x, q.y, q.z);
        const m = n.clone().addScaledVector(side, -s * cup * 1.1);
        m.y = Math.max(m.y, 0.3); // light always comes from above, also into a closed bowl
        m.lerp(V(0, 1, 0), soft).normalize();
        this.normal.push(m.x, m.y, m.z);
        tint(t, s, c);
        this.color.push(c.r, c.g, c.b);
      }
      p.addScaledVector(dir, length / rows);
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = base + i * (cols + 1) + j;
        const b = a + cols + 1;
        this.index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    return p;
  }

  stem(from, to, r, low, high) {
    const base = this.position.length / 3;
    const mid = from.clone().lerp(to, 0.5).add(V((to.x - from.x) * -0.18, 0, (to.z - from.z) * -0.18));
    const cl = new T.Color(low);
    const ch = new T.Color(high);
    const c = new T.Color();
    [from, mid, to].forEach((p, i) => {
      for (let j = 0; j < 3; j++) {
        const a = (j / 3) * TAU;
        const k = r * (1 - i * 0.18);
        this.position.push(p.x + Math.cos(a) * k, p.y, p.z + Math.sin(a) * k);
        this.normal.push(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6);
        c.lerpColors(cl, ch, i / 2);
        this.color.push(c.r, c.g, c.b);
      }
    });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const a = base + i * 3 + j;
      const b = base + i * 3 + ((j + 1) % 3);
      this.index.push(a, b, b + 3, a, b + 3, a + 3);
    }
  }

  /** Small dome of stamens */
  button(at, r, h, low, high, sides = 7) {
    const base = this.position.length / 3;
    const cl = new T.Color(low);
    const ch = new T.Color(high);
    this.position.push(at.x, at.y + h, at.z);
    this.normal.push(0, 1, 0);
    this.color.push(ch.r, ch.g, ch.b);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      this.position.push(at.x + Math.cos(a) * r, at.y, at.z + Math.sin(a) * r);
      this.normal.push(Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7);
      this.color.push(cl.r, cl.g, cl.b);
    }
    for (let j = 0; j < sides; j++) this.index.push(base, base + 1 + ((j + 1) % sides), base + 1 + j);
  }

  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    return g;
  }
}

const fade = (stops) => {
  const cols = stops.map((h) => new T.Color(h));
  return (t, s, out) => {
    const f = Math.min(0.9999, t) * (cols.length - 1);
    const i = Math.floor(f);
    return out.lerpColors(cols[i], cols[i + 1], f - i).multiplyScalar(0.95 + 0.05 * s * s);
  };
};
/** Broad, rounded petal: widest past the middle */
const broad = (w) => (t) => w * (0.22 + 0.78 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.02 + 0.8 * Math.pow(t, 0.85))), 0.8)) * (t > 0.99 ? 0.7 : 1);
const oval = (w, sharp = 1) => (t) => w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.86)), sharp);

function stand(rng, count, spread, minH, maxH) {
  const turn = rng() * TAU;
  return Array.from({ length: count }, (_, i) => {
    const a = turn + (i / count) * TAU + (rng() - 0.5) * 0.5;
    const d = count === 1 ? 0 : spread * (0.45 + rng() * 0.6);
    return { foot: V(Math.cos(a) * d * 0.35, -0.02, Math.sin(a) * d * 0.35), head: V(Math.cos(a) * d, minH + rng() * (maxH - minH), Math.sin(a) * d), a };
  });
}

function leafRing(g, rng, count, length, width, colors, pitch = 0.75, curl = 0.8) {
  const turn = rng() * TAU;
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * TAU + (rng() - 0.5) * 0.6;
    g.sheet({ at: V(Math.cos(a) * 0.03, rng() * 0.05, Math.sin(a) * 0.03), yaw: a, pitch: pitch * (0.7 + rng() * 0.6), curl, length: length * (0.75 + rng() * 0.45), width: oval(width), cup: 0.35, rows: 3, tint: fade(colors), soft: 0.5 });
  }
}

/** Peony: a heavy bowl of layered petals. */
export function createPeony(rng, { petals = ['#c23f78', '#ea7fa9', '#ffd3e1'] } = {}) {
  const g = new Patch();
  leafRing(g, rng, 11, 0.36, 0.075, ['#1f4a2c', '#3f7a3a', '#79a84c'], 0.95, 0.5);
  for (const { foot, head, a } of stand(rng, 3, 0.24, 0.36, 0.52)) {
    g.stem(foot, head, 0.012, '#2d5a2c', '#5d8f3e');
    for (const [n, pitch, len, wide, curl, up] of [[6, 1.55, 0.16, 0.088, -0.95, 0], [6, 1.3, 0.16, 0.084, -1.45, 0.004], [6, 1.05, 0.145, 0.072, -1.45, 0.008], [5, 0.7, 0.125, 0.056, -1.1, 0.012]]) {
      const turn = rng() * TAU;
      for (let i = 0; i < n; i++) {
        g.sheet({ at: head.clone().add(V(0, up, 0)), yaw: turn + a + (i / n) * TAU, pitch: pitch * (0.94 + rng() * 0.12), curl, length: len * (0.92 + rng() * 0.16), width: broad(wide), cup: 0.34, rows: 3, cols: 4, tint: fade(petals), soft: 0.5, ruffle: 0.02 });
      }
    }
    g.button(head.clone().add(V(0, 0.03, 0)), 0.024, 0.045, '#e0a030', '#ffe48a');
  }
  return g.geometry();
}

/** Iris: three falling petals, three standing ones, sword leaves. */
export function createIris(rng, { petals = ['#4a3aa8', '#6f63d8', '#a9a4f4'] } = {}) {
  const g = new Patch();
  for (let i = 0; i < 9; i++) {
    const a = rng() * TAU;
    g.sheet({ at: V(Math.cos(a) * 0.08, -0.02, Math.sin(a) * 0.08), yaw: a, pitch: 0.1 + rng() * 0.24, curl: 0.35, length: 0.42 + rng() * 0.28, width: (t) => 0.019 * (1 - t * t), cup: 0.3, rows: 3, tint: fade(['#2a5a34', '#4d8a42', '#93bd5c']), soft: 0.45 });
  }
  for (const { foot, head, a } of stand(rng, 4, 0.19, 0.5, 0.74)) {
    g.stem(foot, head, 0.009, '#2d5a2c', '#5f9440');
    const fall = (t, s, out) => {
      fade(petals)(t, s, out);
      if (t < 0.4 && Math.abs(s) < 0.1) out.set('#ffd65a');
      return out;
    };
    for (let i = 0; i < 3; i++) {
      const yaw = a + (i / 3) * TAU;
      g.sheet({ at: head, yaw, pitch: 0.85, curl: 1.75, length: 0.17, width: oval(0.052, 0.7), cup: -0.18, rows: 4, tint: fall, soft: 0.4, ruffle: 0.008 });
      g.sheet({ at: head, yaw: yaw + TAU / 6, pitch: 0.42, curl: -0.85, length: 0.13, width: oval(0.038, 0.8), cup: 0.3, rows: 3, tint: fade(petals), soft: 0.3 });
    }
  }
  return g.geometry();
}

/** Cosmos: tall, airy, wide open. */
export function createCosmos(rng, { petals = ['#f8b6d2', '#ffd9e8', '#fff3f8'] } = {}) {
  const g = new Patch();
  for (let i = 0; i < 12; i++) {
    const a = rng() * TAU;
    g.sheet({ at: V(0, 0.02 + rng() * 0.2, 0), yaw: a, pitch: 0.5 + rng() * 0.5, curl: 0.5, length: 0.2 + rng() * 0.12, width: (t) => 0.012 * (1 - t), rows: 2, tint: fade(['#3c6f34', '#86b254']), soft: 0.5 });
  }
  for (const { foot, head } of stand(rng, 5, 0.26, 0.42, 0.74)) {
    g.stem(foot, head, 0.006, '#3c6f34', '#79a84a');
    const turn = rng() * TAU;
    const tilt = 0.3 + rng() * 0.35;
    const face = rng() * TAU;
    for (let i = 0; i < 8; i++) {
      const yaw = turn + (i / 8) * TAU;
      g.sheet({ at: head, yaw, pitch: 1.3 + Math.cos(yaw - face) * tilt, curl: 0.12, length: 0.092, width: (t) => 0.041 * Math.pow(Math.min(1, t * 1.25 + 0.06), 0.7) * (t > 0.99 ? 0.72 : 1), cup: 0.14, rows: 2, tint: fade(petals), soft: 0.7 });
    }
    g.button(head.clone().add(V(0, 0.002, 0)), 0.022, 0.018, '#e08a20', '#ffd95c', 6);
  }
  return g.geometry();
}

/** Daisies: a low, bright carpet. */
export function createDaisy(rng) {
  const g = new Patch();
  leafRing(g, rng, 9, 0.13, 0.024, ['#2f6a34', '#6fa648'], 1.1, 0.4);
  for (const { foot, head } of stand(rng, 7, 0.24, 0.12, 0.26)) {
    g.stem(foot, head, 0.005, '#3c7a34', '#7fae4c');
    const turn = rng() * TAU;
    for (let i = 0; i < 10; i++) g.sheet({ at: head, yaw: turn + (i / 10) * TAU, pitch: 1.36, curl: 0.15, length: 0.058, width: oval(0.0135, 0.6), rows: 1, cols: 1, tint: fade(['#f2ecf4', '#ffffff']), soft: 0.5 });
    g.button(head, 0.019, 0.016, '#f0a628', '#ffe06a', 6);
  }
  return g.geometry();
}

/** Blue sage: upright spikes that give a bed its height. */
export function createSage(rng, { petals = ['#4c46b4', '#8a86ee'] } = {}) {
  const g = new Patch();
  leafRing(g, rng, 9, 0.24, 0.03, ['#2f5a3a', '#7ea05c'], 0.7, 0.6);
  for (const { foot, head } of stand(rng, 6, 0.2, 0.5, 0.78)) {
    g.stem(foot, head, 0.007, '#3a6a3a', '#6a6ab8');
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const at = foot.clone().lerp(head, 0.46 + t * 0.54);
      for (let i = 0; i < 3; i++) g.sheet({ at, yaw: k * 1.1 + (i / 3) * TAU, pitch: 0.95, curl: 0.7, length: 0.066 * (1 - t * 0.55), width: (u) => 0.026 * (1 - t * 0.5) * (1 - u * 0.75), rows: 1, tint: fade(petals), soft: 0.4 });
    }
  }
  return g.geometry();
}
