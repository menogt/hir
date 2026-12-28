import * as T from 'three';
import { TAU, V, ball, board, cushion, outline, rbox, rod, turned } from './kit.js';
import { rug, silkCushion } from './teaRoom.js';

/**
 * Places for the activities in src/game/activities.js: fishing deck, garden plot, yutnori mat and the outdoor
 * kitchen beside the café table. Builders get { g, kit, lib, rng, light }; what moves is made by the activity itself.
 */
const FLOOR = 0.055;
const WALNUT = '#8a5641';
const DEEP = '#6a3d32';
const HONEY = '#c08a5e';
const PLANK = '#b98d6a';
const GOLD = '#e0b25c';
const CREAM = '#fbf3e6';
const CELADON = '#8fbfa8';
const RED = '#c4453f';
const IRON = '#4a4650';

/** Paper lantern on a short iron hook, its top at `at`. */
function hangingLantern(kit, g, lib, at, color = '#f3b36a', scale = 1) {
  kit.inside(at, 0, () => {
    kit.add('shine', rod([[0, 0.06, 0], [0, 0, 0]], 0.004, { sides: 4 }), IRON);
    kit.add('wood', turned([[0, 0], [0.045, -0.002], [0.05, -0.014], [0, -0.016]], 12), DEEP);
    kit.add('wood', turned([[0, -0.2], [0.045, -0.198], [0.05, -0.186], [0, -0.184]], 12), DEEP);
    kit.add('paint', turned([[0.004, -0.2], [0.012, -0.225], [0.007, -0.29], [0, -0.292]], 7, { sharp: true }), RED);
    for (let i = 0; i < 4; i++) kit.add('shine', new T.TorusGeometry([0.066, 0.079, 0.079, 0.066][i], 0.0025, 4, 18), color, { at: [0, -0.04 - i * 0.04, 0], rot: [Math.PI / 2, 0, 0] });
  }, scale);
  const paper = new T.Mesh(turned([[0.045, -0.186], [0.076, -0.14], [0.08, -0.1], [0.076, -0.06], [0.045, -0.014]], 14), lib.materials.shojiMat);
  paper.position.set(...at);
  paper.scale.setScalar(scale);
  g.add(paper);
}

/** Bamboo rod with its rings; from the grip at the origin along +y. Also used by the anglers themselves. */
export function bambooRod(kit, length, place = {}) {
  const bend = (t) => 0.05 * t * t * length;
  const pts = Array.from({ length: 7 }, (_, i) => [0, (i / 6) * length, bend(i / 6)]);
  kit.add('wood', rod(pts, (t) => 0.014 * (1 - t * 0.78), { sides: 6, segs: 12 }), '#c9a45a', { grain: 'y', top: '#8f7434', ...place });
  kit.add('paint', new T.CylinderGeometry(0.019, 0.017, 0.2, 8).translate(0, 0.03, 0), RED, place);
  for (const t of [0.2, 0.42, 0.63, 0.82]) kit.add('paint', new T.CylinderGeometry(0.0155 - t * 0.0095, 0.0155 - t * 0.0095, 0.014, 7).translate(0, t * length, bend(t)), '#7d5a2c', place);
  kit.add('shine', turned([[0, -0.016], [0.028, -0.014], [0.03, 0], [0.028, 0.014], [0, 0.016]], 12), GOLD, { at: [0, 0.16, -0.03], rot: [0, 0, Math.PI / 2], ...(place.at ? { at: [place.at[0], place.at[1] + 0.16, place.at[2] - 0.03] } : {}) });
}

// ------------------------------------------------------------------ the fishing deck
/** Planks from the lawn out over the water along +x. `deckY` is the height of its top, `x0`/`x1` its ends. */
export function buildFishingDeck({ g, kit, lib, rng, light, deck }) {
  const [x0, x1, top, w] = [deck.x0, deck.x1, deck.y, deck.halfW];
  const y = (x) => T.MathUtils.lerp(0.02, top, T.MathUtils.smoothstep(x, x0 - 0.1, x0 + 0.7));
  const n = Math.round((x1 - x0) / 0.205);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0);
    const slope = Math.atan2(y(x + 0.1) - y(x - 0.1), 0.2);
    kit.add('wood', rbox(0.19, 0.055, w * 2 + (rng() - 0.5) * 0.12, 0.014, 2), i % 3 ? PLANK : '#a87d5c', { at: [x, y(x) - 0.028 + (rng() - 0.5) * 0.006, (rng() - 0.5) * 0.03], rot: [0, (rng() - 0.5) * 0.012, slope], grain: 'z' });
  }
  for (const s of [-1, 1]) {
    kit.add('wood', rbox(x1 - x0 - 0.7, 0.13, 0.09, 0.02), WALNUT, { at: [(x0 + 0.7 + x1) / 2, top - 0.12, s * (w - 0.16)] });
    // Piles with rope, their feet in the lake bed
    const piles = [x0 + 0.95, (x0 + 0.95 + x1) / 2, x1 - 0.08];
    piles.forEach((x, i) => {
      const tall = i === 2 && s < 0 ? 1.55 : 0.52;
      kit.add('wood', turned([[0.062, -1.05], [0.066, -0.2], [0.06, tall - 0.04], [0.045, tall], [0, tall + 0.012]], 9), DEEP, { at: [x, top, s * w], top: WALNUT, grain: 'y' });
      for (const k of [0, 1, 2]) kit.add('paint', new T.TorusGeometry(0.067, 0.011, 5, 14), '#d9c39a', { at: [x, top + 0.36 + k * 0.021, s * w], rot: [Math.PI / 2, 0, 0] });
    });
    for (let i = 0; i < 2; i++) {
      const [a, b] = [piles[i], piles[i + 1]];
      kit.add('paint', rod([[a, top + 0.39, s * w], [a + (b - a) * 0.25, top + 0.29, s * w], [(a + b) / 2, top + 0.25, s * w], [a + (b - a) * 0.75, top + 0.29, s * w], [b, top + 0.39, s * w]], 0.013, { sides: 5, segs: 14 }), '#d9c39a');
    }
  }
  // Lantern on the tall pile
  const [lx, lz] = [x1 - 0.08, -w];
  kit.add('shine', rod([[lx, top + 1.42, lz], [lx, top + 1.6, lz + 0.08], [lx, top + 1.64, lz + 0.22], [lx, top + 1.56, lz + 0.27]], 0.011, { sides: 5 }), IRON);
  hangingLantern(kit, g, lib, [lx, top + 1.5, lz + 0.27], '#f3b36a', 1.25);
  light(lx, top + 1.34, lz + 0.27, '#ffc27a', 1.1, 5, 1.6);
  // Bucket with today's fish, a stool, a rack with two spare rods
  kit.inside([x0 + 1.5, top, -w + 0.3], 0.4, () => {
    kit.add('wood', turned([[0, 0.01], [0.115, 0], [0.13, 0.1], [0.145, 0.24], [0.132, 0.24], [0.12, 0.1], [0, 0.09]], 16, { sharp: true }), HONEY, { grain: 'y' });
    for (const h of [0.05, 0.19]) kit.add('shine', new T.TorusGeometry(0.122 + h * 0.105, 0.006, 5, 22), IRON, { at: [0, h, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add('shine', new T.CircleGeometry(0.133, 20).rotateX(-Math.PI / 2), '#6fb3c4', { at: [0, 0.2, 0], shade: false });
    kit.add('shine', rod([[-0.14, 0.23, 0], [-0.12, 0.36, 0], [0, 0.42, 0], [0.12, 0.36, 0], [0.14, 0.23, 0]], 0.006, { sides: 5 }), IRON);
    kit.add('shine', ball(0.04, 10, 7).scale(1.5, 0.55, 0.7), '#f2a65e', { at: [0.02, 0.2, 0.03], rot: [0, 0.6, 0.1] });
    kit.add('paint', new T.ConeGeometry(0.03, 0.05, 4).rotateZ(Math.PI / 2).scale(1, 1, 0.3), '#e5793f', { at: [-0.04, 0.215, 0.075], rot: [0, 0.6, 0.3] });
  });
  kit.inside([x0 + 0.85, top, w - 0.1], 0, () => {
    for (const x of [-0.24, 0.24]) kit.add('wood', turned([[0.02, 0], [0.018, 0.86], [0.024, 0.9], [0, 0.91]], 8), WALNUT, { at: [x, 0, 0], grain: 'y' });
    kit.add('wood', rbox(0.56, 0.05, 0.05, 0.012), HONEY, { at: [0, 0.72, 0] });
    for (const [x, tilt] of [[-0.11, 0.06], [0.09, -0.05]]) kit.inside([x, 0.02, -0.05], [0.09, 0, tilt], () => bambooRod(kit, 1.75));
  });
  return {};
}

// ------------------------------------------------------------------ the garden plot
/** Bed centres and the six planting places in each; shared with src/game/gardenPlot.js. */
export const PLOT = {
  turn: -1.35,
  beds: [-1.02, 1.02],
  soil: 0.3,
  slots: [[-0.52, 0.24], [0, 0.24], [0.52, 0.24], [-0.52, -0.24], [0, -0.24], [0.52, -0.24]]
};

export function buildGardenPlot({ kit, rng }) {
  const F = FLOOR;
  for (const bx of PLOT.beds) {
    kit.inside([bx, F, 0], 0, () => {
      // Raised bed of planks with corner posts, dark soil in ridges
      for (const h of [0.075, 0.2]) {
        for (const s of [-1, 1]) {
          kit.add('wood', rbox(1.68, 0.118, 0.055, 0.016, 2), h < 0.1 ? '#a9785a' : PLANK, { at: [0, h, s * 0.52], rot: [0, (rng() - 0.5) * 0.01, 0] });
          kit.add('wood', rbox(0.055, 0.118, 1.04, 0.016, 2), h < 0.1 ? '#a9785a' : PLANK, { at: [s * 0.83, h, 0], grain: 'z' });
        }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add('wood', turned([[0.045, 0], [0.043, 0.3], [0.03, 0.335], [0, 0.342]], 8), WALNUT, { at: [sx * 0.84, 0, sz * 0.53], grain: 'y' });
      const soil = new T.PlaneGeometry(1.64, 1.02, 30, 20).rotateX(-Math.PI / 2);
      const p = soil.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, z] = [p.getX(i), p.getZ(i)];
        p.setY(i, 0.03 * Math.cos(((Math.abs(z) - 0.24) / 0.24) * Math.PI) + 0.008 * Math.sin(x * 31) * Math.sin(z * 27) + (rng() - 0.5) * 0.008);
      }
      soil.computeVertexNormals();
      kit.add('paint', soil, '#5b3b2c', { at: [0, PLOT.soil - F - 0.045, 0], shade: false, paint: (c, i, q) => c.multiplyScalar(0.82 + q.y * 5 + 0.08 * Math.sin(q.x * 23 + q.z * 17)) });
    });
  }
  // Scarecrow in a straw hat between the beds
  kit.inside([0, F, -1.12], 0, () => {
    kit.add('wood', rod([[0, 0, 0], [0.01, 0.7, 0], [0, 1.18, 0]], 0.026, { sides: 7 }), HONEY, { grain: 'y' });
    kit.add('wood', rod([[-0.42, 0.88, 0], [0, 0.93, 0.01], [0.42, 0.88, 0]], 0.02, { sides: 7 }), HONEY);
    // jeogori with patched sleeves
    kit.add('paint', turned([[0.2, 0.52], [0.175, 0.66], [0.15, 0.82], [0.12, 0.95], [0.06, 1.0], [0, 1.0]], 16), '#7fa9c9', { scale: [1, 1, 0.72] });
    kit.add('paint', turned([[0.204, 0.5], [0.206, 0.55], [0.2, 0.56]], 16), CREAM, { scale: [1, 1, 0.72] });
    for (const s of [-1, 1]) {
      kit.add('paint', rod([[s * 0.1, 0.93, 0], [s * 0.24, 0.89, 0], [s * 0.36, 0.86, 0]], (t) => 0.058 + t * 0.02, { sides: 9, segs: 8 }), '#8cb4d1');
      for (let i = 0; i < 6; i++) kit.add('paint', rod([[s * 0.35, 0.86, 0], [s * 0.43, 0.84 + (rng() - 0.5) * 0.09, (rng() - 0.5) * 0.09]], 0.0055, { sides: 4, segs: 3 }), '#e2be6b');
      kit.add('paint', rod([[s * 0.075, 0.99, 0.055], [s * 0.02, 0.88, 0.1], [-s * 0.02, 0.8, 0.105]], 0.016, { sides: 5 }), CREAM);
      kit.add('shine', ball(0.0145, 8, 6), '#3a2a2a', { at: [s * 0.047, 1.135, 0.118], scale: [1, 1.25, 0.5] });
      kit.add('paint', ball(0.022, 8, 6), '#f0a08c', { at: [s * 0.076, 1.095, 0.105], scale: [1, 0.62, 0.35] });
    }
    kit.add('paint', rbox(0.075, 0.075, 0.012, 0.004), '#e6a2b0', { at: [-0.1, 0.66, 0.112], rot: [0, -0.35, 0.2] });
    kit.add('paint', rod([[0, 0.81, 0.11], [0.05, 0.76, 0.125], [0.03, 0.66, 0.13]], 0.011, { sides: 5 }), RED);
    kit.add('paint', ball(0.125, 16, 12).scale(1, 1.02, 0.95), '#f1dcb0', { at: [0, 1.12, 0] });
    kit.add('paint', rod([[-0.035, 1.075, 0.12], [0, 1.062, 0.126], [0.035, 1.075, 0.12]], 0.0045, { sides: 4 }), '#8d4a3c');
    kit.add('paint', turned([[0.3, 1.13], [0.25, 1.17], [0.15, 1.215], [0.115, 1.24], [0.1, 1.33], [0.04, 1.37], [0, 1.37]], 20), '#e0bd6e', { top: '#f0d690', rot: [0.08, 0, 0.06], paint: (c, i, q) => c.multiplyScalar(0.94 + 0.08 * Math.sin(q.y * 170)) });
    kit.add('paint', new T.TorusGeometry(0.118, 0.013, 6, 22), RED, { at: [0, 1.236, 0.012], rot: [Math.PI / 2 + 0.08, 0.06, 0] });
    // a sparrow that is not afraid
    kit.inside([0.33, 0.95, 0.0], 0.5, () => {
      kit.add('paint', ball(0.045, 10, 8).scale(1, 0.95, 1.25), '#a8714a', { top: '#8a5638' });
      kit.add('paint', ball(0.032, 10, 8), '#96603f', { at: [0, 0.045, 0.035] });
      kit.add('paint', ball(0.034, 8, 6).scale(0.8, 0.8, 0.9), CREAM, { at: [0, -0.008, 0.02] });
      kit.add('shine', new T.ConeGeometry(0.008, 0.022, 5).rotateX(Math.PI / 2), '#e8a23c', { at: [0, 0.042, 0.072] });
      kit.add('paint', rbox(0.026, 0.008, 0.07, 0.003), '#7a4c32', { at: [0, 0.01, -0.07], rot: [0.35, 0, 0] });
      for (const s of [-1, 1]) kit.add('shine', ball(0.005, 6, 5), '#1f1a1c', { at: [s * 0.02, 0.053, 0.058] });
    });
  });
  // Onggi jar with rain water, dipper on the lid
  kit.inside([-1.5, F, -1.05], 0, () => {
    kit.add('shine', turned([[0, 0], [0.16, 0], [0.235, 0.16], [0.26, 0.32], [0.21, 0.46], [0.185, 0.49], [0.21, 0.515], [0.19, 0.52], [0.165, 0.49], [0, 0.44]], 26), '#6b4030', { top: '#8f5a3f', paint: (c, i, q) => c.multiplyScalar(0.92 + 0.12 * Math.sin(q.y * 38 + Math.sin(Math.atan2(q.z, q.x) * 3) * 1.5)) });
    kit.add('shine', new T.CircleGeometry(0.175, 24).rotateX(-Math.PI / 2), '#74b6c6', { at: [0, 0.475, 0], shade: false });
    kit.add('wood', turned([[0, 0.012], [0.05, 0], [0.075, 0.04], [0.07, 0.042], [0.045, 0.012], [0, 0.02]], 14), HONEY, { at: [0.06, 0.482, 0.03] });
    kit.add('wood', rod([[0.12, 0.5, 0.05], [0.3, 0.55, 0.12]], 0.009, { sides: 5 }), HONEY);
  });
  // Watering can and a crate of seed packets
  kit.inside([1.42, F, -0.98], -0.35, () => {
    for (const [w, d, x, z] of [[0.62, 0.025, 0, 0.19], [0.62, 0.025, 0, -0.19], [0.025, 0.38, 0.3, 0], [0.025, 0.38, -0.3, 0]]) {
      for (const h of [0.06, 0.15]) kit.add('wood', rbox(w, 0.075, d, 0.008), HONEY, { at: [x, h, z], grain: w > d ? 'x' : 'z' });
    }
    kit.add('wood', rbox(0.6, 0.02, 0.37, 0.006), WALNUT, { at: [0, 0.02, 0] });
    ['#ffffff', '#f29ab6', '#8f8be6', '#e44d5a', '#f0973c', '#f7c9da', '#ffe08a'].forEach((c, i) => {
      kit.inside([-0.23 + i * 0.076, 0.15, (i % 2) * 0.09 - 0.05], [-0.18, (i % 3) * 0.12 - 0.1, 0], () => {
        kit.add('paint', rbox(0.095, 0.15, 0.008, 0.003), CREAM);
        kit.blossom('paint', 0.03, c, GOLD, { at: [0, 0.015, 0.006] });
      });
    });
  });
  kit.inside([1.98, F, -0.72], 0.8, () => {
    kit.add('shine', turned([[0, 0.004], [0.1, 0], [0.105, 0.01], [0.1, 0.19], [0.085, 0.2], [0.08, 0.19], [0, 0.17]], 20, { sharp: true }), CELADON, { top: '#b9dccb' });
    kit.add('shine', rod([[0.09, 0.05, 0], [0.17, 0.12, 0], [0.24, 0.23, 0]], (t) => 0.02 - t * 0.006, { sides: 7 }), CELADON);
    kit.add('shine', turned([[0.012, 0], [0.04, 0.035], [0.036, 0.042], [0, 0.044]], 12), GOLD, { at: [0.235, 0.22, 0], rot: [0, 0, -0.75] });
    kit.add('shine', rod([[-0.095, 0.05, 0], [-0.17, 0.11, 0], [-0.13, 0.24, 0], [-0.02, 0.27, 0], [0.07, 0.2, 0]], 0.009, { sides: 6, segs: 18 }), CELADON);
  });
  // Name stakes at the front of both beds
  for (const bx of PLOT.beds) {
    kit.inside([bx - 0.55, F, 0.66], [-0.12, 0.15, 0], () => {
      kit.add('wood', rbox(0.03, 0.36, 0.02, 0.006), WALNUT, { at: [0, 0.17, 0], grain: 'y' });
      kit.add('wood', board(outline((s) => {
        s.moveTo(-0.13, -0.05);
        s.lineTo(0.13, -0.05);
        s.quadraticCurveTo(0.155, 0, 0.13, 0.05);
        s.lineTo(-0.13, 0.05);
        s.quadraticCurveTo(-0.155, 0, -0.13, -0.05);
      }), 0.02, 0.005), HONEY, { at: [0, 0.36, 0.012] });
      kit.blossom('shine', 0.026, bx < 0 ? '#f6b0c1' : '#a9c6f0', GOLD, { at: [0, 0.36, 0.026] });
    });
  }
  return {};
}

// ------------------------------------------------------------------ the yutnori mat
/** Half the width of the game cloth in the middle of the mat; src/game/yutnori.js lays the board on it. */
export const YUT_BOARD = 0.5;

export function buildYutMat({ g, kit, lib, light }) {
  // Woven straw mat with a cloth hem
  const [W, D] = [3.1, 2.3];
  rug(kit, W, D, 0.05, '#dcbd7c', (c, x, z) => {
    const edge = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z));
    if (edge < 0.055) c.set('#7c3540');
    else if (edge < 0.085) c.set(GOLD);
    else {
      c.multiplyScalar(0.9 + 0.1 * (Math.round(x / 0.05) % 2 === Math.round(z / 0.05) % 2 ? 1 : -0.4));
      const d = Math.abs(x) / 0.42 + Math.abs(z) / 0.34;
      if (Math.abs((d % 1.6) - 0.8) < 0.09) c.lerp(new T.Color('#a8763f'), 0.55);
    }
  }, { at: [0, 0.052, 0] });
  kit.add('paint', rbox(W, 0.05, D, 0.014), '#b8935a', { at: [0, 0.024, 0] });
  silkCushion(kit, [-1.02, 0.052, 0], { w: 0.72, d: 0.7, color: '#9c3a4a', light: '#d97484', turn: Math.PI / 2 });
  silkCushion(kit, [1.02, 0.052, 0], { w: 0.72, d: 0.7, color: '#33598c', light: '#7fa7d6', turn: Math.PI / 2 });
  // Silk under the board
  kit.add('paint', cushion(YUT_BOARD * 2 + 0.12, 0.028, YUT_BOARD * 2 + 0.12), '#7c3540', { at: [0, 0.066, 0] });
  // Tall paper parasol behind the mat
  const [px, pz] = [-0.95, -1.32];
  kit.inside([px, 0, pz], [-0.06, 0, 0.05], () => {
    kit.add('wood', turned([[0.17, 0], [0.18, 0.03], [0.12, 0.07], [0.034, 0.1], [0.03, 2.26], [0.012, 2.34], [0, 2.35]], 12, { sharp: true }), DEEP, { grain: 'y' });
    const n = 16;
    const canopy = new T.ConeGeometry(1.2, 0.42, n * 2, 5, true);
    const p = canopy.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const r = Math.hypot(p.getX(i), p.getZ(i));
      const rib = Math.abs(Math.cos((a * n) / 2));
      p.setY(i, p.getY(i) + r * r * -0.05 + (rib - 1) * 0.05 * r);
    }
    canopy.computeVertexNormals();
    const under = canopy.clone().scale(0.995, 0.97, 0.995);
    under.index.array.reverse();
    under.computeVertexNormals();
    const paint = (c, i, q) => {
      const r = Math.hypot(q.x, q.z);
      const a = Math.atan2(q.z, q.x);
      if (r > 1.12) c.set('#f7dfc0');
      else if (r > 0.62 && r < 0.76) c.set('#f6c3cd');
      c.multiplyScalar(0.9 + 0.12 * Math.abs(Math.cos((a * n) / 2)));
    };
    kit.add('paint', canopy, '#d65a5f', { at: [0, 2.12, 0], shade: false, paint });
    kit.add('paint', under, '#b8484f', { at: [0, 2.11, 0], shade: false, paint });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      kit.add('wood', rod([[Math.cos(a) * 0.05, 1.98, Math.sin(a) * 0.05], [Math.cos(a) * 0.62, 2.0, Math.sin(a) * 0.62]], 0.0055, { sides: 4, segs: 3 }), HONEY);
      kit.add('shine', ball(0.014, 7, 5), GOLD, { at: [Math.cos(a) * 1.19, 1.845, Math.sin(a) * 1.19] });
    }
    kit.add('shine', ball(0.035, 10, 8), GOLD, { at: [0, 2.37, 0] });
    kit.blossom('paint', 0.1, '#fff1ee', GOLD, { at: [0.5, 2.17, 0.5], rot: [-1.15, 0.78, 0] });
    kit.blossom('paint', 0.08, '#fff1ee', GOLD, { at: [-0.18, 2.18, 0.68], rot: [-1.15, -0.26, 0.4] });
  });
  // Snacks: a gourd bowl of rice crackers and two cups on a tray
  kit.inside([1.12, 0.05, -0.82], 0.2, () => {
    kit.add('wood', turned([[0, 0.012], [0.2, 0], [0.215, 0.02], [0.205, 0.024], [0.19, 0.014], [0, 0.016]], 22), WALNUT);
    kit.add('wood', turned([[0, 0.02], [0.05, 0.014], [0.105, 0.05], [0.115, 0.075], [0.108, 0.077], [0.09, 0.045], [0, 0.034]], 18), HONEY, { at: [-0.05, 0.01, -0.02] });
    [[-0.09, 0, '#fff6e8'], [-0.03, 0.03, '#f6c9d4'], [-0.05, -0.055, '#e8c07c'], [-0.01, -0.02, '#cfe3b4']].forEach(([x, z, c], i) => kit.add('paint', turned([[0, 0], [0.034, 0.004], [0.036, 0.012], [0, 0.018]], 10), c, { at: [x, 0.066 + (i % 2) * 0.012, z], rot: [0.25 * (i - 1.5), 0, 0.2] }));
    for (const z of [-0.08, 0.07]) {
      kit.add('shine', turned([[0, 0.002], [0.028, 0], [0.038, 0.05], [0.034, 0.05], [0.026, 0.01], [0, 0.01]], 14), CELADON, { at: [0.115, 0.02, z] });
      kit.add('shine', new T.CircleGeometry(0.034, 14).rotateX(-Math.PI / 2), '#c98a3c', { at: [0.115, 0.06, z], shade: false });
    }
  });
  hangingLantern(kit, g, lib, [px + 0.72, 1.86, pz + 0.55], '#f6c3cd', 1.1);
  light(px + 0.72, 1.7, pz + 0.55, '#ffcf94', 0.9, 4.5, 1.6);
  return {};
}

// ------------------------------------------------------------------ the outdoor kitchen
/** Counter under a striped awning, behind the café table. The cook stands on its +z side. */
export const KITCHEN = { x: 0, z: -2.05, top: 0.86, dish: [0.42, 0.13] };

export function buildKitchen({ g, kit, lib, light }) {
  const H = KITCHEN.top;
  kit.inside([KITCHEN.x, 0.02, KITCHEN.z], 0, () => {
    // Counter
    kit.add('wood', rbox(1.72, 0.055, 0.66, 0.02, 2), '#d9a878', { at: [0, H - 0.028, 0], top: '#e8bf92' });
    kit.add('wood', rbox(1.58, 0.72, 0.5, 0.02), '#a9785a', { at: [0, 0.42, -0.02], grain: 'y' });
    for (let i = 0; i < 7; i++) kit.add('wood', rbox(0.205, 0.64, 0.022, 0.012), i % 2 ? '#f3e2cc' : '#e9cfae', { at: [-0.66 + i * 0.22, 0.44, 0.235], grain: 'y' });
    kit.add('wood', rbox(1.64, 0.07, 0.56, 0.016), WALNUT, { at: [0, 0.05, -0.01] });
    kit.blossom('paint', 0.12, '#f3a5b8', GOLD, { at: [0, 0.46, 0.25] });
    for (const s of [-1, 1]) kit.add('paint', ball(0.05, 8, 5).scale(1.7, 0.6, 0.15), '#7fae6a', { at: [s * 0.19, 0.44, 0.25], rot: [0, 0, s * 0.35] });
    // Posts and a striped awning with a scalloped edge
    for (const x of [-0.8, 0.8]) for (const z of [-0.27, 0.27]) kit.add('wood', turned([[0.026, 0], [0.024, 2.0 + (z < 0 ? 0.16 : 0)], [0, 2.01 + (z < 0 ? 0.16 : 0)]], 8), WALNUT, { at: [x, 0, z], grain: 'y' });
    const n = 9;
    for (let i = 0; i < n; i++) {
      const w = 1.98 / n;
      const x = -0.99 + (i + 0.5) * w;
      const color = i % 2 ? '#fff6ea' : '#ef9fb4';
      kit.inside([x, 2.09, 0.05], [0.2, 0, 0], () => {
        kit.add('paint', rbox(w * 1.01, 0.02, 1.02, 0.008), color);
        kit.add('paint', new T.CylinderGeometry(w / 2, w / 2, 0.016, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), color, { at: [0, -0.06, 0.505], rot: [0, 0, -Math.PI / 2] });
        kit.add('paint', rbox(w * 1.0, 0.07, 0.016, 0.004), color, { at: [0, -0.03, 0.505] });
      });
    }
    // Shelf with jars
    kit.add('wood', rbox(1.56, 0.03, 0.19, 0.01), HONEY, { at: [0, 1.42, -0.24] });
    [['#f3d9a0', 0.07], ['#e44d5a', 0.06], ['#fff8ee', 0.075], ['#9ac98c', 0.06], ['#8a5a3c', 0.065], ['#f6b0c1', 0.06]].forEach(([c, r], i) => {
      kit.inside([-0.6 + i * 0.235, 1.436, -0.24], 0, () => {
        kit.add('shine', turned([[0, 0], [r, 0], [r * 1.06, 0.03], [r * 1.02, 0.11], [r * 0.75, 0.135], [0, 0.136]], 16), c);
        kit.add('wood', turned([[r * 0.78, 0.13], [r * 0.8, 0.165], [0, 0.17]], 12, { sharp: true }), WALNUT);
        kit.add('paint', rbox(0.055, 0.04, 0.006, 0.002), CREAM, { at: [0, 0.065, r * 1.04] });
      });
    });
    // Bamboo steamer over a small stove
    kit.inside([-0.56, H, -0.02], 0.3, () => {
      kit.add('shine', turned([[0, 0], [0.16, 0], [0.17, 0.05], [0.15, 0.09], [0, 0.09]], 18, { sharp: true }), IRON);
      kit.add('paint', rbox(0.1, 0.045, 0.02, 0.006), '#f08a3c', { at: [0, 0.045, 0.16] });
      for (const [y, r] of [[0.09, 0.185], [0.18, 0.185]]) {
        kit.add('wood', turned([[r - 0.02, 0], [r, 0], [r, 0.085], [r - 0.02, 0.085]], 26, { sharp: true }), '#dcb274', { at: [0, y, 0], grain: 'x' });
        kit.add('wood', new T.TorusGeometry(r, 0.007, 5, 26), HONEY, { at: [0, y + 0.012, 0], rot: [Math.PI / 2, 0, 0] });
      }
      kit.add('wood', turned([[0.19, 0.265], [0.186, 0.28], [0.12, 0.305], [0, 0.312]], 24), '#e6c48a', { paint: (c, i, q) => c.multiplyScalar(0.94 + 0.07 * Math.sin(q.x * 90) * Math.sin(q.z * 90)) });
      kit.add('wood', turned([[0.012, 0.31], [0.022, 0.335], [0, 0.345]], 10), WALNUT);
    });
    // Mixing bowl with batter and a whisk, eggs, flour, rolling pin
    kit.inside([-0.08, H, 0.06], 0, () => {
      kit.add('shine', turned([[0, 0.004], [0.07, 0], [0.075, 0.012], [0.13, 0.07], [0.15, 0.12], [0.143, 0.122], [0.118, 0.07], [0, 0.03]], 26), '#fdf6ee');
      kit.add('shine', new T.TorusGeometry(0.147, 0.004, 5, 28), '#8fb8d8', { at: [0, 0.118, 0], rot: [Math.PI / 2, 0, 0] });
      kit.add('paint', new T.SphereGeometry(0.13, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.16, 1), '#ffe9b8', { at: [0, 0.082, 0] });
      kit.inside([0.05, 0.1, 0.01], [0.2, 0, -0.75], () => {
        kit.add('wood', rod([[0, 0.06, 0], [0, 0.22, 0]], 0.011, { sides: 7 }), HONEY, { grain: 'y' });
        for (let i = 0; i < 3; i++) kit.add('shine', new T.TorusGeometry(0.032, 0.002, 4, 16).scale(1, 1.7, 1), '#d9dde2', { at: [0, 0.015, 0], rot: [0, (i / 3) * Math.PI, 0] });
      });
    });
    [[0.14, -0.2], [0.2, -0.17], [0.16, -0.13]].forEach(([x, z]) => kit.add('shine', ball(0.028, 10, 8).scale(1, 1.3, 1), '#f3d3b4', { at: [x, H + 0.03, z] }));
    kit.add('wood', turned([[0, 0], [0.012, 0.004], [0.014, 0.06], [0.027, 0.07], [0.027, 0.25], [0.014, 0.26], [0.012, 0.316], [0, 0.32]], 12, { sharp: true }), HONEY, { at: [0.02, H + 0.027, 0.27], rot: [0, 0, -Math.PI / 2] });
    // Footed board where the finished treats stand
    kit.add('shine', turned([[0, 0], [0.09, 0], [0.05, 0.02], [0.04, 0.045], [0.2, 0.055], [0.215, 0.07], [0.21, 0.075], [0, 0.066]], 28), '#fdf6ee', { at: [KITCHEN.dish[0], H, KITCHEN.dish[1]] });
    kit.add('shine', new T.TorusGeometry(0.213, 0.004, 5, 30), GOLD, { at: [KITCHEN.dish[0], H + 0.073, KITCHEN.dish[1]], rot: [Math.PI / 2, 0, 0] });
  });
  hangingLantern(kit, g, lib, [0.55, 1.98, KITCHEN.z + 0.42], '#f6c3cd', 1);
  hangingLantern(kit, g, lib, [-0.55, 1.98, KITCHEN.z + 0.42], '#f6c3cd', 1);
  light(0, 1.7, KITCHEN.z + 0.35, '#ffcf94', 1.0, 4.5, 1.6);
}
