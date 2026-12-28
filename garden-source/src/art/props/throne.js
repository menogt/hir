import * as T from 'three';
import { TAU, ball, board, outline, rbox, rod, turned } from './kit.js';
import { blend, carve, egg, limb, skin } from './sculpt.js';
import { rug, silkCushion } from './teaRoom.js';

const RED = '#a8392f';
const DEEP = '#742529';
const GOLD = '#dfa945';
const PALE_GOLD = '#f6d98a';
const SAGE = '#6f9d86';
const BLUE = '#355f86';

/** Curl of gold, like a cloud or a vine, in x/y. dir: -1 or 1. */
function curl(kit, at, size, dir, thick = 0.09) {
  const pts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const a = 0.2 + t * 5.2;
    const r = 0.5 * (1 - t * 0.78);
    return [dir * (0.5 - Math.cos(a) * r), Math.sin(a) * r, 0];
  });
  kit.add('shine', rod([[dir * -0.55, -0.32, 0], ...pts], (t) => thick * (0.55 + 0.6 * t), size < 0.16 ? { sides: 4, segs: 9 } : { sides: 5, segs: 13 }).scale(1, 1, 0.6), GOLD, { at, scale: size });
}

/** Head of a friendly dragon looking along +z, its neck reaching down and back. */
function dragonHead(kit, at, scale) {
  const parts = [[egg([0, -0.012, 0.14], [0.068, 0.05, 0.11]), 0.07], [egg([0, 0.018, 0.225], [0.062, 0.036, 0.036]), 0.04]];
  for (const s of [-1, 1]) {
    parts.push([egg([s * 0.056, 0.07, 0.07], [0.036, 0.026, 0.05]), 0.03], [egg([s * 0.085, -0.03, 0.03], [0.035, 0.04, 0.06]), 0.04]);
  }
  parts.push([egg([0, -0.075, 0.13], [0.05, 0.022, 0.095]), 0.035]);
  const skull = egg([0, 0, 0], [0.1, 0.09, 0.12]);
  const mouth = egg([0, -0.05, 0.215], [0.08, 0.011, 0.11]);
  const throat = [limb([0, -0.02, -0.03], [0, -0.17, -0.11], 0.085, 0.1), limb([0, -0.17, -0.11], [0, -0.32, -0.08], 0.1, 0.115)];
  const shape = (x, y, z) => {
    const head = parts.reduce((d, [part, k]) => blend(d, part(x, y, z), k), skull(x, y, z));
    return blend(carve(head, mouth(x, y, z), 0.012), blend(throat[0](x, y, z), throat[1](x, y, z), 0.05), 0.05);
  };
  const g = skin(shape, [-0.16, -0.42, -0.26], [0.16, 0.14, 0.3], 0.025);
  kit.inside(at, 0, () => {
    kit.add('shine', g, '#cf9433', { top: PALE_GOLD, paint: (c, k, p) => {
      // Rows of scales down the neck
      if (p.z < 0 || p.y < -0.12) c.multiplyScalar(0.86 + 0.2 * Math.abs(Math.sin(p.y * 62 + (Math.sin(Math.atan2(p.x, p.z) * 9) > 0 ? 1.57 : 0))));
      if (p.z > 0.1 && p.y < -0.043 && p.y > -0.062) c.set('#8f2d2b');
    } });
    for (const s of [-1, 1]) {
      kit.add('shine', ball(0.021, 12, 9), '#fffaf0', { at: [s * 0.067, 0.045, 0.104], shade: false });
      kit.add('shine', ball(0.0115, 10, 8), '#2a1b22', { at: [s * 0.072, 0.047, 0.121], shade: false });
      kit.add('shine', ball(0.009, 8, 6), '#8f2d2b', { at: [s * 0.026, 0.03, 0.253], shade: false });
      kit.add('shine', rod([[s * 0.045, 0.07, 0], [s * 0.07, 0.14, -0.05], [s * 0.065, 0.19, -0.12], [s * 0.1, 0.24, -0.15]], (t) => 0.017 * (1.1 - t * 0.85), { sides: 7 }), PALE_GOLD);
      kit.add('shine', rod([[s * 0.068, 0.11, -0.028], [s * 0.12, 0.14, -0.03], [s * 0.145, 0.175, -0.05]], (t) => 0.011 * (1.1 - t * 0.8), { sides: 6 }), PALE_GOLD);
      kit.add('shine', rod([[s * 0.045, 0.012, 0.235], [s * 0.1, 0.0, 0.27], [s * 0.135, 0.05, 0.25], [s * 0.17, 0.06, 0.2]], (t) => 0.0065 * (1.1 - t * 0.7), { sides: 5 }), PALE_GOLD);
      // Mane
      for (let i = 0; i < 4; i++) {
        const y = -0.02 - i * 0.075;
        kit.add('shine', rod([[s * 0.07, y, -0.06 - i * 0.015], [s * 0.12, y - 0.005, -0.13], [s * (0.115 + 0.015 * i), y + 0.055, -0.2]], (t) => 0.024 * Math.sin(Math.PI * (0.25 + t * 0.72)), { sides: 6 }), i % 2 ? '#c4552f' : '#b23d34', { top: '#e88c4c' });
      }
    }
    for (let i = 0; i < 5; i++) kit.add('shine', new T.ConeGeometry(0.022, 0.06, 6), '#c4552f', { at: [0, 0.085 - i * 0.07, -0.105 - Math.min(i, 2) * 0.048], rot: [-0.9 - i * 0.14, 0, 0] });
  }, scale);
}

/** Recessed panel with a gold frame, in x/y facing +z. */
function panel(kit, x, y, z, w, h, color = DEEP) {
  kit.add('paint', rbox(w, h, 0.02, 0.006), color, { at: [x, y, z] });
  // The low panels around the platform get plain strips, the ones on the backrest rounded
  const strip = (a, b) => (h < 0.3 ? new T.BoxGeometry(a, b, 0.036) : rbox(a, b, 0.036, 0.008));
  for (const s of [-1, 1]) {
    kit.add('shine', strip(w + 0.03, 0.024), GOLD, { at: [x, y + (s * h) / 2, z + 0.006] });
    kit.add('shine', strip(0.024, h + 0.03), GOLD, { at: [x + (s * w) / 2, y, z + 0.006] });
  }
}

/** Lotus seen from the front: a fan of petals, fewer on the small ones. */
function lotus(kit, x, y, z, r, color = GOLD, heart = PALE_GOLD) {
  const small = r < 0.15;
  for (const [n, k, back] of small ? [[5, 1, 0], [3, 0.66, 0.012]] : [[7, 1, 0], [5, 0.66, 0.012]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.7;
      kit.add('shine', new T.SphereGeometry(r * (small ? 0.3 : 0.24) * k, small ? 4 : 6, small ? 3 : 4).scale(0.72, 1.6, 0.36).translate(0, r * 0.5 * k, 0), back ? heart : color, { at: [x, y, z + back], rot: [0, 0, -a] });
    }
  }
}

/** Bud on top of a post. */
const bud = (kit, at, s = 1, color = GOLD) => kit.add('shine', turned([[0, 0], [0.05, 0.005], [0.055, 0.02], [0.032, 0.035], [0.055, 0.065], [0.058, 0.1], [0.03, 0.15], [0, 0.18]], 14), color, { at, scale: s, top: PALE_GOLD });

/**
 * Royal seat for two on its red platform, under a canopy. The origin is on the hall's floor below the middle of
 * the seat; it faces +z. The cushions belong to the seats in layout.js (x = ±0.92, their top at y = 0.88).
 */
export function buildThrone({ kit }) {
  const D = 0.08; // middle of the platform

  // ---- platform with carved panels, carpet and steps
  kit.add('paint', rbox(6.4, 0.36, 2.9, 0.02), RED, { at: [0, 0.18, D] });
  kit.add('wood', rbox(6.7, 0.09, 3.2, 0.03, 2), '#6a3d32', { at: [0, 0.045, D] });
  for (const y of [0.105, 0.362]) kit.add('shine', rbox(6.44, 0.03, 2.94, 0.012), GOLD, { at: [0, y, D] });
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.79;
    if (Math.abs(x) < 1.1) continue; // behind the steps
    panel(kit, x, 0.234, D + 1.452, 0.62, 0.17);
    lotus(kit, x, 0.172, D + 1.468, 0.11);
    for (const s of [-1, 1]) curl(kit, [x + s * 0.13, 0.222, D + 1.468], 0.13, s);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      kit.inside([s * 3.2, 0, D + (i - 1) * 0.92], (s * Math.PI) / 2, () => {
        panel(kit, 0, 0.234, 0.002, 0.74, 0.17);
        lotus(kit, 0, 0.172, 0.018, 0.11);
      });
    }
  }
  const red = new T.Color('#9c3038');
  const gold = new T.Color('#e2b662');
  const navy = new T.Color('#2f4f78');
  rug(kit, 6.1, 2.66, 0.11, '#b8434a', (c, x, z) => {
    const edge = Math.min(3.05 - Math.abs(x), 1.33 - Math.abs(z));
    if (edge < 0.08 || (edge > 0.26 && edge < 0.33)) c.copy(gold);
    else if (edge < 0.26) c.copy(navy);
    else {
      const [u, v] = [((x + 9.1) % 0.7) - 0.35, ((z + 9.1) % 0.7) - 0.35];
      const r = Math.hypot(u, v);
      if (r < 0.13 + 0.05 * Math.cos(Math.atan2(v, u) * 4)) c.lerp(gold, 0.55);
      else if (Math.abs(Math.abs(u) + Math.abs(v) - 0.33) < 0.035) c.copy(red);
    }
  }, { at: [0, 0.38, D] });
  kit.add('wood', rbox(2.4, 0.18, 0.55, 0.025, 2), '#7a4637', { at: [0, 0.09, D + 1.65], top: '#94573f' });
  kit.add('paint', rbox(1.5, 0.012, 0.57, 0.004), '#b8434a', { at: [0, 0.185, D + 1.65] });
  for (const s of [-1, 1]) {
    kit.add('shine', rbox(0.05, 0.016, 0.572, 0.004), GOLD, { at: [s * 0.73, 0.187, D + 1.65] });
    kit.add('paint', board(outline((o) => {
      o.moveTo(-0.3, 0);
      o.lineTo(0.3, 0);
      o.quadraticCurveTo(0.31, 0.16, 0.2, 0.2);
      o.quadraticCurveTo(0.06, 0.24, -0.02, 0.36);
      o.quadraticCurveTo(-0.1, 0.46, -0.3, 0.44);
    }), 0.12, 0.018, 8), RED, { at: [s * 1.27, 0, D + 1.68], rot: [0, -Math.PI / 2, 0] });
    kit.add('shine', rod([[s * 1.27, 0.445, D + 1.4], [s * 1.27, 0.43, D + 1.58], [s * 1.27, 0.24, D + 1.76], [s * 1.27, 0.2, D + 1.9], [s * 1.27, 0.03, D + 1.985]], 0.02, { sides: 7, segs: 20 }), GOLD);
  }

  // ---- seat: short curved legs, scalloped apron, carved front
  for (const x of [-1.62, -0.55, 0.55, 1.62]) {
    for (const z of [-0.52, 0.55]) kit.add('shine', rod([[x, 0.56, z], [x, 0.5, z + 0.05], [x, 0.43, z + 0.02], [x, 0.39, z + 0.06]], (t) => 0.075 - 0.035 * Math.sin(t * Math.PI * 0.8), { sides: 9 }), GOLD);
  }
  kit.add('paint', rbox(3.5, 0.2, 1.26, 0.03, 2), RED, { at: [0, 0.58, 0], top: '#c2503f' });
  kit.add('paint', board(outline((o) => {
    o.moveTo(-1.7, 0.02);
    for (let i = 0; i < 17; i++) o.quadraticCurveTo(-1.7 + (i + 0.5) * 0.2, i % 2 ? -0.1 : -0.15, -1.7 + (i + 1) * 0.2, i === 16 ? 0.02 : -0.05);
    o.lineTo(1.7, 0.08);
    o.lineTo(-1.7, 0.08);
  }), 0.05, 0.01, 5), DEEP, { at: [0, 0.5, 0.63] });
  kit.add('shine', rbox(3.68, 0.075, 1.44, 0.03, 2), '#d39a3a', { at: [0, 0.715, 0] });
  kit.add('shine', rbox(3.54, 0.022, 1.3, 0.008), GOLD, { at: [0, 0.665, 0] });
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.84;
    panel(kit, x, 0.58, 0.63, 0.66, 0.11);
    for (const s of [-1, 1]) curl(kit, [x + s * 0.05, 0.582, 0.648], 0.1, s);
  }
  for (const s of [-1, 1]) silkCushion(kit, [s * 0.92, 0.745, 0.06], { w: 1.12, d: 0.96, h: 0.135, color: '#8f2c36', light: '#c64a50' });

  // ---- back: a shaped board with gold edge, three carved panels and a sun over the middle
  const back = (inset) => outline((o) => {
    const w = 1.74 - inset;
    o.moveTo(-w, 0);
    o.lineTo(w, 0);
    o.lineTo(w, 1.14 - inset);
    o.bezierCurveTo(w, 1.36 - inset, 1.36, 1.26 - inset, 1.2, 1.36 - inset);
    o.bezierCurveTo(1.0, 1.5 - inset, 0.86, 1.36 - inset, 0.66, 1.46 - inset);
    o.bezierCurveTo(0.44, 1.6 - inset, 0.34, 1.78 - inset, 0, 1.8 - inset);
    o.bezierCurveTo(-0.34, 1.78 - inset, -0.44, 1.6 - inset, -0.66, 1.46 - inset);
    o.bezierCurveTo(-0.86, 1.36 - inset, -1.0, 1.5 - inset, -1.2, 1.36 - inset);
    o.bezierCurveTo(-1.36, 1.26 - inset, -w, 1.36 - inset, -w, 1.14 - inset);
  });
  kit.add('shine', board(back(0), 0.15, 0.03, 10), GOLD, { at: [0, 0.74, -0.57] });
  kit.add('paint', board(back(0.07), 0.19, 0.012, 10), RED, { at: [0, 0.74, -0.57], top: '#bf4a3b' });
  const z = -0.468;
  for (const [x, w, h] of [[-1.13, 0.86, 0.84], [0, 1.16, 0.98], [1.13, 0.86, 0.84]]) panel(kit, x, 0.98 + h / 2, z, w, h);
  // Side panels: a peony between clouds
  for (const s of [-1, 1]) {
    const x = s * 1.13;
    kit.blossom('shine', 0.25, PALE_GOLD, '#c4552f', { at: [x, 1.42, z + 0.02], scale: [1, 1, 0.45] });
    kit.blossom('shine', 0.15, GOLD, PALE_GOLD, { at: [x, 1.42, z + 0.05], rot: [0, 0, 0.6], scale: [1, 1, 0.45] });
    for (const q of [-1, 1]) {
      curl(kit, [x + q * 0.17, 1.16, z + 0.02], 0.2, q);
      curl(kit, [x + q * 0.19, 1.68, z + 0.02], 0.16, q);
    }
  }
  // Middle panel: the sun over waves, held by clouds
  kit.add('shine', new T.CylinderGeometry(0.2, 0.2, 0.03, 32).rotateX(Math.PI / 2), '#e0572f', { at: [0, 1.6, z + 0.02], top: '#f08a45' });
  kit.add('shine', new T.TorusGeometry(0.215, 0.018, 6, 28), PALE_GOLD, { at: [0, 1.6, z + 0.025] });
  for (let i = 0; i < 12; i++) kit.add('shine', new T.ConeGeometry(0.02, 0.09, 6).translate(0, 0.29, 0), GOLD, { at: [0, 1.6, z + 0.02], rot: [0, 0, (i / 12) * TAU], scale: [1, 1, 0.6] });
  for (const s of [-1, 1]) {
    curl(kit, [s * 0.27, 1.27, z + 0.02], 0.27, s);
    curl(kit, [s * 0.4, 1.72, z + 0.02], 0.15, s);
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 7 - row; i++) {
      const x = (i - (6 - row) / 2) * 0.155;
      for (const r of [0.075, 0.04]) kit.add('shine', new T.TorusGeometry(r, 0.009, 4, 9, Math.PI), row ? PALE_GOLD : GOLD, { at: [x, 1.0 + row * 0.07, z + 0.018 + (row ? 0 : 0.008)] });
    }
  }
  // Crest
  lotus(kit, 0, 2.24, z + 0.02, 0.24);
  for (const s of [-1, 1]) {
    curl(kit, [s * 0.33, 2.17, z + 0.02], 0.17, s);
    curl(kit, [s * 0.98, 2.03, z - 0.005], 0.1, -s);
    kit.add('shine', turned([[0.07, 0], [0.075, 0.03], [0.06, 0.06], [0.06, 1.24], [0.078, 1.27], [0.07, 1.31], [0, 1.31]], 14, { sharp: true }), GOLD, { at: [s * 1.74, 0.74, -0.55] });
    bud(kit, [s * 1.74, 2.04, -0.55], 1.5);
  }
  bud(kit, [0, 2.52, -0.57], 1.7);

  // ---- arms ending in dragon heads
  for (const s of [-1, 1]) {
    kit.add('paint', board(outline((o) => {
      o.moveTo(-0.6, 0);
      o.lineTo(0.62, 0);
      o.quadraticCurveTo(0.66, 0.2, 0.56, 0.34);
      o.quadraticCurveTo(0.42, 0.5, 0.2, 0.48);
      o.quadraticCurveTo(-0.2, 0.46, -0.6, 0.72);
    }), 0.14, 0.018, 8), RED, { at: [s * 1.68, 0.75, 0], rot: [0, -Math.PI / 2, 0], top: '#bf4a3b' });
    kit.add('shine', rod([[s * 1.68, 1.5, -0.56], [s * 1.68, 1.32, -0.28], [s * 1.68, 1.25, 0.1], [s * 1.68, 1.25, 0.36], [s * 1.68, 1.18, 0.5]], (t) => 0.062 + 0.025 * t, { sides: 9, segs: 22 }), GOLD, { top: PALE_GOLD });
    for (const q of [-1, 1]) {
      kit.inside([s * 1.68 + q * 0.076, 0.98, 0.06], (q * Math.PI) / 2, () => {
        lotus(kit, 0, -0.1, 0, 0.2);
        for (const e of [-1, 1]) curl(kit, [e * 0.2, 0.0, 0], 0.17, e);
      });
    }
    lotus(kit, s * 1.68, 0.8, 0.665, 0.19);
    dragonHead(kit, [s * 1.68, 1.47, 0.52], 1.12);
  }

  // ---- footstool
  kit.add('wood', rbox(2.16, 0.075, 0.42, 0.025, 2), '#7a4637', { at: [0, 0.515, 0.92], top: '#94573f' });
  kit.add('paint', rbox(2.0, 0.05, 0.34, 0.022, 2), '#b8434a', { at: [0, 0.572, 0.92], top: '#d9696a' });
  kit.add('shine', rbox(2.2, 0.022, 0.46, 0.008), GOLD, { at: [0, 0.546, 0.92] });
  for (const x of [-0.98, 0, 0.98]) for (const q of [-0.16, 0.16]) kit.add('shine', turned([[0.05, 0], [0.03, 0.04], [0.045, 0.1], [0, 0.1]], 10), GOLD, { at: [x, 0.385, 0.92 + q] });

  // ---- canopy: four lacquered posts with gold vines, hanging valance, brackets and a crown of clouds
  for (const x of [-2.85, 2.85]) {
    for (const [i, pz] of [D - 1.15, D + 1.15].entries()) {
      kit.add('shine', turned([[0.2, 0], [0.2, 0.05], [0.14, 0.09], [0.17, 0.15], [0.11, 0.2], [0, 0.2]], 16, { steps: 2 }), GOLD, { at: [x, 0.37, pz] });
      kit.add('paint', new T.CylinderGeometry(0.085, 0.1, 2.8, 16), RED, { at: [x, 1.95, pz] });
      if (i) {
        const vine = Array.from({ length: 34 }, (_, k) => [x + Math.cos(k * 0.6) * 0.108, 0.72 + k * 0.068, pz + Math.sin(k * 0.6) * 0.108]);
        kit.add('shine', rod(vine, 0.014, { sides: 4, segs: 54 }), GOLD);
        for (let k = 2; k < 32; k += 4) kit.add('shine', ball(0.036, 6, 4).scale(1, 1.3, 0.5), PALE_GOLD, { at: [x + Math.cos(k * 0.6) * 0.128, 0.76 + k * 0.068, pz + Math.sin(k * 0.6) * 0.128], rot: [0, -k * 0.6 + Math.PI / 2, 0.6] });
      }
      for (const y of [2.98, 3.12]) kit.add('shine', new T.TorusGeometry(0.098, 0.016, 6, 18).rotateX(Math.PI / 2), GOLD, { at: [x, y, pz] });
    }
  }
  const sides = [[0, 3.05, 6.1, 1.375, 0], [Math.PI / 2, 1.375, 2.75, 3.05, 1], [-Math.PI / 2, 1.375, 2.75, 3.05, 1], [Math.PI, 3.05, 6.1, 1.375, 2]];
  for (const [turn, , w, out, which] of sides) {
    kit.inside([0, 0, D], turn, () => {
      if (which < 2) {
        // Valance of pointed tabs with little tassels
        const n = Math.round(w / 0.305);
        for (let i = 0; i < n; i++) {
          const x = ((i + 0.5) / n - 0.5) * w;
          const long = i % 2 ? 0.3 : 0.23;
          const tab = (k) => outline((o) => {
            const h = (w / n / 2) * 0.97 - k;
            o.moveTo(-h, 0);
            o.lineTo(-h, -long * 0.62 + k);
            o.quadraticCurveTo(-h * 0.7, -long + k, 0, -long - 0.03 + k * 1.4);
            o.quadraticCurveTo(h * 0.7, -long + k, h, -long * 0.62 + k);
            o.lineTo(h, 0);
          });
          kit.add('shine', board(tab(0), 0.012, 0, 3), GOLD, { at: [x, 3.3, out + 0.012] });
          kit.add('paint', board(tab(0.022), 0.02, 0, 3), [RED, SAGE, BLUE][i % 3], { at: [x, 3.3, out + 0.014] });
          if (i % 2) kit.add('paint', turned([[0.007, 0], [0.017, -0.03], [0.022, -0.11], [0, -0.115]], 7, { sharp: true }), PALE_GOLD, { at: [x, 2.99, out + 0.012] });
        }
        // Two rows of small brackets
        const m = Math.round(w / 0.26);
        for (let i = 0; i <= m; i++) {
          const x = (i / m - 0.5) * w;
          kit.add('paint', new T.BoxGeometry(0.09, 0.07, 0.16), i % 2 ? SAGE : RED, { at: [x, 3.6, out + 0.06] });
          kit.add('paint', new T.BoxGeometry(0.15, 0.06, 0.22), i % 2 ? RED : SAGE, { at: [x, 3.665, out + 0.08] });
          kit.add('shine', ball(0.018, 5, 3), PALE_GOLD, { at: [x, 3.665, out + 0.195] });
        }
        // Crown
        const c = Math.round(w / 0.5);
        for (let i = 0; i < c; i++) {
          const x = ((i + 0.5) / c - 0.5) * w;
          for (const s of [-1, 1]) curl(kit, [x + s * 0.075, 3.89, out + 0.13], 0.13, s);
          lotus(kit, x, 3.85, out + 0.14, 0.11);
        }
      }
      kit.add('shine', rbox(w + 0.34, 0.05, 0.12, 0.014), GOLD, { at: [0, 3.545, out + 0.05] });
      kit.add('paint', rbox(w + 0.5, 0.06, 0.3, 0.014), RED, { at: [0, 3.735, out + 0.06] });
      kit.add('shine', rbox(w + 0.54, 0.045, 0.34, 0.014), GOLD, { at: [0, 3.785, out + 0.06] });
    });
  }
  kit.add('paint', rbox(6.2, 0.06, 2.85, 0.01), RED, { at: [0, 3.76, D] });
  for (const x of [-3.2, 3.2]) bud(kit, [x, 3.8, D + 1.53], 1.6);
  // Its ceiling, seen from the seat: night blue with a golden flower
  kit.add('paint', rbox(5.9, 0.03, 2.6, 0.006), '#2f5277', { at: [0, 3.26, D], shade: false });
  for (let i = 0; i < 12; i++) kit.add('shine', new T.SphereGeometry(0.2, 6, 4).scale(0.45, 0.1, 1.5).translate(0, 0, 0.42), i % 2 ? GOLD : '#c4552f', { at: [0, 3.24, D], rot: [0, (i / 12) * TAU, 0] });
  kit.add('shine', ball(0.16, 16, 8).scale(1, 0.35, 1), PALE_GOLD, { at: [0, 3.24, D] });
  for (const x of [-1.95, 1.95]) for (let i = 0; i < 5; i++) kit.add('shine', new T.SphereGeometry(0.16, 6, 4).scale(0.6, 0.12, 1.2).translate(0, 0, 0.22), GOLD, { at: [x, 3.24, D], rot: [0, (i / 5) * TAU, 0] });

  // ---- frame of the painted screen behind
  const S = D - 1.14;
  for (const s of [-1, 1]) {
    kit.add('wood', rbox(0.14, 3.34, 0.2, 0.02), '#6a3d32', { at: [s * 3.36, 1.97, S + 0.04], grain: 'y' });
    kit.add('wood', rbox(6.86, 0.14, 0.2, 0.02), '#6a3d32', { at: [0, 1.97 + s * 1.57, S + 0.04] });
    kit.add('shine', rbox(0.03, 3.0, 0.03, 0.008), GOLD, { at: [s * 3.28, 1.97, S + 0.125] });
    kit.add('shine', rbox(6.56, 0.03, 0.03, 0.008), GOLD, { at: [0, 1.97 + s * 1.49, S + 0.125] });
    for (const q of [-1, 1]) kit.add('shine', rbox(0.2, 0.2, 0.04, 0.012), GOLD, { at: [s * 3.36, 1.97 + q * 1.57, S + 0.13] });
  }

  // ---- stands of the two paper lamps (their glowing paper stays in palace.js)
  for (const s of [-1, 1]) {
    kit.inside([s * 3.95, 0, D + 0.72], 0, () => {
      kit.add('wood', turned([[0.3, 0], [0.3, 0.05], [0.16, 0.12], [0.07, 0.24], [0.065, 0.8], [0.12, 0.92], [0.26, 1.0], [0.27, 1.05], [0, 1.05]], 16, { steps: 2 }), '#7a4637', { grain: 'y' });
      for (const y of [0.3, 0.76]) kit.add('shine', new T.TorusGeometry(0.075, 0.016, 6, 18).rotateX(Math.PI / 2), GOLD, { at: [0, y, 0] });
      for (const y of [1.06, 1.59]) kit.add('wood', rbox(0.5, 0.045, 0.5, 0.014, 2), '#6a3d32', { at: [0, y, 0] });
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) kit.add('wood', rbox(0.04, 0.54, 0.04, 0.01), '#6a3d32', { at: [a * 0.215, 1.32, b * 0.215], grain: 'y' });
      }
      kit.add('wood', turned([[0.36, 0], [0.24, 0.06], [0.08, 0.13], [0, 0.15]], 4, { sharp: true }), '#7a4637', { at: [0, 1.61, 0], rot: [0, Math.PI / 4, 0] });
      bud(kit, [0, 1.74, 0], 0.8);
    });
  }
}
