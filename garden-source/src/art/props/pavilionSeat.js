import * as T from 'three';
import { TAU, board, outline, rbox, rod, turned } from './kit.js';
import { budVase, lowTable, silkCushion, sweets, teacup, teapot } from './teaRoom.js';

const WALNUT = '#8a5641';
const DEEP = '#6a3d32';
const HONEY = '#c08a5e';
const GOLD = '#e0b25c';

const FLOOR = 0.52;
const SEAT = 0.87; // top of the cushions: the seats in layout.js count on it
const BENCH = 1.12; // middle of the bench along x; it looks toward -x, over the pond

/** Tea table and a bench for two inside the garden pavilion, in the pavilion's own space. */
export function buildPavilionSeat({ kit }) {
  // ---- bench: slatted seat between two carved ends
  for (let i = 0; i < 5; i++) {
    kit.add('wood', rbox(0.112, 0.036, 2.3, 0.012, 2), i % 2 ? WALNUT : '#96604a', { at: [BENCH + (i - 2) * 0.121, 0.795, 0], grain: 'z', top: '#b07a5a' });
  }
  for (const s of [-1, 1]) kit.add('wood', rbox(0.045, 0.075, 2.3, 0.014, 2), DEEP, { at: [BENCH + s * 0.27, 0.745, 0], grain: 'z' });
  // Cloud-shaped apron below the front edge
  kit.add('wood', board(outline((o) => {
    o.moveTo(-1.08, 0);
    o.lineTo(-1.08, -0.13);
    o.quadraticCurveTo(-0.98, -0.02, -0.82, -0.05);
    o.quadraticCurveTo(-0.7, -0.09, -0.56, -0.035);
    o.lineTo(-0.2, -0.035);
    o.quadraticCurveTo(-0.1, -0.1, 0, -0.1);
    o.quadraticCurveTo(0.1, -0.1, 0.2, -0.035);
    o.lineTo(0.56, -0.035);
    o.quadraticCurveTo(0.7, -0.09, 0.82, -0.05);
    o.quadraticCurveTo(0.98, -0.02, 1.08, -0.13);
    o.lineTo(1.08, 0);
  }), 0.026, 0.006, 6), WALNUT, { at: [BENCH - 0.29, 0.725, 0], rot: [0, -Math.PI / 2, 0] });
  kit.blossom('shine', 0.032, GOLD, '#f7e3ac', { at: [BENCH - 0.309, 0.672, 0], rot: [0, -Math.PI / 2, 0] });

  for (const s of [-1, 1]) {
    const z = s * 1.16;
    for (const x of [-0.26, 0.26]) {
      const foot = [[0, 0.76], [Math.sign(x) * 0.035, 0.68], [Math.sign(x) * 0.005, 0.6], [Math.sign(x) * 0.045, FLOOR + 0.022]];
      kit.add('wood', rod(foot.map(([k, y]) => [BENCH + x + k, y, z]), (t) => 0.043 - 0.013 * Math.sin(t * Math.PI), { sides: 9, segs: 12 }), DEEP, { grain: 'y', top: WALNUT });
    }
    // Armrest: a post, a turned baluster and a rail that curls down at the front
    kit.add('wood', rod([[BENCH - 0.24, 0.8, z], [BENCH - 0.27, 0.93, z], [BENCH - 0.24, 1.07, z]], 0.026, { sides: 8, segs: 8 }), DEEP, { grain: 'y' });
    kit.add('wood', turned([[0.022, 0], [0.032, 0.05], [0.018, 0.09], [0.03, 0.15], [0.02, 0.22], [0.024, 0.28], [0, 0.28]], 12), WALNUT, { at: [BENCH + 0.02, 0.81, z], grain: 'y' });
    kit.add('wood', rod([[BENCH + 0.31, 1.13, z], [BENCH + 0.12, 1.1, z], [BENCH - 0.18, 1.09, z], [BENCH - 0.31, 1.06, z], [BENCH - 0.33, 0.99, z], [BENCH - 0.27, 0.98, z]], (t) => 0.035 - 0.012 * t, { sides: 9, segs: 24 }), WALNUT, { top: '#b07a5a' });
    kit.add('shine', new T.CylinderGeometry(0.018, 0.018, 0.06, 10).rotateX(Math.PI / 2), GOLD, { at: [BENCH - 0.285, 1.005, z] });
  }

  // ---- backrest: curved top rail, posts, and a lattice around a round flower window
  const back = BENCH + 0.3;
  for (const z of [-1.16, -0.4, 0.4, 1.16]) {
    const high = Math.abs(z) > 1 ? 1.33 : 1.4;
    kit.add('wood', rod([[back - 0.015, 0.76, z], [back, 1.0, z], [back + 0.02, high, z]], 0.028, { sides: 8, segs: 8 }), DEEP, { grain: 'y' });
  }
  kit.add('wood', rod([[back + 0.02, 1.3, -1.25], [back + 0.02, 1.345, -1.12], [back + 0.02, 1.4, -0.5], [back + 0.02, 1.435, 0], [back + 0.02, 1.4, 0.5], [back + 0.02, 1.345, 1.12], [back + 0.02, 1.3, 1.25]], (t) => 0.034 + 0.01 * Math.sin(t * Math.PI), { sides: 10, segs: 36 }), WALNUT, { top: '#b07a5a' });
  for (const s of [-1, 1]) kit.add('shine', turned([[0.03, 0], [0.036, 0.012], [0.02, 0.03], [0, 0.036]], 12), GOLD, { at: [back + 0.02, 1.3, s * 1.245], rot: [(s * Math.PI) / 2 + s * 0.3, 0, 0] });
  kit.add('wood', rbox(0.034, 0.045, 2.3, 0.012), DEEP, { at: [back - 0.004, 0.905, 0], grain: 'z' });
  for (const s of [-1, 1]) {
    for (const y of [1.03, 1.16, 1.27]) kit.add('wood', rbox(0.018, 0.018, 0.74, 0.005), HONEY, { at: [back + 0.006, y, s * 0.78], grain: 'z' });
    for (let i = 0; i < 5; i++) kit.add('wood', rbox(0.018, 0.44, 0.018, 0.005), HONEY, { at: [back + 0.004, 1.13, s * (0.54 + i * 0.12)], grain: 'y' });
  }
  kit.inside([back + 0.004, 1.155, 0], -Math.PI / 2, () => {
    kit.add('wood', new T.TorusGeometry(0.205, 0.02, 8, 32), WALNUT);
    for (const s of [-1, 1]) for (const y of [-0.1, 0.1]) kit.add('wood', rbox(0.2, 0.018, 0.018, 0.005), HONEY, { at: [s * 0.285, y, 0] });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + Math.PI / 2;
      kit.add('wood', new T.TorusGeometry(0.066, 0.011, 6, 16), HONEY, { at: [Math.cos(a) * 0.112, Math.sin(a) * 0.112, 0] });
    }
    kit.add('shine', new T.SphereGeometry(0.044, 12, 8).scale(1, 1, 0.45), GOLD);
  });

  // ---- a cushion for each of the two seats
  for (const [z, color, light] of [[-0.56, '#b75a7c', '#dd93ab'], [0.56, '#4a6cab', '#86a6d8']]) {
    silkCushion(kit, [BENCH - 0.02, 0.811, z], { w: 0.54, d: 0.62, h: SEAT - 0.811, color, light });
  }

  // ---- table with tea for two; its long side runs along the bench
  const top = FLOOR + 0.375;
  lowTable(kit, [0.32, FLOOR, 0], { w: 0.56, d: 1.1, h: 0.375 });
  teapot(kit, [0.22, top, -0.27], 1.9);
  teacup(kit, [0.44, top + 0.002, -0.3]);
  teacup(kit, [0.44, top + 0.002, 0.3]);
  sweets(kit, [0.25, top, 0.24], 1.2);
  budVase(kit, [0.2, top, 0.0], 0.4);
}
