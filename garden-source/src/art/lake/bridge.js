import * as T from 'three';
import { TAU, V, ball, board, outline, rbox, rod, turned } from '../props/kit.js';
import { hangingLantern } from './lantern.js';

const STONES = ['#cbc3c6', '#bcb5bf', '#d6ccc5', '#b3aebb', '#c9c0b8'];
const MORTAR = '#7d7886';
const HALF = 1.16; // half the width of the walkway

// The curves of the bridge, measured from the water. The boat sails under the inner one.
const SPAN = 5.95;
const inside = (x) => 0.95 + 4.3 * Math.sqrt(Math.max(0, 1 - (x / SPAN) ** 2));
const deck = (x) => 6.12 - 2.57 * Math.min(1, Math.abs(x) / 6.2) ** 2; // comes down level with the bastions' floor

/** Stone a little darker and greener where the lake wets it. */
const wet = (level) => (c, k, p, n) => {
  const y = level(p);
  c.multiplyScalar(0.8 + 0.16 * n.y + 0.06 * Math.sin(p.x * 3.1 + p.z * 2.3 + y * 2));
  if (y < 0.75) c.lerp(MOSS, 0.62 * (1 - T.MathUtils.smoothstep(y + 0.14 * Math.sin(p.x * 7 + p.z * 5), 0.05, 0.75)));
};
const MOSS = new T.Color('#5f7a4c');

/** Railing post with a lotus bud on top. */
function post(kit, x, y, z, h = 0.78) {
  kit.add('paint', rbox(0.21, h, 0.21, 0.03), '#cfc7c8', { at: [x, y + h / 2, z] });
  kit.add('paint', turned([[0, 0], [0.12, 0.01], [0.13, 0.04], [0.075, 0.08], [0.11, 0.13], [0.115, 0.19], [0.06, 0.28], [0, 0.33]], 10, { steps: 2 }), '#d8cfcd', { at: [x, y + h, z], top: '#f0e2e4' });
}

/** Handrail, open panel and little baluster between two posts. */
function railing(kit, a, b) {
  const mid = a.clone().lerp(b, 0.5);
  const len = a.distanceTo(b);
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
  const tilt = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
  kit.inside(mid.toArray(), [0, yaw, tilt, 'YZX'], () => {
    kit.add('paint', new T.CylinderGeometry(0.075, 0.075, len, 8).rotateZ(Math.PI / 2), '#d2cacb', { at: [0, 0.6, 0] });
    kit.add('paint', rbox(len, 0.13, 0.13, 0.025), '#b9b2bb', { at: [0, 0.08, 0] });
    kit.add('paint', turned([[0.09, 0.12], [0.055, 0.22], [0.05, 0.3], [0.085, 0.42], [0.12, 0.5], [0.1, 0.55]], 8, { steps: 2 }), '#d8cfcd', { at: [0, 0, 0] });
  });
}

/** Stone lantern: lotus foot, pillar, glowing chamber and a small curved roof. The chamber's middle is 1.42 above its foot. */
function stoneLantern(kit, glow, cx, x, y, z) {
  kit.inside([x, y, z], Math.PI / 8, () => {
    kit.add('paint', turned([[0.46, 0], [0.46, 0.12], [0.36, 0.17], [0.4, 0.24], [0.2, 0.34], [0.16, 0.38]], 8, { sharp: true }), '#bdb6c0');
    kit.add('paint', turned([[0.15, 0.36], [0.135, 0.66], [0.17, 0.72], [0.135, 0.78], [0.15, 1.0]], 8, { sharp: true }), '#cbc3c6');
    kit.add('paint', turned([[0.16, 0.98], [0.36, 1.1], [0.4, 1.16], [0.3, 1.2], [0, 1.2]], 8, { sharp: true }), '#d6ccc5');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      kit.add('paint', rbox(0.075, 0.46, 0.075, 0.012), '#c3bbc2', { at: [Math.sin(a) * 0.275, 1.42, Math.cos(a) * 0.275], rot: [0, a, 0] });
    }
    kit.add('paint', turned([[0, 1.62], [0.42, 1.62], [0.56, 1.67], [0.58, 1.73], [0.34, 1.84], [0.17, 2.02], [0.13, 2.06]], 8, { sharp: true }), '#9e98a8', { top: '#d2cace' });
    kit.add('paint', turned([[0.13, 2.04], [0.17, 2.1], [0.08, 2.15], [0.12, 2.23], [0.09, 2.32], [0, 2.4]], 8, { steps: 2 }), '#d8cfcd');
  });
  glow.push(new T.CylinderGeometry(0.25, 0.25, 0.44, 8).translate(cx + x, y + 1.42, z));
}

/**
 * Stone bridge between two round bastions that stand in the lake; origin at the water's surface.
 * Returns where its lamps are: [x, y, z, strength, reach, falloff].
 */
export function buildLakeBridge({ kit, glow, rng, half: halfX }) {
  const stone = () => STONES[Math.floor(rng() * STONES.length)];

  // ---- bastions: rings of dressed blocks, wider at the foot
  for (const side of [-1, 1]) {
    const cx = side * halfX;
    const radius = (y) => 1.58 + 0.24 * Math.pow(1 - T.MathUtils.clamp((y + 0.9) / 4.3, 0, 1), 1.6);
    kit.inside([cx, 0, 0], 0, () => {
      kit.add('paint', new T.CylinderGeometry(1.5, 1.72, 4.3, 24), MORTAR, { at: [0, 1.2, 0], shade: false });
      const courses = 8;
      for (let c = 0; c < courses; c++) {
        const h = 4.3 / courses;
        const y = -0.92 + c * h;
        const r = radius(y + h / 2);
        const n = 11;
        for (let i = 0; i < n; i++) {
          const a0 = ((i + (c % 2) * 0.5 + (rng() - 0.5) * 0.12) / n) * TAU;
          const a1 = a0 + (TAU / n) * 0.965;
          const g = board(outline((s) => {
            s.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
            for (const t of [0.5, 1]) s.lineTo(Math.cos(a0 + (a1 - a0) * t) * r, Math.sin(a0 + (a1 - a0) * t) * r);
            s.lineTo(Math.cos(a1) * (r - 0.34), Math.sin(a1) * (r - 0.34));
            s.lineTo(Math.cos(a0) * (r - 0.34), Math.sin(a0) * (r - 0.34));
          }), h - 0.03, 0.035, 1).rotateX(-Math.PI / 2).translate(0, y + h / 2, 0);
          kit.add('paint', g, stone(), { shade: false, paint: wet((p) => p.y) });
        }
      }
      // Rim and paved floor
      kit.add('paint', turned([[1.3, 3.3], [1.74, 3.32], [1.78, 3.38], [1.78, 3.5], [1.7, 3.55], [0, 3.55]], 24, { sharp: true }), '#cfc7c8');
      stoneLantern(kit, glow, cx, side * 0.45, 3.52, 0);
      // Railing around the outer side; the walkway comes in from the middle of the bridge
      const ring = Array.from({ length: 7 }, (_, i) => {
        const a = (side > 0 ? 0 : Math.PI) + (i / 6 - 0.5) * Math.PI * 1.36;
        return V(Math.cos(a) * 1.5, 3.53, Math.sin(a) * 1.5);
      });
      ring.forEach((p, i) => {
        post(kit, p.x, p.y, p.z);
        if (i) railing(kit, ring[i - 1], p);
      });
    });
  }

  // ---- the ring of wedge stones that carries it all
  const ringStones = 19;
  const at = (t, out) => {
    const x = -Math.cos(t * Math.PI) * SPAN;
    const y = 0.95 + 4.3 * Math.sin(t * Math.PI);
    const n = new T.Vector2(x / (SPAN * SPAN), (y - 0.95) / (4.3 * 4.3)).normalize();
    return [x + n.x * out, y + n.y * out];
  };
  for (let i = 0; i < ringStones; i++) {
    const key = i === (ringStones - 1) / 2;
    const [t0, t1] = [(i + 0.02) / ringStones, (i + 0.98) / ringStones];
    const thick = key ? 0.7 : 0.54;
    const shape = outline((s) => {
      s.moveTo(...at(t0, 0));
      s.lineTo(...at((t0 + t1) / 2, 0));
      s.lineTo(...at(t1, 0));
      s.lineTo(...at(t1, thick));
      s.lineTo(...at((t0 + t1) / 2, thick));
      s.lineTo(...at(t0, thick));
    });
    kit.add('paint', board(shape, HALF * 2 + (key ? 0.34 : 0.2), 0.04, 1), i % 2 ? '#d9cfca' : '#c8c0c5', { shade: false, paint: wet((p) => p.y) });
  }

  // ---- walls between the ring and the walkway, laid in courses
  const back = Array.from({ length: 61 }, (_, i) => at(0.5 + i / 120, 0.52)); // outer edge of the ring, from the top down
  const over = (x) => {
    const i = back.findIndex(([bx]) => bx >= Math.abs(x));
    if (i < 0) return 0.8;
    if (!i) return back[0][1];
    const [[x0, y0], [x1, y1]] = [back[i - 1], back[i]];
    return y0 + ((y1 - y0) * (Math.abs(x) - x0)) / Math.max(1e-6, x1 - x0);
  };
  const wall = outline((s) => {
    const xs = Array.from({ length: 41 }, (_, i) => -7.4 + (14.8 * i) / 40);
    xs.forEach((x, i) => (i ? s.lineTo(x, deck(x) - 0.1) : s.moveTo(x, deck(x) - 0.1)));
    xs.reverse().forEach((x) => s.lineTo(x, Math.min(deck(x) - 0.12, over(x) - 0.06)));
  });
  kit.add('paint', board(wall, HALF * 2 - 0.04, 0, 1), MORTAR, { shade: false });
  const h = 0.44;
  for (let row = 0; row < 12; row++) {
    const y0 = 0.9 + row * h;
    for (let x0 = -6.9 + (row % 2) * 0.45; x0 < 6.9; ) {
      const x1 = Math.min(6.9, x0 + 0.72 + rng() * 0.34);
      // Cut to fit between the ring below and the walkway above
      const cuts = Array.from({ length: 7 }, (_, k) => x0 + 0.015 + ((x1 - x0 - 0.03) * k) / 6)
        .map((x) => [x, Math.max(y0, over(x)), Math.min(y0 + h - 0.03, deck(x) - 0.1)])
        .filter(([, low, high]) => high - low > 0.03);
      if (cuts.length > 2) {
        const shape = outline((s) => {
          cuts.forEach(([x, low], k) => (k ? s.lineTo(x, low) : s.moveTo(x, low)));
          cuts.reverse().forEach(([x, , high]) => s.lineTo(x, high));
        });
        kit.add('paint', board(shape, HALF * 2 + 0.07, 0.025, 1), stone(), { shade: false, paint: wet((p) => p.y) });
      }
      x0 = x1;
    }
  }

  // ---- walkway slabs with a moulded edge, then the railings
  const slabs = 20;
  for (let i = 0; i < slabs; i++) {
    const [x0, x1] = [i, i + 1].map((k) => -6.2 + (12.4 * k) / slabs);
    const dy = deck(x1) - deck(x0);
    kit.add('paint', rbox(Math.hypot(x1 - x0, dy) - 0.02, 0.17, HALF * 2 + 0.42, 0.035), stone(), { at: [(x0 + x1) / 2, (deck(x0) + deck(x1)) / 2 - 0.02, 0], rot: [0, 0, Math.atan2(dy, x1 - x0)] });
  }
  const posts = 11;
  for (const s of [-1, 1]) {
    let last = null;
    for (let i = 0; i < posts; i++) {
      const x = -5.95 + (11.9 * i) / (posts - 1);
      const p = V(x, deck(x) + 0.05, s * (HALF + 0.05));
      post(kit, ...p.toArray());
      if (last) railing(kit, last, p);
      last = p;
    }
    // On to the first post of each bastion
    for (const e of [-1, 1]) railing(kit, V(e * 5.95, deck(5.95) + 0.05, s * (HALF + 0.05)), V(e * (halfX + Math.cos(Math.PI * 0.68) * 1.5), 3.53, s * Math.sin(Math.PI * 0.68) * 1.5));
  }

  // ---- paper lanterns under the arch
  for (const [x, drop] of [[-2.5, 0.75], [0, 0.95], [2.5, 0.75]]) {
    const y = inside(x);
    kit.add('wood', rod([[x, y + 0.05, 0], [x, y - drop + 0.3, 0]], 0.014, { sides: 5, segs: 3 }), '#5a3d38', { grain: 'y' });
    hangingLantern(kit, glow, [x, y - drop, 0], 1.05);
  }
  return [[-halfX - 0.45, 4.94, 0, 2.2, 15, 1.6], [halfX + 0.45, 4.94, 0, 2.2, 15, 1.6], [0, 4.6, 0, 3.4, 18, 1.5]];
}
