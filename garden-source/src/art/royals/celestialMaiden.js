import * as T from 'three';
import { HEAD_Y, addCollar, addHand, addHead, addKnot, addTassel, onHead, paintFace } from '../characterParts.js';
import { ModelBuilder, V, clamp, createPainter, lerp, paintBlossom, paintLeaf, paintVine, smoothstep } from '../characterKit.js';
import { HEAD, addBand, addBeads, addCuff, addFlower, addHairShell, addLock, addPearl, addSilkShoes, addSleeve, asTexture, bodyOf, createChain, createCourtAvatar, mirrored, skeletonOf, skirtOf, softFolds, spline, swatchesOf } from './base.js';
import { inkFor, paintCloud, paintFlowerRoundel, paintFolds, paintHair, paintSilkFlower, weave } from './ornament.js';

/**
 * The celestial maiden (seonnyeo): a short celadon jacket with gold roundels, a skirt that turns from cream to
 * celadon above a gold lotus hem, long waving hair under a crescent crown, and a sheer shawl over the arms.
 */
const SIZE = 1024;
const SKIRT = [0, 0, 1024, 448];
const FACE = [0, 448, 384, 384];
const JACKET = [384, 448, 640, 256];
const HAIR = [384, 704, 256, 256];
const SLEEVE = [640, 704, 192, 256];
const CUFF = [832, 704, 192, 64];
const TIE = [832, 768, 192, 64];
const SHOE = [832, 832, 128, 64];
const COLLAR = [0, 832, 256, 64];

const COLOURS = {
  skin: '#fcd3bf', skinDeep: '#f1b49d', white: '#f9f6f1', celadon: '#8ccbc2', celadonDeep: '#5f9f9a', celadonPale: '#b4dcd6', cream: '#f3e6c4', creamDeep: '#dfcb9c',
  gold: '#dfb863', goldDeep: '#a9803a', goldPale: '#f0d592', pearl: '#f8f1ea', pink: '#f3b6b8', pinkDeep: '#e08a92', jade: '#5cc0ac', sock: '#f4f1ee', shoe: '#f0e4cf', sole: '#8f6d47',
  hair: '#2b2225', tassel: '#d3ab5b', lining: '#a9cfd0'
};
const SWATCH = swatchesOf(COLOURS, 0, 960, 32);
const LEG = 0.066;

/** Lotus in thin gold lines. */
function lineLotus(g, x, y, s, ink, width) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = ink;
  g.lineWidth = width;
  g.lineJoin = 'round';
  for (const [a, len, w] of [[1.28, 0.86, 0.2], [0.94, 0.92, 0.24], [0.56, 0.96, 0.26], [0, 1, 0.28]]) for (const d of a ? [-1, 1] : [1]) {
    g.save();
    g.rotate(a * d);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-w * s, -len * s * 0.35, -w * s * 0.8, -len * s * 0.75, 0, -len * s);
    g.bezierCurveTo(w * s * 0.8, -len * s * 0.75, w * s, -len * s * 0.35, 0, 0);
    g.stroke();
    g.restore();
  }
  g.restore();
}

function paint() {
  const { canvas, g, inRegion, fade } = createPainter(SIZE);
  inRegion(SKIRT, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#f0dfb4'], [0.36, '#f3e7c8'], [0.62, '#cfe3d6'], [0.86, '#9bd0cc'], [1, '#8bc5c4']]);
    g.fillRect(0, 0, w, h);
    paintFolds(g, w, h, 24, 'rgba(120,120,80,0.13)', 'rgba(255,255,250,0.2)');
    weave(g, w, h, 0.035, '90,110,90');
    const ink = inkFor(g, h - 56, 60, ['#ecd08a', '#d2a34d', '#b98a35']);
    for (let i = 0; i <= 6; i++) {
      const x = (i / 6) * w;
      lineLotus(g, x, h - 30, i % 2 ? 50 : 66, ink, 2.8);
      if (i < 6) {
        const n = x + w / 6;
        paintVine(g, [[x + 62, h - 34], [x + 78, h - 48], [n - 78, h - 26], [n - 60, h - 40]], 2.6, ink, 10);
      }
    }
    g.fillStyle = ink;
    g.fillRect(0, h - 24, w, 3);
    g.fillRect(0, h - 5, w, 3);
  });
  const silk = (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#93d0c7'], [1, '#82c2ba']]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.045, '20,80,80');
  };
  inRegion(JACKET, (w, h) => {
    silk(w, h);
    const ink = inkFor(g, h / 2, h / 2, ['#f0dc9e', '#dcbd70', '#c8a050']);
    const y = (v) => h - ((v - 0.87) / 0.276) * h;
    for (const x of [-80, 80, -150, 150]) paintCloud(g, w / 2 + x, y(1.05), 17, ink, 0.12);
    for (const x of [70, w - 70]) paintCloud(g, x, y(1.05), 18, ink, 0.12);
    g.globalAlpha = 0.9;
    for (const s of [0, w]) paintFlowerRoundel(g, s, y(0.99), 46, ink, '#8ccbc2');
    for (let i = 0; i < 16; i++) paintSilkFlower(g, ((i + 0.5) / 16) * w, y(0.915), 13, ink, '#86c5bd');
    g.globalAlpha = 1;
    g.fillStyle = ink;
    g.fillRect(0, h - 10, w, 3);
    g.fillStyle = COLOURS.skin;
    g.beginPath();
    g.moveTo(w / 2 - 130, 0);
    for (const [x, at] of [[-104, 1.136], [-56, 1.112], [-18, 1.075], [-3, 1.035], [3, 1.035], [18, 1.075], [56, 1.112], [104, 1.136], [130, 1.2]]) g.lineTo(w / 2 + x, y(at));
    g.fill();
  });
  inRegion(HAIR, (w, h) => paintHair(g, w, h, ['#2b2225', '#4d4044', '#1f181c']));
  inRegion(SLEEVE, (w, h) => {
    silk(w, h);
    const ink = inkFor(g, h / 2, h, ['#f0dc9e', '#dcbd70', '#c8a050']);
    paintFlowerRoundel(g, w * 0.25, 62, 46, ink, '#8ccbc2');
    for (const [x, y] of [[0.62, 60], [0.86, 128], [0.12, 164], [0.52, 190]]) paintCloud(g, w * x, y, 13, ink, 0.13);
  });
  const brocade = (w, h, n) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#f4e7c4'], [1, '#e8d5a6']]);
    g.fillRect(0, 0, w, h);
    const ink = inkFor(g, h / 2, h / 2, ['#dcb868', '#c99c48', '#b68736']);
    for (let i = 0; i <= n; i++) paintSilkFlower(g, (i / n) * w, h / 2 + (i % 2 ? 9 : -7), 13, ink, '#efdfb8');
    g.fillStyle = ink;
    g.fillRect(0, 3, w, 2);
    g.fillRect(0, h - 5, w, 2);
  };
  inRegion(CUFF, (w, h) => brocade(w, h, 8));
  inRegion(TIE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#d3ab58'], [0.5, '#e9cc84'], [1, '#d3ab58']]);
    g.fillRect(0, 0, w, h);
    const ink = inkFor(g, h / 2, h / 2, ['#f8e8b4', '#f3dc98', '#c6963f']);
    for (const x of [112, 138, 164]) paintSilkFlower(g, x, h / 2 + (x === 138 ? 9 : -7), 12, ink, '#d9b465');
    g.fillStyle = '#b98a3a';
    g.fillRect(w - 12, 0, 2, h);
  });
  inRegion(COLLAR, (w, h) => {
    silk(w, h);
    const ink = inkFor(g, h / 2, h / 2, ['#f0dc9e', '#dcbd70', '#c8a050']);
    for (let i = 0; i < 6; i++) paintSilkFlower(g, 22 + i * 42, h / 2, 13, ink, '#8ccbc2');
    g.fillStyle = ink;
    g.fillRect(0, 4, w, 2);
    g.fillRect(0, h - 6, w, 2);
  });
  inRegion(SHOE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#f7eedd'], [1, '#e2d2b4']]);
    g.fillRect(0, 0, w, h);
    for (const [x, y, k] of [[34, 30, '#e88f94'], [62, 25, '#f2b0a4'], [90, 32, '#e88f94']]) {
      paintLeaf(g, x, y, 14, 0.7, '#7fae94');
      paintLeaf(g, x, y, 12, 2.6, '#7fae94');
      paintBlossom(g, x, y, 8, k, '#e8bd62');
    }
  });
  inRegion(FACE, paintFace(g, { skin: COLOURS.skin, lashes: true, brow: [13, 2], lip: '#e88e86', blush: 0.5, iris: ['#1f1a1e', '#51474c'], mouth: [0.88, 0.9] }));
  for (const [k, [x, y]] of Object.entries(SWATCH)) {
    g.fillStyle = COLOURS[k];
    g.fillRect(x - 16, y - 16, 32, 32);
  }
  return asTexture(canvas);
}

const skirt = skirtOf([[0.125, 0.388], [0.2, 0.384], [0.34, 0.362], [0.48, 0.33], [0.62, 0.288], [0.75, 0.232], [0.84, 0.182], [0.895, 0.147], [0.935, 0.126]], { folds: softFolds, depth: 0.046 });
const body = bodyOf([[0.868, 0.172], [0.9, 0.164], [0.93, 0.152], [1.0, 0.146], [1.05, 0.14], [1.085, 0.128], [1.112, 0.098], [1.132, 0.062], [1.15, 0.05]], { flat: 0.8, bust: 0.012 });
/** hair weights: the head carries the top, three bones the length */
const hairW = (p) => {
  const a = smoothstep(p.y, 1.19, 1.31);
  const b = smoothstep(p.y, 1.04, 1.16);
  const c = smoothstep(p.y, 0.9, 1.0);
  return { Head: a, Hair1: b * (1 - a), Hair2: c * (1 - b), Hair3: 1 - c };
};

function geometry(index) {
  const m = new ModelBuilder(index, SIZE);
  const sw = SWATCH;
  const flat = (k) => () => SWATCH[k];
  const SPINE = { Spine: 1 };
  addHead(m, FACE, sw.skin, sw.skinDeep, { ears: 0.95 });

  // ---- hair: parted in the middle, the upper half gathered to a knot, the rest falls in waves
  addHairShell(m, HAIR, [[0, 0.8], [0.22, 0.74], [0.5, 0.56], [0.8, 0.3], [1.05, 0.1], [1.3, -0.02], [1.55, -0.1], [1.8, -0.36], [2.2, -0.55], [3.15, -0.6]], [0, 0.72, -0.7], { thick: 0.034, parting: 0.016 });
  for (const s of [-1, 1]) {
    addLock(m, HAIR, [[s * 0.03, 1.532, 0.03], [s * 0.4, 1.486, 0.036], [s * 0.74, 1.42, 0.032], [s * 1.0, 1.352, 0.016]], 0.026, { thick: 0.34 });
    addLock(m, HAIR, [[s * 0.05, 1.53, 0.026], [s * 0.3, 1.482, 0.024], [s * 0.54, 1.43, 0.018], [s * 0.68, 1.386, 0.01]], 0.013, { thick: 0.5 });
    // rolled sides, from the temple over the ear to the knot
    addLock(m, HAIR, [[s * 0.75, 1.47, 0.034], [s * 1.12, 1.4, 0.046], [s * 1.6, 1.368, 0.05], [s * 2.2, 1.4, 0.05], [s * 2.75, 1.47, 0.04]], 0.034, { thick: 0.62, sharp: 6, start: 0.5, steps: 22 });
    addLock(m, HAIR, [[s * 0.95, 1.43, 0.032], [s * 1.3, 1.362, 0.044], [s * 1.8, 1.336, 0.05], [s * 2.5, 1.36, 0.044]], 0.028, { thick: 0.62, sharp: 5, start: 0.5, steps: 20 });
    // strands before and behind the ears
    addLock(m, HAIR, [[s * 1.06, 1.42, 0.03], [s * 1.25, 1.34, 0.028], [s * 1.28, 1.26, 0.02], [s * 1.12, 1.18, 0.026]], 0.021, { thick: 0.4 });
  }
  // the length: a soft backing sheet, and waving locks over it
  const fall = (k, t) => { // k −1…1 across the back
    const y = lerp(1.44, 0.86, t);
    const round = k * lerp(1.62, 1.18, smoothstep(t, 0, 0.5));
    const r = lerp(0.178, 0.19, smoothstep(t, 0, 0.2)) + 0.05 * smoothstep(t, 0.25, 0.7);
    const depth = lerp(0.165, 0.2, smoothstep(t, 0, 0.2)) - 0.012 * smoothstep(t, 0.2, 0.5) + 0.045 * smoothstep(t, 0.6, 1);
    return V(Math.sin(round) * r, y, -Math.cos(round) * depth);
  };
  for (const inside of [0, 1]) m.grid(22, 14, (u, v) => {
    const k = u * 2 - 1;
    const p = fall(k, v * 0.9 * (1 - 0.1 * k * k));
    p.multiply(V(1 - inside * 0.05, 1, 1 - inside * 0.06));
    return { p, uv: [HAIR[0] + 6 + Math.abs(k) * 230, HAIR[1] + 20 + v * 220], w: hairW(p), shade: inside ? 0.6 : 0.78 };
  }, { flip: !inside });
  for (let i = 0; i < 15; i++) {
    const k = (i / 14) * 2 - 1;
    const phase = i * 1.9;
    const end = 0.95 + 0.09 * Math.sin(i * 2.3) - 0.06 * k * k;
    const pts = Array.from({ length: 9 }, (_, j) => {
      const t = (j / 8) * end;
      const p = fall(k * 1.02, t);
      const wave = smoothstep(t, 0.2, 0.55);
      const o = V(p.x, 0, p.z).normalize();
      return p.addScaledVector(o, 0.014 * smoothstep(t, 0, 0.22) + 0.013 * wave * Math.sin(t * 15 + phase)).add(V(-o.z, 0, o.x).multiplyScalar(0.02 * wave * Math.sin(t * 13 + phase * 1.3)));
    });
    addLock(m, HAIR, pts, 0.034 - 0.006 * Math.abs(k), { thick: 0.46, sharp: 4, start: 0.3, weights: hairW, steps: 26, centre: V(0, 1.1, 0), side: () => V(Math.cos(k * 1.3), 0, Math.sin(k * 1.3)), lit: 0.3 + 0.5 * ((i * 0.37) % 1) });
  }
  // the knot on top
  const knot = V(0, 1.6, -0.045);
  m.ellipsoid(knot, [0.083, 0.056, 0.07], (d) => [HAIR[0] + 20 + (Math.atan2(d.x, d.z) / Math.PI + 1) * 100, HAIR[1] + 40 + (1 - d.y) * 60], HEAD, { nu: 28, nv: 14, shade: (d) => 0.86 + 0.14 * Math.sin(Math.atan2(d.x, d.z) * 8 + d.y * 4), warp: (p, d) => p.multiplyScalar(1 + 0.03 * Math.sin(Math.atan2(d.x, d.z) * 8 + d.y * 4)) });
  m.tube(Array.from({ length: 25 }, (_, i) => V(Math.sin((i / 24) * Math.PI * 2) * 0.079, 1.562, -0.045 + Math.cos((i / 24) * Math.PI * 2) * 0.068)), () => [0.017, 0.014], V(0, 1, 0), (u, t) => [HAIR[0] + 10 + ((t * 4) % 1) * 200, HAIR[1] + 60 + u * 90], HEAD, { nu: 8, caps: false });

  // ---- crescent crown: a pierced sickle with fine points, a pink flower in front
  const horn = (k, r) => V(Math.sin(k) * r, 1.655 - Math.cos(k) * r, 0.045 - 0.02 * Math.abs(Math.sin(k)));
  const crescent = (inner, w) => m.tube(Array.from({ length: 33 }, (_, i) => {
    const a = ((i / 32) * 2 - 1) * 2.35;
    return horn(a, inner);
  }), w, V(0, 0, 1), flat('gold'), HEAD, { nu: 8 });
  crescent(0.083, (t) => [0.0045, lerp(0.0045, 0.0014, Math.abs(t * 2 - 1) ** 3)]);
  m.grid(32, 1, (u, v) => { // plate between the two rims, widest below
    const a = (u * 2 - 1) * 2.3;
    const p = horn(a, 0.082 - v * 0.034 * Math.cos(a / 3.05) ** 2.2);
    return { p, uv: sw[Math.round(u * 32) % 2 ? 'goldPale' : 'goldDeep'], w: HEAD };
  });
  m.grid(32, 1, (u, v) => {
    const a = (u * 2 - 1) * 2.3;
    const p = horn(a, 0.082 - v * 0.034 * Math.cos(a / 3.05) ** 2.2);
    p.z -= 0.003;
    return { p, uv: sw.gold, w: HEAD };
  }, { flip: true });
  m.tube(Array.from({ length: 33 }, (_, i) => {
    const a = ((i / 32) * 2 - 1) * 2.35;
    return horn(a, 0.082 - 0.034 * Math.cos(a / 3.05) ** 2.2);
  }), (t) => lerp(0.0036, 0.0012, Math.abs(t * 2 - 1) ** 3), V(0, 0, 1), flat('gold'), HEAD, { nu: 7 });
  for (const a of [-1.5, -1.05, -0.62, 0.62, 1.05, 1.5]) addPearl(m, horn(a, 0.064).add(V(0, 0, 0.004)), 0.0062, sw[Math.abs(a) > 1 ? 'pearl' : 'goldPale']);
  addFlower(m, V(0, 1.578, 0.062), V(0, 0.25, 1), 0.027, sw.pink, sw.gold, HEAD, { cup: 0.35 });
  for (const s of [-1, 1]) for (const [x, y, a] of [[0.036, 1.572, 0.3], [0.058, 1.584, 0.7], [0.034, 1.556, -0.4]]) m.ellipsoid(V(s * x, y, 0.056 - x * 0.35), [0.015, 0.0065, 0.004], sw.pearl, HEAD, { nu: 8, nv: 5, quat: turn(s * a) });

  // ---- long pins with flowers and pearl drops, a comb behind, small flowers at the temples, jade earrings
  const pin = (from, to, r = 0.0042) => m.tube([from, from.clone().lerp(to, 0.5), to], () => r, V(0, 1, 0), flat('gold'), HEAD, { nu: 7 });
  pin(V(-0.215, 1.572, -0.02), V(0.17, 1.606, -0.03));
  pin(V(-0.19, 1.612, -0.05), V(0.17, 1.588, -0.055));
  addPearl(m, V(-0.222, 1.571, -0.02), 0.0115, sw.gold);
  addPearl(m, V(-0.196, 1.612, -0.05), 0.0075, sw.goldPale);
  for (const [x, y, z, k] of [[0.168, 1.608, -0.022, 'pink'], [0.2, 1.602, -0.022, 'gold']]) {
    addFlower(m, V(x, y, z), V(0.45, 0.2, 1), 0.021, sw[k], sw[k === 'gold' ? 'pearl' : 'gold']);
    addBeads(m, V(x, y - 0.014, z + 0.006), [[0.004, sw.gold], [0.0065, sw.pearl], [0.0045, sw.gold], [0.005, sw.gold, 2.2], [0.0068, sw.pearl, 1.7]], sw.gold);
  }
  const comb = V(0, 1.548, -0.158);
  m.ellipsoid(comb, [0.058, 0.032, 0.007], sw.gold, HEAD, { nu: 18, nv: 8, warp: (p) => (p.y = Math.max(p.y, -0.004)) });
  for (let i = -5; i <= 5; i++) m.tube([comb.clone().add(V(i * 0.0098, 0, 0)), comb.clone().add(V(i * 0.0098, -0.03, 0.004))], () => 0.0024, V(1, 0, 0), flat('gold'), HEAD, { nu: 5 });
  addFlower(m, comb.clone().add(V(0, 0.01, -0.009)), V(0, 0, -1), 0.016, sw.pink, sw.goldPale);
  for (const s of [-1, 1]) {
    addFlower(m, onHead(s * 1.12, 1.45, 0.056), onHead(s * 1.12, 1.45, 1).sub(V(0, HEAD_Y, 0)), 0.022, sw.gold, sw.pearl);
    if (s > 0) addFlower(m, onHead(1.32, 1.42, 0.062), V(1, 0.1, 0.4), 0.015, sw.pink, sw.gold);
    const ear = V(s * 0.198, 1.238, 0.0);
    addPearl(m, ear, 0.004, sw.gold);
    addPearl(m, ear.clone().add(V(0, -0.013, 0)), 0.004, sw.gold);
    addPearl(m, ear.clone().add(V(0, -0.031, 0)), 0.0082, sw.jade, HEAD, 1.7);
  }

  // ---- skirt, and the layer that shows below it
  m.onSkirt = 1;
  m.grid(112, 20, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const p = skirt.at(a, lerp(0.93, 0.15, v));
    return { p, uv: [SKIRT[0] + 2 + (Math.abs(a) / Math.PI) * (SKIRT[2] - 4), SKIRT[1] + 3 + v * (SKIRT[3] - 6)], w: skirt.weights(p), shade: (0.86 + 0.14 * smoothstep(softFolds(a), -1, 0.5)) * (0.86 + 0.14 * smoothstep(v, 0.03, 0.2)) };
  });
  m.onSkirt = 1.25;
  m.grid(96, 2, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2 + 0.05;
    const p = skirt.at(a, lerp(0.2, 0.122, v), -0.01 + 0.004 * v);
    return { p, uv: sw.celadon, w: skirt.weights(p), shade: 0.88 + 0.12 * smoothstep(softFolds(a), -1, 0.5) };
  });
  m.onSkirt = 2;
  m.grid(56, 3, (u, v) => {
    const p = skirt.at((u - 0.5) * Math.PI * 2, lerp(0.124, 0.5, v), -0.014 - 0.08 * v);
    return { p, uv: sw.lining, w: skirt.weights(p), shade: 0.6 };
  }, { flip: true });
  m.onSkirt = 0;
  const ring = Array.from({ length: 41 }, (_, i) => skirt.at((i / 40) * Math.PI * 2, 0.868, 0.008)); // waistband
  m.tube(ring, () => [0.014, 0.005], V(0, 1, 0), flat('cream'), { Pelvis: 0.6, Spine: 0.4 }, { nu: 6, caps: false });

  // ---- short jacket
  m.grid(48, 14, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.884 + 0.012 * Math.cos(a) ** 2, 1.146, v);
    const p = body.at(a, y, 0.006 * (1 - smoothstep(v, 0, 0.2)));
    return { p, uv: [JACKET[0] + 2 + u * (JACKET[2] - 4), JACKET[1] + clamp(1 - (y - 0.87) / 0.276, 0.01, 0.99) * JACKET[3]], w: body.weights(p), shade: 0.9 + 0.1 * smoothstep(v, 0, 0.2) };
  });
  m.grid(40, 1, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const p = body.at(a, 0.884 + 0.012 * Math.cos(a) ** 2, 0.006 - 0.03 * v);
    return { p, uv: sw.celadonDeep, w: body.weights(p), shade: 0.75 };
  }, { flip: true });
  const collar = (stops, width, lift, uv) => addCollar(m, body.half, body.at, body.weights, stops, width, lift, uv);
  const neckBack = [[0, 1.15, 1], [0.034, 1.148, 1], [0.05, 1.142, 0]];
  collar([...mirrored(neckBack), [-0.046, 1.112, 0], [-0.024, 1.072, 0], [0.012, 1.026, 0]], 0.0125, 0.005, flat('white'));
  collar([...neckBack, [0.046, 1.112, 0], [0.024, 1.072, 0], [-0.012, 1.026, 0]], 0.0125, 0.0075, flat('white'));
  const flowers = (u, v) => [COLLAR[0] + 4 + v * (COLLAR[2] - 8), COLLAR[1] + 3 + u * (COLLAR[3] - 6)];
  const wide = [[0, 1.134, 1], [0.045, 1.13, 1], [0.066, 1.122, 0]];
  collar([...mirrored(wide), [-0.067, 1.096, 0], [-0.045, 1.05, 0], [-0.008, 0.998, 0]], 0.0165, 0.006, flowers);
  collar([...wide, [0.067, 1.096, 0], [0.045, 1.05, 0], [0.006, 0.994, 0], [-0.03, 0.955, 0]], 0.0165, 0.0095, flowers);

  // ---- gold tie: a bow, one long and one shorter end
  const { chest } = body;
  const tie = (u, t) => [TIE[0] + 4 + t * (TIE[2] - 8), TIE[1] + 5 + (0.5 - Math.cos(u * Math.PI * 2) * 0.5) * (TIE[3] - 10)];
  m.ellipsoid(chest(-0.026, 0.965, 0.02), [0.018, 0.0165, 0.013], sw.gold, SPINE, { nu: 11, nv: 8 });
  addBand(m, [chest(-0.024, 0.968, 0.024), chest(0.02, 0.986, 0.037), chest(0.062, 0.978, 0.031), chest(0.056, 0.957, 0.021), chest(-0.018, 0.96, 0.017)], () => 0.0165, (u, t) => tie(u, t * 0.4), SPINE, { side: V(0, 1, 0), thick: 0.0045, shade: (u, t) => (t < 0.5 ? 1 : 0.76) });
  m.onSkirt = 1;
  const tailW = (p) => {
    const k = smoothstep(p.y, 0.8, 0.9);
    const low = smoothstep(p.y, 0.5, 0.7);
    return { Spine: k, SkirtFront: (1 - k) * low, HemFront: (1 - k) * (1 - low) };
  };
  const drop = (x, y0, y1, out, n = 7) => Array.from({ length: n }, (_, i) => skirt.front(x * lerp(1, 1.35, i / (n - 1)), lerp(y0, y1, i / (n - 1)), out));
  addBand(m, [chest(-0.03, 0.96, 0.02), chest(-0.052, 0.92, 0.021), ...drop(-0.064, 0.86, 0.545, 0.026)], (t) => lerp(0.012, 0.023, t), tie, tailW, { steps: 24 });
  addBand(m, [chest(-0.024, 0.958, 0.016), chest(-0.034, 0.92, 0.018), ...drop(-0.042, 0.86, 0.475, 0.02)], (t) => lerp(0.012, 0.023, t), tie, tailW, { steps: 24 });

  // ---- norigae: a gold bell between beads, a gold tassel
  const TASSEL = { Tassel: 1 };
  const hang = (y, out = 0.03) => skirt.front(0.088, y, out);
  m.tube([0.9, 0.86, 0.82, 0.78].map((y) => hang(y, 0.022)), () => 0.0028, V(1, 0, 0), flat('goldDeep'), TASSEL, { nu: 6 });
  addKnot(m, hang(0.858, 0.026), 0.018, sw.gold, sw.goldPale, TASSEL);
  addPearl(m, hang(0.822), 0.0085, sw.jade, TASSEL);
  const bell = hang(0.782, 0.036);
  m.ellipsoid(bell, [0.026, 0.028, 0.024], (d) => sw[Math.abs(d.y) < 0.14 ? 'goldDeep' : 'gold'], TASSEL, { nu: 18, nv: 14 });
  m.ellipsoid(bell.clone().add(V(0, -0.017, 0.012)), [0.012, 0.0035, 0.012], sw.goldDeep, TASSEL, { nu: 10, nv: 5 });
  addPearl(m, hang(0.742), 0.0075, sw.jade, TASSEL);
  addPearl(m, hang(0.727), 0.0062, sw.goldPale, TASSEL);
  addTassel(m, hang(0.712), hang(0.6, 0.032), sw.goldDeep, sw.tassel, TASSEL, 0.0175);
  m.onSkirt = 0;

  // ---- celadon sleeves with brocade cuffs
  for (const s of [-1, 1]) {
    addSleeve(m, s, [[0, 0.052], [0.2, 0.068], [0.5, 0.062], [0.8, 0.062], [1, 0.06]], (u, t) => [SLEEVE[0] + 3 + (s > 0 ? u : (1.5 - u) % 1) * (SLEEVE[2] - 6), SLEEVE[1] + 3 + clamp(t, 0, 1) * (SLEEVE[3] - 6)], { to: 0.92 });
    addCuff(m, s, -0.2, 1, 0.0635, (u, t) => [CUFF[0] + 3 + u * (CUFF[2] - 6), CUFF[1] + 3 + t * (CUFF[3] - 6)], sw.white);
    addHand(m, s, sw.skin);
  }
  addSilkShoes(m, LEG, SHOE, { sock: sw.sock, sole: sw.sole, tip: sw.gold, toe: 0.02 });
  return m.build();
}
const turn = (a) => new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a);

// ---------------------------------------------------------------------------- the shawl: a sheer second skin
let shawl = null;
function addShawl({ group, index, skeleton }) {
  if (!shawl) {
    const { canvas, g } = createPainter(256);
    g.clearRect(0, 0, 256, 256);
    const base = g.createLinearGradient(0, 0, 256, 0);
    [[0, 'rgba(176,212,230,0.95)'], [0.05, 'rgba(190,221,236,0.7)'], [0.5, 'rgba(208,232,243,0.58)'], [0.95, 'rgba(190,221,236,0.7)'], [1, 'rgba(176,212,230,0.95)']].forEach(([at, c]) => base.addColorStop(at, c));
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (const [x, a] of [[60, 0.2], [104, 0.13], [150, 0.22], [200, 0.14]]) {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(x, 0, 16, 256);
    }
    const map = asTexture(canvas);
    const m = new ModelBuilder(index, 256);
    // from the end before her right arm, over the elbow, low behind the back, over the left elbow and down
    const half = [V(0.42, 0.3, 0.2), V(0.4, 0.45, 0.18), V(0.365, 0.62, 0.145), V(0.325, 0.78, 0.105), V(0.3, 0.9, 0.066), V(0.29, 0.965, 0.0), V(0.3, 0.9, -0.085), V(0.29, 0.79, -0.17), V(0.225, 0.69, -0.262), V(0.12, 0.63, -0.315)];
    const line = spline([...half, V(0, 0.61, -0.33), ...half.map((p) => V(-p.x, p.y, p.z)).reverse()]);
    const wide = [V(0.45, 0, 0.9), V(0.45, 0, 0.9), V(0.45, 0, 0.9), V(0.5, 0.05, 0.86), V(0.8, 0.2, 0.55), V(0.8, -0.65, 0.0), V(0.5, -0.8, -0.2), V(0.2, -0.95, -0.25), V(0.08, -0.98, -0.2), V(0, -0.98, -0.2)];
    const across = spline([...wide, V(0, -0.98, -0.2), ...wide.map((p) => V(-p.x, p.y, p.z)).reverse()]);
    m.grid(10, 96, (u, v) => {
      const p = line.getPoint(v);
      const e = across.getPoint(v).normalize();
      const k = u * 2 - 1;
      const end = Math.min(v, 1 - v) * 2; // 0 at the ends, 1 behind the back
      const width = lerp(0.092, 0.064, smoothstep(end, 0.2, 0.45)) + 0.012 * smoothstep(end, 0.8, 1);
      const o = V(p.x, 0, p.z).normalize();
      p.addScaledVector(e, k * width).addScaledVector(o, 0.011 * Math.sin(k * 6 + v * 20) + 0.012 * (1 - k * k));
      if (end < 0.4) p.y += 0.03 * k * smoothstep(0.4 - end, 0, 0.4); // slanted ends
      const side = p.x > 0 ? 'Left' : 'Right';
      const hangs = smoothstep(0.5 - end, 0, 0.2); // the loose ends in front
      const low = smoothstep(0.66 - p.y, 0, 0.24) * hangs;
      const back = smoothstep(end, 0.56, 0.86);
      const arm = 1 - hangs - back;
      return { p, uv: [3 + u * 250, 8 + ((v * 5) % 1) * 240], w: { [`Shawl${side}1`]: hangs - low, [`Shawl${side}2`]: low, [`${side}Forearm`]: Math.max(0, arm) * 0.75, [`${side}UpperArm`]: Math.max(0, arm) * 0.25, ShawlBack: back } };
    });
    const material = new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 0.55, emissive: '#7fa6b8', emissiveIntensity: 0.12 });
    material.forceSinglePass = true;
    shawl = { geometry: m.build(), material };
  }
  const mesh = new T.SkinnedMesh(shawl.geometry, shawl.material);
  mesh.name = 'Shawl';
  mesh.userData.ownMaterial = true; // not the body: keeps its own sheer material
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  group.add(mesh);
  mesh.bind(skeleton);
}

export const CELESTIAL_MAIDEN_OUTFITS = [{ id: 'celadon-lotus', name: 'Celadon & Lotus', swatch: 'linear-gradient(180deg,#8ccbc2 30%,#f3e6c4 45%,#9bd0cc)', skirtTint: null }];
const spec = {
  name: 'CelestialMaiden',
  skeleton: skeletonOf(LEG, {
    Hair1: ['Head', 0, 1.27, -0.17],
    Hair2: ['Hair1', 0, 1.09, -0.19],
    Hair3: ['Hair2', 0, 0.96, -0.2],
    Tassel: ['SkirtFront', 0.088, 0.88, 0.14],
    ShawlLeft1: ['LeftForearm', 0.3, 0.9, 0.06],
    ShawlLeft2: ['ShawlLeft1', 0.32, 0.6, 0.12],
    ShawlRight1: ['RightForearm', -0.3, 0.9, 0.06],
    ShawlRight2: ['ShawlRight1', -0.32, 0.6, 0.12],
    ShawlBack: ['Spine', 0, 0.86, -0.12]
  }),
  geometry,
  paint,
  attach: addShawl,
  look: { skin: COLOURS.skin, blush: '#f3a19c' },
  outfits: CELESTIAL_MAIDEN_OUTFITS,
  storageKey: 'garden_wardrobe_seonnyeo_v1',
  armRelaxZ: 0.38,
  crownSeat: { y: 0.33, scale: 1.02 },
  pose: {
    RightUpperArm: [0, 0.66, 0.3],
    RightForearm: [0, 1.1, -0.24],
    RightHand: [0, 0.2, -0.1],
    LeftUpperArm: [0, -0.66, -0.3],
    LeftForearm: [0, -1.1, 0.24],
    LeftHand: [0, -0.2, 0.1]
  },
  own() {
    const hair = createChain(['Hair1', 'Hair2', 'Hair3'], { stiff: 80, damp: 7 });
    const tassel = createChain(['Tassel'], { stiff: 70, damp: 5 });
    const back = createChain(['ShawlBack'], { stiff: 60, damp: 6 });
    const ends = { Left: createChain(['ShawlLeft2'], { stiff: 60, damp: 5 }), Right: createChain(['ShawlRight2'], { stiff: 60, damp: 5 }) };
    const [q, now, down] = [new T.Quaternion(), new T.Quaternion(), V(0, 0, 0)];
    const lie = V(0, -1, 0);
    return (b, { dt, time, walk, speed, turn: spin, drag, air, sit, floorSit }) => {
      const lean = b.Pelvis.rotation.x + b.Spine.rotation.x + b.Neck.rotation.x + b.Head.rotation.x;
      hair(b, dt, -lean * 0.8 + drag * 0.16 + air * 1.6 + floorSit * 0.03, -b.Head.rotation.z * 0.9 - spin * 0.045 - walk * 0.04 * speed, [[0, 0], [drag * 0.08, 0], [drag * 0.08 + air, 0]]);
      tassel(b, dt, -Math.abs(walk) * 0.1 * speed + air, walk * 0.14 * speed - spin * 0.03);
      back(b, dt, drag * 0.2 + air * 1.5 - lean * 0.3, -spin * 0.04);
      // the ends hang down from the elbows, whatever the arms do
      b.Spine.updateWorldMatrix(true, true);
      for (const side of ['Left', 'Right']) {
        b[`${side}Forearm`].getWorldQuaternion(q).invert();
        b.Root.getWorldQuaternion(now);
        q.multiply(now); // the upright frame of the body, seen from the forearm
        down.set(0, 0, 0);
        b[`${side === 'Left' ? 'ShawlLeft1' : 'ShawlRight1'}`].quaternion.slerp(now.setFromUnitVectors(lie, down.set((side === 'Left' ? 0.06 : -0.06) - spin * 0.03, -1, -0.16 * drag + 0.05 * sit)).premultiply(q), Math.min(1, dt * 14));
        ends[side](b, dt, drag * 0.3 + air * 2 + Math.sin(time * 1.3 + (side === 'Left' ? 0 : 2)) * 0.02, -spin * 0.05);
      }
    };
  }
};
export const buildCelestialMaidenAvatar = (scene) => createCourtAvatar(scene, spec);
