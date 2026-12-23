import * as T from 'three';
import { createRiggedCharacterAvatar } from './hanbokGirlAvatar.js';
import { EYE, addCollar, addHand, addHead, addKnot, addTassel, headAt, kneel, onHead, paintFace, toward } from './characterParts.js';
import { ModelBuilder, V, clamp, createAvatarSkeleton, createPainter, curve, goldInk, lerp, paintLeaf, smoothstep } from './characterKit.js';

/**
 * The seonbi (scholar): navy coat with gold vine borders over a silver-teal robe with wide sleeves, a translucent
 * horsehair hat over his topknot, a strap of amber and jade beads, red cords, a sword at his side and a bamboo flute.
 * Modelled in code like the herbalist: one skinned mesh with one painted 1024 px texture, plus the hat's mesh.
 */
const SIZE = 1024;
// Regions of the texture: [x, y, width, height]
const COAT_LEFT = [0, 0, 256, 384]; // front panel on his left, from its edge to the side slit
const COAT_RIGHT = [256, 0, 256, 384];
const COAT_BACK = [512, 0, 256, 384]; // half the back, from the middle to the slit
const ROBE = [768, 0, 256, 384];
const FACE = [0, 384, 384, 384];
const BODICE = [384, 384, 384, 256];
const SLEEVE = [768, 384, 256, 192];
const HAIR = [768, 576, 256, 192];
const TRIM = [384, 640, 384, 64];
const JADE = [384, 704, 64, 64];
const BOOT = [448, 704, 128, 64];
const GAUZE = [576, 704, 64, 64];
const ROPE = [640, 704, 128, 32];
const GRIP = [640, 736, 128, 32];
const BAMBOO = [0, 768, 256, 64];
const COAT_TOP = 0.88;
const COAT_HEM = 0.225;
const COAT_SCALE = 384 / (COAT_TOP - COAT_HEM); // pixels per unit, the same both ways

const COLOURS = {
  skin: '#fbd9c4', skinDeep: '#efb8a0', white: '#f4f2ee', navy: '#363f5d', navyDeep: '#282f47', teal: '#a3c0c2', tealDeep: '#7f9fa3',
  black: '#1d1c22', blackSoft: '#2c2a31', gold: '#c9a35a', brass: '#a98545', brassDeep: '#7a5d2d', red: '#b23a30', redDeep: '#8c2a24',
  amber: '#d9873a', amberDeep: '#b96526', jade: '#7dbf9a', jadeDeep: '#4f9a77', jadePale: '#b9d9cb', wood: '#3a2622', sole: '#6a4a3a', piping: '#dcd9d2'
};
const SWATCH = Object.fromEntries(Object.keys(COLOURS).map((k, i) => [k, [400 + (i % 12) * 32, 784 + Math.floor(i / 12) * 32]]));

// ---------------------------------------------------------------------------- texture
/** Scrolling vine: a wave with a curl and leaves in every bend. The band runs along +x, `y` is its middle. */
function paintScroll(g, x0, x1, y, half, ink) {
  const step = half * 2.3;
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const s = (x1 - x0) / n;
  g.strokeStyle = g.fillStyle = ink;
  g.lineCap = 'round';
  g.lineWidth = Math.max(1.3, half * 0.13);
  g.beginPath();
  for (let i = 0; i <= n * 12; i++) {
    const x = x0 + (i / 12) * s;
    const yy = y + Math.cos((i / 12) * Math.PI) * half * 0.72;
    if (i) g.lineTo(x, yy);
    else g.moveTo(x, yy);
  }
  g.stroke();
  for (let i = 0; i < n; i++) {
    const up = i % 2 ? 1 : -1;
    const [cx, cy] = [x0 + (i + 1) * s - s * 0.02, y - up * half * -0.1];
    g.beginPath();
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI * 2.7 + (up > 0 ? Math.PI : 0);
      const r = half * (0.52 - 0.42 * (k / 16));
      const [px, py] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * up];
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, half * 0.15, 0, Math.PI * 2);
    g.fill();
    paintLeaf(g, x0 + (i + 0.46) * s, y, half * 0.62, up * 0.9, ink);
    paintLeaf(g, x0 + (i + 0.46) * s, y, half * 0.5, up * 0.9 + 2.2, ink);
  }
}

let texture = null;
function paintTexture() {
  if (texture) return texture;
  const { canvas, g, inRegion, fade } = createPainter(SIZE);
  const linen = (w, h, light, dark) => {
    for (let i = 0; i < w * h * 0.02; i++) {
      g.fillStyle = i % 2 ? light : dark;
      if (i % 3) g.fillRect(Math.random() * w, Math.random() * h, 1, 3 + Math.random() * 9);
      else g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 9, 1);
    }
  };
  /** Tone-on-tone clouds woven into the silk. */
  const clouds = (w, h, ink, size, gap) => {
    g.strokeStyle = ink;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    for (let y = gap * 0.4, row = 0; y < h; y += gap * 0.72, row++) {
      for (let x = (row % 2) * gap * 0.5; x < w + gap; x += gap) {
        g.beginPath();
        g.arc(x - size * 0.5, y, size * 0.38, Math.PI * 0.6, Math.PI * 1.9);
        g.arc(x + size * 0.1, y - size * 0.16, size * 0.46, Math.PI * 1.1, Math.PI * 1.95);
        g.arc(x + size * 0.66, y + size * 0.06, size * 0.32, Math.PI * 1.2, Math.PI * 0.4);
        g.moveTo(x - size * 0.5, y + size * 0.4);
        g.quadraticCurveTo(x, y + size * 0.2, x + size * 1.3, y + size * 0.46);
        g.stroke();
      }
    }
  };
  const navy = (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#3c4564'], [0.5, '#363f5d'], [1, '#313a56']]);
    g.fillRect(0, 0, w, h);
    clouds(w, h, 'rgba(120,140,190,0.13)', 15, 64);
    linen(w, h, 'rgba(150,165,205,0.06)', 'rgba(10,14,34,0.10)');
  };
  const goldAt = (y, h) => goldInk(g, 0, y, h, ['#e3c98a', '#c9a35a', '#a9803a']);
  const border = (w, h) => { // along the hem
    g.fillStyle = goldAt(h - 22, 22);
    g.fillRect(0, h - 41, w, 1.8);
    g.fillRect(0, h - 5, w, 1.8);
    paintScroll(g, 2, w - 2, h - 22, 13, goldAt(h - 22, 16));
  };

  inRegion(COAT_LEFT, (w, h) => {
    navy(w, h);
    border(w, h);
    g.fillStyle = '#333c59'; // the band down the front edge turns the corner into the hem
    g.fillRect(0, 0, 38, h - 42);
    g.save();
    g.rotate(Math.PI / 2);
    paintScroll(g, 0, h - 40, -19, 12, goldAt(-19, 14));
    g.restore();
    g.fillStyle = '#c9a35a';
    g.fillRect(3.5, 0, 1.8, h - 4);
    g.fillRect(36, 0, 1.8, h - 39);
  });
  for (const region of [COAT_RIGHT, COAT_BACK]) {
    inRegion(region, (w, h) => {
      navy(w, h);
      border(w, h);
      if (region === COAT_BACK) {
        g.fillStyle = 'rgba(12,16,36,0.5)'; // seam down the middle
        g.fillRect(0, 0, 2, h);
      }
    });
  }
  inRegion(ROBE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#92b0b4'], [0.6, '#a5c2c4'], [1, '#9dbcbe']]);
    g.fillRect(0, 0, w, h);
    clouds(w, h, 'rgba(235,248,246,0.22)', 13, 52);
    linen(w, h, 'rgba(240,250,250,0.12)', 'rgba(50,84,92,0.08)');
  });
  inRegion(SLEEVE, (w, h) => {
    g.fillStyle = fade(0, 0, w, 0, [[0, '#9ab9bc'], [0.5, '#abc7c8'], [1, '#9ab9bc']]);
    g.fillRect(0, 0, w, h);
    clouds(w, h, 'rgba(235,248,246,0.2)', 13, 56);
    linen(w, h, 'rgba(240,250,250,0.12)', 'rgba(50,84,92,0.08)');
  });
  inRegion(BODICE, (w, h) => { // u = 0.5 is the front
    navy(w, h);
    g.fillStyle = 'rgba(12,16,36,0.5)';
    g.fillRect(0, 0, 2, h);
    g.fillRect(w - 2, 0, 2, h);
    const at = (y) => h - 3 - ((y - 0.83) / 0.316) * (h - 6); // skin in the neck opening
    g.fillStyle = COLOURS.skin;
    g.beginPath();
    g.moveTo(w / 2 - 80, -4);
    for (const [x, y] of [[-66, 1.136], [-36, 1.112], [-12, 1.078], [0, 1.056], [12, 1.078], [36, 1.112], [66, 1.136], [80, 1.2]]) g.lineTo(w / 2 + x, at(y));
    g.fill();
  });
  inRegion(TRIM, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#383f5e'], [1, '#2f3752']]);
    g.fillRect(0, 0, w, h);
    g.fillStyle = goldAt(h / 2, h / 2);
    g.fillRect(0, 6, w, 2.6);
    g.fillRect(0, h - 8.6, w, 2.6);
    paintScroll(g, 0, w, h / 2, 18, goldAt(h / 2, 20));
  });
  inRegion(HAIR, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#241d1e'], [0.42, '#352a2a'], [0.6, '#40322f'], [1, '#231c1c']]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      g.strokeStyle = Math.random() > 0.6 ? `rgba(140,112,98,${0.05 + 0.13 * Math.random()})` : `rgba(12,8,8,${0.1 + 0.2 * Math.random()})`;
      g.lineWidth = 0.6 + Math.random() * 1.8;
      const [x, y] = [Math.random() * w, Math.random() * h - 30];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.random() * 4 - 2, y + 40 + Math.random() * 110);
      g.stroke();
    }
  });
  inRegion(JADE, (w) => { // openwork pendant
    g.fillStyle = '#4c9a76';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#93d3b2';
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(32, 32, 27, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const [x, y] = [32 + Math.cos(a) * 13.5, 32 + Math.sin(a) * 13.5];
      g.moveTo(x + 7, y);
      g.arc(x, y, 7, 0, Math.PI * 2);
    }
    g.stroke();
    g.fillStyle = '#2c6b50';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.beginPath();
      g.arc(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18, 3.4, 0, Math.PI * 2);
      g.fill();
    }
  });
  inRegion(BOOT, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#37333a'], [0.6, '#29262c'], [1, '#201e23']]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(150,140,150,${0.03 + Math.random() * 0.05})`;
      g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 20, 1);
    }
  });
  inRegion(GAUZE, (w) => { // the headband's sheer front
    g.fillStyle = fade(0, 0, 0, w, [[0, '#8a6d61'], [1, '#574641']]);
    g.fillRect(0, 0, w, w);
  });
  inRegion(ROPE, (w, h) => {
    g.fillStyle = '#b23a30';
    g.fillRect(0, 0, w, h);
    g.lineWidth = 3;
    for (let x = -h; x < w + h; x += 16) {
      g.strokeStyle = '#7e251f';
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + h * 0.8, 0);
      g.stroke();
      g.strokeStyle = 'rgba(232,120,100,0.7)';
      g.beginPath();
      g.moveTo(x + 7, h);
      g.lineTo(x + 7 + h * 0.8, 0);
      g.stroke();
    }
  });
  inRegion(GRIP, (w, h) => {
    g.fillStyle = '#38251f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6b4a38';
    g.lineWidth = 4;
    for (let x = -h; x < w + h; x += 16) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + h, h);
      g.moveTo(x + h, 0);
      g.lineTo(x, h);
      g.stroke();
    }
  });
  inRegion(BAMBOO, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#c9a75c'], [0.45, '#dcc07a'], [1, '#b18c44']]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(110,78,30,${0.05 + Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 1);
    }
    for (const x of [6, 62, 118, 176, 250]) {
      g.fillStyle = 'rgba(105,72,28,0.75)';
      g.fillRect(x, 0, 2.5, h);
      g.fillStyle = 'rgba(245,226,170,0.6)';
      g.fillRect(x + 3, 0, 2, h);
    }
  });
  for (const [k, [x, y]] of Object.entries(SWATCH)) {
    g.fillStyle = COLOURS[k];
    g.fillRect(x - 16, y - 16, 32, 32);
  }
  inRegion(FACE, paintFace(g, { skin: COLOURS.skin, lashes: false, brow: [17, -2], lip: '#e2a08f', blush: 0.3 }));

  texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// ---------------------------------------------------------------------------- model
const LEG = 0.086;
const SKELETON = {
  Root: [null, 0, 0, 0],
  Pelvis: ['Root', 0, 0.78, 0],
  Spine: ['Pelvis', 0, 0.875, 0],
  Neck: ['Spine', 0, 1.06, 0],
  Head: ['Neck', 0, 1.15, 0],
  LeftUpperArm: ['Spine', 0.125, 1.02, 0],
  LeftForearm: ['LeftUpperArm', 0.262, 0.905, 0],
  LeftHand: ['LeftForearm', 0.366, 0.818, 0],
  RightUpperArm: ['Spine', -0.125, 1.02, 0],
  RightForearm: ['RightUpperArm', -0.262, 0.905, 0],
  RightHand: ['RightForearm', -0.366, 0.818, 0],
  LeftThigh: ['Pelvis', LEG, 0.42, 0],
  LeftFoot: ['LeftThigh', LEG, 0.115, 0],
  RightThigh: ['Pelvis', -LEG, 0.42, 0],
  RightFoot: ['RightThigh', -LEG, 0.115, 0],
  SkirtFront: ['Pelvis', 0, 0.8, 0.055],
  SkirtBack: ['Pelvis', 0, 0.8, -0.055],
  // his alone
  LeftSleeve: ['LeftForearm', 0.366, 0.822, 0],
  RightSleeve: ['RightForearm', -0.366, 0.822, 0],
  Tassel: ['SkirtFront', 0.085, 0.85, 0.13],
  Sword: ['Pelvis', 0.2, 0.68, 0.03],
  Flute: ['RightHand', -0.41, 0.775, 0.018]
};

const torsoHalf = curve([[0.83, 0.154], [0.87, 0.151], [0.93, 0.153], [1.0, 0.151], [1.05, 0.144], [1.085, 0.13], [1.112, 0.1], [1.132, 0.064], [1.15, 0.05]]);
const coatHalf = curve([[0.2, 0.301], [0.3, 0.284], [0.42, 0.256], [0.56, 0.223], [0.7, 0.189], [0.8, 0.166], [0.86, 0.156], [0.9, 0.152]]);
const pleats = (a) => Math.cos(9 * a + 0.8 * Math.sin(2 * a)) * 0.6 + Math.cos(15 * a + 1.1 * Math.sin(3 * a)) * 0.25;

/** Point on the coat's skirt; `a` 0 at the front, growing towards his left. */
function coatAt(a, y, out = 0) {
  const low = smoothstep(0.9 - y, 0.03, 0.7);
  const r = coatHalf(y) * (1 + 0.032 * pleats(a) * (0.4 + 0.6 * low)) + out;
  return V(Math.sin(a) * r, y, Math.cos(a) * r * lerp(0.86, 0.79, low));
}
function skirtWeights(p) {
  const free = smoothstep(0.86 - p.y, 0, 0.3);
  const front = smoothstep(p.z, -0.13, 0.13);
  const leg = smoothstep(0.5 - p.y, 0, 0.3) * front * 0.28;
  const left = smoothstep(p.x, -0.1, 0.1);
  return { Pelvis: 1 - free, SkirtFront: free * front * (1 - leg), SkirtBack: free * (1 - front), LeftThigh: free * leg * left, RightThigh: free * leg * (1 - left) };
}
function torsoAt(a, y, out = 0) {
  const r = torsoHalf(y);
  const flat = lerp(0.84, 0.95, smoothstep(y, 1.08, 1.14));
  return V(Math.sin(a) * (r + out), y, Math.cos(a) * (r * flat + out));
}
const torsoWeights = (p) => {
  const low = 1 - smoothstep(p.y, 0.84, 0.95);
  const neck = smoothstep(p.y, 1.09, 1.16) * 0.6;
  return { Pelvis: low * 0.6, Spine: 1 - low * 0.6 - neck, Neck: neck };
};
const spline = (points) => new T.CatmullRomCurve3(points);

function buildGeometry(index) {
  const m = new ModelBuilder(index, SIZE);
  const sw = (k) => SWATCH[k];
  const flat = (k) => () => SWATCH[k];
  const rope = (repeat) => (u, t) => [ROPE[0] + 2 + ((t * repeat) % 1) * (ROPE[2] - 4), ROPE[1] + 2 + Math.abs(u - 0.5) * 2 * (ROPE[3] - 4)];
  const HEAD = { Head: 1 };
  const SPINE = { Spine: 1 };

  addHead(m, FACE, sw('skin'), sw('skinDeep'));

  // ---- hair, combed up to the topknot; short at the nape, with sideburns in front of the ears
  const hairUv = (d) => [HAIR[0] + 6 + (Math.abs(Math.atan2(d.x, d.z)) / Math.PI) * (HAIR[2] - 12), HAIR[1] + 6 + (Math.acos(clamp(d.y, -1, 1)) / Math.PI) * (HAIR[3] - 12)];
  m.ellipsoid(V(0, 0, 0), [1, 1, 1], hairUv, HEAD, {
    nu: 72,
    nv: 34,
    shade: (d) => 0.92 + 0.08 * Math.sin(Math.atan2(d.x, d.z) * 34),
    warp: (p, d) => {
      const a = Math.abs(Math.atan2(d.x, d.z));
      const jag = 0.05 * Math.sin(a * 31) * smoothstep(a, 1.95, 2.3); // cut ends at the nape
      const over = Math.max(smoothstep(d.y, 0.24, 0.36), smoothstep(d.y + 0.83 - jag, -0.05, 0.1) * smoothstep(a, 1.8, 1.98));
      p.copy(headAt(d, lerp(-0.024, 0.021 + 0.0014 * Math.sin(a * 26), over)));
    }
  });
  for (const s of [-1, 1]) { // sideburns, and the edge of the hair behind the ears
    const lock = (pts, r) => m.tube(spline(pts.map(([a, y, out]) => onHead(s * a, y, out))).getPoints(12), (t) => [r * (1 - Math.pow(t, 2.4)) + 0.0012, r * 0.36 * (1 - t) + 0.001], (t) => V(-0.05, 0, 1), (u, t) => [HAIR[0] + 20 + u * 60, HAIR[1] + 50 + t * 110], HEAD, { nu: 8 });
    lock([[1.3, 1.42, 0.012], [1.3, 1.37, 0.01], [1.31, 1.32, 0.007], [1.27, 1.262, 0.004]], 0.021);
    lock([[1.16, 1.42, 0.012], [1.17, 1.375, 0.009], [1.2, 1.33, 0.004]], 0.014);
    lock([[1.9, 1.4, 0.018], [1.93, 1.33, 0.02], [1.98, 1.26, 0.016], [2.1, 1.205, 0.01]], 0.022);
  }
  const knotY = 1.615;
  m.tube([V(0, knotY - 0.05, 0), V(0, knotY - 0.02, 0), V(0, knotY, 0)], (t) => lerp(0.05, 0.03, t), V(1, 0, 0), (u, t) => [HAIR[0] + 10 + u * 200, HAIR[1] + 90 + t * 30], HEAD, { nu: 12, caps: false });
  m.tube([V(0, knotY - 0.008, 0), V(0, knotY + 0.008, 0)], () => 0.036, V(1, 0, 0), flat('black'), HEAD, { nu: 12 });
  m.ellipsoid(V(0, knotY + 0.044, 0), [0.046, 0.044, 0.046], (d) => [HAIR[0] + 20 + (d.x + 1) * 100, HAIR[1] + 60 + (1 - d.y) * 50], HEAD, { nu: 16, nv: 10, shade: (d) => 0.88 + 0.12 * Math.sin(Math.atan2(d.x, d.z) * 9) });

  // ---- headband (manggeon) with its sheer front, tied behind; a jade ring at the temples
  const bandLow = curve([[0, 1.394], [0.6, 1.392], [1.1, 1.384], [1.6, 1.366], [2.3, 1.334], [3.15, 1.318]]);
  const bandHigh = curve([[0, 1.512], [0.9, 1.506], [1.6, 1.474], [2.3, 1.428], [3.15, 1.408]]);
  m.grid(64, 6, (u, v, i, j) => {
    const a = (u - 0.5) * Math.PI * 2;
    const edge = j === 0 || j === 6;
    const p = onHead(a, lerp(bandLow(Math.abs(a)), bandHigh(Math.abs(a)), v), edge ? 0.016 : 0.0285);
    const sheer = Math.abs(a) < 0.72 && v > 0.2;
    return { p, uv: sheer ? [GAUZE[0] + 32 + a * 36, GAUZE[1] + 4 + v * 54] : sw('black'), w: HEAD, shade: sheer ? 0.95 : 1 };
  });
  for (const s of [-1, 1]) m.ellipsoid(onHead(s * 1.78, 1.372, 0.036), [0.0105, 0.0165, 0.0165], sw('jadePale'), HEAD, { nu: 12, nv: 8 });
  const tie = onHead(Math.PI, 1.362, 0.036);
  m.ellipsoid(tie, [0.015, 0.018, 0.012], sw('black'), HEAD, { nu: 10, nv: 7 });
  for (const s of [-1, 1]) {
    m.tube(spline([tie.clone(), tie.clone().add(V(s * 0.032, 0.02, -0.01)), tie.clone().add(V(s * 0.062, 0.008, 0.004)), tie.clone().add(V(s * 0.03, -0.01, -0.004)), tie.clone()]).getPoints(12), () => [0.012, 0.0055], V(0, 1, 0.2), flat('black'), HEAD, { nu: 8 });
    m.tube(spline([tie.clone(), tie.clone().add(V(s * 0.02, -0.04, -0.012)), tie.clone().add(V(s * 0.036, -0.092, -0.008))]).getPoints(8), (t) => [lerp(0.008, 0.017, t), 0.0055], V(1, 0, 0), flat('black'), HEAD, { nu: 8 });
  }

  // ---- hat: rims and bands here, the see-through parts are a mesh of their own (buildHat)
  const ring = (r, y, thick) => m.tube(Array.from({ length: 49 }, (_, i) => V(Math.sin((i / 48) * Math.PI * 2) * r, y, Math.cos((i / 48) * Math.PI * 2) * r)), () => thick, V(0, 1, 0), flat('black'), HEAD, { nu: 7, caps: false });
  ring(HAT.brim, HAT.rimY, 0.0062);
  ring(HAT.base + 0.003, HAT.baseY + 0.012, [0.013, 0.005]);
  ring(HAT.top, HAT.topY, 0.0055);

  // ---- chin ribbon, tied below the chin
  const chinTie = V(0.004, 1.128, 0.092);
  for (const s of [-1, 1]) m.tube(spline([onHead(s * 1.32, 1.4, 0.03), onHead(s * 1.3, 1.33, 0.006), onHead(s * 1.22, 1.27, 0.004), onHead(s * 1.02, 1.215, 0.004), onHead(s * 0.7, 1.178, 0.005), chinTie]).getPoints(20), () => [0.0055, 0.002], V(s, 0, 0.4), flat('black'), (p) => ({ Head: 1 }), { nu: 6 });
  const TIE = { Head: 0.45, Spine: 0.55 };
  m.ellipsoid(chinTie, [0.01, 0.0095, 0.009], sw('black'), TIE, { nu: 9, nv: 6 });
  const chest = (x, y, out) => torsoAt(Math.asin(clamp(x / torsoHalf(y), -1, 1)), y, out);
  m.tube(spline([chinTie.clone(), chinTie.clone().add(V(0.03, 0.012, 0.012)), chinTie.clone().add(V(0.054, 0.0, 0.006)), chinTie.clone().add(V(0.03, -0.008, 0.008)), chinTie.clone()]).getPoints(14), () => [0.0085, 0.0025], V(0, 1, 0), flat('black'), TIE, { nu: 7 });
  m.tube(spline([chinTie.clone(), V(-0.02, 1.09, 0.118), chest(-0.03, 1.03, 0.026), chest(-0.026, 0.965, 0.024)]).getPoints(14), (t) => [lerp(0.007, 0.0105, t), 0.0024], V(1, 0, 0), flat('black'), (p) => ({ Head: 0.45 * smoothstep(p.y, 1.04, 1.13), Spine: 1 - 0.45 * smoothstep(p.y, 1.04, 1.13) }), { nu: 7 });

  // ---- strap of amber and jade beads, from the brim down over the chest
  const half = [V(0.186, 1.497, 0.018), V(0.206, 1.41, 0.026), V(0.21, 1.32, 0.036), V(0.197, 1.23, 0.054), V(0.176, 1.15, 0.082), V(0.146, 1.075, 0.118), V(0.102, 1.005, 0.146), V(0.05, 0.966, 0.158)];
  const strap = spline([...half, V(0, 0.955, 0.162), ...half.map((p) => V(-p.x, p.y, p.z)).reverse()]);
  const beadWeights = (p) => {
    const k = smoothstep(p.y, 1.02, 1.3);
    return { Head: k, Spine: 1 - k };
  };
  m.tube(strap.getSpacedPoints(60), () => 0.0022, V(0, 0, 1), flat('redDeep'), beadWeights, { nu: 4, caps: false });
  const length = strap.getLength();
  for (let at = 0.006, i = 0; at < length; i++) {
    const kind = i % 7 === 3 ? 2 : i % 2;
    const [r, l] = [[0.0092, 0.0098], [0.0072, 0.0072], [0.0108, 0.0158]][kind];
    at += l;
    if (at > length) break;
    const p = strap.getPointAt(at / length);
    const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), strap.getTangentAt(at / length));
    m.ellipsoid(p, [r, l, r], sw(['amber', 'jade', i % 14 === 3 ? 'jadeDeep' : 'amberDeep'][kind]), beadWeights(p), { nu: 7, nv: 5, quat: q });
    at += l;
  }

  // ---- robe below the coat
  m.onSkirt = 1.25;
  m.grid(64, 12, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.86, 0.168, v);
    const p = coatAt(a, Math.max(y, 0.2), -0.0135 - 0.006 * smoothstep(v, 0.7, 1));
    p.y = y + 0.006 * pleats(a) * v;
    return { p, uv: [ROBE[0] + 3 + (Math.abs(a) / Math.PI) * (ROBE[2] - 6), ROBE[1] + 3 + v * (ROBE[3] - 6)], w: skirtWeights(p), shade: 0.86 + 0.14 * smoothstep(pleats(a), -0.9, 0.5) };
  });
  m.onSkirt = 2;
  m.grid(48, 2, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const p = coatAt(a, lerp(0.2, 0.5, v), -0.024 - 0.08 * v);
    if (!v) p.y = 0.169;
    return { p, uv: sw('tealDeep'), w: skirtWeights(p), shade: 0.6 };
  }, { flip: true });

  // ---- coat skirt: two front panels and the back, open at the front and at the sides
  m.onSkirt = 1;
  const slit = (y) => 1.6 + 0.05 * smoothstep(0.7 - y, 0, 0.45);
  const edgeLeft = (y) => Math.asin(clamp(lerp(0.012, -0.045, smoothstep(y, 0.225, 0.85)) / coatHalf(y), -1, 1));
  const edgeRight = (y) => Math.asin(clamp(lerp(-0.098, -0.03, smoothstep(y, 0.225, 0.8)) / coatHalf(y), -1, 1));
  const panel = (region, from, to, out, nu) => {
    for (const inside of [false, true]) {
      const rows = inside ? 6 : 14;
      m.grid(nu, rows, (u, v) => {
        const y = lerp(COAT_TOP, COAT_HEM, v);
        const [a0, a1] = [from(y), to(y)];
        const a = lerp(a0, a1, u);
        const rim = Math.min(u, 1 - u) * nu; // edges turn in a little
        const lift = smoothstep(v, 0.1, 0.5);
        const p = coatAt(a, y, (out + 0.006 * lift) * 1 - (rim < 0.5 ? 0.003 : 0) - (inside ? 0.0045 : 0));
        const across = Math.abs(a - a0) * coatHalf(y) * 0.92 * COAT_SCALE;
        return {
          p,
          uv: inside ? sw('navyDeep') : [region[0] + clamp(across, 1.5, region[2] - 2), region[1] + clamp((COAT_TOP - y) * COAT_SCALE, 2, region[3] - 1.5)],
          w: skirtWeights(p),
          shade: inside ? 0.75 : (0.8 + 0.2 * smoothstep(pleats(a), -0.9, 0.5)) * (0.86 + 0.14 * smoothstep(v, 0.02, 0.14))
        };
      }, { flip: inside !== (from(0.5) > to(0.5)) });
    }
  };
  panel(COAT_LEFT, edgeLeft, slit, 0.007, 24);
  panel(COAT_RIGHT, edgeRight, (y) => -slit(y), 0.001, 22);
  panel(COAT_BACK, () => Math.PI, (y) => slit(y) - 0.02, 0.003, 22);
  panel(COAT_BACK, () => -Math.PI, (y) => -slit(y) + 0.02, 0.003, 22);
  m.onSkirt = 0;

  // ---- body of the coat
  m.grid(44, 14, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.83, 1.146, v);
    const p = torsoAt(a, y, 0.006 * (1 - smoothstep(v, 0, 0.12)));
    return { p, uv: [BODICE[0] + 2 + u * (BODICE[2] - 4), BODICE[1] + BODICE[3] - 3 - v * (BODICE[3] - 6)], w: torsoWeights(p), shade: 0.92 + 0.08 * Math.sin(a * 12) * (1 - smoothstep(v, 0.05, 0.3)) };
  });
  const neckBack = [[0, 1.156, 1], [0.034, 1.154, 1], [0.052, 1.146, 0]];
  const mirrored = (list) => list.map(([x, ...rest]) => [-x, ...rest]);
  const collar = (stops, width, lift, uv) => addCollar(m, torsoHalf, torsoAt, torsoWeights, stops, width, lift, uv);
  collar([...mirrored(neckBack), [-0.046, 1.116, 0], [-0.024, 1.078, 0], [0.012, 1.034, 0]], 0.0135, 0.004, flat('white'));
  collar([...neckBack, [0.046, 1.116, 0], [0.024, 1.078, 0], [-0.012, 1.034, 0]], 0.0135, 0.0065, flat('white'));
  const trim = (u, v) => [TRIM[0] + 4 + v * (TRIM[2] - 8), TRIM[1] + 3 + u * (TRIM[3] - 6)];
  const neckWide = [[0, 1.134, 1], [0.045, 1.13, 1], [0.074, 1.122, 0]];
  collar([...mirrored(neckWide), [-0.072, 1.094, 0], [-0.046, 1.044, 0], [-0.006, 0.99, 0]], 0.021, 0.005, trim);
  collar([...neckWide, [0.072, 1.094, 0], [0.046, 1.044, 0], [0.004, 0.988, 0], [-0.05, 0.93, 0]], 0.021, 0.009, trim);

  // bow at the crossing of the collars: knot, loop, two long ends
  m.ellipsoid(chest(-0.058, 0.93, 0.02), [0.016, 0.0155, 0.012], sw('navy'), SPINE, { nu: 10, nv: 7 });
  const loop = spline([chest(-0.056, 0.932, 0.022), chest(-0.02, 0.946, 0.034), chest(0.012, 0.936, 0.03), chest(0.006, 0.922, 0.02), chest(-0.05, 0.926, 0.016)]);
  m.tube(loop.getPoints(16), () => [0.0145, 0.004], V(0, 1, 0), flat('navy'), SPINE, { nu: 8, shade: (u, t) => (t < 0.5 ? 1.05 : 0.8) });
  m.tube(spline([chest(-0.06, 0.93, 0.02), chest(-0.086, 0.936, 0.026), chest(-0.098, 0.918, 0.018)]).getPoints(8), (t) => [lerp(0.008, 0.013, t), 0.004], V(0, 1, 0), flat('navy'), SPINE, { nu: 8 });
  m.onSkirt = 1;
  const onCoat = (x, y, out) => coatAt(Math.asin(clamp(x / coatHalf(y), -1, 1)), y, out);
  for (const [x, end, lift] of [[-0.098, 0.52, 0.018], [-0.12, 0.44, 0.013]]) {
    const pts = [chest(-0.062, 0.925, 0.018), chest(-0.078, 0.885, 0.018)];
    for (const y of [0.84, 0.76, 0.68, 0.6, 0.52, 0.44]) if (y >= end) pts.push(onCoat(x * lerp(1.12, 0.92, smoothstep(y, 0.44, 0.84)), y, lift));
    m.tube(spline(pts).getPoints(20), (t) => [lerp(0.0095, 0.0165, t), 0.0028], V(1, 0, 0), flat('navy'), (p) => {
      const k = smoothstep(p.y, 0.82, 0.9);
      return { Spine: k, SkirtFront: 1 - k };
    }, { nu: 8, shade: (u) => 0.92 + 0.12 * Math.sin(u * Math.PI * 2) });
  }
  m.onSkirt = 0;

  // ---- red cords: twice around the waist, one across the chest over his left shoulder
  const around = (y, tilt, out) => Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    return torsoAt(a, y + tilt * Math.cos(a - 0.6), out);
  });
  m.tube(around(0.861, 0.002, 0.0125), () => 0.0058, V(0, 1, 0), rope(5), torsoWeights, { nu: 7, caps: false });
  m.tube(around(0.849, -0.003, 0.0135), () => 0.0058, V(0, 1, 0), rope(5), torsoWeights, { nu: 7, caps: false });
  const back = (x, y, out) => torsoAt(Math.PI - Math.asin(clamp(x / torsoHalf(y), -1, 1)), y, out);
  m.tube(spline([back(-0.03, 1.118, -0.012), back(0.02, 1.112, 0.017), back(0.07, 1.118, 0.019), V(0.106, 1.115, 0.012), chest(0.1, 1.085, 0.022), chest(0.088, 1.0, 0.017), chest(0.045, 0.925, 0.016), chest(-0.04, 0.882, 0.02), chest(-0.125, 0.858, 0.012), chest(-0.14, 0.855, -0.01)]).getPoints(44), () => 0.0052, V(0, 1, 0), rope(3), torsoWeights, { nu: 7 });
  m.tube(spline([back(-0.13, 0.852, 0.016), back(-0.05, 0.832, 0.022), back(0.06, 0.8, 0.03), V(0.178, 0.756, -0.05), V(0.206, 0.72, 0.0)]).getPoints(24), () => 0.0052, V(0, 1, 0), rope(2), { Pelvis: 1 }, { nu: 7 });
  const pendant = chest(0.088, 0.944, 0.026);
  m.tube(spline([chest(0.09, 1.005, 0.018), pendant.clone().add(V(0, 0.03, 0))]).getPoints(3), () => 0.0035, V(1, 0, 0), flat('red'), SPINE, { nu: 6 });
  m.ellipsoid(pendant.clone().add(V(0, 0.034, 0)), [0.0085, 0.0075, 0.007], sw('red'), SPINE, { nu: 8, nv: 6 });
  m.ellipsoid(pendant, [0.029, 0.034, 0.0065], (d) => [JADE[0] + 32 + d.x * 30, JADE[1] + 32 - d.y * 30], SPINE, {
    nu: 28,
    nv: 8,
    warp: (p, d) => p.multiplyScalar(1 + 0.05 * Math.cos(Math.atan2(d.y, d.x) * 6) * Math.hypot(d.x, d.y))
  });

  // ---- cords and tassels hanging from the belt
  m.onSkirt = 1;
  const TASSEL = { Tassel: 1 };
  const hangs = (x, y, out) => onCoat(x, y, out);
  const swing = (p) => (p.y > 0.83 ? { SkirtFront: 0.6, Pelvis: 0.4 } : TASSEL);
  m.ellipsoid(hangs(0.086, 0.853, 0.02), [0.014, 0.012, 0.011], sw('red'), { SkirtFront: 0.6, Pelvis: 0.4 }, { nu: 9, nv: 6 });
  m.tube(spline([hangs(0.084, 0.85, 0.022), hangs(0.056, 0.79, 0.027), hangs(0.056, 0.742, 0.026), hangs(0.076, 0.75, 0.024), hangs(0.088, 0.846, 0.022)]).getPoints(16), () => 0.0042, V(1, 0, 0), rope(1.6), swing, { nu: 6 });
  m.tube(spline([0.85, 0.78, 0.7, 0.63].map((y) => hangs(0.094, y, 0.024))).getPoints(10), () => 0.0042, V(1, 0, 0), rope(1.4), swing, { nu: 6 });
  addKnot(m, hangs(0.094, 0.62, 0.027), 0.027, sw('red'), sw('redDeep'), TASSEL);
  for (const [dx, y0, y1] of [[-0.012, 0.545, 0.4], [0.018, 0.56, 0.44]]) {
    m.tube(spline([hangs(0.094, 0.6, 0.024), hangs(0.094 + dx, y0 + 0.012, 0.024)]).getPoints(3), () => 0.0035, V(1, 0, 0), flat('red'), TASSEL, { nu: 6 });
    addTassel(m, hangs(0.094 + dx, y0, 0.026), hangs(0.094 + dx * 1.4, y1, 0.03), sw('red'), sw('red'), TASSEL, 0.0165);
  }
  m.onSkirt = 0;

  // ---- sword at his left side
  const SWORD = { Sword: 1 };
  const [hilt, tip] = [V(0.128, 0.873, 0.27), V(0.318, 0.415, -0.335)];
  const blade = (t, bend = 0) => hilt.clone().lerp(tip, t).add(V(0, -bend * Math.sin(t * Math.PI), 0));
  const run = (from, to, n, r, uv, opts) => m.tube(Array.from({ length: n + 1 }, (_, i) => blade(lerp(from, to, i / n), 0.018)), r, V(1, 0, 0), uv, SWORD, { nu: 10, ...opts });
  run(0, 0.27, 5, () => [0.0125, 0.015], (u, t) => [GRIP[0] + 2 + t * 124, GRIP[1] + 2 + Math.abs(u - 0.5) * 56]);
  run(-0.012, 0.022, 2, () => [0.0155, 0.018], flat('brass'));
  run(0.25, 0.275, 2, () => [0.0145, 0.017], flat('brassDeep'));
  run(0.275, 0.288, 1, () => [0.031, 0.034], (u, t) => sw(t > 0.5 ? 'brassDeep' : 'brass'), { nu: 18 });
  run(0.288, 0.335, 2, () => [0.0165, 0.019], flat('brass'));
  run(0.335, 0.95, 10, () => [0.015, 0.018], flat('wood'));
  run(0.94, 1, 3, (t) => (t > 0.95 ? [0.011, 0.014] : [0.0165, 0.0195]), flat('brass'));
  for (const t of [0.42, 0.435, 0.56, 0.575]) run(t, t + 0.012, 1, () => [0.0185, 0.0215], rope(0.4));
  const tieAt = blade(0.44, 0.018).add(V(0.018, -0.012, 0));
  m.tube([tieAt, tieAt.clone().add(V(0.004, -0.11, 0))], () => 0.0034, V(1, 0, 0), flat('red'), SWORD, { nu: 6 });
  addTassel(m, tieAt.clone().add(V(0.004, -0.12, 0)), tieAt.clone().add(V(0.004, -0.205, 0)), sw('red'), sw('red'), SWORD, 0.0135);
  const pommel = blade(0.005, 0.018);
  m.tube([pommel, pommel.clone().add(V(-0.012, -0.05, 0.012)), pommel.clone().add(V(-0.014, -0.085, 0.012))], () => 0.0026, V(1, 0, 0), flat('red'), SWORD, { nu: 5 });
  addTassel(m, pommel.clone().add(V(-0.014, -0.092, 0.012)), pommel.clone().add(V(-0.014, -0.155, 0.012)), sw('red'), sw('red'), SWORD, 0.011);

  // ---- arms: wide silver-teal sleeves out of the coat's short ones
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Left' : 'Right';
    const [UA, FA, SL] = [`${side}UpperArm`, `${side}Forearm`, `${side}Sleeve`];
    const at = (x, y, z = 0) => V(s * x, y, z);
    const armWeights = (p, hang = 0) => {
      const x = Math.abs(p.x) + (1 - p.y) * 0.35;
      const upper = smoothstep(x, 0.085, 0.17);
      const fore = smoothstep(x, 0.265, 0.345);
      return { Spine: 1 - upper, [UA]: upper * (1 - fore) * (1 - hang), [FA]: upper * fore * (1 - hang), [SL]: upper * hang };
    };
    const over = [at(0.1, 1.066), at(0.212, 0.99), at(0.308, 0.922), at(0.406, 0.848)];
    const under = [at(0.1, 0.94), at(0.165, 0.868), at(0.232, 0.765), at(0.318, 0.606)];
    const [topLine, lowLine] = [spline(over), spline(under)];
    const sleeve = (from, to, rows, out, uv, shade, inset = 0) => m.grid(28, rows, (u, v) => {
      const t = lerp(from, to, v);
      const [top, low] = [topLine.getPoint(t), lowLine.getPoint(t)];
      const mid = top.clone().add(low).multiplyScalar(0.5);
      const drop = low.clone().sub(top);
      const h = drop.length() / 2;
      drop.normalize();
      const a = u * Math.PI * 2; // 0 along the upper edge
      const c = Math.cos(a);
      const thick = lerp(0.058, 0.05, t) * lerp(1, 0.66, smoothstep(-c, 0, 1) * t);
      const crease = 0.004 * Math.sin(u * 40 + t * 9) * smoothstep(t, 0.2, 0.6);
      const p = mid.addScaledVector(drop, -c * (h + out - inset)).add(V(0, 0, Math.sin(a) * (thick + out + crease - inset)));
      const hang = smoothstep((1 - c) / 2, 0.16, 0.6) * smoothstep(t, 0.3, 0.85);
      return { p, uv: uv(u, t), w: armWeights(p, hang), shade: shade(u, t) };
    }, { flip: s > 0 });
    const fold = (u, t) => 0.9 + 0.1 * Math.sin(u * 40 + t * 9 + 0.7);
    sleeve(0, 0.86, 16, 0, (u, t) => [SLEEVE[0] + 3 + (1 - Math.abs(u - 0.5) * 2) * (SLEEVE[2] - 6), SLEEVE[1] + 3 + t * (SLEEVE[3] - 6)], fold);
    sleeve(0.835, 1, 4, 0.004, (u, t) => [TRIM[0] + 3 + (1 - Math.abs(u - 0.5) * 2) * (TRIM[2] - 6), TRIM[1] + 2 + clamp((t - 0.835) / 0.165, 0, 1) * (TRIM[3] - 4)], () => 1);
    // the lining runs back from the opening, so its faces point inwards
    sleeve(1, 0.62, 5, 0.004, (u, t) => (t > 0.9 ? sw('navyDeep') : sw('tealDeep')), (u, t) => lerp(0.4, 0.85, smoothstep(t, 0.6, 1)), 0.002);
    // narrow inner sleeve around the wrist
    m.tube([at(0.25, 0.915), at(0.3, 0.873), at(0.352, 0.8295), at(0.36, 0.823)], (t) => [0.03, 0.028, 0.026, 0.024][Math.round(t * 3)], V(0, 0, 1), flat('white'), { [FA]: 1 }, { nu: 14, shade: () => 0.92 });
    // short outer sleeve
    const cap = [at(0.062, 1.064), at(0.11, 1.035), at(0.17, 0.984), at(0.226, 0.932), at(0.236, 0.9225)];
    m.tube(spline(cap).getPoints(12), (t) => {
      const r = lerp(0.052, 0.094, Math.pow(t, 0.8));
      return [lerp(0.056, 0.076, t), r];
    }, V(0, 0, 1), (u, t) => (t > 0.999 ? sw('navyDeep') : [BODICE[0] + 6 + u * 120, BODICE[1] + 60 + t * 120]), (p) => {
      const w = armWeights(p);
      const k = 0.22 * (w.Spine < 0.5 ? 1 : 0);
      return { Spine: w.Spine + k, [UA]: (w[UA] + w[FA]) * (1 - k) };
    }, { nu: 22, shade: (u, t) => (t > 0.999 ? 0.6 : 0.95 + 0.05 * Math.sin(u * 30 + t * 6)) });

    addHand(m, s, sw('skin'));
  }

  // ---- legs: white trousers, black boots with white piping
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Left' : 'Right';
    const x = s * LEG;
    const legW = (p) => {
      const k = smoothstep(p.y, 0.09, 0.15);
      return { [`${side}Thigh`]: k, [`${side}Foot`]: 1 - k };
    };
    m.tube([V(x, 0.46, 0), V(x, 0.32, 0), V(x, 0.19, 0)], () => 0.054, V(1, 0, 0), flat('white'), legW, { nu: 12 });
    const bootUv = (u, t) => [BOOT[0] + 4 + u * 120, BOOT[1] + 4 + t * 50];
    m.tube([V(x, 0.212, -0.004), V(x, 0.206, -0.004), V(x, 0.15, -0.006), V(x, 0.1, -0.006), V(x, 0.05, 0.002)], (t) => [[0.056, 0.058], [0.06, 0.062], [0.057, 0.06], [0.054, 0.058], [0.054, 0.062]][Math.round(t * 4)], V(1, 0, 0), bootUv, legW, { nu: 18 });
    const footW = { [`${side}Foot`]: 1 };
    const foot = (d, grow) => {
      const toe = smoothstep(d.z, 0.25, 1);
      const p = V(d.x * (0.058 + grow) * (1 - 0.18 * toe * toe), 0, d.z * (0.102 + grow));
      const top = lerp(0.06, 0.036, smoothstep(d.z, -0.1, 0.75));
      p.y = Math.max(d.y * (d.y > 0 ? top : 0.045), -0.031) + 0.017 * toe * toe * (d.y > -0.3 ? 1 : 0.35);
      return p.add(V(x, 0.045, 0.034));
    };
    const shell = (grow, uv, low) => m.ellipsoid(V(0, 0, 0), [1, 1, 1], uv, footW, { nu: 22, nv: 12, warp: (p, d) => {
      p.copy(foot(d, grow));
      if (low) p.y = clamp(p.y, 0.002, 0.0165) + 0.011 * Math.pow(smoothstep(d.z, 0.25, 1), 2);
    } });
    shell(0, (d) => [BOOT[0] + 64 + d.z * 58, BOOT[1] + 32 - d.y * 26], false);
    shell(0.004, sw('sole'), true);
    // piping: up the front, and from the toe around the foot
    const pipe = (pts) => m.tube(spline(pts).getPoints(14), () => 0.0026, V(0, 1, 0), flat('piping'), legW, { nu: 5 });
    pipe([V(x, 0.2, 0.059), V(x, 0.15, 0.0565), V(x, 0.112, 0.06), foot(V(0, 0.8, 0.6), 0.001).add(V(0, 0.003, 0)), foot(V(0, 0.45, 0.89), 0.002)]);
    for (const k of [-1, 1]) pipe([V(x, 0.1, 0.064), ...[[0.55, 0.78, 0.35], [0.9, 0.42, 0.05], [0.88, 0.3, -0.4], [0.05, 0.3, -0.97]].map(([dx, dy, dz]) => foot(V(k * dx, dy, dz).normalize(), 0.0035))]);
  }

  // ---- bamboo flute, put away while the hands are needed. It lies along the bone's x axis.
  const FLUTE = { Flute: 1 };
  const f = V(...SKELETON.Flute.slice(1));
  const along = (x, y = 0, z = 0) => f.clone().add(V(x, y, z));
  const nodes = [-0.13, -0.126, -0.03, -0.024, -0.018, 0.085, 0.091, 0.097, 0.2, 0.206, 0.212, 0.31, 0.314];
  m.tube(nodes.map((x) => along(x)), (t) => [0.0125, 0.0135, 0.0125, 0.0145, 0.0125, 0.0125, 0.0145, 0.0125, 0.0125, 0.0145, 0.0125, 0.0135, 0.0125][Math.round(t * 12)], V(0, 1, 0), (u, t) => [BAMBOO[0] + 8 + t * 240, BAMBOO[1] + 4 + Math.abs(u - 0.5) * 112], FLUTE, { nu: 12 });
  for (const x of [0.02, 0.05, 0.12, 0.148, 0.176, 0.26]) m.ellipsoid(along(x, 0, 0.0122), [0.0046, 0.0046, 0.0016], sw('wood'), FLUTE, { nu: 8, nv: 5 });
  m.tube([along(-0.1, -0.012), along(-0.1, -0.05)], () => 0.0024, V(1, 0, 0), flat('red'), FLUTE, { nu: 5 });
  addKnot(m, along(-0.1, -0.064), 0.016, sw('gold'), sw('brass'), FLUTE);
  addTassel(m, along(-0.1, -0.087), along(-0.1, -0.165), sw('gold'), sw('red'), FLUTE, 0.0125);

  return m.build();
}

// ---------------------------------------------------------------------------- the hat's horsehair mesh
const HAT = { brim: 0.366, rimY: 1.462, base: 0.153, baseY: 1.53, top: 0.119, topY: 1.772 };
let hat = null;
export function buildHat() {
  if (!hat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 64; i += 8) {
      g.fillRect(i, 0, 2.4, 64);
      g.fillRect(0, i, 64, 2.4);
    }
    const weave = new T.CanvasTexture(c);
    weave.wrapS = weave.wrapT = T.RepeatWrapping;
    weave.anisotropy = 4;
    const crown = (HAT.base - HAT.top) / (HAT.topY - HAT.baseY);
    const profile = [];
    for (let i = 0; i <= 8; i++) { // brim, slightly domed
      const t = i / 8;
      profile.push(new T.Vector2(lerp(HAT.brim, HAT.base, t), HAT.rimY + (HAT.baseY - HAT.rimY) * Math.sin(t * Math.PI * 0.5)));
    }
    for (let i = 1; i <= 4; i++) profile.push(new T.Vector2(HAT.base - crown * (i / 4) * (HAT.topY - HAT.baseY), lerp(HAT.baseY, HAT.topY, i / 4)));
    profile.push(new T.Vector2(0.002, HAT.topY - 0.004));
    const geometry = new T.LatheGeometry(profile, 48);
    const [uv, pos] = [geometry.attributes.uv, geometry.attributes.position];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 16, (pos.getY(i) - Math.hypot(pos.getX(i), pos.getZ(i))) * 15);
    geometry.translate(0, -SKELETON.Head[2], 0);
    const material = new T.MeshStandardMaterial({ color: '#232126', map: weave, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 0.55 });
    material.forceSinglePass = true; // one dark colour: the order of front and back does not show
    hat = { geometry, material };
  }
  const mesh = new T.Mesh(hat.geometry, hat.material);
  mesh.name = 'SeonbiHat';
  mesh.renderOrder = 2;
  return mesh;
}

let geometry = null;
/** A fresh skinned copy; geometry and textures are shared between the players. */
export function buildSeonbiModel() {
  const { root, list, index } = createAvatarSkeleton(SKELETON);
  geometry ??= buildGeometry(index);
  const mesh = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial({ map: paintTexture(), vertexColors: true }));
  mesh.name = 'Seonbi';
  const group = new T.Group();
  group.add(root, mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(list));
  list[index.Head].add(buildHat());
  return group;
}

// ---------------------------------------------------------------------------- movement of his own parts
function createExtras() {
  let still = 0;
  let flute = 0;
  const q = new T.Quaternion();
  const q2 = new T.Quaternion();
  const down = new T.Vector3();
  const from = new T.Vector3();
  const to = new T.Vector3();
  const arm = new T.Vector3();
  const drape = { Left: new T.Vector3(-0.3, -0.954, 0), Right: new T.Vector3(0.3, -0.954, 0) };
  const X = new T.Vector3(1, 0, 0);
  const pose = (bone, x, y, z, k) => {
    bone.rotation.x = toward(bone.rotation.x, x, k);
    bone.rotation.y = toward(bone.rotation.y, y, k);
    bone.rotation.z = toward(bone.rotation.z, z, k);
  };
  return (b, { dt, time, walk, speed, sit, floorSit, emote, handsFree }) => {
    kneel(b, floorSit);
    b.LeftThigh.scale.y = b.RightThigh.scale.y = 1 - 0.32 * floorSit; // his coat is narrower: the boots stay under it
    b.Tassel.rotation.z = walk * 0.13 * speed + Math.sin(time * 1.8) * 0.022;
    b.Tassel.rotation.x = -Math.abs(walk) * 0.09 * speed;
    b.Sword.rotation.set(-0.5 * floorSit - 0.35 * (sit - floorSit) + walk * 0.05 * speed, 0, 0);

    // Flute: taken out after a few quiet seconds, held across the chest with both hands
    const idle = handsFree && speed < 0.06 && sit < 0.05 && !emote;
    still = idle ? still + dt : 0;
    flute = toward(flute, idle && still > 3.5 ? 1 : 0, Math.min(1, dt * 5));
    b.Flute.scale.setScalar(Math.max(0.0001, smoothstep(flute, 0.2, 0.75)));
    if (flute > 0.01) {
      const sway = Math.sin(time * 1.6) * 0.04;
      pose(b.RightUpperArm, 0, 0.5, 0.42, flute);
      pose(b.RightForearm, 0, 1.12, -0.12 + sway, flute);
      pose(b.RightHand, 0, 0.3, -0.1, flute);
      pose(b.LeftUpperArm, 0, -0.62, -0.24, flute);
      pose(b.LeftForearm, 0, -1.02, 0.46 + sway, flute);
      pose(b.LeftHand, 0, -0.3, 0.2, flute);
      b.Spine.updateWorldMatrix(true, true);
      b.Flute.getWorldPosition(from);
      to.set(0.045, -0.045, 0.022);
      b.LeftHand.localToWorld(to).sub(from).normalize();
      b.RightHand.getWorldQuaternion(q).invert();
      b.Flute.quaternion.setFromUnitVectors(X, to.applyQuaternion(q));
    }

    // The wide sleeves hang straight down from the wrist, whatever the arm does
    b.Spine.updateWorldMatrix(true, true);
    for (const side of ['Left', 'Right']) {
      const s = side === 'Left' ? 1 : -1;
      b[`${side}Forearm`].getWorldQuaternion(q).invert();
      down.set(0, -1, 0).applyQuaternion(q);
      arm.set(s * 0.767, -0.642, 0);
      const lengthwise = down.dot(arm);
      down.addScaledVector(arm, clamp(lengthwise, -0.5, 0.35) - lengthwise).normalize();
      q2.setFromUnitVectors(drape[side], down);
      q2.x += -walk * 0.05 * speed;
      b[`${side}Sleeve`].quaternion.slerp(q2.normalize(), Math.min(1, dt * 12));
    }
  };
}

export const SEONBI_OUTFITS = [{ id: 'navy-vine', name: 'Navy Durumagi & Gat', swatch: 'linear-gradient(180deg,#363f5d 60%,#a3c0c2 60%)', robeTint: null }];

export function buildSeonbiAvatar(scene) {
  return createRiggedCharacterAvatar(scene, {
    buildModel: buildSeonbiModel,
    animateExtras: createExtras(),
    skirtPools: 0.27,
    shaderKey: 'modelled', // the same shader as the herbalist's
    faceSpec: {
      eyeX: EYE.x + 0.002,
      eyeY: EYE.y + 0.002,
      eyeRx: 0.047,
      eyeRy: 0.037,
      eyeMinZ: 0.08,
      skinCol: COLOURS.skin,
      lashCol: '#241a1f',
      blushCol: '#ee9a90'
    },
    armRelaxZ: 0.26,
    sitDropY: 0.27,
    crownSeat: { y: HAT.baseY + 0.02 - SKELETON.Head[2], scale: 1.03 }, // around the crown of his hat
    outfits: SEONBI_OUTFITS,
    storageKey: 'hir_garden_wardrobe_seonbi_v1',
    loadWardrobeFn: () => ({ outfitId: SEONBI_OUTFITS[0].id, headbandId: null })
  });
}
