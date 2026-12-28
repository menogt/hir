import * as T from 'three';
import { TAU, V, rbox, ball, turned, rod, board, outline, cushion, pagodaRoof, tablecloth, bunch } from './kit.js';
import { buildKitchen } from './activityPlaces.js';
import { createPeony, createCosmos, createDaisy, createSage } from '../plants/index.js';

/**
 * The five furnished places. Each builder gets { g, kit, lib, rng, light } and stands on a platform whose top is at
 * y = FLOOR. The front faces +z. Parts that move or change are added to `g` themselves and returned.
 */
export const FLOOR = 0.055;
const WALNUT = '#9a6547';
const HONEY = '#c98f5f';
const DEEP = '#6f4536';
const GOLD = '#eabb5c';
const CREAM = '#fbf1de';
const ROSE = '#e58fa6';
const PORCELAIN = '#fdf6ee';

// ------------------------------------------------------------------ small things
/** Brass table lantern with paper panes. */
function tableLantern(kit, g, lib, at, scale = 1) {
  kit.inside(at, 0.5, () => {
    kit.add('shine', turned([[0, 0], [0.075, 0], [0.08, 0.014], [0.06, 0.026], [0, 0.026]], 12), '#b98a45');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      kit.add('shine', rod([[Math.cos(a) * 0.056, 0.02, Math.sin(a) * 0.056], [Math.cos(a) * 0.064, 0.1, Math.sin(a) * 0.064], [Math.cos(a) * 0.05, 0.176, Math.sin(a) * 0.05]], 0.005, { sides: 4, segs: 4 }), GOLD);
    }
    kit.add('shine', turned([[0.078, 0.168], [0.07, 0.182], [0.036, 0.206], [0.022, 0.232], [0.012, 0.238], [0, 0.24]], 12), '#b98a45');
    kit.add('shine', new T.TorusGeometry(0.024, 0.004, 5, 12), GOLD, { at: [0, 0.262, 0] });
  }, scale);
  const pane = new T.Mesh(turned([[0.044, 0.026], [0.054, 0.1], [0.042, 0.172]], 10), lib.materials.shojiMat);
  pane.position.set(...at);
  pane.scale.setScalar(scale);
  g.add(pane);
}

function macaron(kit, at, color, rot = [0, 0, 0]) {
  kit.inside(at, rot, () => {
    kit.add('paint', turned([[0, 0], [0.026, 0.001], [0.033, 0.008], [0.032, 0.014]], 12), color);
    kit.add('paint', turned([[0.029, 0.013], [0.0305, 0.018], [0.029, 0.023]], 12), CREAM);
    kit.add('paint', turned([[0.032, 0.022], [0.033, 0.028], [0.026, 0.036], [0, 0.038]], 12), color);
  });
}

export function plate(kit, at, r, rim = GOLD) {
  kit.add('shine', turned([[0, 0.004], [r * 0.6, 0], [r * 0.68, 0.006], [r, 0.02], [r * 0.98, 0.024], [r * 0.64, 0.012], [0, 0.011]], 20), PORCELAIN, { at });
  kit.add('shine', new T.TorusGeometry(r * 0.99, 0.0035, 4, 22), rim, { at: [at[0], at[1] + 0.022, at[2]], rot: [Math.PI / 2, 0, 0] });
}

function teacup(kit, at, turn, tea = '#b5662f') {
  plate(kit, at, 0.07);
  kit.inside([at[0], at[1] + 0.012, at[2]], turn, () => {
    kit.add('shine', turned([[0, 0.002], [0.02, 0], [0.022, 0.008], [0.036, 0.026], [0.043, 0.054], [0.04, 0.054], [0.033, 0.028], [0, 0.022]], 16), PORCELAIN);
    kit.add('shine', turned([[0, 0.044], [0.0385, 0.044]], 14, { sharp: true }), tea, { shade: false });
    kit.add('shine', rod([[0.04, 0.046, 0], [0.062, 0.042, 0], [0.058, 0.022, 0], [0.033, 0.02, 0]], 0.0042, { sides: 5 }), GOLD);
    kit.blossom('shine', 0.012, ROSE, GOLD, { at: [0, 0.036, 0.041], rot: [-0.3, 0, 0] });
  });
}

/** Piped swirl: one long roll that winds up to a point. */
const swirl = (r, h, turns = 2.7) =>
  rod(Array.from({ length: 24 }, (_, i) => {
    const t = i / 23;
    const a = t * turns * TAU;
    const out = r * 0.66 * Math.pow(1 - t, 0.8);
    return V(Math.cos(a) * out, h * t * 0.94, Math.sin(a) * out);
  }), (t) => r * 0.42 * (1 - t * 0.72), { sides: 5, segs: 40 });

export function strawberry(kit, at, s = 1) {
  kit.add('shine', turned([[0, 0], [0.011, 0.005], [0.02, 0.02], [0.018, 0.031], [0, 0.034]], 10), '#e5394b', { at, scale: s });
  for (let i = 0; i < 5; i++) kit.add('paint', new T.ConeGeometry(0.005, 0.02, 4).rotateX(1.35).translate(0, 0.034, 0.008), '#5f9a45', { at, rot: [0, (i / 5) * TAU, 0], scale: s });
}

export function cupcake(kit, at, s, frosting, paper, topping) {
  kit.inside(at, at[0] * 40, () => {
    // Pleated paper: every other fold is paler
    const wrap = turned([[0, 0], [0.058, 0], [0.064, 0.02], [0.082, 0.086]], 28, { sharp: true });
    const p = wrap.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (Math.floor(i / 4) % 2 ? 0.045 : -0.03);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    wrap.computeVertexNormals();
    kit.add('paint', wrap, paper, { paint: (c, i) => c.multiplyScalar(Math.floor(i / 4) % 2 ? 1.12 : 0.86) });
    kit.add('paint', turned([[0.084, 0.082], [0.088, 0.096], [0.07, 0.112], [0, 0.118]], 16), '#d79a5c');
    kit.add('paint', swirl(0.088, 0.13), frosting, { at: [0, 0.112, 0], top: '#ffffff' });
    if (topping === 'berry') strawberry(kit, [0, 0.222, 0], 1.15);
    if (topping === 'cherry') {
      kit.add('shine', ball(0.02, 9, 7), '#c91f3c', { at: [0, 0.244, 0] });
      kit.add('paint', rod([[0, 0.256, 0], [0.008, 0.284, 0.004], [0.026, 0.3, 0.006]], 0.0022, { sides: 4 }), '#5d7d3a');
    }
    if (topping === 'blossom') kit.blossom('paint', 0.03, '#ffd3e0', GOLD, { at: [0.012, 0.226, 0.026], rot: [-0.75, 0.3, 0] });
  }, s);
}

/** Bent-wood legs: from the seat outwards and down to the floor. */
function legs(kit, surface, color, { n = 4, top, r0, r1, thick = 0.018, turn = Math.PI / 4, bow = 0.03, foot = null }) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (r, y) => [c * r, y, s * r];
    kit.add(surface, rod([at(r0, top), at(r0 + bow, top * 0.62), at((r0 + r1) / 2, top * 0.3), at(r1, 0.004)], (t) => thick * (1.15 - t * 0.45), { sides: 7, segs: 10 }), color, { grain: 'y' });
    if (foot) kit.add('shine', ball(thick * 1.25, 8, 6), foot, { at: at(r1, thick) });
  }
}

// ------------------------------------------------------------------ the organ
export function buildOrgan({ g, kit, lib, light }) {
  const { textures, materials } = lib;
  const at = (x, y, z) => [x, y + FLOOR, z];
  // Case
  kit.add('wood', rbox(1.16, 0.07, 0.5, 0.025), DEEP, { at: at(0, 0.035, -0.08) });
  kit.add('wood', rbox(1.06, 0.62, 0.36, 0.02), WALNUT, { at: at(0, 0.38, -0.12) });
  kit.add('wood', rbox(1.2, 0.05, 0.5, 0.024, 2), HONEY, { at: at(0, 0.7, -0.02) });
  for (const s of [-1, 1]) {
    // Turned columns carry the keyboard, arched openings with gilded rods let the sound out
    kit.add('wood', turned([[0.05, 0.07], [0.052, 0.1], [0.034, 0.12], [0.028, 0.16], [0.042, 0.28], [0.046, 0.36], [0.03, 0.5], [0.028, 0.56], [0.044, 0.6], [0.05, 0.66], [0.05, 0.68]], 12), HONEY, { at: at(s * 0.52, 0, 0.14), grain: 'y' });
    const arch = (w, h) => outline((o) => {
      o.moveTo(-w, 0);
      o.lineTo(w, 0);
      o.lineTo(w, h - w);
      o.absarc(0, h - w, w, 0, Math.PI, false);
      o.lineTo(-w, 0);
    });
    kit.add('wood', board(arch(0.185, 0.5), 0.03, 0.01), HONEY, { at: at(s * 0.25, 0.12, 0.065), grain: 'y' });
    kit.add('paint', board(arch(0.15, 0.435), 0.02, 0.004), '#b9566f', { at: at(s * 0.25, 0.15, 0.078), top: '#e0889a' });
    for (let i = -2; i <= 2; i++) kit.add('shine', new T.CylinderGeometry(0.006, 0.006, 0.42 - Math.abs(i) * 0.035, 6), GOLD, { at: at(s * 0.25 + i * 0.052, 0.36 - Math.abs(i) * 0.017, 0.094) });
    kit.blossom('shine', 0.034, '#f4c9d3', GOLD, { at: at(s * 0.25, 0.38, 0.1) });
    // Treadles
    kit.add('wood', rbox(0.2, 0.024, 0.24, 0.01), DEEP, { at: at(s * 0.14, 0.075, 0.2), rot: [0.3, 0, 0], grain: 'z' });
    kit.add('paint', rbox(0.16, 0.014, 0.18, 0.006), '#a8485f', { at: at(s * 0.14, 0.09, 0.204), rot: [0.3, 0, 0] });
    // Scrolled cheeks beside the keys
    kit.add('wood', board(outline((o) => {
      o.moveTo(-0.2, 0);
      o.lineTo(0.18, 0);
      o.quadraticCurveTo(0.21, 0.07, 0.15, 0.08);
      o.quadraticCurveTo(0.04, 0.08, -0.02, 0.17);
      o.quadraticCurveTo(-0.06, 0.24, -0.2, 0.24);
    }), 0.07, 0.014), WALNUT, { at: at(s * 0.535, 0.72, 0.02), rot: [0, -Math.PI / 2, 0] });
    kit.add('shine', ball(0.02, 10, 8), GOLD, { at: at(s * 0.535, 0.792, 0.2) });
  }
  // Keys: three octaves
  const pitch = 0.0455;
  kit.add('paint', rbox(1.0, 0.012, 0.2, 0.004), '#8e2f45', { at: at(0, 0.731, 0.1) });
  for (let k = 0; k < 21; k++) {
    const x = (k - 10) * pitch;
    kit.add('shine', rbox(0.0425, 0.03, 0.18, 0.006), '#fff8ea', { at: at(x, 0.752, 0.112), shade: false });
    if (k < 20 && ![2, 6].includes(k % 7)) kit.add('shine', rbox(0.025, 0.03, 0.105, 0.007), '#3a3038', { at: at(x + pitch / 2, 0.776, 0.078) });
  }
  // Name board with ivory stops
  kit.add('wood', rbox(1.02, 0.17, 0.2, 0.016), WALNUT, { at: at(0, 0.82, -0.09) });
  kit.add('shine', rbox(0.96, 0.008, 0.006, 0.002), GOLD, { at: at(0, 0.794, 0.012) });
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.105 + Math.sign(i - 3.5) * 0.03;
    kit.add('shine', turned([[0, 0], [0.012, 0], [0.011, 0.02], [0.021, 0.026], [0.022, 0.036], [0, 0.042]], 12), i % 3 ? CREAM : '#f0a6b2', { at: at(x, 0.846, 0.008), rot: [Math.PI / 2, 0, 0] });
    kit.add('shine', new T.TorusGeometry(0.017, 0.004, 5, 14), GOLD, { at: at(x, 0.846, 0.012) });
  }
  kit.add('wood', rbox(1.18, 0.045, 0.42, 0.022, 2), HONEY, { at: at(0, 0.925, -0.13) });
  // Carved crest behind the pipes
  const crest = (inset) => outline((o) => {
    const w = 0.54 - inset;
    o.moveTo(-w, inset);
    o.lineTo(w, inset);
    o.lineTo(w, 0.2);
    o.bezierCurveTo(w, 0.36 - inset, 0.34, 0.3 - inset, 0.3, 0.42 - inset);
    o.bezierCurveTo(0.25, 0.55 - inset, 0.1, 0.52 - inset, 0, 0.64 - inset);
    o.bezierCurveTo(-0.1, 0.52 - inset, -0.25, 0.55 - inset, -0.3, 0.42 - inset);
    o.bezierCurveTo(-0.34, 0.3 - inset, -w, 0.36 - inset, -w, 0.2);
  });
  kit.add('wood', board(crest(0), 0.05, 0.014, 10), WALNUT, { at: at(0, 0.945, -0.27), grain: 'y' });
  kit.add('wood', board(crest(0.045), 0.062, 0.006, 10), HONEY, { at: at(0, 0.945, -0.27), grain: 'y' });
  kit.blossom('shine', 0.062, '#f6c3d0', GOLD, { at: at(0, 1.47, -0.232) });
  for (const s of [-1, 1]) {
    kit.add('shine', rod([[s * 0.07, 1.46, 0], [s * 0.16, 1.41, 0], [s * 0.23, 1.38, 0], [s * 0.27, 1.32, 0], [s * 0.235, 1.3, 0]], (t) => 0.009 * (1.2 - t * 0.7), { sides: 5 }), GOLD, { at: at(0, 0, -0.234) });
    // Pipes, tallest toward the middle
    [0.43, 0.37, 0.3, 0.22].forEach((h, i) => {
      const x = s * (0.262 + i * 0.066);
      kit.add('shine', turned([[0.008, 0], [0.024, 0.06], [0.024, 0.062], [0.024, h], [0.028, h + 0.006], [0.026, h + 0.012], [0.018, h + 0.006]], 12, { sharp: true }), '#d9a24a', { at: at(x, 0.945, -0.17), top: '#ffe09a' });
      kit.add('paint', rbox(0.022, 0.016, 0.006, 0.003), '#5d3b26', { at: at(x, 1.018, -0.146) });
    });
    kit.add('wood', turned([[0.032, 0], [0.034, 0.02], [0.016, 0.04], [0.03, 0.075], [0.028, 0.1], [0.01, 0.12], [0, 0.135]], 10), HONEY, { at: at(s * 0.52, 0.945, -0.02), grain: 'y' });
  }
  // Music desk
  kit.add('wood', rbox(0.5, 0.022, 0.06, 0.01), DEEP, { at: at(0, 0.965, -0.05) });
  kit.add('wood', rbox(0.48, 0.3, 0.018, 0.008), DEEP, { at: at(0, 1.105, -0.105), rot: [-0.22, 0, 0] });
  const music = new T.Mesh(new T.PlaneGeometry(0.43, 0.255), new T.MeshStandardMaterial({ map: textures.sheetMusicTex, roughness: 0.8, color: '#d9cfc4' }));
  music.position.set(0, 1.113 + FLOOR, -0.092);
  music.rotation.x = -0.22;
  g.add(music);
  // The back is seen from the path: three framed panels with a blossom each
  for (const x of [-0.34, 0, 0.34]) {
    kit.add('wood', rbox(0.3, 0.46, 0.02, 0.012, 2), HONEY, { at: at(x, 0.38, -0.302), grain: 'y' });
    kit.add('wood', rbox(0.23, 0.39, 0.02, 0.01), WALNUT, { at: at(x, 0.38, -0.308), grain: 'y' });
    kit.blossom('wood', 0.07, HONEY, GOLD, { at: at(x, 0.38, -0.318), rot: [0, Math.PI, 0] });
  }
  kit.blossom('wood', 0.09, WALNUT, GOLD, { at: at(0, 1.27, -0.304), rot: [0, Math.PI, 0] });
  // Bench
  kit.inside([0, FLOOR, 0.44], 0, () => {
    kit.add('wood', rbox(0.64, 0.045, 0.29, 0.02, 2), HONEY, { at: [0, 0.4, 0] });
    kit.add('paint', cushion(0.6, 0.085, 0.265), '#b04a68', { at: [0, 0.455, 0], top: '#df8299' });
    for (const x of [-0.27, 0.27]) {
      for (const z of [-0.1, 0.1]) {
        kit.add('wood', turned([[0.016, 0], [0.024, 0.02], [0.014, 0.05], [0.026, 0.16], [0.018, 0.26], [0.027, 0.3], [0.027, 0.385]], 10), WALNUT, { at: [x, 0, z], grain: 'y' });
      }
      kit.add('shine', ball(0.012, 8, 6), GOLD, { at: [x * 0.5, 0.502, 0], scale: [1, 0.6, 1] });
      kit.add('paint', turned([[0.004, 0], [0.013, 0.008], [0.009, 0.045], [0.012, 0.05], [0, 0.062]], 8), GOLD, { at: [Math.sign(x) * 0.305, 0.38, 0.14] });
    }
    kit.add('shine', ball(0.012, 8, 6), GOLD, { at: [0, 0.505, 0], scale: [1, 0.6, 1] });
    kit.add('wood', rod([[-0.27, 0.13, 0], [0, 0.115, 0], [0.27, 0.13, 0]], 0.014), WALNUT);
  });
  // Two tulip lamps
  for (const s of [-1, 1]) {
    kit.add('shine', rod([[s * 0.5, 0.95, -0.16], [s * 0.56, 1.05, -0.12], [s * 0.6, 1.12, -0.06], [s * 0.6, 1.16, -0.05]], 0.0085, { sides: 6 }), GOLD, { at: at(0, 0, 0) });
    kit.add('shine', turned([[0.012, 0], [0.03, 0.012], [0.02, 0.02], [0, 0.022]], 10), GOLD, { at: at(s * 0.6, 1.155, -0.05) });
    const shade = new T.Mesh(turned([[0.016, 0], [0.04, 0.03], [0.042, 0.06], [0.03, 0.09], [0.036, 0.1]], 12), materials.shojiMat);
    shade.position.set(s * 0.6, 1.17 + FLOOR, -0.05);
    g.add(shade);
  }
  return { organLamp: light(0, 1.75, 0.55, '#ffd294', 1.1, 3.8, 1.6) };
}

// ------------------------------------------------------------------ the cupcake table
export function buildCupcakeTable({ g, kit, lib, light }) {
  const H = 0.68;
  kit.add('wood', turned([[0.05, 0.12], [0.075, 0.16], [0.045, 0.22], [0.04, 0.4], [0.06, 0.5], [0.08, H - 0.03]], 12), '#f0dccb', { at: [0, FLOOR, 0], grain: 'y' });
  legs(kit, 'wood', '#f0dccb', { n: 3, top: 0.24, r0: 0.03, r1: 0.3, thick: 0.03, bow: 0.1, foot: GOLD });
  const cloth = tablecloth(0.54, 0.24, 12);
  const { hem } = cloth.userData;
  kit.add('paint', cloth, '#fff6ea', {
    at: [0, H + 0.01, 0],
    shade: false,
    paint: (c, i, p) => {
      const t = hem[i];
      if (t > 0.8) c.set(t > 0.9 ? '#ef9fb4' : '#f9d3dc');
      else if (t === 0 && Math.hypot(p.x, p.z) > 0.5) c.set('#f9d9df');
      c.multiplyScalar(0.98 - t * 0.12);
    }
  });
  const top = H + 0.012;
  // Two-tier stand
  kit.inside([-0.19, top, -0.13], 0.3, () => {
    kit.add('shine', turned([[0, 0], [0.09, 0], [0.095, 0.01], [0.04, 0.026], [0.016, 0.06], [0.024, 0.1], [0.016, 0.14], [0.02, 0.15], [0.21, 0.155], [0.258, 0.176], [0.256, 0.184], [0.2, 0.168], [0.014, 0.166], [0.013, 0.26], [0.022, 0.33], [0.013, 0.4], [0.02, 0.41], [0.11, 0.414], [0.152, 0.434], [0.15, 0.442], [0.1, 0.426], [0, 0.424]], 26, { sharp: true }), PORCELAIN);
    for (const [r, y] of [[0.257, 0.181], [0.151, 0.439]]) kit.add('shine', new T.TorusGeometry(r, 0.005, 5, 30), GOLD, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
    const kinds = [['#f7a8bd', '#e07a94', 'berry'], ['#fff1d6', '#c98a55', 'cherry'], ['#cdb7ee', '#9b83cf', 'blossom']];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      cupcake(kit, [Math.cos(a) * 0.165, 0.167, Math.sin(a) * 0.165], 0.78, ...kinds[i % 3]);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      cupcake(kit, [Math.cos(a) * 0.078, 0.425, Math.sin(a) * 0.078], 0.72, ...kinds[(i + 1) % 3]);
    }
  });
  // The one with the candle, in front on its own plate
  const hero = new T.Group();
  const [hx, hz, s] = [0.13, 0.27, 1.25];
  plate(kit, [hx, top, hz], 0.15);
  cupcake(kit, [hx, top + 0.012, hz], s, '#ffb0c6', '#e98ba3', 'none');
  hero.position.set(hx, top + 0.012, hz);
  hero.scale.setScalar(s);
  g.add(hero);
  kit.add('paint', new T.CylinderGeometry(0.0085, 0.0085, 0.1, 9, 8), '#ffffff', { at: [hx, top + 0.012 + 0.262 * s, hz], scale: s, shade: false, paint: (c, i, p) => c.set(Math.sin(Math.atan2(p.z, p.x) + p.y * 150) > 0 ? '#ff93ad' : '#fff8ef') });
  const flame = new T.Mesh(ball(0.016, 10, 8), new T.MeshStandardMaterial({ color: '#fff0c4', emissive: '#ffa63f', emissiveIntensity: 2, roughness: 0.3 }));
  flame.position.y = 0.334;
  flame.scale.set(0.75, 1.45, 0.75);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: lib.textures.glowTex, transparent: true, opacity: 0.42, depthWrite: false, blending: T.AdditiveBlending }));
  halo.position.y = 0.334;
  hero.add(flame, halo);
  // Strawberry shortcake
  const [cx, cz] = [0.33, -0.02];
  plate(kit, [cx, top, cz], 0.115);
  kit.inside([cx - 0.05, top + 0.014, cz + 0.02], 0.5, () => {
    const layer = (y, h, color, r = 0.13) => kit.add('paint', new T.CylinderGeometry(r, r, h, 7, 1, false, 0, 0.85).translate(0, y + h / 2, 0), color);
    const side = (y, h, color) => {
      for (const a of [0, 0.85]) kit.add('paint', new T.BoxGeometry(0.0015, h, 0.129).translate(0, y + h / 2, 0.0645), color, { rot: [0, a, 0] });
    };
    [[0, 0.026, '#f2cf8c'], [0.026, 0.012, '#fffaf2'], [0.038, 0.008, '#ee6f83'], [0.046, 0.026, '#f2cf8c'], [0.072, 0.018, '#fffaf2']].forEach(([y, h, c]) => {
      layer(y, h, c);
      side(y, h, c);
    });
    strawberry(kit, [0.035, 0.088, 0.085], 1.2);
  });
  // Macarons and a posy
  [['#f4a3b6', 0, 0], ['#bfe0b8', 0.036, 0.004], ['#fbdc9a', 0.073, -0.003]].forEach(([c, y, x]) => macaron(kit, [-0.27 + x, top + y, 0.27], c));
  macaron(kit, [-0.2, top + 0.03, 0.31], '#c9b4ec', [1.2, 0, 0.3]);
  tableLantern(kit, g, lib, [0.2, top, -0.3], 1.05);
  const glow = light(0.2, H + 1.15, 0.5, '#ffbe70', 0.8, 4, 1.5);
  return { cupcake: { group: hero, flame, halo, tableGlow: glow, lit: true } };
}

// ------------------------------------------------------------------ the café table
const SAGE = '#6f9c8d';

export function buildCafe({ g, kit, lib, rng, light }) {
  const H = 0.68;
  const F = FLOOR;
  // Table: wrought iron, marble top
  kit.inside([0, F, 0], 0.4, () => {
    kit.add('shine', turned([[0.03, 0.14], [0.05, 0.18], [0.026, 0.24], [0.022, 0.42], [0.042, 0.5], [0.028, 0.56], [0.09, H - 0.075]], 12), SAGE);
    for (let i = 0; i < 3; i++) {
      kit.inside([0, 0, 0], (i / 3) * TAU, () => {
        kit.add('shine', rod([[0.02, 0.3, 0], [0.13, 0.27, 0], [0.19, 0.14, 0], [0.27, 0.035, 0], [0.33, 0.03, 0], [0.335, 0.075, 0], [0.3, 0.075, 0]], (t) => 0.019 * (1.1 - t * 0.45), { segs: 24 }), SAGE);
        kit.add('shine', rod([[0.03, 0.42, 0], [0.12, 0.47, 0], [0.2, H - 0.07, 0], [0.13, H - 0.05, 0]], 0.012, { segs: 14 }), SAGE);
      });
    }
  });
  kit.add('shine', turned([[0, 0], [0.45, 0], [0.478, 0.01], [0.482, 0.022], [0.47, 0.034], [0, 0.036]], 36), '#f7efe9', {
    at: [0, H - 0.026 + F * 0.2, 0],
    paint: (c, i, p) => c.multiplyScalar(0.95 + 0.05 * Math.sin(p.x * 11 + Math.sin(p.z * 9) * 2.4))
  });
  const top = H + 0.022;
  kit.add('shine', new T.TorusGeometry(0.481, 0.011, 6, 40), GOLD, { at: [0, top - 0.018, 0], rot: [Math.PI / 2, 0, 0] });
  // Chairs with heart-shaped backs, turned to the table and a little to the visitor
  for (const s of [-1, 1]) {
    kit.inside([s * 0.72, F, 0.12], -s * 1.1, () => {
      legs(kit, 'shine', SAGE, { top: 0.42, r0: 0.16, r1: 0.23, thick: 0.015, bow: 0.012, foot: GOLD });
      kit.add('shine', new T.TorusGeometry(0.2, 0.016, 7, 28), SAGE, { at: [0, 0.425, 0], rot: [Math.PI / 2, 0, 0] });
      kit.add('shine', new T.TorusGeometry(0.185, 0.008, 5, 24), SAGE, { at: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0] });
      kit.add('paint', cushion(0.198, 0.075), '#d96f8c', { at: [0, 0.425, 0], top: '#f6b0c1' });
      kit.add('shine', ball(0.013, 8, 6), GOLD, { at: [0, 0.496, 0], scale: [1, 0.5, 1] });
      kit.inside([0, 0.42, -0.165], [-0.16, 0, 0], () => {
        kit.add('shine', rod([[-0.17, 0, 0.03], [-0.195, 0.2, 0], [-0.15, 0.4, -0.012], [0, 0.49, -0.018], [0.15, 0.4, -0.012], [0.195, 0.2, 0], [0.17, 0, 0.03]], 0.015, { segs: 32 }), SAGE);
        for (const k of [-1, 1]) {
          kit.add('shine', rod([[0, 0.11, 0], [k * 0.09, 0.21, -0.004], [k * 0.118, 0.31, -0.008], [k * 0.06, 0.37, -0.01], [0, 0.31, -0.008], [k * 0.022, 0.27, -0.007], [k * 0.045, 0.295, -0.008]], (t) => 0.0105 * (1.1 - t * 0.4), { segs: 28, sides: 6 }), SAGE);
        }
        kit.add('shine', rod([[0, 0.0, 0.03], [0, 0.11, 0]], 0.01), SAGE);
        kit.blossom('shine', 0.034, '#f7b7c8', GOLD, { at: [0, 0.112, 0.012] });
      });
    });
  }
  // Teapot
  kit.inside([-0.02, top, -0.06], 0.7, () => {
    kit.add('shine', turned([[0, 0], [0.05, 0], [0.054, 0.008], [0.088, 0.045], [0.093, 0.075], [0.07, 0.12], [0.044, 0.132], [0.046, 0.138], [0, 0.15]], 20), PORCELAIN);
    kit.add('shine', new T.TorusGeometry(0.047, 0.005, 5, 18), GOLD, { at: [0, 0.134, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add('shine', ball(0.013, 9, 7), ROSE, { at: [0, 0.162, 0] });
    kit.add('shine', rod([[0.075, 0.05, 0], [0.12, 0.07, 0], [0.135, 0.11, 0], [0.16, 0.135, 0]], (t) => 0.021 - t * 0.011, { sides: 8 }), PORCELAIN);
    kit.add('shine', rod([[-0.07, 0.112, 0], [-0.125, 0.12, 0], [-0.14, 0.075, 0], [-0.085, 0.04, 0]], 0.0085, { sides: 6, segs: 16 }), GOLD);
    for (const a of [0.5, 1.5, 2.5, 3.8, 5.2]) kit.blossom('shine', 0.019, a > 2 ? '#f3a5b8' : '#e8819b', GOLD, { at: [Math.sin(a) * 0.089, 0.076 + Math.sin(a * 3) * 0.018, Math.cos(a) * 0.089], rot: [0, a, 0] });
  });
  teacup(kit, [-0.26, top, 0.1], 2.6);
  teacup(kit, [0.26, top, 0.1], 0.5);
  plate(kit, [0.02, top, 0.27], 0.115);
  [['#f4a3b6', -0.05, 0.25], ['#fbdc9a', 0.02, 0.3], ['#c9b4ec', 0.07, 0.24], ['#bfe0b8', 0.01, 0.235]].forEach(([c, x, z], i) => macaron(kit, [x, top + (i === 3 ? 0.048 : 0.014), z], c));
  tableLantern(kit, g, lib, [0.23, top, -0.24], 1);
  // Bud vase
  kit.add('shine', turned([[0, 0], [0.028, 0], [0.042, 0.03], [0.03, 0.075], [0.014, 0.1], [0.022, 0.115], [0.017, 0.113], [0, 0.09]], 14), '#a9c9dd', { at: [-0.2, top, -0.24], top: '#e6f2f5' });
  bunch(g, lib, rng, createCosmos(rng), [[-0.2, top + 0.02, -0.24, 0.42], [-0.194, top + 0.03, -0.234, 0.36, 0.2, 0.25]]);
  light(0, H + 0.85, 0.3, '#ffcf94', 0.45, 3, 1.5);
  buildKitchen({ g, kit, lib, light });
  return {};
}

// ------------------------------------------------------------------ the photo stand
export function buildPhotoStand({ g, kit, lib, rng }) {
  const F = FLOOR;
  kit.inside([-0.16, F, -0.12], 0.12, () => {
    // Easel
    for (const s of [-1, 1]) {
      kit.add('wood', rod([[s * 0.36, 0, 0.16], [s * 0.26, 0.7, 0.08], [s * 0.05, 1.62, -0.06]], (t) => 0.029 - t * 0.008, { sides: 8 }), HONEY, { grain: 'y' });
      kit.add('shine', ball(0.026, 9, 7), GOLD, { at: [s * 0.36, 0.02, 0.16] });
    }
    kit.add('wood', rod([[0, 0, -0.44], [0, 0.8, -0.22], [0, 1.56, -0.06]], (t) => 0.027 - t * 0.007, { sides: 8 }), HONEY, { grain: 'y' });
    kit.add('wood', rbox(0.13, 0.09, 0.06, 0.02), WALNUT, { at: [0, 1.6, -0.055] });
    kit.blossom('shine', 0.045, '#f7b7c8', GOLD, { at: [0, 1.605, -0.02] });
    kit.add('wood', rbox(0.9, 0.045, 0.13, 0.018, 2), WALNUT, { at: [0, 0.74, 0.13] });
    kit.add('wood', rbox(0.9, 0.05, 0.022, 0.01), HONEY, { at: [0, 0.775, 0.19] });
    // Frame with a carved, gilded border
    kit.inside([0, 1.1, 0.085], [-0.13, 0, 0], () => {
      const frame = (w, h, hw, hh, r) => outline((o) => {
        const ring = (p, a, b, k) => {
          p.moveTo(-a + k, -b);
          p.lineTo(a - k, -b);
          p.quadraticCurveTo(a, -b, a, -b + k);
          p.lineTo(a, b - k);
          p.quadraticCurveTo(a, b, a - k, b);
          p.lineTo(-a + k, b);
          p.quadraticCurveTo(-a, b, -a, b - k);
          p.lineTo(-a, -b + k);
          p.quadraticCurveTo(-a, -b, -a + k, -b);
        };
        ring(o, w, h, r);
        const hole = new T.Path();
        ring(hole, hw, hh, r * 0.4);
        o.holes.push(hole);
      });
      kit.add('wood', board(frame(0.46, 0.36, 0.36, 0.26, 0.06), 0.05, 0.016), WALNUT);
      kit.add('shine', board(frame(0.385, 0.285, 0.352, 0.252, 0.03), 0.066, 0.01), GOLD);
      kit.add('shine', board(frame(0.464, 0.364, 0.446, 0.346, 0.06), 0.036, 0.006), GOLD);
      kit.add('wood', rbox(0.76, 0.56, 0.012, 0.004), DEEP, { at: [0, 0, -0.012] });
      for (const x of [-1, 1]) for (const y of [-1, 1]) kit.blossom('shine', 0.04, GOLD, CREAM, { at: [x * 0.413, y * 0.313, 0.026] });
      const picture = new T.Mesh(new T.PlaneGeometry(0.72, 0.52), new T.MeshStandardMaterial({ map: lib.textures.gardenPictureTex, roughness: 0.6 }));
      picture.position.z = 0.006;
      const holder = new T.Group();
      holder.add(picture);
      // Same place as inside(): the picture has its own texture, so it cannot join the kit
      const base = new T.Matrix4().compose(V(-0.16, F, -0.12), new T.Quaternion().setFromEuler(new T.Euler(0, 0.12, 0)), V(1, 1, 1));
      const tilt = new T.Matrix4().compose(V(0, 1.1, 0.085), new T.Quaternion().setFromEuler(new T.Euler(-0.13, 0, 0)), V(1, 1, 1));
      holder.applyMatrix4(base.multiply(tilt));
      g.add(holder);
      // Garland over one corner
      const garland = [[-0.47, 0.06], [-0.485, 0.15], [-0.47, 0.24], [-0.45, 0.32], [-0.39, 0.37], [-0.3, 0.385], [-0.2, 0.38], [-0.1, 0.375]];
      kit.add('paint', rod(garland.map(([x, y]) => [x, y, 0.03]), 0.012, { sides: 5 }), '#6c9a4c');
      garland.forEach(([x, y], i) => {
        for (const k of [-1, 1]) {
          const leaf = ball(0.034, 6, 5).scale(1.35, 0.5, 0.22);
          kit.add('paint', leaf, i % 2 ? '#6da24e' : '#8dbb5f', { at: [x + k * 0.025, y + (rng() - 0.5) * 0.04, 0.036], rot: [0, 0, rng() * 3] });
        }
        kit.blossom('paint', 0.036 + rng() * 0.018, ['#ffd0dc', '#f59ab3', '#fff2ea'][i % 3], GOLD, { at: [x, y, 0.056], rot: [(rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7, rng() * 2] });
      });
    });
  });
  // Bellows camera on a tripod, looking at whoever stands in front
  kit.inside([0.55, F, 0.22], -0.28, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      const at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
      kit.add('wood', rod([at(0.27, 0.004), at(0.15, 0.36), at(0.035, 0.74)], (t) => 0.013 + t * 0.006, { sides: 7 }), HONEY, { grain: 'y' });
      kit.add('shine', new T.CylinderGeometry(0.021, 0.021, 0.03, 9), GOLD, { at: at(0.15, 0.36), rot: [Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32] });
    }
    kit.add('shine', turned([[0, 0], [0.07, 0], [0.074, 0.014], [0.05, 0.026], [0.05, 0.05], [0, 0.05]], 14), GOLD, { at: [0, 0.73, 0] });
    kit.inside([0, 0.89, 0], 0, () => {
      kit.add('wood', rbox(0.3, 0.025, 0.36, 0.01), WALNUT, { at: [0, -0.105, 0.03], grain: 'z' });
      kit.add('wood', rbox(0.27, 0.23, 0.13, 0.022, 2), WALNUT, { at: [0, 0.015, -0.07] });
      kit.add('paint', rbox(0.24, 0.2, 0.012, 0.005), '#4c6f6b', { at: [0, 0.015, -0.136] });
      for (let i = 0; i < 5; i++) kit.add('paint', rbox(0.21 - i * 0.017, 0.18 - i * 0.014, 0.026, 0.009), i % 2 ? '#b2485e' : '#8e3349', { at: [0, 0.01, 0.008 + i * 0.022] });
      kit.add('wood', rbox(0.18, 0.18, 0.024, 0.01), HONEY, { at: [0, 0.01, 0.125] });
      kit.add('shine', turned([[0.05, 0], [0.052, 0.012], [0.044, 0.016], [0.046, 0.058], [0.054, 0.064], [0.054, 0.076], [0.043, 0.074], [0.04, 0.05]], 20, { sharp: true }), GOLD, { at: [0, 0.01, 0.132], rot: [Math.PI / 2, 0, 0] });
      kit.add('shine', turned([[0.043, 0], [0.03, 0.012], [0, 0.018]], 18), '#2c3550', { at: [0, 0.01, 0.18], rot: [Math.PI / 2, 0, 0], shade: false, paint: (c, i, p) => p.x < -0.004 && p.z < 0 && c.set('#7f95c9') });
      for (const x of [-1, 1]) for (const y of [-1, 1]) kit.add('shine', ball(0.012, 7, 5), GOLD, { at: [x * 0.118, 0.015 + y * 0.098, -0.002] });
      kit.add('wood', rbox(0.075, 0.045, 0.07, 0.014), HONEY, { at: [-0.05, 0.15, -0.07] });
      kit.add('shine', turned([[0, 0], [0.018, 0], [0.018, 0.024], [0, 0.026]], 10), GOLD, { at: [0.08, 0.13, -0.07] });
      kit.add('paint', rod([[-0.135, 0.06, -0.07], [-0.19, 0.0, -0.05], [-0.16, -0.14, -0.02], [-0.19, -0.23, 0]], 0.007, { sides: 5 }), '#8e3349');
    });
  });
  // Basket of flowers
  kit.inside([-0.66, F, 0.42], 0.4, () => {
    const weave = turned([[0, 0], [0.1, 0], [0.13, 0.04], [0.152, 0.13], [0.158, 0.16], [0.146, 0.158], [0.13, 0.12], [0, 0.11]], 26);
    kit.add('paint', weave, '#d8a566', { paint: (c, i, p) => c.multiplyScalar(0.82 + 0.3 * (Math.sin(Math.atan2(p.z, p.x) * 13 + (Math.floor(p.y * 48) % 2) * Math.PI) > 0)) });
    kit.add('paint', new T.TorusGeometry(0.155, 0.013, 6, 26), '#c08a4c', { at: [0, 0.158, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add('paint', rod([[-0.152, 0.15, 0], [-0.13, 0.3, 0], [0, 0.375, 0], [0.13, 0.3, 0], [0.152, 0.15, 0]], 0.012, { sides: 6 }), '#c08a4c');
  });
  const c = [-0.66, F + 0.02, 0.42];
  const spread = (n, r, s) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + rng();
    return [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r, s * (0.9 + rng() * 0.2), Math.sin(a) * 0.35, -Math.cos(a) * 0.35];
  });
  bunch(g, lib, rng, createPeony(rng), spread(3, 0.05, 0.4));
  bunch(g, lib, rng, createDaisy(rng), spread(4, 0.09, 0.55));
  bunch(g, lib, rng, createSage(rng), spread(3, 0.08, 0.36));
  return {};
}

// ------------------------------------------------------------------ the quiet lantern and its bench
export function buildGardenLantern({ g, kit, light }) {
  const F = FLOOR;
  const [lx, lz] = [-0.62, -0.1];
  const STONE = '#aeb2bf';
  const RED = '#a9483c';
  kit.inside([lx, F, lz], 0, () => {
    // Stone foot with lotus petals
    kit.add('paint', turned([[0, 0], [0.25, 0], [0.26, 0.03], [0.24, 0.05], [0.2, 0.06], [0.13, 0.12], [0.1, 0.17], [0, 0.17]], 20), STONE, { top: '#cfd0d6' });
    for (let i = 0; i < 10; i++) {
      const petal = ball(0.062, 8, 6).scale(0.85, 1.25, 0.42).rotateX(0.85);
      kit.add('paint', petal, i % 2 ? '#c5c6d0' : '#b6b8c4', { at: [Math.sin((i / 10) * TAU) * 0.17, 0.088, Math.cos((i / 10) * TAU) * 0.17], rot: [0, (i / 10) * TAU, 0] });
    }
    kit.add('wood', turned([[0.075, 0.16], [0.08, 0.19], [0.056, 0.22], [0.052, 0.44], [0.062, 0.62], [0.05, 0.68], [0.085, 0.73]], 8), RED, { grain: 'y' });
    for (const y of [0.225, 0.64]) kit.add('shine', new T.TorusGeometry(y > 0.5 ? 0.061 : 0.057, 0.011, 6, 18), GOLD, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      kit.inside([0, 0, 0], (i / 4) * TAU, () => {
        kit.add('wood', rod([[0.045, 0.58, 0], [0.1, 0.62, 0], [0.14, 0.7, 0], [0.19, 0.75, 0]], (t) => 0.023 - t * 0.006, { sides: 6 }), '#4f7f74');
        kit.add('shine', ball(0.017, 8, 6), GOLD, { at: [0.196, 0.742, 0] });
      });
    }
    kit.add('wood', rbox(0.44, 0.05, 0.44, 0.018, 2), HONEY, { at: [0, 0.785, 0] });
    kit.add('wood', rbox(0.34, 0.03, 0.34, 0.01), RED, { at: [0, 0.822, 0] });
    // Lattice around the paper
    for (let i = 0; i < 4; i++) {
      kit.inside([0, 1.015, 0], (i / 4) * TAU, () => {
        kit.add('wood', rbox(0.032, 0.38, 0.032, 0.009), RED, { at: [0.148, 0, 0.148], grain: 'y' });
        for (const y of [-0.165, 0.165]) kit.add('wood', rbox(0.29, 0.026, 0.024, 0.008), RED, { at: [0, y, 0.148] });
        for (const x of [-0.05, 0.05]) kit.add('wood', rbox(0.011, 0.31, 0.012, 0.004), DEEP, { at: [x, 0, 0.142], grain: 'y' });
        for (const y of [-0.055, 0.055]) kit.add('wood', rbox(0.27, 0.011, 0.012, 0.004), DEEP, { at: [0, y, 0.142] });
        kit.blossom('shine', 0.034, GOLD, CREAM, { at: [0, 0, 0.153] });
      });
    }
    kit.add('wood', rbox(0.4, 0.035, 0.4, 0.012), '#4f7f74', { at: [0, 1.22, 0] });
    const roof = pagodaRoof(0.4, 0.26, { lift: 0.085, ribs: 9 });
    kit.add('paint', roof, '#5f7ba0', { at: [0, 1.235, 0], shade: false, paint: (c, i, p) => c.multiplyScalar(0.8 + p.y * 1.1) });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const at = (k) => {
        const v = k;
        const r = T.MathUtils.lerp(0.04, 0.4, v) * Math.SQRT2;
        return [Math.cos(a) * r, 0.26 * Math.pow(1 - v, 1.65) + 0.085 * v * v * v + 0.012, Math.sin(a) * r];
      };
      kit.add('paint', rod([at(0.05), at(0.35), at(0.7), at(1)], (t) => 0.013 + t * 0.006, { sides: 6, segs: 12 }), '#8aa3c2', { at: [0, 1.235, 0] });
      const [x, y, z] = at(1);
      kit.add('shine', turned([[0.022, 0], [0.019, 0.012], [0.013, 0.03], [0, 0.036]], 9), GOLD, { at: [x * 0.97, 1.235 + y - 0.085, z * 0.97] });
      kit.add('shine', new T.CylinderGeometry(0.002, 0.002, 0.05, 4), GOLD, { at: [x * 0.97, 1.235 + y - 0.03, z * 0.97] });
    }
    kit.add('shine', turned([[0.05, 0], [0.056, 0.014], [0.026, 0.03], [0.04, 0.065], [0.032, 0.09], [0.01, 0.115], [0, 0.135]], 12), GOLD, { at: [0, 1.475, 0] });
  });
  // Bench: rounded slats, a carved back and scrolled arms
  kit.inside([0.42, F, -0.3], -0.12, () => {
    for (let i = 0; i < 4; i++) kit.add('wood', rbox(1.12, 0.036, 0.088, 0.016, 2), HONEY, { at: [0, 0.42 + (i === 0 || i === 3 ? 0.008 : 0), -0.145 + i * 0.097] });
    const back = outline((o) => {
      o.moveTo(-0.52, 0);
      o.lineTo(0.52, 0);
      o.lineTo(0.55, 0.22);
      o.bezierCurveTo(0.5, 0.33, 0.3, 0.27, 0.2, 0.34);
      o.bezierCurveTo(0.1, 0.42, -0.1, 0.42, -0.2, 0.34);
      o.bezierCurveTo(-0.3, 0.27, -0.5, 0.33, -0.55, 0.22);
      o.lineTo(-0.52, 0);
      for (const x of [-0.42, -0.31, 0.31, 0.42]) {
        const h = new T.Path();
        h.absellipse(x, 0.14, 0.03, 0.09, 0, TAU);
        o.holes.push(h);
      }
      const heart = new T.Path();
      heart.moveTo(0, 0.1);
      heart.bezierCurveTo(-0.1, 0.17, -0.11, 0.27, -0.05, 0.27);
      heart.bezierCurveTo(-0.02, 0.27, 0, 0.25, 0, 0.23);
      heart.bezierCurveTo(0, 0.25, 0.02, 0.27, 0.05, 0.27);
      heart.bezierCurveTo(0.11, 0.27, 0.1, 0.17, 0, 0.1);
      o.holes.push(heart);
    });
    kit.add('wood', board(back, 0.045, 0.012, 7), WALNUT, { at: [0, 0.49, -0.21], rot: [-0.13, 0, 0] });
    for (const s of [-1, 1]) {
      kit.add('wood', rod([[s * 0.56, 0.66, -0.23], [s * 0.57, 0.68, -0.05], [s * 0.57, 0.665, 0.13], [s * 0.57, 0.62, 0.19], [s * 0.57, 0.585, 0.16]], 0.025, { sides: 8, segs: 20 }), WALNUT, { grain: 'z' });
      kit.add('wood', turned([[0.034, 0], [0.036, 0.03], [0.022, 0.06], [0.034, 0.2], [0.024, 0.36], [0.034, 0.42], [0.02, 0.48], [0.026, 0.56], [0.02, 0.66]], 10), WALNUT, { at: [s * 0.565, 0, 0.13], grain: 'y' });
      kit.add('wood', rod([[s * 0.55, 0, -0.17], [s * 0.55, 0.42, -0.19], [s * 0.56, 0.72, -0.24]], 0.029, { sides: 8 }), WALNUT, { grain: 'y' });
      kit.add('wood', rod([[s * 0.55, 0.16, 0.12], [s * 0.55, 0.14, -0.02], [s * 0.55, 0.16, -0.17]], 0.016), WALNUT, { grain: 'z' });
    }
    kit.add('wood', rod([[-0.55, 0.15, -0.02], [0, 0.135, -0.02], [0.55, 0.15, -0.02]], 0.016), WALNUT);
    kit.add('paint', cushion(0.31, 0.11, 0.31), '#8f7cc4', { at: [0.3, 0.6, -0.12], rot: [1.12, 0, 0.12], top: '#beb0e6' });
    kit.blossom('paint', 0.075, '#f3ecff', GOLD, { at: [0.297, 0.615, -0.052], rot: [-0.42, 0, 0.1] });
  });
  // The paper glows more or less, so it keeps its own material
  const mat = new T.MeshStandardMaterial({ color: '#fff4da', emissive: new T.Color('#ffd082'), emissiveIntensity: 0.48, roughness: 0.42 });
  const core = new T.Mesh(new T.BoxGeometry(0.265, 0.34, 0.265), mat);
  core.position.set(lx, 1.015 + F, lz);
  g.add(core);
  return {
    gardenLantern: { core, mat, light: light(lx + 0.12, 1.05, lz + 0.55, '#ffd594', 0.9, 6.2, 1.6), targetLit: 0, litProgress: 0 },
    glowAt: [lx, 1.06, lz]
  };
}
