import { addCollar, addHand, addHead, addKnot, addTassel, paintFace } from '../characterParts.js';
import { ModelBuilder, V, clamp, createPainter, lerp, smoothstep } from '../characterKit.js';
import { HEAD, addBand, addBoots, addCuff, addHairShell, addLock, addPearl, addSleeve, asTexture, bodyOf, coatPleats, createChain, createCourtAvatar, mirrored, skeletonOf, skirtOf, spline, swatchesOf } from './base.js';
import { inkFor, paintCloud, paintDragonRoundel, paintFlowerRoundel, paintFolds, paintHair, paintWaves, weave } from './ornament.js';

/**
 * The crown prince in his crimson dragon robe: gold dragon roundels on breast, back and shoulders, a hem of waves
 * and clouds, a navy belt with jade plaques, black boots, and a topknot in a gold band.
 */
const SIZE = 1024;
const ROBE = [0, 0, 1024, 320]; // once around; the front is in the middle
const BODICE = [0, 320, 640, 256];
const SLEEVE = [640, 320, 192, 256];
const ROUNDEL = [832, 320, 192, 192];
const CROWN = [832, 512, 192, 64];
const FACE = [0, 576, 384, 384];
const HAIR = [384, 576, 256, 256];
const BELT = [640, 576, 256, 64];
const BOOT = [896, 576, 128, 128];
const JADE = [640, 640, 64, 64];

const COLOURS = {
  skin: '#facdb5', skinDeep: '#eba98f', white: '#f7f4ee', red: '#a02a33', redDeep: '#731c25', redPale: '#b8404a', gold: '#d6ab52', goldDeep: '#97702f', goldPale: '#efd08a',
  navy: '#2c3358', navyDeep: '#1d2240', jade: '#6db79a', jadeDeep: '#3f8a70', black: '#2a282d', blackDeep: '#1b1a1e', cuff: '#3a2a2a', sole: '#cfc6ba', piping: '#c9c4bd', hair: '#28221f'
};
const SWATCH = swatchesOf(COLOURS, 384, 848, 20);
const LEG = 0.082;
const COAT_TOP = 0.86;
const COAT_HEM = 0.27;

function paint() {
  const { canvas, g, inRegion, fade } = createPainter(SIZE);
  const cloth = (w, h, a = '#a22b35', b = '#8f222c') => {
    g.fillStyle = fade(0, 0, 0, h, [[0, a], [1, b]]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.045, '60,5,10');
  };
  const gold = (y, h) => inkFor(g, y, h, ['#f0d088', '#d5a94e', '#a97c30']);
  const damask = (w, h, n) => {
    g.globalAlpha = 0.2;
    for (let i = 0; i < n; i++) paintCloud(g, (i * 97 + 20) % w, (i * 61 + 24) % h, 20, '#d98a5a', 0.1);
    g.globalAlpha = 1;
  };
  inRegion(ROBE, (w, h) => {
    cloth(w, h);
    paintFolds(g, w, h, 20, 'rgba(60,4,12,0.24)', 'rgba(230,110,100,0.12)');
    damask(w, h - 100, 18);
    const ink = gold(h - 50, 50);
    paintWaves(g, w, h - 10, 92, ink, '#8f222c');
    g.fillStyle = ink;
    g.fillRect(0, h - 12, w, 3);
    g.fillRect(0, h - 5, w, 2);
    for (const [x, d] of [[w * 0.253, 1], [w * 0.253, -1], [w * 0.747, -1], [w * 0.747, 1], [0, 1], [w, -1]]) g.fillRect(x + d * 6 - 1.5, 0, 3, h - 6);
    g.fillStyle = 'rgba(60,8,14,0.6)'; // where the front closes
    g.fillRect(w / 2 - 58, 0, 2.5, h);
    g.fillStyle = ink;
    g.fillRect(w / 2 - 55, 0, 3, h);
  });
  inRegion(BODICE, (w, h) => {
    cloth(w, h, '#a62d37', '#9b2831');
    damask(w, h, 16);
    const y = (v) => h - ((v - 0.8) / 0.346) * h;
    const ink = gold(y(0.965), 66);
    paintDragonRoundel(g, w / 2, y(0.965), 74, ink, '#8d212b');
    for (const x of [0, w]) paintDragonRoundel(g, x, y(0.985), 74, ink, '#8d212b');
    g.strokeStyle = 'rgba(70,8,16,0.75)'; // seam from the neck to his right side
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(w / 2 - 76, y(1.09));
    g.lineTo(w / 2 - 82, y(0.9));
    g.stroke();
    g.fillStyle = COLOURS.skin;
    g.beginPath();
    g.moveTo(w / 2 - 130, 0);
    for (const [x, at] of [[-104, 1.136], [-56, 1.114], [-20, 1.092], [0, 1.074], [20, 1.092], [56, 1.114], [104, 1.136], [130, 1.2]]) g.lineTo(w / 2 + x, y(at));
    g.fill();
  });
  inRegion(SLEEVE, (w, h) => {
    cloth(w, h, '#a62d37', '#96252f');
    damask(w, h, 9);
    g.fillStyle = gold(h - 14, 10);
    g.fillRect(0, h - 24, w, 4);
    g.fillRect(0, h - 5, w, 3);
  });
  inRegion(ROUNDEL, (w) => {
    g.fillStyle = '#9b2831';
    g.fillRect(0, 0, w, w);
    paintDragonRoundel(g, w / 2, w / 2, w * 0.48, gold(w / 2, w / 2), '#8d212b');
  });
  inRegion(CROWN, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#c0923d'], [0.5, '#a97c30'], [1, '#8a6427']]);
    g.fillRect(0, 0, w, h);
    for (const [o, col] of [[1.5, 'rgba(70,45,12,0.8)'], [0, '#edcb82']]) for (let i = 0; i < 6; i++) paintCloud(g, 16 + i * 32 + o, h / 2 + 3 + o, 14, col, 0.17);
    g.fillStyle = '#edcb82';
    g.fillRect(0, 2, w, 5);
    g.fillRect(0, h - 7, w, 5);
  });
  inRegion(HAIR, (w, h) => paintHair(g, w, h, ['#28221f', '#4a403c', '#1c1817']));
  inRegion(BELT, (w, h) => { // two plaques; the band repeats four times around him
    g.fillStyle = fade(0, 0, 0, h, [[0, '#262c4c'], [0.5, '#363e68'], [1, '#262c4c']]);
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#171b33';
    g.fillRect(0, 13, w, 2);
    g.fillRect(0, h - 15, w, 2);
    const ink = gold(h / 2, h / 2);
    const plaque = (x, half, diamond) => {
      g.fillStyle = ink;
      g.fillRect(x - half, 8, half * 2, h - 16);
      g.fillStyle = '#7a5a26';
      g.fillRect(x - half + 4, 12, half * 2 - 8, h - 24);
      const j = g.createLinearGradient(0, 14, 0, h - 14);
      [[0, '#9ad6bb'], [0.5, '#5fae90'], [1, '#3f8a70']].forEach(([a, c]) => j.addColorStop(a, c));
      g.fillStyle = j;
      if (diamond) {
        g.beginPath();
        g.moveTo(x - half + 5, h / 2);
        g.lineTo(x, 13);
        g.lineTo(x + half - 5, h / 2);
        g.lineTo(x, h - 13);
        g.fill();
      } else g.fillRect(x - half + 7, 15, half * 2 - 14, h - 30);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x - half * 0.5, 18, half, 3);
    };
    plaque(0, 40, false);
    plaque(w, 40, false);
    plaque(w / 2, 30, true);
  });
  inRegion(BOOT, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#3a383e'], [1, '#232227']]);
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(210,205,198,0.85)';
    g.fillRect(0, 0, w, 5);
  });
  inRegion(JADE, (w) => {
    g.fillStyle = '#5da98c';
    g.fillRect(0, 0, w, w);
    paintFlowerRoundel(g, w / 2, w / 2, w * 0.44, '#d8efe0', '#63b093');
  });
  inRegion(FACE, paintFace(g, { skin: COLOURS.skin, lashes: false, brow: [21, 9], lip: '#d98f82', blush: 0.3, iris: ['#1f1b1c', '#524748'], mouth: [1.05, 0.62] }));
  for (const [k, [x, y]] of Object.entries(SWATCH)) {
    g.fillStyle = COLOURS[k];
    g.fillRect(x - 16, y - 16, 32, 32);
  }
  return asTexture(canvas);
}

const coat = skirtOf([[0.2, 0.312], [0.3, 0.297], [0.42, 0.266], [0.56, 0.228], [0.7, 0.189], [0.8, 0.163], [0.86, 0.153], [0.9, 0.15]], { folds: coatPleats, depth: 0.04, squash: [0.86, 0.82], top: 0.9 });
const body = bodyOf([[0.76, 0.18], [0.8, 0.166], [0.84, 0.153], [0.87, 0.15], [0.93, 0.156], [1.0, 0.156], [1.05, 0.149], [1.085, 0.133], [1.112, 0.1], [1.132, 0.064], [1.15, 0.05]], { flat: 0.84, hips: 0.84 });

function geometry(index) {
  const m = new ModelBuilder(index, SIZE);
  const sw = SWATCH;
  const flat = (k) => () => SWATCH[k];
  const SPINE = { Spine: 1 };
  addHead(m, FACE, sw.skin, sw.skinDeep, { long: 0.007 });

  // ---- hair combed up to the topknot; the front falls to both sides from a parting
  addHairShell(m, HAIR, [[0, 0.72], [0.4, 0.64], [0.8, 0.42], [1.15, 0.18], [1.4, 0.02], [1.62, -0.1], [1.85, -0.42], [2.3, -0.68], [3.15, -0.8]], [0, 0.93, -0.36], { thick: 0.032, grooves: 17 });
  const full = { thick: 0.36, sharp: 2.7, start: 0.4, nu: 11, steps: 18 };
  for (const s of [-1, 1]) { // broad locks in two waves from the parting, tips flicked out at the temples
    const from = 0.05 + s * 0.05;
    addLock(m, HAIR, [[from, 1.556, 0.02], [from + s * 0.14, 1.562, 0.05], [s * 0.4, 1.5, 0.058], [s * 0.45, 1.412, 0.034]], 0.036, full);
    addLock(m, HAIR, [[from, 1.562, 0.022], [from + s * 0.36, 1.562, 0.056], [s * 0.74, 1.486, 0.064], [s * 0.84, 1.384, 0.042]], 0.048, full);
    addLock(m, HAIR, [[from + s * 0.12, 1.568, 0.024], [s * 0.76, 1.54, 0.06], [s * 1.1, 1.454, 0.068], [s * 1.28, 1.366, 0.078]], 0.052, full);
    addLock(m, HAIR, [[s * 0.6, 1.55, 0.03], [s * 1.14, 1.484, 0.056], [s * 1.4, 1.41, 0.064], [s * 1.58, 1.358, 0.1]], 0.048, full);
    addLock(m, HAIR, [[s * 1.12, 1.42, 0.034], [s * 1.27, 1.35, 0.034], [s * 1.3, 1.282, 0.024], [s * 1.14, 1.208, 0.016]], 0.03, { thick: 0.36, sharp: 2.6 });
    addLock(m, HAIR, [[s * 2.0, 1.34, 0.022], [s * 2.15, 1.25, 0.022], [s * 2.35, 1.19, 0.014], [s * 2.25, 1.162, 0.018]], 0.032, { thick: 0.4 });
    addLock(m, HAIR, [[s * 2.75, 1.25, 0.02], [s * 2.8, 1.2, 0.014], [s * 2.65, 1.155, 0.016]], 0.034, { thick: 0.4 });
  }
  // topknot in its gold band, tipped back a little
  const root = V(0, 1.585, -0.045);
  const aim = V(0, 0.93, -0.36).normalize();
  const along = (d) => root.clone().addScaledVector(aim, d);
  const knot = along(0.066);
  m.ellipsoid(knot, [0.06, 0.054, 0.058], (d) => [HAIR[0] + 20 + (Math.atan2(d.x, d.z) / Math.PI + 1) * 100, HAIR[1] + 40 + (1 - d.y) * 80], HEAD, { nu: 28, nv: 14, shade: (d) => 0.84 + 0.16 * Math.sin(Math.atan2(d.x, d.z) * 9 + d.y * 3), warp: (p, d) => p.multiplyScalar(1 + 0.045 * Math.sin(Math.atan2(d.x, d.z) * 9 + d.y * 3)) });
  m.tube([along(-0.024), along(-0.02), along(0.024), along(0.027), along(0.02)], (t) => [0.05, 0.057, 0.06, 0.057, 0.045][Math.round(t * 4)], V(1, 0, 0), (u, t) => (t > 0.8 ? sw.goldDeep : [CROWN[0] + 3 + u * (CROWN[2] - 6), CROWN[1] + 2 + (1 - clamp(t / 0.75, 0, 1)) * (CROWN[3] - 4)]), HEAD, { nu: 28 });
  const side = V(0, -aim.z, aim.y).multiplyScalar(-1).normalize(); // forward, across the band
  if (side.z < 0) side.negate();
  const crest = along(0.012).addScaledVector(side, 0.06);
  m.ellipsoid(crest, [0.03, 0.036, 0.007], sw.gold, HEAD, { nu: 16, nv: 9, warp: (p, d) => {
    p.x *= 1 - 0.55 * smoothstep(d.y, 0.1, 1);
  } });
  for (let i = 0; i < 8; i++) m.ellipsoid(crest.clone().add(V(Math.cos(i * 0.785) * 0.0145, Math.sin(i * 0.785) * 0.0145 - 0.004, 0.007)), [0.006, 0.006, 0.003], sw.goldPale, HEAD, { nu: 7, nv: 5 });
  addPearl(m, crest.clone().add(V(0, -0.004, 0.008)), 0.0085, sw.goldDeep);
  // the pin with a cloud head and a short red cord
  const pin = along(0.004);
  m.tube([V(-0.13, pin.y, pin.z), pin, V(0.16, pin.y, pin.z), V(0.18, pin.y, pin.z)], (t) => (t > 0.9 ? 0.0015 : 0.0056), V(0, 1, 0), flat('gold'), HEAD, { nu: 8 });
  for (const [dx, dy, r] of [[-0.016, 0, 0.012], [-0.034, 0.013, 0.014], [-0.036, -0.01, 0.0115], [-0.055, 0.004, 0.012], [-0.064, 0.021, 0.008]]) m.tube(Array.from({ length: 13 }, (_, i) => V(-0.13 + dx + Math.cos((i / 12) * 6.283) * r * 0.62, pin.y + dy + Math.sin((i / 12) * 6.283) * r * 0.62, pin.z)), () => r * 0.42, V(0, 0, 1), flat('gold'), HEAD, { nu: 6, caps: false });
  addPearl(m, V(-0.112, pin.y, pin.z), 0.0095, sw.redPale);
  for (const dx of [-0.004, 0.005]) m.tube([V(-0.112 + dx, pin.y, pin.z + 0.006), V(-0.114 + dx * 2, pin.y - 0.05, pin.z + 0.008)], (t) => lerp(0.0026, 0.0042, t), V(1, 0, 0), flat('redPale'), HEAD, { nu: 6 });

  // ---- robe: a front and two halves of the back, slit at the sides; dark lining
  m.onSkirt = 1;
  const slit = (y) => 1.56 - 0.1 * smoothstep(0.66 - y, 0, 0.38);
  const panel = (from, to, out, nu) => {
    for (const inside of [false, true]) m.grid(nu, inside ? 5 : 15, (u, v) => {
      const y = lerp(COAT_TOP, COAT_HEM, v);
      const a = lerp(from(y), to(y), u);
      const rim = Math.min(u, 1 - u) * nu < 0.5 || v > 0.995;
      const p = coat.at(a, y, out + 0.007 * smoothstep(v, 0.1, 0.5) - (rim ? 0.003 : 0) - (inside ? 0.005 : 0));
      return { p, uv: inside ? sw.redDeep : [ROBE[0] + clamp(a / (Math.PI * 2) + 0.5, 0.002, 0.998) * ROBE[2], ROBE[1] + 2 + v * (ROBE[3] - 5)], w: coat.weights(p), shade: inside ? 0.65 : (0.82 + 0.18 * smoothstep(coatPleats(a), -0.9, 0.5)) * (0.85 + 0.15 * smoothstep(v, 0.02, 0.14)) };
    }, { flip: inside !== (from(0.5) > to(0.5)) });
  };
  panel((y) => -slit(y), slit, 0.004, 40);
  panel((y) => Math.PI - 0.07 * smoothstep(0.6 - y, 0, 0.3), () => 1.58, 0.0, 20);
  panel((y) => -Math.PI + 0.07 * smoothstep(0.6 - y, 0, 0.3), () => -1.58, 0.0, 20);
  m.onSkirt = 1.25; // black trousers' skirt below, seen through the slits
  m.grid(48, 8, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.84, 0.31, v);
    const p = coat.at(a, y, -0.02 - 0.02 * v);
    return { p, uv: sw.black, w: coat.weights(p), shade: 0.9 };
  });
  m.onSkirt = 2;
  m.grid(48, 2, (u, v) => {
    const p = coat.at((u - 0.5) * Math.PI * 2, lerp(0.31, 0.52, v), -0.042 - 0.05 * v);
    return { p, uv: sw.blackDeep, w: coat.weights(p), shade: 0.6 };
  }, { flip: true });
  m.onSkirt = 0;

  // ---- upper body with a round neck over a white collar
  m.grid(48, 15, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.8, 1.146, v);
    const p = body.at(a, y, 0.004);
    return { p, uv: [BODICE[0] + 2 + u * (BODICE[2] - 4), BODICE[1] + BODICE[3] - 3 - v * (BODICE[3] - 6)], w: body.weights(p), shade: 0.93 + 0.07 * Math.sin(a * 12) * (1 - smoothstep(v, 0.15, 0.4)) };
  });
  const collar = (stops, width, lift, uv) => addCollar(m, body.half, body.at, body.weights, stops, width, lift, uv);
  const neckBack = [[0, 1.156, 1], [0.034, 1.154, 1], [0.052, 1.146, 0]];
  collar([...mirrored(neckBack), [-0.048, 1.12, 0], [-0.026, 1.094, 0], [0.008, 1.064, 0]], 0.0155, 0.004, flat('white'));
  collar([...neckBack, [0.048, 1.12, 0], [0.026, 1.094, 0], [-0.008, 1.064, 0]], 0.0155, 0.0065, flat('white'));
  const round = Array.from({ length: 41 }, (_, i) => { // the round neckline
    const a = (i / 40) * Math.PI * 2;
    return body.at(a, 1.116 - Math.cos(a) * (Math.cos(a) > 0 ? 0.058 : 0.016), 0.006);
  });
  m.tube(round, () => [0.0115, 0.004], (t) => V(Math.sin(t * Math.PI * 2) * -0.5, 0.86, Math.cos(t * Math.PI * 2) * -0.5), flat('red'), body.weights, { nu: 8, caps: false });
  m.tube(round.map((p) => p.clone().add(V(p.x * 0.05, -0.0125, p.z * 0.05))), () => 0.0022, V(0, 1, 0), flat('redDeep'), body.weights, { nu: 5, caps: false });

  // red bow at his right side
  const { chest } = body;
  m.ellipsoid(chest(-0.088, 0.925, 0.018), [0.0145, 0.0145, 0.011], sw.redDeep, SPINE, { nu: 10, nv: 7 });
  addBand(m, [chest(-0.086, 0.927, 0.02), chest(-0.052, 0.94, 0.031), chest(-0.022, 0.934, 0.026), chest(-0.03, 0.918, 0.019), chest(-0.08, 0.921, 0.015)], () => 0.0135, flat('red'), SPINE, { side: V(0, 1, 0), thick: 0.004, shade: (u, t) => (t < 0.5 ? 1 : 0.78) });
  addBand(m, [chest(-0.09, 0.925, 0.018), chest(-0.112, 0.932, 0.023), chest(-0.126, 0.914, 0.015)], (t) => lerp(0.008, 0.0125, t), flat('red'), SPINE, { side: V(0, 1, 0), thick: 0.004 });

  // ---- belt: navy with jade plaques in gold frames
  m.grid(72, 5, (u, v, i, j) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.782, 0.876, v);
    const p = body.at(a, y, j === 0 || j === 5 ? 0.012 : 0.0235);
    return { p, uv: [BELT[0] + 2 + ((u * 6) % 1) * (BELT[2] - 4), BELT[1] + 3 + (1 - v) * (BELT[3] - 6)], w: body.weights(p) };
  });

  // ---- hangings: a jade tablet on his left, a string of beads on his right, both with red tassels
  m.onSkirt = 1;
  const at = (x) => (y, out = 0.024) => coat.front(x, y, out);
  const [left, right] = [at(0.098), at(-0.108)];
  const [TL, TR] = [{ TasselL: 1 }, { TasselR: 1 }];
  m.tube(spline([left(0.85, 0.024), left(0.8, 0.024), left(0.745)]).getPoints(6), () => 0.0032, V(1, 0, 0), flat('redPale'), TL, { nu: 6 });
  addKnot(m, left(0.752, 0.028), 0.0185, sw.redPale, sw.red, TL);
  const tablet = left(0.676, 0.03);
  m.ellipsoid(tablet, [0.036, 0.038, 0.0085], (d) => [JADE[0] + 32 + d.x * 29, JADE[1] + 32 - d.y * 29], TL, { nu: 28, nv: 9, warp: (p, d) => p.multiplyScalar(1 + 0.07 * Math.cos(Math.atan2(d.y, d.x) * 6) * Math.hypot(d.x, d.y)) });
  addPearl(m, left(0.622, 0.03), 0.0095, sw.gold, TL);
  addTassel(m, left(0.604, 0.031), left(0.45, 0.032), sw.gold, sw.redPale, TL, 0.018);
  m.tube(spline([right(0.85, 0.024), right(0.8, 0.024), right(0.7)]).getPoints(6), () => 0.0028, V(1, 0, 0), flat('redPale'), TR, { nu: 6 });
  for (const [y, r, k] of [[0.762, 0.0085, 'gold'], [0.742, 0.0125, 'jade'], [0.721, 0.0085, 'gold'], [0.7, 0.0135, 'jadeDeep'], [0.678, 0.0085, 'gold']]) addPearl(m, right(y, 0.028), r, sw[k], TR);
  addTassel(m, right(0.662, 0.028), right(0.52, 0.03), sw.gold, sw.redPale, TR, 0.0155);
  addBand(m, [right(0.8, 0.018), right(0.72, 0.017), at(-0.122)(0.6, 0.017), at(-0.13)(0.47, 0.018)], (t) => lerp(0.009, 0.0165, t), flat('redPale'), (p) => {
    const k = smoothstep(p.y, 0.48, 0.64);
    return { SkirtFront: k, HemFront: 1 - k };
  }, { steps: 14 });
  m.onSkirt = 0;

  // ---- arms: red sleeves with dark cuffs out of short outer sleeves with a dragon on each shoulder
  for (const s of [-1, 1]) {
    addSleeve(m, s, [[0, 0.045], [0.3, 0.06], [0.6, 0.057], [1, 0.05]], (u, t) => [SLEEVE[0] + 3 + u * (SLEEVE[2] - 6), SLEEVE[1] + 40 + clamp(t, 0, 1) * 160], { to: 0.9, wrinkle: 0.1 });
    addCuff(m, s, 0.02, 1, 0.0535, flat('cuff'), sw.white);
    addSleeve(m, s, [[0, 0.055], [0.12, 0.074], [0.28, 0.084], [0.42, 0.092]], (u, t) => (t > 0.999 ? sw.redDeep : [SLEEVE[0] + 3 + u * (SLEEVE[2] - 6), SLEEVE[1] + 100 + t * 153]), { to: 0.4, nu: 28, steps: 14 });
    // the roundel lies on the outer sleeve like an embroidered patch
    const out = V(s * 0.62, 0.78, 0).normalize();
    const down = V(s * 0.78, -0.62, 0).normalize();
    m.grid(14, 14, (u, v) => {
      const [i, j] = [u * 2 - 1, v * 2 - 1];
      const [x, y] = [i * Math.sqrt(1 - (j * j) / 2), j * Math.sqrt(1 - (i * i) / 2)]; // square to disc
      const along2 = 0.046 + y * 0.066;
      const a = x * 0.88;
      const r = lerp(0.066, 0.094, smoothstep(along2, -0.04, 0.12)) - 0.004 * smoothstep(Math.hypot(x, y), 0.93, 1);
      const p = V(s * 0.108, 1.047, 0).addScaledVector(down, along2).addScaledVector(out, Math.cos(a) * r).add(V(0, 0, Math.sin(a) * r));
      return { p, uv: [ROUNDEL[0] + 96 + x * 92, ROUNDEL[1] + 96 + y * 92], w: { Spine: 0.4 * (1 - v), [`${s > 0 ? 'Left' : 'Right'}UpperArm`]: 0.6 + 0.4 * v } };
    }, { flip: s < 0 });
    addHand(m, s, sw.skin);
  }
  addBoots(m, LEG, BOOT, { trousers: sw.black, sole: sw.sole, piping: sw.piping });
  return m.build();
}

export const CROWN_PRINCE_OUTFITS = [{ id: 'crimson-dragon', name: 'Crimson Dragon Robe', swatch: 'linear-gradient(180deg,#a02a33 45%,#2c3358 45% 57%,#a02a33 57% 88%,#d6ab52 88%)', robeTint: null }];
const spec = {
  name: 'CrownPrince',
  coat: true,
  skeleton: skeletonOf(LEG, { TasselL: ['SkirtFront', 0.098, 0.83, 0.13], TasselR: ['SkirtFront', -0.108, 0.83, 0.13] }),
  geometry,
  paint,
  look: { skin: COLOURS.skin, blush: '#ec9a90' },
  outfits: CROWN_PRINCE_OUTFITS,
  storageKey: 'garden_wardrobe_gonryong_v1',
  armRelaxZ: 0.36,
  crownSeat: { y: 0.33, scale: 1.12 },
  pose: { // hands laid together before the belt
    RightUpperArm: [0, 0.62, 0.36],
    RightForearm: [0, 1.22, -0.2],
    RightHand: [0, 0.2, -0.1],
    LeftUpperArm: [0, -0.62, -0.36],
    LeftForearm: [0, -1.22, 0.2],
    LeftHand: [0, -0.2, 0.1]
  },
  own() {
    const tassels = [createChain(['TasselL'], { stiff: 70, damp: 5 }), createChain(['TasselR'], { stiff: 82, damp: 5 })];
    return (b, { dt, walk, speed, turn, air }) => tassels.forEach((c) => c(b, dt, -Math.abs(walk) * 0.12 * speed + air, walk * 0.15 * speed - turn * 0.03));
  }
};
export const buildCrownPrinceAvatar = (scene) => createCourtAvatar(scene, spec);
