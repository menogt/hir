import { addCollar, addHand, addHead, addTassel, onHead, paintFace } from '../characterParts.js';
import { ModelBuilder, V, clamp, createPainter, curve, lerp, smoothstep } from '../characterKit.js';
import { HEAD, addBand, addBoots, addHairShell, addLock, addPearl, addSleeve, armSide, asTexture, bodyOf, coatPleats, createChain, createCourtAvatar, mirrored, skeletonOf, skirtOf, spline, swatchesOf } from './base.js';
import { inkFor, paintCloud, paintFolds, paintFret, paintHair, paintLongevity, paintSilkFlower, weave } from './ornament.js';

/**
 * The hwarang guard: an emerald robe with gold frets over cream linen, bronze shoulder plates, leather bracers and
 * laced boots, an ochre sash, a crimson headband with longevity signs and a long swinging ponytail.
 */
const SIZE = 1024;
const ROBE = [0, 0, 1024, 320]; // once around; the front is in the middle
const BODICE = [0, 320, 640, 256];
const SLEEVE = [640, 320, 192, 128];
const LINEN = [832, 320, 192, 128];
const BAND = [640, 448, 384, 64];
const PLATE = [640, 512, 192, 128];
const LEATHER = [832, 512, 192, 128];
const FACE = [0, 576, 384, 384];
const HAIR = [384, 640, 256, 256];
const BOOT = [640, 640, 128, 128];
const TRIM = [768, 640, 256, 64];
const SASH = [768, 704, 256, 64];

const COLOURS = {
  skin: '#facdb3', skinDeep: '#eba98e', white: '#f5f0e6', cream: '#efe5d0', creamDeep: '#d5c6a8', green: '#265a4a', greenDeep: '#183f34', gold: '#d3ab58', goldDeep: '#9a7434',
  bronze: '#94714a', bronzeDeep: '#5f4730', bronzePale: '#c6a272', leather: '#5b3d30', leatherDeep: '#3c281f', lace: '#80604a', ochre: '#c08a35', ochreDeep: '#966726',
  red: '#8f2b33', redDeep: '#78222b', black: '#2c2a2e', sole: '#3a2a22', celadon: '#8fc0a6', celadonDeep: '#5d9679', teal: '#4d9484', hair: '#2b2325'
};
const SWATCH = swatchesOf(COLOURS, 384, 896, 20);
const LEG = 0.082;
const COAT_TOP = 0.86;
const COAT_HEM = 0.3;

function paint() {
  const { canvas, g, inRegion, fade } = createPainter(SIZE);
  const cloth = (w, h, a = '#286152', b = '#1e4e40') => {
    g.fillStyle = fade(0, 0, 0, h, [[0, a], [1, b]]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.05, '5,40,30');
  };
  const gold = (y, h) => inkFor(g, y, h, ['#ecce86', '#cfa552', '#a87c34']);
  inRegion(ROBE, (w, h) => {
    cloth(w, h);
    paintFolds(g, w, h, 20, 'rgba(8,40,32,0.26)', 'rgba(120,190,160,0.12)');
    const ink = gold(h - 30, 40);
    g.strokeStyle = ink;
    const px = w / 2 - 52; // where the front opens, on his right
    // the edges: front opening, side slits, back slit; each with a double line and a fret in the corner
    g.lineWidth = 3;
    const edge = (x, d) => {
      g.beginPath();
      g.moveTo(x + d * 7, 0);
      g.lineTo(x + d * 7, h - 14);
      g.stroke();
      paintFret(g, x + d * 14, h - 20, 34, d, -1, ink, 3);
    };
    g.fillStyle = ink;
    g.fillRect(0, h - 14, w, 3.5);
    for (const [x, d] of [[w * 0.255, 1], [w * 0.255, -1], [w * 0.745, -1], [w * 0.745, 1], [0, 1], [w, -1]]) edge(x, d);
    g.fillStyle = '#1f5143';
    g.fillRect(px, 0, 30, h - 14);
    for (let y = 14; y < h - 20; y += 26) paintCloud(g, px + 15, y, 9, ink, 0.16);
    g.fillStyle = ink;
    g.fillRect(px + 29, 0, 3, h - 12);
    g.fillRect(px - 1, 0, 3, h - 12);
    paintFret(g, px + 38, h - 20, 34, 1, -1, ink, 3);
  });
  inRegion(BODICE, (w, h) => {
    cloth(w, h, '#29634f', '#215445');
    const y = (v) => h - ((v - 0.8) / 0.346) * h;
    g.strokeStyle = 'rgba(10,45,36,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(1, 0);
    g.lineTo(1, h);
    g.stroke();
    g.fillStyle = COLOURS.skin;
    g.beginPath();
    g.moveTo(w / 2 - 130, 0);
    for (const [x, at] of [[-104, 1.136], [-56, 1.112], [-20, 1.082], [-3, 1.05], [3, 1.05], [20, 1.082], [56, 1.112], [104, 1.136], [130, 1.2]]) g.lineTo(w / 2 + x, y(at));
    g.fill();
  });
  inRegion(SLEEVE, (w, h) => {
    cloth(w, h, '#29634f', '#205242');
    g.fillStyle = gold(h - 14, 10);
    g.fillRect(0, h - 22, w, 4);
    g.fillRect(0, h - 5, w, 3);
  });
  inRegion(LINEN, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#f3ead8'], [1, '#e6dac0']]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.05);
    g.globalAlpha = 0.18;
    for (let i = 0; i < 8; i++) paintSilkFlower(g, (i * 61) % w, (i * 47) % h, 14, '#b99a62', '#efe5d0');
    g.globalAlpha = 1;
  });
  inRegion(BAND, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#7f242a'], [0.5, '#99323a'], [1, '#7f242a']]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.05);
    const ink = gold(h / 2, h / 2);
    for (let i = 0; i <= 4; i++) paintLongevity(g, i * 96, h / 2, 21, ink);
    for (let i = 0; i < 4; i++) for (const d of [-1, 1]) paintCloud(g, i * 96 + 48, h / 2 + d * 14, 13, ink, 0.15);
    g.fillStyle = ink;
    g.fillRect(0, 3, w, 2.5);
    g.fillRect(0, h - 5.5, w, 2.5);
  });
  inRegion(PLATE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#a78458'], [0.5, '#8a6843'], [1, '#6f5236']]);
    g.fillRect(0, 0, w, h);
    const scroll = (off, col, width) => {
      g.save();
      g.translate(off, off);
      for (const [x, y, s] of [[96, 74, 40], [46, 60, 26], [146, 60, 26], [70, 26, 20], [122, 26, 20], [22, 96, 18], [170, 96, 18]]) paintCloud(g, x, y, s, col, width);
      g.restore();
    };
    scroll(2, 'rgba(50,32,18,0.7)', 0.2);
    scroll(0, '#caa873', 0.14);
    g.strokeStyle = '#c9a670';
    g.lineWidth = 7;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.strokeStyle = 'rgba(45,28,16,0.8)';
    g.lineWidth = 2;
    g.strokeRect(10, 10, w - 20, h - 20);
  });
  inRegion(LEATHER, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#6b4938'], [1, '#4d3327']]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(${i % 2 ? '160,120,95' : '30,16,10'},${0.05 + Math.random() * 0.1})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 2);
    }
    for (const y of [34, 66, 98]) { // straps
      g.fillStyle = 'rgba(32,18,12,0.75)';
      g.fillRect(0, y - 9, w, 18);
      g.fillStyle = '#6f4c39';
      g.fillRect(0, y - 6.5, w, 12);
      for (const x of [24, 72, 120, 168]) {
        g.fillStyle = '#c8a26a';
        g.beginPath();
        g.arc(x, y, 4, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = '#8b6550';
    g.fillRect(0, 2, w, 5);
    g.fillRect(0, h - 7, w, 5);
  });
  inRegion(HAIR, (w, h) => paintHair(g, w, h, ['#2b2325', '#4c4042', '#1f191b']));
  inRegion(BOOT, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#66473a'], [1, '#48312a']]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(${i % 2 ? '165,125,100' : '30,16,10'},${0.05 + Math.random() * 0.09})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 2);
    }
  });
  inRegion(TRIM, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#e3cd97'], [0.5, '#efdcae'], [1, '#d9c08a']]);
    g.fillRect(0, 0, w, h);
    const ink = gold(h / 2, h / 2);
    for (let i = 0; i <= 8; i++) paintSilkFlower(g, i * 32, h / 2 + (i % 2 ? 12 : -12), 12, ink, '#e9d5a4');
    g.fillStyle = '#b98f45';
    g.fillRect(0, 2, w, 3);
    g.fillRect(0, h - 5, w, 3);
  });
  inRegion(SASH, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#a87529'], [0.3, '#cc9640'], [0.55, '#b9822f'], [0.8, '#d09b45'], [1, '#a37027']]);
    g.fillRect(0, 0, w, h);
    weave(g, w, h, 0.05);
    const ink = gold(h / 2, h / 2);
    for (const x of [196, 226]) paintSilkFlower(g, x, h / 2, 14, ink, '#b9822f');
  });
  inRegion(FACE, paintFace(g, { skin: COLOURS.skin, lashes: false, brow: [22, 5], lip: '#dd9384', blush: 0.42, iris: ['#211a1b', '#5a4844'], mouth: [1.05, 0.8] }));
  for (const [k, [x, y]] of Object.entries(SWATCH)) {
    g.fillStyle = COLOURS[k];
    g.fillRect(x - 16, y - 16, 32, 32);
  }
  return asTexture(canvas);
}

const coat = skirtOf([[0.2, 0.31], [0.3, 0.297], [0.42, 0.267], [0.56, 0.229], [0.7, 0.189], [0.8, 0.163], [0.86, 0.153], [0.9, 0.15]], { folds: coatPleats, depth: 0.04, squash: [0.86, 0.82], top: 0.9 });
const body = bodyOf([[0.76, 0.18], [0.8, 0.166], [0.84, 0.153], [0.87, 0.15], [0.93, 0.155], [1.0, 0.155], [1.05, 0.148], [1.085, 0.132], [1.112, 0.1], [1.132, 0.064], [1.15, 0.05]], { flat: 0.84, hips: 0.84 });
const tailW = (p) => {
  const d = Math.hypot(p.x, p.z + 0.06) * 0.5 + (1.7 - p.y); // distance along the ponytail, roughly
  const a = 1 - smoothstep(d, 0.05, 0.16);
  const b = 1 - smoothstep(d, 0.3, 0.42);
  const c = 1 - smoothstep(d, 0.5, 0.62);
  return { Head: a, Tail1: b * (1 - a), Tail2: c * (1 - b), Tail3: 1 - c };
};

function geometry(index) {
  const m = new ModelBuilder(index, SIZE);
  const sw = SWATCH;
  const flat = (k) => () => SWATCH[k];
  const SPINE = { Spine: 1 };
  addHead(m, FACE, sw.skin, sw.skinDeep);

  // ---- hair drawn up to a high tie, jagged locks over the headband, short at the nape
  addHairShell(m, HAIR, [[0, 0.66], [0.5, 0.56], [0.9, 0.38], [1.2, 0.16], [1.4, 0.02], [1.62, -0.1], [1.85, -0.42], [2.3, -0.66], [3.15, -0.74]], [0, 0.86, -0.5], { thick: 0.03, grooves: 19 });
  // a few broad locks from a parting left of the middle, over the headband, tips flicked out
  const full = { thick: 0.36, sharp: 2.7, start: 0.4, nu: 11, steps: 18 };
  for (const [w, ...points] of [
    [0.032, [0.1, 1.558, 0.024], [0.03, 1.556, 0.058], [-0.12, 1.5, 0.07], [-0.2, 1.418, 0.054]],
    [0.044, [0.08, 1.562, 0.024], [-0.32, 1.556, 0.062], [-0.56, 1.488, 0.076], [-0.62, 1.39, 0.054]],
    [0.05, [0.02, 1.568, 0.024], [-0.62, 1.545, 0.064], [-0.96, 1.466, 0.078], [-1.12, 1.37, 0.07]],
    [0.036, [0.14, 1.558, 0.024], [0.3, 1.552, 0.06], [0.46, 1.496, 0.072], [0.5, 1.408, 0.054]],
    [0.048, [0.16, 1.564, 0.024], [0.6, 1.55, 0.064], [0.88, 1.472, 0.077], [0.98, 1.374, 0.062]]
  ]) addLock(m, HAIR, points, w, full);
  for (const s of [-1, 1]) {
    addLock(m, HAIR, [[s * 0.62, 1.548, 0.045], [s * 1.12, 1.488, 0.068], [s * 1.38, 1.412, 0.074], [s * 1.55, 1.362, 0.104]], 0.046, full);
    addLock(m, HAIR, [[s * 1.12, 1.42, 0.034], [s * 1.27, 1.35, 0.034], [s * 1.3, 1.282, 0.024], [s * 1.14, 1.212, 0.016]], 0.03, { thick: 0.36, sharp: 2.6 });
    addLock(m, HAIR, [[s * 2.0, 1.34, 0.022], [s * 2.15, 1.26, 0.022], [s * 2.3, 1.2, 0.014], [s * 2.2, 1.17, 0.02]], 0.032, { thick: 0.4 });
    addLock(m, HAIR, [[s * 2.7, 1.26, 0.02], [s * 2.75, 1.21, 0.016], [s * 2.6, 1.165, 0.018]], 0.034, { thick: 0.4 });
  }
  addLock(m, HAIR, [V(0.02, 1.56, 0.07), V(0.03, 1.6, 0.1), V(0.03, 1.602, 0.135), V(0.02, 1.58, 0.155)], 0.011, { thick: 0.5, side: V(1, 0, 0) }); // a cheeky strand

  // ---- ponytail: up out of the tie, over and down
  const root = V(0, 1.59, -0.082);
  const aim = V(0, 0.8, -0.6).normalize();
  const flow = [[-0.03, 0.022], [0.05, -0.038], [0.125, -0.115], [0.095, -0.215], [-0.05, -0.27], [-0.22, -0.285], [-0.4, -0.315], [-0.57, -0.37]];
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    const ringed = i < 9 ? 1 : 0.35;
    const [ox, oy] = [Math.cos(a) * ringed, Math.sin(a) * ringed];
    const len = 0.86 + 0.14 * Math.sin(i * 2.7);
    const pts = flow.map(([y, z], j) => {
      const t = j / (flow.length - 1);
      const spread = lerp(0.024, 0.062, smoothstep(t, 0.08, 0.4)) * (1 - 0.25 * smoothstep(t, 0.7, 1));
      const wave = 0.02 * smoothstep(t, 0.45, 0.8) * Math.sin(t * 9 + i * 1.7);
      return V(ox * spread + wave, root.y + y * (y < 0 ? len : 1) + oy * spread * 0.8 * (1 - smoothstep(t, 0.3, 0.6)), root.z + z - oy * spread * smoothstep(t, 0.2, 0.6) * 0.9 + (j === flow.length - 1 ? -0.03 * Math.sin(i * 1.3) : 0));
    });
    addLock(m, HAIR, pts, 0.034, { thick: 0.6, sharp: 3, start: 0.5, steps: 28, weights: tailW, side: () => V(Math.sin(a) * 0.4 + 1, 0, Math.cos(a) * 0.3), lit: 0.25 + 0.6 * ((i * 0.41) % 1) });
  }
  // crimson tie with a gold flower, and the long pin with a cloud head
  const along = (d, x = 0) => root.clone().addScaledVector(aim, d).add(V(x, 0, 0));
  m.tube([along(-0.034), along(-0.03), along(0.018), along(0.022)], (t) => [0.05, 0.056, 0.05, 0.044][Math.round(t * 3)], V(1, 0, 0), (u, t) => [BAND[0] + 4 + ((u * 2) % 1) * 180, BAND[1] + 4 + t * (BAND[3] - 8)], HEAD, { nu: 24 });
  const front = along(-0.004).add(V(0, 0.6, 0.8).multiplyScalar(0.055));
  for (let i = 0; i < 6; i++) m.ellipsoid(front.clone().add(V(Math.cos((i / 6) * 6.283) * 0.012, Math.sin((i / 6) * 6.283) * 0.01, -Math.sin((i / 6) * 6.283) * 0.006)), [0.008, 0.007, 0.006], sw.gold, HEAD, { nu: 7, nv: 5 });
  addPearl(m, front, 0.008, sw.goldDeep);
  const pinY = root.y + 0.004;
  m.tube([V(-0.13, pinY, -0.075), V(0, pinY, -0.075), V(0.16, pinY, -0.075), V(0.178, pinY, -0.075)], (t) => (t > 0.9 ? 0.0015 : 0.0055), V(0, 1, 0), flat('gold'), HEAD, { nu: 8 });
  for (const [dx, dy, r] of [[-0.018, 0, 0.012], [-0.036, 0.013, 0.014], [-0.036, -0.012, 0.0115], [-0.056, 0.003, 0.012], [-0.064, 0.02, 0.008]]) {
    m.tube(Array.from({ length: 13 }, (_, i) => V(-0.13 + dx + Math.cos((i / 12) * 6.283) * r * 0.62, pinY + dy + Math.sin((i / 12) * 6.283) * r * 0.62, -0.075)), () => r * 0.42, V(0, 0, 1), flat('gold'), HEAD, { nu: 6, caps: false });
  }

  // ---- headband, knotted behind with two tails
  const low = curve([[0, 1.424], [0.6, 1.42], [1.1, 1.404], [1.6, 1.376], [2.3, 1.334], [3.15, 1.312]]);
  const high = curve([[0, 1.507], [0.6, 1.503], [1.1, 1.488], [1.6, 1.462], [2.3, 1.418], [3.15, 1.39]]);
  m.grid(72, 5, (u, v, i, j) => {
    const a = (u - 0.5) * Math.PI * 2;
    const p = onHead(a, lerp(low(Math.abs(a)), high(Math.abs(a)), v), j === 0 || j === 5 ? 0.03 : 0.0445);
    return { p, uv: [BAND[0] + 2 + ((u * 1.5 + 0.25) % 1) * (BAND[2] - 4), BAND[1] + 3 + (1 - v) * (BAND[3] - 6)], w: HEAD, shade: 1 };
  });
  const tie = onHead(Math.PI, 1.35, 0.05);
  m.ellipsoid(tie, [0.026, 0.028, 0.02], sw.red, HEAD, { nu: 14, nv: 9, shade: (d) => 0.86 + 0.14 * Math.sin(Math.atan2(d.y, d.x) * 5) });
  for (const [s, end] of [[-1, 1.09], [1, 1.12]]) {
    const w = (p) => {
      const k = smoothstep(p.y, 1.24, 1.34);
      return { Head: k, [s > 0 ? 'BandL' : 'BandR']: 1 - k };
    };
    addBand(m, [tie.clone(), tie.clone().add(V(s * 0.022, -0.045, -0.014)), V(s * 0.058, 1.21, -0.215), V(s * 0.088, end, -0.225)], (t) => lerp(0.017, 0.04, t), (u, t) => [BAND[0] + 4 + t * 118, BAND[1] + 6 + (0.5 - Math.cos(u * Math.PI * 2) * 0.5) * (BAND[3] - 12)], w, { thick: 0.0045 });
  }

  // ---- linen under-robe, then the emerald robe: a front and two halves of the back, slit at the sides
  m.onSkirt = 1.25;
  m.grid(72, 10, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.84, 0.258, v);
    const p = coat.at(a, y, -0.012 - 0.003 * smoothstep(v, 0.7, 1));
    return { p, uv: [LINEN[0] + 3 + ((u * 3) % 1) * (LINEN[2] - 6), LINEN[1] + 3 + v * (LINEN[3] - 6)], w: coat.weights(p), shade: 0.84 + 0.16 * smoothstep(coatPleats(a), -0.9, 0.5) };
  });
  m.onSkirt = 2;
  m.grid(48, 2, (u, v) => {
    const p = coat.at((u - 0.5) * Math.PI * 2, lerp(0.26, 0.5, v), -0.02 - 0.07 * v);
    return { p, uv: sw.creamDeep, w: coat.weights(p), shade: 0.6 };
  }, { flip: true });
  m.onSkirt = 1;
  // `from`/`to` are the edges at height y; the front opens in a narrow wedge on his right
  const wedge = (y) => 0.3 * smoothstep(0.62 - y, 0, 0.34);
  const slit = 1.55;
  const panel = (from, to, out, nu) => {
    for (const inside of [false, true]) m.grid(nu, inside ? 5 : 14, (u, v) => {
      const y = lerp(COAT_TOP, COAT_HEM, v);
      const a = lerp(from(y), to(y), u);
      const rim = Math.min(u, 1 - u) * nu < 0.5 || v > 0.995;
      const p = coat.at(a, y, out + 0.007 * smoothstep(v, 0.1, 0.5) - (rim ? 0.003 : 0) - (inside ? 0.005 : 0));
      return { p, uv: inside ? sw.greenDeep : [ROBE[0] + clamp(a / (Math.PI * 2) + 0.5, 0.002, 0.998) * ROBE[2], ROBE[1] + 2 + v * (ROBE[3] - 5)], w: coat.weights(p), shade: inside ? 0.7 : (0.82 + 0.18 * smoothstep(coatPleats(a), -0.9, 0.5)) * (0.85 + 0.15 * smoothstep(v, 0.02, 0.14)) };
    }, { flip: inside !== (from(0.5) > to(0.5)) });
  };
  const open = -0.32; // the edge of the upper front, as painted
  panel((y) => open + 0.12 * wedge(y), () => slit, 0.004, 28);
  panel((y) => open - wedge(y), () => -slit, 0.0, 18);
  panel((y) => Math.PI - 0.16 * smoothstep(0.62 - y, 0, 0.3), () => slit + 0.03, 0.002, 20);
  panel((y) => -Math.PI + 0.16 * smoothstep(0.62 - y, 0, 0.3), () => -slit - 0.03, 0.002, 20);
  m.onSkirt = 0;

  // ---- upper body and collars: linen and white inside, gold brocade outside, his left side on top
  m.grid(48, 15, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.8, 1.146, v);
    const p = body.at(a, y, 0.004);
    return { p, uv: [BODICE[0] + 2 + u * (BODICE[2] - 4), BODICE[1] + BODICE[3] - 3 - v * (BODICE[3] - 6)], w: body.weights(p), shade: 0.92 + 0.08 * Math.sin(a * 12) * (1 - smoothstep(v, 0.15, 0.45)) };
  });
  const collar = (stops, width, lift, uv) => addCollar(m, body.half, body.at, body.weights, stops, width, lift, uv);
  const neckBack = [[0, 1.156, 1], [0.034, 1.154, 1], [0.052, 1.146, 0]];
  collar([...mirrored(neckBack), [-0.046, 1.118, 0], [-0.024, 1.084, 0], [0.012, 1.044, 0]], 0.0135, 0.004, flat('white'));
  collar([...neckBack, [0.046, 1.118, 0], [0.024, 1.084, 0], [-0.012, 1.044, 0]], 0.0135, 0.0065, flat('white'));
  const trim = (u, v) => [TRIM[0] + 4 + v * (TRIM[2] - 8), TRIM[1] + 2 + u * (TRIM[3] - 4)];
  const wide = [[0, 1.134, 1], [0.045, 1.13, 1], [0.074, 1.122, 0]];
  collar([...mirrored(wide), [-0.073, 1.096, 0], [-0.05, 1.05, 0], [-0.01, 1.0, 0]], 0.02, 0.005, trim);
  collar([...wide, [0.073, 1.096, 0], [0.05, 1.05, 0], [0.006, 0.99, 0], [-0.045, 0.93, 0], [-0.066, 0.88, 0]], 0.02, 0.009, trim);
  // small green bow at the end of the collar
  const { chest } = body;
  m.ellipsoid(chest(-0.062, 0.944, 0.022), [0.015, 0.014, 0.011], sw.greenDeep, SPINE, { nu: 10, nv: 7 });
  addBand(m, [chest(-0.06, 0.946, 0.024), chest(-0.026, 0.962, 0.034), chest(0.002, 0.954, 0.03), chest(-0.004, 0.936, 0.022), chest(-0.054, 0.94, 0.018)], () => 0.0135, flat('green'), SPINE, { side: V(0, 1, 0), thick: 0.004, shade: (u, t) => (t < 0.5 ? 1 : 0.78) });
  addBand(m, [chest(-0.064, 0.944, 0.022), chest(-0.092, 0.95, 0.027), chest(-0.108, 0.93, 0.02)], (t) => lerp(0.008, 0.013, t), flat('green'), SPINE, { side: V(0, 1, 0), thick: 0.004 });

  // ---- ochre sash with a knot and two ends; a celadon flask with a tassel
  m.grid(56, 6, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.778, 0.876, v);
    const p = body.at(a, y, 0.0135 + 0.0055 * Math.sin(v * Math.PI) + 0.0018 * Math.sin(v * Math.PI * 6 + a * 2));
    return { p, uv: [SASH[0] + 4 + ((u * 3) % 1) * 160, SASH[1] + 3 + (1 - v) * (SASH[3] - 6)], w: body.weights(p) };
  });
  const sash = (u, t) => [SASH[0] + 4 + t * (SASH[2] - 8), SASH[1] + 5 + (0.5 - Math.cos(u * Math.PI * 2) * 0.5) * (SASH[3] - 10)];
  m.ellipsoid(chest(-0.055, 0.828, 0.026), [0.02, 0.027, 0.016], sw.ochre, { Pelvis: 0.5, Spine: 0.5 }, { nu: 12, nv: 9 });
  m.onSkirt = 1;
  const cords = (p) => {
    const k = smoothstep(p.y, 0.76, 0.84);
    const l = smoothstep(p.y, 0.48, 0.64);
    return { Pelvis: k, SkirtFront: (1 - k) * l, HemFront: (1 - k) * (1 - l) };
  };
  for (const [x, end, out, w1] of [[-0.075, 0.45, 0.026, 0.024], [-0.105, 0.5, 0.019, 0.022]]) addBand(m, [chest(-0.056, 0.82, 0.026), ...Array.from({ length: 6 }, (_, i) => coat.front(x * lerp(0.86, 1.3, i / 5), lerp(0.765, end, i / 5), out))], (t) => lerp(0.013, w1, t), sash, cords, { steps: 22, thick: 0.004 });
  const TASSEL = { Tassel: 1 };
  const hang = (y, out = 0.026) => coat.front(0.098, y, out);
  m.tube(spline([hang(0.85, 0.022), hang(0.79, 0.022), hang(0.755)]).getPoints(6), () => 0.0032, V(1, 0, 0), flat('teal'), TASSEL, { nu: 6 });
  for (const [dx, y] of [[-0.012, 0.762], [0.012, 0.762], [0, 0.748], [0, 0.776]]) m.tube(Array.from({ length: 11 }, (_, i) => hang(y, 0.028).add(V(dx + Math.cos((i / 10) * 6.283) * 0.0095, Math.sin((i / 10) * 6.283) * 0.0095, 0.002))), () => 0.0026, V(0, 0, 1), flat('teal'), TASSEL, { nu: 6, caps: false });
  const flask = hang(0.694, 0.036);
  m.ellipsoid(flask, [0.036, 0.04, 0.024], (d) => sw[Math.abs(Math.sin(Math.atan2(d.x, d.z) * 4)) < 0.16 ? 'celadonDeep' : 'celadon'], TASSEL, { nu: 32, nv: 14 });
  for (let i = 0; i < 5; i++) m.ellipsoid(flask.clone().add(V(Math.cos((i / 5) * 6.283 + 0.3) * 0.0105, Math.sin((i / 5) * 6.283 + 0.3) * 0.0105, 0.0235)), [0.0062, 0.0062, 0.002], sw.gold, TASSEL, { nu: 7, nv: 5 });
  addPearl(m, hang(0.735, 0.034), 0.009, sw.gold, TASSEL);
  addPearl(m, hang(0.648, 0.034), 0.01, sw.ochre, TASSEL);
  addTassel(m, hang(0.63, 0.034), hang(0.5, 0.034), sw.ochre, sw.teal, TASSEL, 0.0185);
  m.onSkirt = 0;

  // ---- arms: puffed linen, a short green sleeve, bronze plates, bracers
  for (const s of [-1, 1]) {
    const side = armSide(s);
    addSleeve(m, s, [[0, 0.045], [0.2, 0.06], [0.34, 0.069], [0.44, 0.071], [0.51, 0.06], [0.58, 0.044], [1, 0.032]], (u, t) => [LINEN[0] + 3 + u * (LINEN[2] - 6), LINEN[1] + 3 + clamp(t, 0, 1) * (LINEN[3] - 6)], { to: 0.86, wrinkle: 0.12 });
    addSleeve(m, s, [[0, 0.054], [0.12, 0.071], [0.28, 0.081], [0.4, 0.09]], (u, t) => (t > 0.999 ? sw.greenDeep : [SLEEVE[0] + 3 + u * (SLEEVE[2] - 6), SLEEVE[1] + 2 + t * (SLEEVE[3] - 4)]), { to: 0.375, nu: 26, steps: 12 });
    const at = (x, y, z = 0) => V(s * x, y, z);
    const fore = { [`${side}Forearm`]: 1 };
    m.tube([at(0.268, 0.9), at(0.272, 0.8965), at(0.31, 0.8645), at(0.346, 0.834), at(0.35, 0.8305)], (t) => [0.05, 0.0555, 0.05, 0.045, 0.04][Math.round(t * 4)], V(0, 0, 1), (u, t) => [LEATHER[0] + 3 + u * (LEATHER[2] - 6), LEATHER[1] + 3 + t * (LEATHER[3] - 6)], fore, { nu: 24 });
    m.tube([at(0.344, 0.8355), at(0.366, 0.8165), at(0.37, 0.813)], (t) => [0.03, 0.031, 0.026][Math.round(t * 2)], V(0, 0, 1), flat('cream'), fore, { nu: 16 });
    // plates: two curved shells over the shoulder, the lower one tucked under
    const out = V(s * 0.62, 0.78, 0).normalize(); // up and away from the arm
    const down = V(s * 0.78, -0.62, 0).normalize(); // along it
    const PLATEW = { Spine: 0.55, [`${side}UpperArm`]: 0.45 };
    const plate = (from, to, r, lift, dark) => {
      for (const under of [0, 1]) m.grid(18, 7, (u, v) => {
        const a = lerp(-1.42, 1.42, u);
        const k = Math.abs(u * 2 - 1);
        const len = lerp(from, to - 0.02 * k ** 3, v);
        const rr = r + lift * v - under * 0.007 - (v > 0.99 || k > 0.99 ? 0.004 : 0) + 0.004 * Math.sin(v * Math.PI);
        const p = at(0.108, 1.047).addScaledVector(down, len).addScaledVector(out, Math.cos(a) * rr).add(V(0, 0, Math.sin(a) * rr * 1.04));
        return { p, uv: under ? sw.leatherDeep : dark ? [LEATHER[0] + 20 + u * 150, LEATHER[1] + 2 + v * 20] : [PLATE[0] + 3 + u * (PLATE[2] - 6), PLATE[1] + 3 + v * (PLATE[3] - 6)], w: PLATEW, shade: under ? 0.7 : 1 };
      }, { flip: (s > 0) !== Boolean(under) });
      const rim = Array.from({ length: 19 }, (_, i) => {
        const a = lerp(-1.42, 1.42, i / 18);
        const k = Math.abs((i / 18) * 2 - 1);
        const rr = r + lift;
        return at(0.108, 1.047).addScaledVector(down, to - 0.02 * k ** 3).addScaledVector(out, Math.cos(a) * rr).add(V(0, 0, Math.sin(a) * rr * 1.04));
      });
      m.tube(rim, () => 0.0052, V(0, 1, 0), flat(dark ? 'bronze' : 'bronzePale'), PLATEW, { nu: 7 });
    };
    plate(0.03, 0.128, 0.076, 0.022, true);
    plate(-0.034, 0.082, 0.077, 0.03, false);
    addHand(m, s, sw.skin);
  }
  addBoots(m, LEG, BOOT, { trousers: sw.black, sole: sw.sole, lace: sw.lace, cuff: sw.leather });
  return m.build();
}

export const HWARANG_OUTFITS = [{ id: 'emerald-guard', name: 'Emerald Guard', swatch: 'linear-gradient(180deg,#2c6b57 45%,#c08a35 45% 58%,#2c6b57 58%)', robeTint: null }];
const spec = {
  name: 'Hwarang',
  coat: true,
  skeleton: skeletonOf(LEG, {
    Tail1: ['Head', 0, 1.66, -0.19],
    Tail2: ['Tail1', 0, 1.46, -0.35],
    Tail3: ['Tail2', 0, 1.24, -0.37],
    BandL: ['Head', 0.03, 1.31, -0.205],
    BandR: ['Head', -0.03, 1.31, -0.205],
    Tassel: ['SkirtFront', 0.098, 0.83, 0.13]
  }),
  geometry,
  paint,
  look: { skin: COLOURS.skin, blush: '#ee9a90' },
  outfits: HWARANG_OUTFITS,
  storageKey: 'garden_wardrobe_hwarang_v1',
  armRelaxZ: 0.34,
  crownSeat: { y: 0.33, scale: 1.12 },
  pose: { // fists at the hips
    RightUpperArm: [0, -0.3, 0.16],
    RightForearm: [0, 0.5, 0.95],
    RightHand: [0, 0, 0.35],
    LeftUpperArm: [0, 0.3, -0.16],
    LeftForearm: [0, -0.5, -0.95],
    LeftHand: [0, 0, -0.35]
  },
  own() {
    const tail = createChain(['Tail1', 'Tail2', 'Tail3'], { stiff: 75, damp: 6 });
    const ends = [createChain(['BandL'], { stiff: 90, damp: 6 }), createChain(['BandR'], { stiff: 80, damp: 6 })];
    const tassel = createChain(['Tassel'], { stiff: 70, damp: 5 });
    return (b, { dt, walk, speed, turn, drag, air }) => {
      const lean = b.Pelvis.rotation.x + b.Spine.rotation.x + b.Neck.rotation.x + b.Head.rotation.x;
      tail(b, dt, -lean * 0.45 + drag * 0.14 + air * 1.5, -b.Head.rotation.z * 0.5 - turn * 0.06 - walk * 0.05 * speed, [[0, 0], [drag * 0.1, -walk * 0.05 * speed], [drag * 0.12 + air, -walk * 0.08 * speed]]);
      ends.forEach((c, i) => c(b, dt, Math.max(-0.1, -lean * 0.8) + drag * 0.4 + air * 2, -turn * 0.06 + (i ? -0.05 : 0.05) * drag));
      tassel(b, dt, -Math.abs(walk) * 0.12 * speed + air, walk * 0.16 * speed - turn * 0.03);
    };
  }
};
export const buildHwarangAvatar = (scene) => createCourtAvatar(scene, spec);
