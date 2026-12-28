import * as T from 'three';
import { TAU, board, outline, rbox, rod, turned } from '../props/kit.js';
import { createPaintedBeamGeometry } from '../roof.js';
import { createPolygonRoof } from './octagonRoof.js';
import { hangingLantern } from './lantern.js';

const SLOPE = Math.tan(Math.PI / 8);
const CORNER = 1 / Math.cos(Math.PI / 8);
const RED = '#a8433b';
const SAGE = '#6f9d86';
const GOLD = '#e2b560';
const STONES = ['#cbc3c6', '#bcb5bf', '#d6ccc5', '#b7b2bd'];

/** Flat eight-sided plate; r is measured to the middle of a side, `top` is the height of its upper face. */
const plate = (r, thick, top, bevel = 0.03) => board(outline((s) => {
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * CORNER, Math.sin(a) * r * CORNER);
  }
}), thick, bevel, 1).rotateX(-Math.PI / 2).translate(0, top - thick / 2, 0);

/**
 * Two-storey-roofed lake pavilion; its open front faces +z and the ground is at y = 0.
 * Tiles and painted beams use the garden's own materials, so they are collected in `tiles` and `beams`.
 */
export function buildLakePavilion({ kit, glow, tiles, beams, rng }) {
  const stone = () => STONES[Math.floor(rng() * STONES.length)];
  const around = (fn) => {
    for (let i = 0; i < 8; i++) fn((i / 8) * TAU, i);
  };
  const turnY = (g, a) => g.rotateY(a);

  // ---- terrace of dressed stone
  kit.add('paint', plate(4.5, 1.1, 0.72, 0), '#7d7886', { shade: false });
  around((a) => kit.inside([0, 0, 0], a, () => {
    for (let row = 0; row < 2; row++) {
      const r = 4.72 - row * 0.12;
      const width = 2 * r * SLOPE;
      const n = 4 + row;
      const h = row ? 0.38 : 0.62;
      for (let k = 0; k < n; k++) {
        const w = width / n;
        kit.add('paint', rbox(w - 0.025, h - 0.025, 0.36, 0.04), stone(), { at: [-width / 2 + (k + 0.5) * w, row ? 0.51 : 0.01, r - 0.18], top: '#ddd4d2' });
      }
    }
  }));
  kit.add('paint', plate(4.78, 0.17, 0.87, 0.04), '#d3cac9', { top: '#dcd3d0' });
  // Steps up to the open side
  for (let i = 0; i < 4; i++) kit.add('paint', rbox(2.1 - i * 0.08, 0.26, 0.5, 0.04), stone(), { at: [0, 0.06 + i * 0.205, 5.85 - i * 0.34], top: '#e0d7d4' });
  for (const s of [-1, 1]) {
    kit.add('paint', rbox(0.3, 0.7, 0.3, 0.04), '#c4bcc3', { at: [s * 1.25, 0.28, 5.7] });
    kit.add('paint', turned([[0, 0], [0.17, 0.01], [0.18, 0.05], [0.1, 0.1], [0.16, 0.18], [0.15, 0.27], [0.07, 0.38], [0, 0.43]], 12, { steps: 2 }), '#d8cfcd', { at: [s * 1.25, 0.63, 5.7], top: '#f0dfe2' });
  }

  // ---- floor boards
  for (let i = 0; i < 20; i++) {
    const z = -3.99 + i * 0.42;
    const far = Math.abs(z) + 0.2;
    const half = Math.min(4.2, 4.2 * Math.SQRT2 - far);
    if (half > 0.3) kit.add('wood', rbox(half * 2, 0.12, 0.405, 0.015), i % 2 ? '#c79a74' : '#bd8f6a', { at: [0, 0.94, z] });
  }
  around((a) => kit.add('wood', rbox(2 * 4.3 * SLOPE, 0.2, 0.2, 0.03), '#8d5a45', { at: [Math.sin(a) * 4.22, 0.94, Math.cos(a) * 4.22], rot: [0, a, 0] }));

  // ---- posts, painted beams, brackets and railings
  const R = 3.75; // to the posts
  const RS = R / CORNER; // to the middle of a side between two posts
  const len = 2 * RS * SLOPE;
  around((a, i) => {
    const c = a + Math.PI / 8;
    const [px, pz] = [Math.sin(c) * R, Math.cos(c) * R];
    kit.add('paint', turned([[0.36, 0], [0.37, 0.1], [0.27, 0.17], [0.22, 0.2], [0, 0.2]], 16, { steps: 2 }), '#d3cac9', { at: [px, 0.98, pz] });
    kit.add('wood', turned([[0.185, 0], [0.19, 0.9], [0.17, 2.4], [0.165, 3.2]], 14, { steps: 2 }), '#97382f', { at: [px, 1.16, pz], top: '#b84d42', grain: 'y' });
    for (const [y, h, color] of [[3.42, 0.1, SAGE], [3.54, 0.05, GOLD], [3.62, 0.1, '#3f6f78']]) kit.add('paint', new T.CylinderGeometry(0.182, 0.182, h, 14), color, { at: [px, y, pz] });
    // Bracket arms stepping out under the eave corner
    for (const [l, h, y, color] of [[1.0, 0.15, 4.3, SAGE], [0.72, 0.13, 4.13, RED], [0.46, 0.12, 3.98, SAGE]]) {
      const arm = board(outline((s) => {
        s.moveTo(0, -h / 2);
        s.lineTo(l * 0.82, -h / 2);
        s.quadraticCurveTo(l, -h / 2, l, h * 0.7);
        s.lineTo(0, h / 2);
      }), 0.15, 0.015, 4);
      kit.add('paint', arm, color, { at: [px, y, pz], rot: [0, c - Math.PI / 2, 0] });
    }
    kit.inside([Math.sin(a) * RS, 0, Math.cos(a) * RS], a, () => {
      kit.add('wood', rbox(len + 0.1, 0.17, 0.26, 0.02), '#6e4438', { at: [0, 4.36, 0] });
      kit.add('paint', rbox(len, 0.19, 0.12, 0.01), '#b9503f', { at: [0, 4.19, 0] });
      // Curved valance hanging from the beam on both posts
      for (const s of [-1, 1]) {
        const wing = board(outline((q) => {
          q.moveTo(0, 0);
          q.lineTo(0.78, 0);
          q.quadraticCurveTo(0.74, -0.1, 0.58, -0.09);
          q.quadraticCurveTo(0.46, -0.22, 0.32, -0.19);
          q.quadraticCurveTo(0.24, -0.4, 0.1, -0.4);
          q.quadraticCurveTo(0.09, -0.56, 0, -0.6);
        }), 0.07, 0.012, 4);
        if (s > 0) wing.rotateY(Math.PI);
        kit.add('paint', wing, SAGE, { at: [s * (len / 2 - 0.16), 3.74, 0], paint: (col, k, p) => p.y < -0.36 && col.set(GOLD) });
      }
      if (!i) return; // the way in
      kit.add('wood', rbox(len - 0.3, 0.09, 0.12, 0.02), '#8d3a31', { at: [0, 1.14, 0] });
      kit.add('wood', rbox(len - 0.3, 0.07, 0.09, 0.02), '#8d3a31', { at: [0, 1.52, 0.02] });
      kit.add('wood', rod([[-len / 2 + 0.1, 1.82, 0.05], [0, 1.82, 0.1], [len / 2 - 0.1, 1.82, 0.05]], 0.052, { sides: 8, segs: 6 }), '#b04a3f');
      for (let k = 0; k < 7; k++) {
        const x = (k / 6 - 0.5) * (len - 0.5);
        kit.add('wood', rbox(0.055, 0.66, 0.055, 0.012), '#9c4037', { at: [x, 1.48, 0.03], grain: 'y' });
      }
      for (let k = 0; k < 6; k++) kit.add('paint', rbox(0.2, 0.2, 0.03, 0.02), SAGE, { at: [((k + 0.5) / 6 - 0.5) * (len - 0.5), 1.33, 0.01] });
    });
    const beam = createPaintedBeamGeometry(len - 0.3, 0.36, 0.2, 1).translate(0, 3.93, RS);
    beams.push(turnY(beam, a));
  });
  kit.add('wood', plate(RS + 0.12, 0.08, 4.5, 0), '#7a5142'); // ceiling
  around((a) => kit.add('wood', rbox(RS * 2, 0.1, 0.1, 0.01), '#6e4438', { at: [0, 4.38, 0], rot: [0, a / 2, 0] }));

  // ---- roofs
  const addRoof = (y, options) => {
    const parts = createPolygonRoof(options);
    around((a) => {
      tiles.push(turnY(parts.tiles.clone(), a).translate(0, y, 0));
      kit.inside([0, y, 0], a, () => {
        kit.add('wood', parts.soffit, '#8d5f4c', { shade: false });
        kit.add('wood', parts.rafters, '#b5705a', { grain: 'z' });
        kit.add('paint', parts.ends, SAGE);
      });
    });
    Object.values(parts).forEach((g) => g.dispose());
  };
  addRoof(4.62, { radius: 5.45, inner: 2.6, height: 1.2, lift: 0.5, flare: 0.3, pitch: 0.33, wall: { r: RS + 0.1, y: -0.08 } });
  addRoof(6.42, { radius: 3.6, inner: 0.12, height: 1.85, lift: 0.42, flare: 0.24, pitch: 0.3, wall: { r: 2.42, y: 0.0 } });

  // ---- the small storey between them, with paper windows
  kit.add('paint', plate(2.36, 0.9, 6.45, 0), '#f3e3c4', { shade: false });
  around((a) => kit.inside([Math.sin(a) * 2.4, 0, Math.cos(a) * 2.4], a, () => {
    const w = 2 * 2.4 * SLOPE;
    for (const [y, h, color] of [[5.86, 0.12, RED], [6.36, 0.12, SAGE]]) kit.add('wood', rbox(w + 0.06, h, 0.12, 0.015), color, { at: [0, y, 0] });
    for (let k = 0; k <= 6; k++) kit.add('wood', rbox(k % 6 ? 0.045 : 0.11, 0.5, 0.07, 0.01), k % 6 ? '#8a4a3e' : RED, { at: [(k / 6 - 0.5) * w, 6.1, 0], grain: 'y' });
    kit.add('wood', rbox(w, 0.04, 0.06, 0.01), '#8a4a3e', { at: [0, 6.11, 0] });
  }));
  kit.add('paint', turned([[0.42, 0], [0.44, 0.1], [0.28, 0.16], [0.36, 0.26], [0.2, 0.34], [0, 0.34]], 16, { steps: 2 }), '#c9c1c6', { at: [0, 8.12, 0] });

  // ---- lanterns at every other post and a lotus stand for the light in the middle
  for (let i = 0; i < 4; i++) {
    const c = (i / 4) * TAU + Math.PI / 8;
    const at = [Math.sin(c) * 2.75, 3.55, Math.cos(c) * 2.75];
    kit.add('wood', rod([[at[0], 4.4, at[2]], [at[0], 3.8, at[2]]], 0.014, { sides: 5, segs: 3 }), '#5a3d38', { grain: 'y' });
    hangingLantern(kit, glow, at, 0.9);
  }
  kit.add('paint', turned([[0.62, 1.0], [0.62, 1.08], [0.4, 1.13], [0.24, 1.18], [0.24, 1.26], [0.42, 1.34], [0, 1.34]], 16, { steps: 2 }), '#d6ccc5');
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    kit.add('paint', new T.SphereGeometry(0.15, 7, 5).scale(0.8, 1.25, 0.34), '#eaa9bd', { at: [Math.sin(a) * 0.46, 1.36, Math.cos(a) * 0.46], rot: [0.75, a, 0, 'YXZ'], top: '#fbe3e8' });
  }
}
