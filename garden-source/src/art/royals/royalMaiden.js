import * as T from 'three';
import { addCollar, addHand, addHead, addKnot, addTassel, onHead, paintFace } from '../characterParts.js';
import { ModelBuilder, V, clamp, createPainter, lerp, paintBlossom, paintLeaf, paintVine, smoothstep } from '../characterKit.js';
import { HEAD, addBand, addBeads, addBraid, addCuff, addFlower, addHairShell, addLock, addPearl, addSilkShoes, addSleeve, angleAt, asTexture, bodyOf, createChain, createCourtAvatar, mirrored, skeletonOf, skirtOf, softFolds, spline, swatchesOf } from './base.js';
import { inkFor, paintCloud, paintDragonRoundel, paintFlowerRoundel, paintFolds, paintHair, paintSilkFlower, weave } from './ornament.js';

/**
 * The royal maiden: a long lavender vest with gold clouds over cream sleeves, a crimson skirt with a border of gold
 * cherry blossom, and two braids looped into rings with camellias, pearls and red ribbons.
 */
const SIZE = 1024;
const SKIRT = [0, 0, 1024, 448]; // half the skirt, front to back; the other half mirrors it
const FACE = [0, 448, 384, 384];
const VEST = [384, 448, 640, 256];
const PANEL = [384, 704, 256, 256]; // the long front and back of the vest
const HAIR = [640, 704, 192, 256];
const SLEEVE = [832, 704, 192, 256];
const SHOE = [0, 832, 128, 64];
const COLLAR = [128, 832, 256, 64];
const RIBBON = [0, 896, 256, 64];
const LOW = 0.6; // lower edge of the panel picture
const TOP = 0.93;

const COLOURS = {
  skin: '#fcd3c0', skinDeep: '#f1b49e', white: '#f8f4ee', cream: '#f3e8d2', lavender: '#a896d6', lavenderDeep: '#7d6bb0', plum: '#5b2f62', plumDeep: '#43204a',
  red: '#b52c3d', redDeep: '#8a1f30', gold: '#dcb25a', goldDeep: '#a87c34', jade: '#6fbf95', jadeDeep: '#3f8f6c', pearl: '#f7efe6', pink: '#ee9aa0', pinkDeep: '#d8606c',
  petalRed: '#d64a48', petalWhite: '#fbeee4', leaf: '#8ea58f', sock: '#f3efeb', sole: '#4b2f2c', silkPink: '#f0b7ae', underskirt: '#e9c9bd', hair: '#33272a'
};
const SWATCH = swatchesOf(COLOURS, 0, 960, 32);
const LEG = 0.066;

function paint() {
  const { canvas, g, inRegion, fade } = createPainter(SIZE);
  inRegion(SKIRT, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#a82638'], [0.5, '#bd3344'], [1, '#c23a48']]);
    g.fillRect(0, 0, w, h);
    paintFolds(g, w, h, 26, 'rgba(110,14,34,0.2)', 'rgba(235,120,120,0.13)');
    weave(g, w, h, 0.04);
    const top = h - 88;
    const ink = inkFor(g, h - 46, 40);
    g.fillStyle = 'rgba(150,20,38,0.55)';
    g.fillRect(0, top, w, 74);
    g.fillStyle = ink;
    g.fillRect(0, top - 4, w, 4);
    g.fillRect(0, h - 16, w, 4);
    for (let i = 0; i <= 12; i++) {
      const x = (i / 12) * w;
      const big = i % 2 === 0;
      paintBlossom(g, x, top + 36 + (big ? 0 : -9), big ? 25 : 15, ink, '#a82638');
      if (!big) {
        paintBlossom(g, x + 16, top + 54, 8, ink);
        paintLeaf(g, x - 14, top + 50, 17, 2.7, ink);
        paintLeaf(g, x + 14, top + 26, 16, -0.4, ink);
      }
    }
  });
  const silk = (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#ac9bda'], [1, '#a18fd1']]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.05, '60,40,110');
  };
  // vest, wrapped once around: u = 0.5 is the front
  inRegion(VEST, (w, h) => {
    silk(w, h);
    const ink = inkFor(g, h * 0.5, h * 0.5, ['#f3dfa0', '#dfbd6c', '#c79c4b']);
    const y = (v) => h - ((v - 0.9) / 0.246) * h;
    for (const [x, at] of [[-92, 1.075], [92, 1.075], [-86, 1.0], [86, 1.0], [-108, 0.935], [108, 0.935]]) paintCloud(g, w / 2 + x, y(at), 19, ink, 0.13);
    for (const [x, at] of [[70, 1.08], [70, 0.96], [130, 1.02]]) for (const s of [x, w - x]) paintCloud(g, s, y(at), 19, ink, 0.13);
    paintDragonRoundel(g, w / 2, y(0.945), 62, ink, '#a594d6');
    for (const s of [-1, 1]) { // the back is where the picture ends meet
      g.save();
      g.translate(s < 0 ? 0 : w, 0);
      paintDragonRoundel(g, 0, y(0.985), 60, ink, '#a594d6');
      g.restore();
    }
    g.fillStyle = COLOURS.skin; // skin in the neck opening
    g.beginPath();
    g.moveTo(w / 2 - 130, 0);
    for (const [x, at] of [[-104, 1.136], [-56, 1.112], [-18, 1.07], [-3, 1.03], [3, 1.03], [18, 1.07], [56, 1.112], [104, 1.136], [130, 1.2]]) g.lineTo(w / 2 + x, y(at));
    g.fill();
  });
  inRegion(PANEL, (w, h) => {
    silk(w, h);
    const y = (v) => h - ((v - LOW) / (TOP - LOW)) * h;
    const ink = inkFor(g, h * 0.6, h * 0.5, ['#f3dfa0', '#dfbd6c', '#c79c4b']);
    paintDragonRoundel(g, w / 2, y(0.945), 45, ink, '#a594d6');
    for (const x of [40, w - 40]) paintCloud(g, x, y(0.84), 15, ink, 0.13);
    g.fillStyle = 'rgba(112,92,170,0.35)';
    g.fillRect(0, y(0.775), w, h);
    const band = (at, size, n) => {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n) * w;
        paintSilkFlower(g, x, at, size, ink, '#8f7cc2');
        if (i < n - 1) paintVine(g, [[x + size, at + 4], [x + w / n / 2 - 2, at - 7], [x + w / n - size, at + 4]], 1.8, ink, 9);
      }
    };
    band(y(0.742), 13, 6);
    band(y(0.672), 17, 5);
    g.fillStyle = ink;
    for (const v of [0.778, 0.771, 0.711, 0.705]) g.fillRect(0, y(v), w, 2);
  });
  inRegion(HAIR, (w, h) => paintHair(g, w, h, ['#33272a', '#57464a', '#241b1f']));
  inRegion(SLEEVE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#f6eddc'], [1, '#efe3cb']]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.04);
    const ink = inkFor(g, h / 2, h, ['#ecd08a', '#dcb768', '#caa050']);
    g.globalAlpha = 0.85;
    paintFlowerRoundel(g, w * 0.25, 62, 44, ink, '#f3e8d2');
    g.globalAlpha = 0.6;
    for (const [x, y, r] of [[0.62, 40, 10], [0.86, 92, 11], [0.6, 150, 10], [0.05, 160, 10]]) paintSilkFlower(g, w * x, y, r, ink, '#f1e6cf');
    g.globalAlpha = 0.85;
    for (const x of [0.12, 0.38, 0.64, 0.9]) paintSilkFlower(g, w * x, 212, 17, ink, '#f1e6cf');
    g.globalAlpha = 1;
  });
  inRegion(COLLAR, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#6b3a73'], [1, '#4f2857']]);
    g.fillRect(0, 0, w, h);
    const ink = inkFor(g, h / 2, h / 2);
    for (let i = 0; i < 8; i++) paintBlossom(g, 16 + i * 32, h / 2 + (i % 2 ? 9 : -9), 11, ink, '#5b2f62');
  });
  inRegion(RIBBON, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#a02637'], [0.5, '#c23548'], [1, '#a02637']]);
    g.fillRect(0, 0, w, h);
    const ink = inkFor(g, h / 2, h / 2);
    paintSilkFlower(g, w - 44, h / 2, 17, ink, '#b52c3d');
    paintBlossom(g, w - 76, h / 2, 8, ink);
    g.fillStyle = ink;
    g.fillRect(w - 18, 0, 3, h);
    g.fillRect(w - 10, 0, 2, h);
  });
  inRegion(SHOE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#c23a48'], [1, '#93202f']]);
    g.fillRect(0, 0, w, h);
    const ink = inkFor(g, h / 2, h / 2);
    for (const x of [30, 58, 88]) {
      paintLeaf(g, x, 30, 13, 0.7, ink);
      paintBlossom(g, x, 28, 7, ink);
    }
    g.fillStyle = '#f8f0e6';
    g.fillRect(104, 0, 24, h);
  });
  inRegion(FACE, paintFace(g, { skin: COLOURS.skin, lashes: true, brow: [11, 1], lip: '#e58d86', blush: 0.55, iris: ['#1f1a1e', '#4d4148'], mouth: [0.78, 0.8] }));
  for (const [k, [x, y]] of Object.entries(SWATCH)) {
    g.fillStyle = COLOURS[k];
    g.fillRect(x - 16, y - 16, 32, 32);
  }
  return asTexture(canvas);
}

const skirt = skirtOf([[0.125, 0.4], [0.2, 0.394], [0.34, 0.368], [0.48, 0.335], [0.62, 0.293], [0.75, 0.24], [0.84, 0.19], [0.895, 0.15], [0.93, 0.125]], { folds: softFolds });
const body = bodyOf([[0.88, 0.15], [0.93, 0.146], [1.0, 0.143], [1.05, 0.139], [1.085, 0.128], [1.112, 0.098], [1.132, 0.062], [1.15, 0.05]], { flat: 0.8, bust: 0.012 });

function geometry(index) {
  const m = new ModelBuilder(index, SIZE);
  const sw = SWATCH;
  const flat = (k) => () => SWATCH[k];
  const SPINE = { Spine: 1 };
  addHead(m, FACE, sw.skin, sw.skinDeep);

  // ---- hair: centre parting, drawn back; a see-through fringe and thin strands before the ears
  addHairShell(m, HAIR, [[0, 0.75], [0.25, 0.71], [0.55, 0.53], [0.85, 0.27], [1.1, 0.06], [1.35, -0.06], [1.55, -0.12], [1.8, -0.4], [2.2, -0.68], [2.7, -0.84], [3.15, -0.9]], [0, -0.86, -0.5], { thick: 0.034, parting: 0.018, behind: true });
  for (const [a0, a1, y1, w, out] of [[-0.02, -0.2, 1.4, 0.021, 0.02], [0.02, 0.17, 1.398, 0.02, 0.022], [-0.05, -0.08, 1.392, 0.019, 0.026], [0.04, 0.06, 1.39, 0.02, 0.028]]) {
    addLock(m, HAIR, [[a0, 1.525, 0.03], [lerp(a0, a1, 0.6), 1.482, 0.036], [a1 * 1.06, 1.435, out + 0.006], [a1, y1, out - 0.004]], w, { thick: 0.26, sharp: 8 });
  }
  for (const s of [-1, 1]) {
    addLock(m, HAIR, [[s * 0.05, 1.522, 0.03], [s * 0.3, 1.478, 0.036], [s * 0.5, 1.42, 0.026], [s * 0.6, 1.372, 0.013]], 0.0135, { thick: 0.4 });
    addLock(m, HAIR, [[s * 0.06, 1.525, 0.032], [s * 0.46, 1.476, 0.038], [s * 0.8, 1.41, 0.028], [s * 1.02, 1.345, 0.014]], 0.019, { thick: 0.36 });
    addLock(m, HAIR, [[s * 1.08, 1.42, 0.03], [s * 1.25, 1.34, 0.026], [s * 1.28, 1.262, 0.018], [s * 1.12, 1.19, 0.022]], 0.02, { thick: 0.4 });
    addLock(m, HAIR, [[s * 2.5, 1.24, 0.02], [s * 2.55, 1.2, 0.016], [s * 2.42, 1.168, 0.028]], 0.008);

    // ---- braid looped into a ring at the side of the head
    const ring = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const a = -0.9 + t * Math.PI * 1.98; // from behind the temple over the top, round the back and in again
      const y = 1.482 + 0.106 * Math.cos(a);
      return V(s * (0.188 - (y - 1.482) * 0.34), y, -0.078 - 0.096 * Math.sin(a));
    });
    const loop = spline(ring);
    const mid = V(s * 0.1, 1.482, -0.078);
    addBraid(m, HAIR, loop, 0.047, 4.2, (p) => V(s * 0.9, 0.25, 0).addScaledVector(p.clone().sub(mid).normalize(), 0.35).normalize(), HEAD, { nu: 9, taper: (t) => 0.72 + 0.28 * smoothstep(Math.min(t, 1 - t), 0, 0.12) });
    // ribbon around its lower end, two tails
    const at = V(s * 0.216, 1.378, -0.14);
    m.tube([at.clone().add(V(0, 0.022, 0.008)), at.clone(), at.clone().add(V(0, -0.02, -0.008))], () => [0.052, 0.05], V(0, 0, 1), flat('red'), HEAD, { nu: 16, shade: (u) => 0.88 + 0.12 * Math.sin(u * 12) });
    const chain = (p) => {
      const k = smoothstep(p.y, 1.27, 1.34);
      return { Head: k, [s > 0 ? 'BowL' : 'BowR']: 1 - k };
    };
    for (const [dz, end, lean] of [[0.012, 1.18, 0.012], [-0.018, 1.2, -0.006]]) addBand(m, [at.clone().add(V(s * 0.03, -0.012, dz)), at.clone().add(V(s * 0.05, -0.06, dz)), V(s * (0.262 + lean), end + 0.06, -0.14 + dz * 2), V(s * (0.27 + lean), end + 0.01, -0.138 + dz * 2.4)], (t) => lerp(0.016, 0.026, t), (u, t) => [RIBBON[0] + 6 + t * 90, RIBBON[1] + 8 + Math.abs(u - 0.5) * 90], chain, { side: V(0.2, 0, 1) });

    // ---- camellias, leaves, pearls on wires, beads
    const base = V(s * 0.232, 1.488, 0.03);
    const face = V(s * 0.8, 0.12, 0.62);
    const flower = (dx, dy, dz, r, white) => addFlower(m, base.clone().add(V(s * dx, dy, dz)), face, r, sw[white ? 'petalWhite' : 'petalRed'], sw.gold, HEAD, { cup: 0.42 });
    if (s > 0) {
      flower(0, 0, 0, 0.037, true);
      flower(0.03, -0.026, -0.004, 0.028, false);
    } else flower(0, 0, 0, 0.038, false);
    for (const [dx, dy, a] of [[-0.02, 0.028, 2.2], [0.03, 0.02, 0.5], [-0.028, -0.02, 3.6], [0.012, -0.036, -1.2]]) m.ellipsoid(base.clone().add(V(s * dx, dy, -0.008)), [0.02, 0.0095, 0.004], sw.leaf, HEAD, { nu: 8, nv: 5, quat: spin(a * s) });
    for (const [dx, dy, r, k] of [[-0.03, 0.062, 0.0085, 'pearl'], [-0.006, 0.074, 0.0095, 'pearl'], [0.018, 0.066, 0.0085, 'pink'], [0.042, 0.05, 0.0095, 'pearl'], [0.056, 0.03, 0.0085, 'pink'], [0.03, 0.082, 0.007, 'pearl'], [-0.02, 0.05, 0.006, 'pearl']]) {
      const tip = base.clone().add(V(s * dx, dy, 0.012));
      m.tube([base.clone().add(V(s * dx * 0.3, dy * 0.3, -0.004)), tip], () => 0.0013, V(1, 0, 0), flat('gold'), HEAD, { nu: 5 });
      addPearl(m, tip, r, sw[k]);
    }
    for (const [dx, long] of [[-0.008, 0], [0.014, 1]]) addBeads(m, base.clone().add(V(s * dx, -0.034, 0.018)), [[0.0045, sw.gold], [0.0055, sw.pink], [0.0055, sw.pearl], [0.0055, sw.pinkDeep], ...(long ? [[0.0055, sw.pearl]] : []), [0.0075, sw.pearl, 1.7]], sw.gold);
  }
  addPearl(m, onHead(2.0, 1.44, 0.062), 0.015, sw.pearl);
  addPearl(m, onHead(-2.0, 1.44, 0.062), 0.015, sw.pearl);

  // ---- skirt
  m.onSkirt = 1;
  m.grid(112, 20, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const p = skirt.at(a, lerp(0.925, 0.125, v));
    return { p, uv: [SKIRT[0] + 2 + (Math.abs(a) / Math.PI) * (SKIRT[2] - 4), SKIRT[1] + 3 + v * (SKIRT[3] - 6)], w: skirt.weights(p), shade: (0.84 + 0.16 * smoothstep(softFolds(a), -1, 0.5)) * (0.84 + 0.16 * smoothstep(v, 0.03, 0.2)) };
  });
  m.onSkirt = 2;
  m.grid(56, 3, (u, v) => {
    const p = skirt.at((u - 0.5) * Math.PI * 2, lerp(0.125, 0.5, v), -0.004 - 0.09 * v);
    return { p, uv: sw.underskirt, w: skirt.weights(p), shade: 0.6 };
  }, { flip: true });

  // ---- the vest's long front and back, open at the sides; the corners dip at the hem's middle
  const halfAt = (y) => lerp(0.128, 0.178, smoothstep(0.9 - y, 0, 0.24));
  const vestW = (p) => {
    const w = skirt.weights(p);
    const k = smoothstep(p.y, 0.82, 0.92);
    for (const n of Object.keys(w)) w[n] *= 1 - k;
    w.Spine = k * 0.6;
    w.Pelvis += k * 0.4;
    return w;
  };
  m.onSkirt = 1;
  for (const back of [0, 1]) for (const inside of [0, 1]) m.grid(18, inside ? 6 : 14, (u, v) => {
    const k = u * 2 - 1;
    const low = lerp(0.632, 0.706, Math.pow(Math.abs(k), 2.2));
    const y = lerp(0.915, low, v);
    const x = k * halfAt(y);
    const a = angleAt(x, skirt.half(y) + 0.014);
    const rim = Math.abs(k) > 0.99 || v > 0.99 ? 0.005 : 0;
    const p = skirt.at(back ? Math.PI - a : a, y, 0.0135 + 0.007 * smoothstep(v, 0.2, 1) - rim - inside * 0.004);
    const top = body.at(back ? Math.PI - a : a, y, 0.004); // above the waist it is the body
    p.lerp(top, smoothstep(y, 0.875, 0.912));
    return { p, uv: inside ? sw.lavenderDeep : [PANEL[0] + 2 + clamp((x + 0.18) / 0.36, 0, 1) * (PANEL[2] - 4), PANEL[1] + clamp((TOP - y) / (TOP - LOW), 0.01, 0.99) * PANEL[3]], w: vestW(p), shade: inside ? 0.7 : 0.94 + 0.06 * Math.cos(k * 5) };
  }, { flip: Boolean(back) !== Boolean(inside) });
  m.onSkirt = 0;
  m.grid(48, 14, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.88, 1.146, v);
    const p = body.at(a, y, 0.003);
    return { p, uv: [VEST[0] + 2 + u * (VEST[2] - 4), VEST[1] + clamp(1 - (y - 0.9) / 0.246, 0.01, 0.99) * VEST[3]], w: body.weights(p), shade: 0.9 + 0.1 * smoothstep(v, 0, 0.25) };
  });

  // ---- collars: white inside, plum with gold flowers outside, her left side on top
  const collar = (stops, width, lift, uv) => addCollar(m, body.half, body.at, body.weights, stops, width, lift, uv);
  const neckBack = [[0, 1.15, 1], [0.034, 1.148, 1], [0.05, 1.142, 0]];
  collar([...mirrored(neckBack), [-0.046, 1.112, 0], [-0.024, 1.07, 0], [0.012, 1.022, 0]], 0.0125, 0.005, flat('white'));
  collar([...neckBack, [0.046, 1.112, 0], [0.024, 1.07, 0], [-0.012, 1.022, 0]], 0.0125, 0.0075, flat('white'));
  const flowers = (u, v) => [COLLAR[0] + 4 + v * (COLLAR[2] - 8), COLLAR[1] + 4 + u * (COLLAR[3] - 8)];
  const wide = [[0, 1.134, 1], [0.045, 1.13, 1], [0.066, 1.122, 0]];
  collar([...mirrored(wide), [-0.066, 1.096, 0], [-0.043, 1.05, 0], [-0.008, 0.998, 0]], 0.0165, 0.006, flowers);
  collar([...wide, [0.066, 1.096, 0], [0.043, 1.05, 0], [0.004, 0.994, 0]], 0.0165, 0.0095, flowers);

  // ---- red bow with one long tail, and a jade ornament with a pink tassel
  const { chest } = body;
  m.ellipsoid(chest(-0.014, 0.977, 0.02), [0.018, 0.0165, 0.013], sw.red, SPINE, { nu: 11, nv: 8 });
  const loop = [chest(-0.012, 0.98, 0.024), chest(0.03, 0.994, 0.036), chest(0.07, 0.986, 0.03), chest(0.064, 0.966, 0.021), chest(-0.006, 0.971, 0.017)];
  addBand(m, loop, () => 0.017, flat('red'), SPINE, { side: V(0, 1, 0), thick: 0.0045, shade: (u, t) => (t < 0.5 ? 1 : 0.76) });
  addBand(m, [chest(-0.016, 0.978, 0.02), chest(-0.042, 0.975, 0.03), chest(-0.058, 0.957, 0.022)], (t) => lerp(0.01, 0.015, t), flat('red'), SPINE, { side: V(0, 1, 0), thick: 0.004 });
  m.onSkirt = 1;
  const tailW = (p) => {
    const k = smoothstep(p.y, 0.8, 0.9);
    return { Spine: k, SkirtFront: (1 - k) * smoothstep(p.y, 0.5, 0.7), HemFront: (1 - k) * (1 - smoothstep(p.y, 0.5, 0.7)) };
  };
  const drop = (x, y0, y1, out, n = 7) => Array.from({ length: n }, (_, i) => {
    const y = lerp(y0, y1, i / (n - 1));
    return skirt.front(x * lerp(1, 1.25, i / (n - 1)), y, out);
  });
  addBand(m, [chest(-0.02, 0.972, 0.02), chest(-0.03, 0.925, 0.021), ...drop(-0.04, 0.87, 0.535, 0.03)], (t) => lerp(0.013, 0.025, t), (u, t) => [RIBBON[0] + 6 + t * (RIBBON[2] - 12), RIBBON[1] + 6 + (0.5 - Math.cos(u * Math.PI * 2) * 0.5) * (RIBBON[3] - 12)], tailW, { steps: 24 });
  addBand(m, [chest(-0.006, 0.972, 0.016), chest(-0.012, 0.925, 0.016), ...drop(-0.022, 0.87, 0.71, 0.024, 4)], (t) => lerp(0.011, 0.018, t), (u, t) => [RIBBON[0] + 6 + t * 90, RIBBON[1] + 6 + Math.abs(u - 0.5) * 90], tailW, { steps: 14 });
  const TASSEL = { Tassel: 1 };
  const hang = (y, out = 0.034) => (y > 0.9 ? chest(0.014, y, 0.022) : skirt.front(0.016, y, out));
  m.tube([0.965, 0.93, 0.89, 0.84, 0.78].map((y) => hang(y)), () => 0.0028, V(1, 0, 0), flat('red'), (p) => (p.y > 0.9 ? SPINE : TASSEL), { nu: 6 });
  addKnot(m, hang(0.9, 0.03), 0.017, sw.pinkDeep, sw.red, TASSEL);
  m.ellipsoid(hang(0.848), [0.023, 0.023, 0.0085], (d) => (Math.hypot(d.x, d.y) > 0.72 ? sw.jadeDeep : sw.jade), TASSEL, { nu: 18, nv: 9 });
  addKnot(m, hang(0.804), 0.0135, sw.pinkDeep, sw.gold, TASSEL);
  addTassel(m, hang(0.779), hang(0.665, 0.036), sw.gold, sw.silkPink, TASSEL, 0.0165);
  m.onSkirt = 0;

  // ---- cream sleeves with gold at the shoulder, wide white cuffs
  for (const s of [-1, 1]) {
    addSleeve(m, s, [[0, 0.052], [0.2, 0.068], [0.5, 0.062], [0.8, 0.063], [1, 0.06]], (u, t) => [SLEEVE[0] + 3 + (s > 0 ? u : (1.5 - u) % 1) * (SLEEVE[2] - 6), SLEEVE[1] + 3 + clamp(t, 0, 1) * (SLEEVE[3] - 6)], { to: 0.93 });
    addCuff(m, s, -0.35, 1, 0.0645, flat('white'), sw.cream);
    addHand(m, s, sw.skin);
  }
  addSilkShoes(m, LEG, SHOE, { sock: sw.sock, sole: sw.sole, tip: sw.red, toe: 0.022 });
  return m.build();
}
const spin = (a) => new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a);

export const ROYAL_MAIDEN_OUTFITS = [{ id: 'wisteria-camellia', name: 'Wisteria & Camellia', swatch: 'linear-gradient(180deg,#a896d6 45%,#b52c3d 45%)', skirtTint: null }];
const spec = {
  name: 'RoyalMaiden',
  skeleton: skeletonOf(LEG, { BowL: ['Head', 0.225, 1.36, -0.14], BowR: ['Head', -0.225, 1.36, -0.14], Tassel: ['Spine', 0.015, 0.92, 0.14] }),
  geometry,
  paint,
  look: { skin: COLOURS.skin, blush: '#f29a98' },
  outfits: ROYAL_MAIDEN_OUTFITS,
  storageKey: 'garden_wardrobe_maiden_v1',
  crownSeat: { y: 0.35, scale: 1.02 },
  pose: { // hands laid together before the skirt
    RightUpperArm: [0, 0.72, 0.4],
    RightForearm: [0, 1.2, -0.24],
    RightHand: [0, 0.2, -0.1],
    LeftUpperArm: [0, -0.72, -0.4],
    LeftForearm: [0, -1.2, 0.24],
    LeftHand: [0, -0.2, 0.1]
  },
  own() {
    const bows = [createChain(['BowL'], { stiff: 90, damp: 6 }), createChain(['BowR'], { stiff: 90, damp: 6 })];
    const tassel = createChain(['Tassel'], { stiff: 70, damp: 5 });
    return (b, { dt, walk, speed, turn, drag, air }) => {
      const lean = b.Spine.rotation.x + b.Neck.rotation.x + b.Head.rotation.x;
      const tilt = b.Head.rotation.z;
      bows.forEach((c, i) => c(b, dt, -lean + drag * 0.35 + air * 2, -tilt - turn * 0.05 + (i ? -1 : 1) * 0.04 * drag));
      tassel(b, dt, -b.Spine.rotation.x - Math.abs(walk) * 0.12 * speed + air, walk * 0.14 * speed - turn * 0.03);
    };
  }
};
export const buildRoyalMaidenAvatar = (scene) => createCourtAvatar(scene, spec);
