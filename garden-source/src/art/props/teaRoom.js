import * as T from 'three';
import { TAU, ball, board, cushion, outline, rbox, rod, turned } from './kit.js';

const WALNUT = '#8a5641';
const DEEP = '#6a3d32';
const HONEY = '#c08a5e';
const GOLD = '#e0b25c';
const CELADON = '#8fbfa8';
const CREAM = '#fbf3e6';

/** Flat patterned cloth or mat, w along x and d along z, its upper side at y = 0. draw(c, x, z) colours a point. */
export function rug(kit, w, d, cell, color, draw, place) {
  const g = new T.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)).rotateX(-Math.PI / 2);
  kit.add('paint', g, color, { ...place, shade: false, paint: (c, k, p) => draw(c, p.x, p.z) });
}

/** Embroidered silk cushion with piping, corner tassels and a tufted middle. `at` is the floor under it. */
export function silkCushion(kit, at, { w = 0.7, d = 0.66, h = 0.1, color, light, trim = GOLD, turn = 0 }) {
  const half = [w / 2 - 0.035, d / 2 - 0.035];
  const round = (r, y) => Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * TAU;
    const q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.38);
    return [q(Math.cos(a)) * half[0] * r, y, q(Math.sin(a)) * half[1] * r];
  });
  kit.inside(at, turn, () => {
    const body = cushion(w, h, d);
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.032 * Math.exp(-(p.getX(i) ** 2 + p.getZ(i) ** 2) / 0.008));
    body.computeVertexNormals();
    kit.add('paint', body, color, { at: [0, h / 2, 0], top: light });
    kit.add('shine', rod(round(1.02, h * 0.5), 0.011, { sides: 6, segs: 36, closed: true }), trim);
    kit.add('shine', rod(round(0.72, h * 0.99), 0.0055, { sides: 5, segs: 36, closed: true }), trim);
    kit.add('shine', ball(0.02, 10, 6).scale(1, 0.6, 1), trim, { at: [0, h * 0.78, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      kit.blossom('paint', 0.05, '#fff1ee', trim, { at: [Math.cos(a) * w * 0.2, h * 1.02, Math.sin(a) * d * 0.2], rot: [-Math.PI / 2, 0, a] });
      const [x, z] = [Math.sign(Math.cos(a)) * (w / 2 - 0.02), Math.sign(Math.sin(a)) * (d / 2 - 0.02)];
      kit.add('shine', ball(0.017, 8, 6), trim, { at: [x, h * 0.45, z] });
      kit.add('paint', turned([[0.006, 0], [0.014, 0.02], [0.02, 0.085], [0, 0.09]], 7, { sharp: true }), trim, { at: [x, h * 0.42, z], rot: [Math.PI / 2 - 0.2, 0, -Math.PI / 4 - i * (Math.PI / 2)] });
    }
  });
}

/** Low table with curved "tiger" legs, a raised rim and a scalloped apron. Its top is at y = h. */
export function lowTable(kit, at, { w, d, h }) {
  kit.inside(at, 0, () => {
    kit.add('wood', rbox(w, 0.034, d, 0.014, 2), WALNUT, { at: [0, h - 0.017, 0], top: '#a56a4e' });
    for (const [lx, lz, x, z] of [[w, 0.03, 0, d / 2 - 0.012], [w, 0.03, 0, -d / 2 + 0.012], [0.03, d, w / 2 - 0.012, 0], [0.03, d, -w / 2 + 0.012, 0]]) {
      kit.add('wood', rbox(lx, 0.042, lz, 0.012, 2), DEEP, { at: [x, h + 0.004, z], grain: lx > lz ? 'x' : 'z' });
    }
    const apron = (len) => board(outline((s) => {
      const n = Math.round(len / 0.16);
      s.moveTo(-len / 2, 0);
      for (let i = 0; i < n; i++) {
        const x0 = -len / 2 + (len * i) / n;
        s.quadraticCurveTo(x0 + len / n / 2, i % 2 ? -0.045 : -0.085, x0 + len / n, i === n - 1 ? 0 : -0.03);
      }
      s.lineTo(len / 2, 0.02);
      s.lineTo(-len / 2, 0.02);
    }), 0.022, 0.005, 5);
    for (const s of [-1, 1]) {
      kit.add('wood', apron(w - 0.16), WALNUT, { at: [0, h - 0.05, s * (d / 2 - 0.05)] });
      kit.add('wood', apron(d - 0.16), WALNUT, { at: [s * (w / 2 - 0.05), h - 0.05, 0], rot: [0, Math.PI / 2, 0] });
      for (const q of [-1, 1]) {
        const [x, z] = [s * (w / 2 - 0.07), q * (d / 2 - 0.07)];
        const out = (k) => [s * k, q * k];
        const pts = [[0, h - 0.03], [0.034, h * 0.72], [0.012, h * 0.34], [-0.012, h * 0.13], [0.03, 0.025]].map(([k, y]) => [x + out(k)[0], y, z + out(k)[1]]);
        kit.add('wood', rod(pts, (t) => 0.036 - 0.017 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) + (t > 0.9 ? 0.008 : 0), { sides: 8, segs: 14 }), DEEP, { grain: 'y', top: WALNUT });
        kit.add('shine', rbox(0.03, 0.026, 0.03, 0.006), GOLD, { at: [x + s * 0.022, h - 0.035, z + q * 0.022] });
      }
    }
  });
}

export function teapot(kit, at, turn) {
  kit.inside(at, turn, () => {
    kit.add('shine', turned([[0, 0], [0.07, 0], [0.074, 0.01], [0.115, 0.04], [0.137, 0.085], [0.12, 0.135], [0.07, 0.165], [0.062, 0.17], [0, 0.17]], 24), CELADON, { top: '#b9dccb' });
    kit.add('shine', turned([[0.068, 0], [0.066, 0.008], [0.045, 0.024], [0.012, 0.03], [0.011, 0.038], [0.02, 0.05], [0.013, 0.064], [0, 0.067]], 18), '#a5d0ba', { at: [0, 0.168, 0], top: '#d5ecdf' });
    kit.add('shine', rod([[0.115, 0.07, 0], [0.165, 0.085, 0], [0.195, 0.135, 0], [0.225, 0.165, 0]], (t) => 0.026 - 0.013 * t, { sides: 9, segs: 14 }), '#9ccab3');
    kit.add('wood', rod([[-0.085, 0.14, 0], [-0.1, 0.24, 0], [0, 0.31, 0], [0.1, 0.24, 0], [0.085, 0.14, 0]], 0.0095, { sides: 7, segs: 20 }), HONEY);
    for (const s of [-1, 1]) kit.add('shine', new T.TorusGeometry(0.013, 0.004, 5, 10), GOLD, { at: [s * 0.086, 0.143, 0], rot: [0, Math.PI / 2, 0] });
    kit.blossom('shine', 0.034, '#fbe3e6', GOLD, { at: [0, 0.085, 0.133], rot: [-0.1, 0, 0] });
    kit.blossom('shine', 0.022, '#fbe3e6', GOLD, { at: [0.05, 0.12, 0.112], rot: [-0.45, 0.4, 0] });
  });
}

export function teacup(kit, at) {
  kit.inside(at, 0, () => {
    kit.add('wood', turned([[0, 0], [0.058, 0], [0.074, 0.01], [0.07, 0.014], [0, 0.009]], 18), HONEY);
    kit.add('shine', turned([[0, 0.01], [0.026, 0.01], [0.028, 0.018], [0.046, 0.038], [0.053, 0.07], [0.05, 0.072], [0.042, 0.042], [0, 0.034]], 20), CREAM);
    kit.add('shine', new T.CircleGeometry(0.046, 18).rotateX(-Math.PI / 2), '#a9b55c', { at: [0, 0.056, 0], shade: false });
    kit.add('shine', new T.TorusGeometry(0.0515, 0.0022, 5, 20).rotateX(Math.PI / 2), '#8fb8d8', { at: [0, 0.062, 0] });
  });
}

/** Footed plate with flower-shaped honey cookies and rice cakes. */
export function sweets(kit, at, turn) {
  kit.inside(at, turn, () => {
    kit.add('shine', turned([[0, 0], [0.07, 0], [0.05, 0.02], [0.035, 0.05], [0.13, 0.066], [0.152, 0.082], [0.148, 0.086], [0.1, 0.076], [0, 0.074]], 24), CREAM);
    kit.add('shine', new T.TorusGeometry(0.15, 0.0035, 5, 28).rotateX(Math.PI / 2), GOLD, { at: [0, 0.084, 0] });
    const cookie = (x, y, z, turn) => {
      for (let i = 0; i < 6; i++) kit.add('shine', ball(0.021, 8, 6).scale(1, 0.62, 1), '#cf8a3c', { at: [x + Math.cos((i / 6) * TAU + turn) * 0.021, y, z + Math.sin((i / 6) * TAU + turn) * 0.021], top: '#eab066' });
      kit.add('shine', ball(0.013, 8, 5), '#f4dfae', { at: [x, y + 0.01, z] });
    };
    [[-0.062, 0.088, -0.045], [0.012, 0.088, -0.075], [-0.045, 0.088, 0.045], [-0.02, 0.113, -0.018]].forEach((p, i) => cookie(...p, i));
    [['#f6c9d4', 0.07, -0.02], ['#cfe3b4', 0.082, 0.045], ['#fff6e8', 0.03, 0.072]].forEach(([color, x, z], i) => kit.add('shine', ball(0.031, 12, 8).scale(1.25, 0.72, 0.85), color, { at: [x, 0.096, z], rot: [0, i * 1.3, 0] }));
  });
}

/** Bud vase with a cherry twig. */
export function budVase(kit, at, turn) {
  kit.inside(at, turn, () => {
    kit.add('shine', turned([[0, 0], [0.026, 0], [0.045, 0.035], [0.038, 0.075], [0.014, 0.105], [0.016, 0.14], [0.021, 0.146], [0, 0.13]], 16), '#7d9fc4', { top: '#c7d9ea' });
    kit.add('wood', rod([[0, 0.12, 0], [0.012, 0.2, 0.008], [0.05, 0.28, 0.0], [0.045, 0.35, 0.02]], (t) => 0.0055 - 0.003 * t, { sides: 5 }), DEEP);
    kit.add('wood', rod([[0.02, 0.22, 0.005], [-0.03, 0.27, 0.01], [-0.05, 0.3, 0]], 0.003, { sides: 5 }), DEEP);
    for (const [x, y, z, a] of [[0.045, 0.35, 0.03, 0.2], [0.055, 0.285, 0.015, -0.6], [-0.05, 0.3, 0.012, 0.8], [0.015, 0.24, 0.02, 0.1]]) kit.blossom('paint', 0.028, '#f8c6d3', '#e58ba4', { at: [x, y, z], rot: [-0.4, a, a] });
  });
}

/** Everything that stands inside the tea house, in the building's own space. The floor is at y = 0.785. */
export function buildTeaRoom({ kit, rng }) {
  // ---- woven mat with a cloth border and flower medallions
  kit.add('paint', rbox(4.2, 0.024, 3.5, 0.01), '#a98f62', { at: [-0.3, 0.797, 0] });
  const border = new T.Color('#5d7f94');
  const line = new T.Color('#e8cf94');
  const pink = new T.Color('#d98ba0');
  rug(kit, 4.18, 3.48, 0.066, '#dcc596', (c, x, z) => {
    const edge = Math.min(2.09 - Math.abs(x), 1.74 - Math.abs(z));
    c.multiplyScalar(0.93 + 0.07 * Math.sin(x * 57) * Math.sin(z * 57));
    if (edge < 0.2) c.copy(border).multiplyScalar(0.95 + 0.08 * Math.sin((x + z) * 14));
    else if (edge < 0.255 || (edge > 0.37 && edge < 0.415)) c.copy(line);
    for (const [mx, mz] of [[-1.45, -1.05], [1.45, -1.05], [-1.45, 1.05], [1.45, 1.05]]) {
      const [dx, dz] = [x - mx, z - mz];
      const r = Math.hypot(dx, dz);
      const petal = 0.17 + 0.075 * Math.cos(Math.atan2(dz, dx) * 6);
      if (r < 0.06) c.copy(line);
      else if (r < petal) c.lerp(pink, 0.85);
      else if (r > 0.29 && r < 0.335) c.lerp(border, 0.75);
    }
    // Soft shade under the table and the cushions
    const under = (hx, hz, cz) => 1 - T.MathUtils.smoothstep(Math.max(Math.abs(x) - hx, Math.abs(z - cz) - hz), -0.12, 0.16);
    c.multiplyScalar(1 - 0.36 * Math.max(under(0.58, 0.38, 0), under(0.36, 0.34, 1.12), under(0.36, 0.34, -1.12)));
  }, { at: [-0.3, 0.811, 0] });

  // ---- the table and what is on it
  const top = 1.19;
  lowTable(kit, [-0.3, 0.811, 0], { w: 1.22, d: 0.82, h: 0.372 });
  // Runner hanging over both ends
  const runner = new T.PlaneGeometry(1.36, 0.3, 34, 8).rotateX(-Math.PI / 2);
  const q = runner.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const over = Math.max(0, Math.abs(q.getX(i)) - 0.6);
    if (over) q.setXYZ(i, Math.sign(q.getX(i)) * (0.617 + over * 0.12), -over * 2.1 + 0.022, q.getZ(i));
    else q.setY(i, Math.abs(q.getX(i)) > 0.57 ? 0.022 : 0);
  }
  runner.computeVertexNormals();
  for (const flip of [1, -1]) {
    const g = runner.clone();
    if (flip < 0) {
      g.setIndex([...g.index.array].reverse());
      g.translate(0, -0.002, 0);
      g.computeVertexNormals();
    }
    kit.add('paint', g, '#b8566e', { at: [-0.3, top - 0.001, 0], shade: false, paint: (c, k, p) => (Math.abs(p.z) > 0.11 || Math.abs(p.x) > 0.6) && c.set('#e6c27c') });
  }
  teapot(kit, [-0.45, top, -0.03], -0.5);
  teacup(kit, [-0.24, top + 0.002, -0.26]);
  teacup(kit, [-0.24, top + 0.002, 0.26]);
  // Cooling bowl
  kit.add('shine', turned([[0, 0.005], [0.04, 0], [0.042, 0.012], [0.075, 0.045], [0.086, 0.075], [0.081, 0.077], [0.066, 0.045], [0, 0.02]], 20), CELADON, { at: [-0.68, top, 0.2], top: '#c4e2d3' });
  sweets(kit, [0.05, top, 0.0], 0);
  budVase(kit, [-0.74, top, -0.22], 0.6);

  // ---- the two cushions face each other across the table (their seats are in layout.js)
  silkCushion(kit, [-0.3, 0.811, -1.12], { color: '#b75a7c', light: '#dd93ab' });
  silkCushion(kit, [-0.3, 0.811, 1.12], { color: '#4a6cab', light: '#86a6d8' });

  // ---- chest with brass fittings, tea caddies on top
  kit.inside([-2.42, 0.785, 1.62], Math.PI / 2, () => {
    kit.add('wood', rbox(0.7, 0.66, 0.5, 0.016), DEEP, { at: [0, 0.43, 0], top: WALNUT });
    kit.add('wood', rbox(0.78, 0.045, 0.58, 0.018, 2), WALNUT, { at: [0, 0.78, 0] });
    kit.add('wood', rbox(0.74, 0.05, 0.54, 0.014), DEEP, { at: [0, 0.085, 0] });
    for (const x of [-0.31, 0.31]) for (const z of [-0.21, 0.21]) kit.add('wood', rbox(0.07, 0.09, 0.07, 0.014), DEEP, { at: [x, 0.045, z] });
    [[0, 0.655, 0.62, 0.15], [-0.158, 0.49, 0.3, 0.13], [0.158, 0.49, 0.3, 0.13]].forEach(([x, y, w, h]) => {
      kit.add('wood', rbox(w, h, 0.03, 0.012), HONEY, { at: [x, y, 0.248] });
      kit.add('shine', new T.CylinderGeometry(0.024, 0.024, 0.008, 12).rotateX(Math.PI / 2), GOLD, { at: [x, y + 0.012, 0.266] });
      kit.add('shine', rod([[-0.026, 0, 0], [-0.022, -0.026, 0.004], [0.022, -0.026, 0.004], [0.026, 0, 0]], 0.0045, { sides: 5 }), GOLD, { at: [x, y + 0.01, 0.272] });
    });
    for (const s of [-1, 1]) {
      kit.add('wood', rbox(0.3, 0.27, 0.03, 0.012), HONEY, { at: [s * 0.158, 0.27, 0.248], grain: 'y' });
      kit.blossom('shine', 0.05, GOLD, '#f7e3ac', { at: [s * 0.158, 0.27, 0.268] });
      for (const y of [0.17, 0.37]) kit.add('shine', rbox(0.05, 0.03, 0.012, 0.004), GOLD, { at: [s * 0.29, y, 0.264] });
      for (const y of [0.13, 0.73]) kit.add('shine', rbox(0.06, 0.06, 0.52, 0.006), GOLD, { at: [s * 0.325, y, 0] });
    }
    for (const [x, z, k, color, light] of [[-0.2, 0.02, 1, CELADON, '#cfe6da'], [0.05, -0.08, 0.8, '#c97c98', '#f0c0cf'], [0.24, 0.06, 0.66, CREAM, '#ffffff']]) {
      kit.add('shine', turned([[0, 0], [0.06, 0], [0.095, 0.05], [0.1, 0.12], [0.07, 0.18], [0.05, 0.19], [0.055, 0.2], [0, 0.2]], 18), color, { at: [x, 0.8, z], scale: k, top: light });
      kit.add('wood', turned([[0.056, 0], [0.058, 0.025], [0.02, 0.035], [0.022, 0.055], [0, 0.06]], 14, { sharp: true }), HONEY, { at: [x, 0.8 + 0.197 * k, z], scale: k });
    }
  });

  // ---- frames of the two paper lamps (the glowing paper itself stays in architecture.js)
  for (const x of [-2.45, 1.65]) {
    kit.inside([x, 0.785, -1.72], 0, () => {
      for (const [y, w] of [[0.05, 0.34], [0.665, 0.32]]) kit.add('wood', rbox(w, 0.04, w, 0.014, 2), DEEP, { at: [0, y, 0] });
      kit.add('wood', turned([[0.2, 0], [0.13, 0.04], [0.05, 0.06], [0, 0.07]], 4, { sharp: true }), WALNUT, { at: [0, 0.685, 0], rot: [0, Math.PI / 4, 0] });
      kit.add('shine', ball(0.022, 10, 8), GOLD, { at: [0, 0.765, 0] });
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) {
          kit.add('wood', rbox(0.032, 0.62, 0.032, 0.008), DEEP, { at: [a * 0.132, 0.36, b * 0.132], grain: 'y' });
          kit.add('wood', rbox(0.045, 0.06, 0.045, 0.01), DEEP, { at: [a * 0.13, 0.015, b * 0.13] });
        }
        for (const y of [0.24, 0.48]) {
          kit.add('wood', rbox(0.25, 0.014, 0.014, 0.004), WALNUT, { at: [0, y, a * 0.128] });
          kit.add('wood', rbox(0.014, 0.014, 0.25, 0.004), WALNUT, { at: [a * 0.128, y, 0], grain: 'z' });
        }
      }
    });
  }

  // ---- hanging scroll: a flowering branch under the moon
  kit.inside([-2.77, 2.2, 0], Math.PI / 2, () => {
    kit.add('paint', rbox(0.74, 1.12, 0.012, 0.003), '#6f8f8a', { shade: false });
    kit.add('paint', rbox(0.6, 0.86, 0.012, 0.003), '#fbf1dc', { at: [0, 0, 0.006], shade: false });
    for (const y of [-0.45, 0.45]) kit.add('shine', rbox(0.66, 0.012, 0.006, 0.002), GOLD, { at: [0, y, 0.01] });
    for (const y of [-0.57, 0.57]) {
      kit.add('wood', new T.CylinderGeometry(0.022, 0.022, 0.84, 10).rotateZ(Math.PI / 2), DEEP, { at: [0, y, 0.012] });
      for (const s of [-1, 1]) kit.add('shine', ball(0.026, 10, 8), GOLD, { at: [s * 0.42, y, 0.012] });
    }
    kit.add('wood', rod([[-0.2, 0.58, 0.01], [0, 0.72, 0.004], [0.2, 0.58, 0.01]], 0.005, { sides: 5 }), GOLD);
    kit.add('paint', new T.CircleGeometry(0.1, 28), '#f3cf8e', { at: [0.11, 0.24, 0.0135], shade: false });
    const branch = (pts, r) => kit.add('wood', rod(pts, (t) => r * (1.1 - t * 0.75), { sides: 5, segs: 16 }).scale(1, 1, 0.3), '#57413f', { at: [0, 0, 0.0135] });
    branch([[-0.3, -0.34, 0], [-0.17, -0.2, 0], [-0.12, -0.02, 0], [0.02, 0.1, 0], [0.06, 0.24, 0], [0.18, 0.31, 0]], 0.017);
    branch([[-0.14, -0.1, 0], [0.02, -0.12, 0], [0.12, -0.05, 0], [0.22, -0.08, 0]], 0.009);
    branch([[-0.02, 0.07, 0], [-0.12, 0.16, 0], [-0.13, 0.28, 0]], 0.008);
    for (let i = 0; i < 17; i++) {
      const [x, y] = [[0.18, 0.31], [0.07, 0.22], [0.02, 0.11], [-0.13, 0.28], [-0.11, 0.17], [0.21, -0.08], [0.12, -0.05], [0.03, -0.11], [-0.12, -0.02]][i % 9];
      kit.blossom('paint', 0.026 + rng() * 0.014, i % 3 ? '#f0a5b9' : '#f9d2db', '#c95574', { at: [x + (rng() - 0.5) * 0.07, y + (rng() - 0.5) * 0.07, 0.018], rot: [0, 0, rng() * TAU], scale: [1, 1, 0.3] });
    }
  });
}
