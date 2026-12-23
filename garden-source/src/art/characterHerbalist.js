import * as T from 'three';
import { createRiggedCharacterAvatar } from './hanbokGirlAvatar.js';
import { ModelBuilder, V, clamp, createAvatarSkeleton, curve, goldInk, lerp, paintBlossom, paintCrane, paintLeaf, paintLotus, paintVine, smoothstep } from './characterKit.js';

/**
 * The noblewoman herbalist: sage vest with gold cranes, cream sleeves with plum cuffs, a coral chima with a
 * crane-and-lotus hem, braids gathered in a low bun with a jade butterfly pin and a long sage ribbon.
 * Modelled in code on the skeleton of the other characters: one skinned mesh, one painted 1024 px texture.
 */
const SIZE = 1024;
// Regions of the texture: [x, y, width, height]
const SKIRT = [0, 0, 1024, 512]; // half the skirt, front to back; the other half mirrors it
const FACE = [0, 512, 384, 384];
const VEST = [384, 512, 640, 256];
const HAIR = [384, 768, 256, 256];
const RIBBON = [640, 768, 256, 80];
const CUFF = [640, 852, 256, 56];
const SHOE = [640, 912, 128, 64];
const FAN = [896, 768, 128, 128];
const FACE_AT = [-0.2, 1.15, 0.4]; // left edge, bottom edge and extent of the face picture in model space

const COLOURS = {
  skin: '#fcd8c2', skinDeep: '#f0b89f', white: '#f6f1ea', plum: '#673450', plumDeep: '#4c2339', sage: '#7fae92', sageDeep: '#5f9078',
  jade: '#8fcfae', jadeDeep: '#5fa98a', gold: '#d8ad52', goldDeep: '#a87c30', cream: '#f4ead3', creamDeep: '#e2d2b2',
  sock: '#efe9e4', shoe: '#9c2f38', sole: '#33262a', tassel: '#e4c9a4', wood: '#a9794a', hair: '#2a2227'
};
const SWATCH = Object.fromEntries(Object.keys(COLOURS).map((k, i) => [k, [16 + (i % 12) * 32, 912 + Math.floor(i / 12) * 32]]));

// ---------------------------------------------------------------------------- texture
let texture = null;
function paintTexture() {
  if (texture) return texture;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const inRegion = ([x, y, w, h], draw) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    draw(w, h);
    g.restore();
  };
  const fade = (x0, y0, x1, y1, stops) => {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, col]) => f.addColorStop(at, col));
    return f;
  };
  const weave = (w, h, alpha) => {
    for (let i = 0; i < w * h * 0.012; i++) {
      g.fillStyle = `rgba(${i % 2 ? '255,250,240' : '90,40,40'},${alpha})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1);
    }
  };

  // Chima: peach at the waist, coral at the hem, with the gold border
  inRegion(SKIRT, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#f1b3a8'], [0.45, '#eca198'], [0.78, '#e28a86'], [1, '#d57575']]);
    g.fillRect(0, 0, w, h);
    weave(w, h, 0.05);
    const base = h - 26;
    const ink = goldInk(g, 0, base - 70, 80);
    g.fillStyle = ink;
    g.fillRect(0, base, w, 5);
    g.fillRect(0, base + 9, w, 2);
    paintVine(g, [[-20, base - 22], [70, base - 14], [130, base - 34], [215, base - 14], [300, base - 26]], 3, ink, 13);
    paintVine(g, [[430, base - 18], [500, base - 34], [580, base - 12], [660, base - 32], [720, base - 16]], 3, ink, 13);
    paintVine(g, [[850, base - 16], [920, base - 34], [980, base - 14], [1050, base - 24]], 3, ink, 13);
    paintCrane(g, 335, base - 78, 82, -1, '#efca70', '#c96a68');
    paintCrane(g, 785, base - 78, 82, 1, '#efca70', '#c96a68');
    for (const [x, y, s] of [[0, 14, 60], [112, 26, 46], [216, 10, 40], [470, 12, 44], [578, 22, 58], [686, 10, 42], [908, 14, 46], [1024, 18, 58]]) paintLotus(g, x, base - y, s, '#d8705a', ink);
    for (const [x, y] of [[62, 92], [170, 84], [250, 66], [520, 96], [640, 92], [960, 92]]) paintBlossom(g, x, base - y, 10, ink, '#d8705a');
  });

  // Vest, wrapped once around: u = 0.5 is the front
  inRegion(VEST, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#86b498'], [0.7, '#79a98c'], [1, '#6c9c80']]);
    g.fillRect(0, 0, w, h);
    weave(w, h, 0.045);
    for (let i = 0; i < 26; i++) paintBlossom(g, (i * 137) % w, (i * 89) % h, 13, 'rgba(205,232,210,0.13)');
    const ink = goldInk(g, 0, h * 0.6, 90, ['#f2dfa4', '#e4c474', '#cfa650']);
    g.fillStyle = ink;
    g.fillRect(0, h - 13, w, 3);
    paintCrane(g, w * 0.5 + 64, h - 88, 50, 1, '#ecd08a', '#79a98c'); // on her left breast
    paintVine(g, [[w * 0.5 + 22, h - 24], [w * 0.5 + 60, h - 38], [w * 0.5 + 100, h - 26], [w * 0.5 + 140, h - 50]], 2.4, ink, 13);
    paintBlossom(g, w * 0.5 + 60, h - 38, 12, ink, '#79a98c');
    paintBlossom(g, w * 0.5 + 118, h - 34, 10, ink, '#79a98c');
    paintVine(g, [[w * 0.5 - 104, h - 120], [w * 0.5 - 84, h - 86], [w * 0.5 - 104, h - 50], [w * 0.5 - 76, h - 24]], 2.4, ink, 13);
    paintBlossom(g, w * 0.5 - 86, h - 84, 12, ink, '#79a98c');
    paintBlossom(g, w * 0.5 - 98, h - 46, 10, ink, '#79a98c');
    for (const d of [-1, 1]) {
      const back = d < 0 ? 84 : w - 84;
      paintCrane(g, back, h - 84, 46, d, '#ecd08a', '#79a98c');
      paintVine(g, [[back - 50, h - 28], [back - 10, h - 40], [back + 44, h - 26]], 2.4, ink, 13);
      paintBlossom(g, back - 8, h - 38, 11, ink, '#79a98c');
    }
    g.fillStyle = 'rgba(50,80,64,0.55)'; // front opening
    g.fillRect(w * 0.5 + 9, h * 0.52, 2, h);
    const at = (y) => h - 3 - ((y - 0.868) / 0.278) * (h - 6); // skin in the neck opening
    g.fillStyle = COLOURS.skin;
    g.beginPath();
    g.moveTo(w / 2 - 120, 0);
    for (const [x, y] of [[-104, 1.136], [-56, 1.112], [-16, 1.07], [-3, 1.035], [3, 1.035], [16, 1.07], [56, 1.112], [104, 1.136], [120, 1.2]]) g.lineTo(w / 2 + x, at(y));
    g.fill();
  });

  // Hair: strands run towards the bun (downwards here)
  inRegion(HAIR, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#2b2328'], [0.3, '#4a3d42'], [0.46, '#372c32'], [1, '#231c21']]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h * 0.8 - 20;
      const len = 50 + Math.random() * 150;
      const light = Math.random();
      g.strokeStyle = light > 0.6 ? `rgba(140,118,118,${0.05 + 0.12 * Math.random()})` : `rgba(12,8,12,${0.1 + 0.2 * Math.random()})`;
      g.lineWidth = 0.6 + Math.random() * 1.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.random() * 4 - 2, y + len);
      g.stroke();
    }
  });

  inRegion(RIBBON, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#6b9f85'], [0.5, '#8abb9f'], [1, '#6b9f85']]);
    g.fillRect(0, 0, w, h);
    const ink = goldInk(g, 0, h / 2, h / 2, ['#f2dfa4', '#e4c474', '#cfa650']);
    paintVine(g, [[140, 42], [168, 30], [196, 48], [226, 36]], 2.4, ink, 13);
    paintBlossom(g, 178, 36, 12, ink, '#8abb9f');
    paintBlossom(g, 212, 44, 10, ink, '#8abb9f');
    g.fillStyle = ink;
    g.fillRect(241, 0, 3, h);
    g.fillRect(248, 0, 2, h);
  });
  inRegion(CUFF, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#6d3856'], [1, '#56293f']]);
    g.fillRect(0, 0, w, h);
    const ink = goldInk(g, 0, h / 2, h / 2, ['#ecd08a', '#d6ab54', '#b98a3b']);
    paintVine(g, [[-10, 28], [40, 18], [86, 38], [128, 26], [170, 16], [214, 38], [266, 28]], 2.2, ink, 12);
    for (const x of [22, 86, 150, 214]) paintBlossom(g, x, 28, 9, ink, '#5c2c45');
    g.fillStyle = ink;
    g.fillRect(0, 5, w, 2);
    g.fillRect(0, h - 7, w, 2);
  });
  inRegion(SHOE, (w, h) => {
    g.fillStyle = fade(0, 0, 0, h, [[0, '#ad3a42'], [1, '#86252f']]);
    g.fillRect(0, 0, w, h);
    for (const [x, y] of [[30, 34], [62, 24], [94, 36]]) {
      paintLeaf(g, x, y, 14, 0.6, '#a9c2a0');
      paintBlossom(g, x, y, 8, '#f3cfd0', '#e2b45c');
    }
  });
  // Round silk fan with a sakura branch
  inRegion(FAN, (w) => {
    g.fillStyle = '#f3e9dc';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#7c5648';
    g.lineCap = 'round';
    for (const [x0, y0, x1, y1, x2, y2, k] of [[40, 116, 52, 80, 88, 58, 4], [58, 82, 40, 56, 44, 34, 2.4], [76, 66, 84, 42, 78, 24, 2]]) {
      g.lineWidth = k;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x1, y1, x2, y2);
      g.stroke();
    }
    for (const [x, y, r] of [[60, 76, 12], [86, 58, 11], [44, 40, 10], [78, 28, 9], [68, 52, 7], [98, 70, 7], [36, 60, 6]]) paintBlossom(g, x, y, r, '#efa9b8', '#c65d78');
  });

  for (const [k, [x, y]] of Object.entries(SWATCH)) {
    g.fillStyle = COLOURS[k];
    g.fillRect(x - 16, y - 16 + 0, 32, 32);
  }
  inRegion(FACE, paintFace(g));

  texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

const EYE = { x: 0.081, y: 1.312 };
function paintFace(g) {
  return (w, h) => {
    const X = (x) => ((x - FACE_AT[0]) / FACE_AT[2]) * w;
    const Y = (y) => h - ((y - FACE_AT[1]) / FACE_AT[2]) * h;
    const k = w / FACE_AT[2]; // pixels per unit
    g.fillStyle = COLOURS.skin;
    g.fillRect(0, 0, w, h);
    const glow = (x, y, rx, ry, col) => {
      g.save();
      g.translate(X(x), Y(y));
      g.scale(rx * k, ry * k);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, col.replace('@', '1'));
      r.addColorStop(0.5, col.replace('@', '0.45'));
      r.addColorStop(1, col.replace('@', '0'));
      g.fillStyle = r;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    };
    g.globalAlpha = 0.6;
    glow(0, 1.38, 0.15, 0.13, 'rgba(255,240,230,@)');
    g.globalAlpha = 0.42;
    for (const d of [-1, 1]) glow(d * 0.097, 1.256, 0.046, 0.034, 'rgba(238,120,118,@)');
    g.globalAlpha = 0.3;
    glow(0, 1.262, 0.02, 0.014, 'rgba(236,130,115,@)');
    g.globalAlpha = 1;
    g.lineCap = g.lineJoin = 'round';

    for (const d of [-1, 1]) {
      g.save();
      g.translate(X(d * EYE.x), Y(EYE.y));
      g.scale(d * k * 0.001, k * 0.001); // thousandths of a unit; +x points to the temple
      g.globalAlpha = 0.35; // warm lid
      g.fillStyle = '#d98f80';
      g.beginPath();
      g.ellipse(3, -13, 45, 28, 0.06, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      const opening = () => {
        g.beginPath();
        g.moveTo(-37, 8);
        g.bezierCurveTo(-27, -24, 14, -40, 39, -9);
        g.bezierCurveTo(37, 10, 24, 25, 0, 26);
        g.bezierCurveTo(-17, 26, -30, 20, -37, 8);
        g.closePath();
      };
      g.save();
      opening();
      g.fillStyle = '#fffdfa';
      g.fill();
      g.clip();
      const iris = g.createRadialGradient(-1, 4, 4, -1, 0, 28);
      iris.addColorStop(0, '#17141a');
      iris.addColorStop(0.45, '#26222a');
      iris.addColorStop(0.8, '#5a525c');
      iris.addColorStop(1, '#2a242b');
      g.fillStyle = iris;
      g.beginPath();
      g.ellipse(-1, 0, 25, 28, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(190,180,196,0.4)'; // light through the lower iris
      g.beginPath();
      g.ellipse(-1, 16, 15, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(60,40,50,0.28)'; // shade of the upper lid
      g.fillRect(-45, -40, 95, 22);
      g.restore();
      g.fillStyle = '#ffffff'; // catchlights, both from the same side
      g.beginPath();
      g.ellipse(-9 * d, -10, 7.5, 8.5, 0, 0, Math.PI * 2);
      g.ellipse(10 * d, 11, 3.2, 3.2, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = g.fillStyle = '#241a1f';
      g.beginPath(); // upper lashes, thicker outwards, with a wing
      g.moveTo(-39, 10);
      g.bezierCurveTo(-28, -29, 14, -46, 42, -12);
      g.lineTo(55, -22);
      g.bezierCurveTo(47, -4, 41, -2, 38, -7);
      g.bezierCurveTo(14, -37, -25, -22, -39, 10);
      g.fill();
      g.lineWidth = 3;
      for (const [x0, y0, x1, y1] of [[27, -27, 35, -36], [36, -19, 47, -28]]) {
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(x0 + 6, y0 - 3, x1, y1);
        g.stroke();
      }
      g.globalAlpha = 0.5;
      g.lineWidth = 2;
      g.beginPath(); // crease and lower lid
      g.moveTo(-26, -29);
      g.bezierCurveTo(-8, -47, 18, -48, 38, -30);
      g.moveTo(34, 12);
      g.bezierCurveTo(26, 26, 10, 29, -4, 28);
      g.stroke();
      g.globalAlpha = 0.85;
      g.fillStyle = '#3a2b2e';
      g.beginPath(); // brow
      g.moveTo(-28, -68);
      g.bezierCurveTo(-8, -84, 20, -84, 46, -64);
      g.bezierCurveTo(20, -77, -6, -76, -28, -61);
      g.closePath();
      g.fill();
      g.restore();
    }

    // small smiling mouth, nose shadow
    g.save();
    g.translate(X(0), Y(1.222));
    g.scale(k * 0.001, k * 0.001);
    g.fillStyle = '#e07a74';
    g.beginPath();
    g.moveTo(-21, -4);
    g.bezierCurveTo(-11, -6, -5, -8, 0, -5);
    g.bezierCurveTo(5, -8, 11, -6, 21, -4);
    g.bezierCurveTo(12, 11, -12, 11, -21, -4);
    g.fill();
    g.strokeStyle = '#a8443f';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-24, -7);
    g.bezierCurveTo(-12, 3, 12, 3, 24, -7);
    g.stroke();
    g.globalAlpha = 0.35;
    g.strokeStyle = '#c97f6c';
    g.beginPath();
    g.moveTo(-8, -34);
    g.quadraticCurveTo(0, -29, 8, -34);
    g.stroke();
    g.restore();
  };
}

// ---------------------------------------------------------------------------- model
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
  LeftThigh: ['Pelvis', 0.066, 0.42, 0],
  LeftFoot: ['LeftThigh', 0.066, 0.115, 0],
  RightThigh: ['Pelvis', -0.066, 0.42, 0],
  RightFoot: ['RightThigh', -0.066, 0.115, 0],
  SkirtFront: ['Pelvis', 0, 0.8, 0.055],
  SkirtBack: ['Pelvis', 0, 0.8, -0.055],
  // hers alone
  Ribbon1: ['Head', 0, 1.25, -0.225],
  Ribbon2: ['Ribbon1', 0, 1.04, -0.25],
  Ribbon3: ['Ribbon2', 0, 0.82, -0.285],
  Tassel: ['SkirtFront', 0.112, 0.86, 0.13],
  Fan: ['RightHand', -0.415, 0.77, 0.012]
};

const skirtHalf = curve([[0.125, 0.4], [0.2, 0.397], [0.34, 0.378], [0.48, 0.352], [0.62, 0.32], [0.75, 0.268], [0.84, 0.205], [0.895, 0.15], [0.93, 0.12]]);
const torsoHalf = curve([[0.872, 0.163], [0.93, 0.153], [1.0, 0.143], [1.05, 0.139], [1.085, 0.128], [1.112, 0.098], [1.132, 0.062], [1.15, 0.05]]);
const folds = (a) => Math.cos(11 * a + 0.9 * Math.sin(3 * a)) * 0.6 + Math.cos(18 * a + 1.3 * Math.sin(2 * a)) * 0.26;

/** Point on the skirt: `a` 0 at the front, growing towards her left. */
function skirtAt(a, y, out = 0) {
  const low = smoothstep(0.95 - y, 0.05, 0.8);
  const fold = folds(a);
  const r = skirtHalf(y) * (1 + lerp(0.035, 0.05, low) * fold) + out;
  return V(Math.sin(a) * r, y + 0.011 * fold * low * low, Math.cos(a) * r * 0.84);
}
function skirtWeights(p) {
  const free = smoothstep(0.88 - p.y, 0, 0.3);
  const front = smoothstep(p.z, -0.13, 0.13);
  const leg = smoothstep(0.5 - p.y, 0, 0.3) * front * 0.28;
  const left = smoothstep(p.x, -0.1, 0.1);
  return { Pelvis: 1 - free, SkirtFront: free * front * (1 - leg), SkirtBack: free * (1 - front), LeftThigh: free * leg * left, RightThigh: free * leg * (1 - left) };
}
function torsoAt(a, y, out = 0) {
  const r = torsoHalf(y);
  const flat = lerp(0.8, 0.95, smoothstep(y, 1.08, 1.14));
  const bust = 0.012 * Math.exp(-Math.pow((y - 1.0) / 0.05, 2)) * Math.max(0, Math.cos(a));
  return V(Math.sin(a) * (r + out), y, Math.cos(a) * (r * flat + out) + bust);
}
const torsoWeights = (p) => {
  const low = 1 - smoothstep(p.y, 0.86, 0.95);
  const neck = smoothstep(p.y, 1.09, 1.16) * 0.6;
  return { Pelvis: low * 0.55, Spine: 1 - low * 0.55 - neck, Neck: neck };
};

// Head: full cheeks, small chin; `out` thickens it for the hair
const HEAD_Y = 1.345;
function headAt(d, out = 0) {
  const down = Math.max(0, -d.y);
  const up = Math.max(0, d.y);
  const wide = 1 - 0.2 * Math.pow(down, 1.7) + 0.035 * Math.exp(-Math.pow((d.y + 0.38) / 0.24, 2));
  const p = V(d.x * 0.174 * wide, d.y * (d.y > 0 ? 0.208 : 0.168), d.z * (d.z > 0 ? 0.166 : 0.172) * (1 - 0.1 * down * down) + 0.008 * up);
  return p.addScaledVector(d, out).add(V(0, HEAD_Y, 0));
}

function buildGeometry(index) {
  const m = new ModelBuilder(index, SIZE);
  const sw = (k) => SWATCH[k];
  const flat = (k) => () => SWATCH[k];
  const HEAD = { Head: 1 };

  // ---- head: the face picture is projected from the front
  m.ellipsoid(V(0, 0, 0), [1, 1, 1], (d) => {
    const p = headAt(d);
    const u = d.z < -0.12 ? (d.x > 0 ? 0.985 : 0.015) : clamp((p.x - FACE_AT[0]) / FACE_AT[2], 0.015, 0.985);
    const v = clamp((p.y - FACE_AT[1]) / FACE_AT[2], 0.01, 0.99);
    return [FACE[0] + u * FACE[2], FACE[1] + (1 - v) * FACE[3]];
  }, HEAD, {
    nu: 44,
    nv: 32,
    shade: (d) => 1 - 0.16 * smoothstep(-d.y, 0.55, 1),
    warp: (p, d) => {
      p.copy(headAt(d));
      const nose = Math.exp(-Math.pow(p.x / 0.017, 2) - Math.pow((p.y - 1.262) / 0.017, 2));
      const lips = Math.exp(-Math.pow(p.x / 0.03, 2) - Math.pow((p.y - 1.22) / 0.014, 2));
      const socket = Math.exp(-Math.pow((Math.abs(p.x) - EYE.x) / 0.045, 2) - Math.pow((p.y - EYE.y) / 0.035, 2));
      if (d.z > 0) p.z += 0.017 * nose + 0.005 * lips - 0.005 * socket;
    }
  });
  m.tube([V(0, 1.06, -0.012), V(0, 1.12, -0.01), V(0, 1.22, -0.006)], () => 0.052, V(1, 0, 0), flat('skin'), (p) => ({ Neck: 1 - smoothstep(p.y, 1.12, 1.2), Head: smoothstep(p.y, 1.12, 1.2) }), { nu: 14, shade: (u, t) => 0.86 - 0.08 * t });
  for (const s of [-1, 1]) {
    m.ellipsoid(V(s * 0.178, 1.293, -0.012), [0.017, 0.038, 0.027], flat('skin'), HEAD, { nu: 12, nv: 8, quat: new T.Quaternion().setFromEuler(new T.Euler(0.1, s * 0.5, s * -0.12)) });
    m.ellipsoid(V(s * 0.188, 1.292, 0.001), [0.008, 0.024, 0.015], flat('skinDeep'), HEAD, { nu: 10, nv: 6, quat: new T.Quaternion().setFromEuler(new T.Euler(0.1, s * 0.5, s * -0.12)) });
  }

  /** Point `out` above the skin at height y, `a` measured from the front towards her left. */
  const onHead = (a, y, out) => {
    const dy = clamp((y - HEAD_Y) / (y > HEAD_Y ? 0.208 : 0.168), -0.98, 0.98);
    const flatLen = Math.sqrt(1 - dy * dy);
    return headAt(V(Math.sin(a) * flatLen, dy, Math.cos(a) * flatLen), out);
  };

  // ---- hair: a shell drawn back from a centre parting to the bun; it dives under the skin around the face
  const bunAt = V(0, 1.245, -0.205);
  const toBun = V(0, -0.42, -0.9).normalize();
  const upOfBun = V(0, 0.9, -0.42).normalize();
  const hairUv = (d) => {
    const along = Math.acos(clamp(d.dot(toBun), -1, 1)) / Math.PI;
    const around = Math.atan2(d.x, d.dot(upOfBun)) / Math.PI;
    return [HAIR[0] + 6 + Math.abs(around) * (HAIR[2] - 12), HAIR[1] + 6 + (1 - along) * (HAIR[3] - 12)];
  };
  // Height of the hairline (as d.y) by angle from the front
  const hairline = curve([[0, 0.8], [0.22, 0.77], [0.55, 0.62], [0.85, 0.36], [1.1, 0.14], [1.35, -0.02], [1.55, -0.12], [1.8, -0.4], [2.2, -0.62], [3.15, -0.66]]);
  m.ellipsoid(V(0, 0, 0), [1, 1, 1], hairUv, HEAD, {
    nu: 76,
    nv: 36,
    shade: (d) => {
      const strand = Math.sin((Math.atan2(d.x, d.dot(upOfBun)) / Math.PI) * 74);
      return 0.92 + 0.08 * strand;
    },
    warp: (p, d) => {
      const a = Math.abs(Math.atan2(d.x, d.z));
      const over = smoothstep(d.y - hairline(a), -0.05, 0.13);
      const around = Math.atan2(d.x, d.dot(upOfBun));
      const parting = Math.exp(-Math.pow(d.x / 0.035, 2)) * smoothstep(d.z + d.y * 0.7, 0.1, 0.5);
      const ridge = 0.0018 * Math.sin(around * 23) + 0.001 * Math.sin(around * 47 + 1);
      const thick = 0.036 + 0.01 * Math.abs(d.x) + ridge - 0.02 * parting;
      p.copy(headAt(d, lerp(-0.022, thick, over)));
    }
  });
  // face-framing strands
  for (const s of [-1, 1]) {
    const lock = (pts, r) => m.tube(new T.CatmullRomCurve3(pts.map(([a, y, out]) => onHead(s * a, y, out))).getPoints(12), (t) => [r * (1 - Math.pow(t, 2.2)) + 0.0012, r * 0.42 * (1 - t) + 0.001], V(s, 0, -0.5), (u, t) => [HAIR[0] + 20 + u * 40, HAIR[1] + 40 + t * 180], HEAD, { nu: 7 });
    lock([[0.1, 1.522, 0.026], [0.42, 1.495, 0.034], [0.74, 1.44, 0.03], [0.98, 1.385, 0.02], [1.08, 1.335, 0.012]], 0.015);
    lock([[0.8, 1.47, 0.034], [1.08, 1.41, 0.034], [1.2, 1.34, 0.024], [1.2, 1.275, 0.018], [1.12, 1.215, 0.022]], 0.013);
    lock([[0.24, 1.51, 0.024], [0.56, 1.462, 0.022], [0.78, 1.41, 0.014], [0.88, 1.37, 0.01]], 0.007);
    // braid from the temple, over the ear, into the bun
    const braid = new T.CatmullRomCurve3([...[[0.86, 1.475, 0.038], [1.18, 1.422, 0.05], [1.55, 1.366, 0.052], [1.95, 1.318, 0.05], [2.35, 1.28, 0.05]].map(([a, y, out]) => onHead(s * a, y, out)), V(s * 0.08, 1.262, -0.205)]);
    const strand = 58;
    for (const phase of [0, 1, 2]) {
      const pts = Array.from({ length: strand + 1 }, (_, i) => {
        const t = i / strand;
        const p = braid.getPointAt(t);
        const tan = braid.getTangentAt(t);
        const out = V(p.x, (p.y - HEAD_Y) * 0.8, p.z).normalize();
        const across = V(0, 0, 0).crossVectors(tan, out).normalize();
        const turn = t * Math.PI * 2 * 4.5 + (phase * Math.PI * 2) / 3;
        const size = smoothstep(t, -0.08, 0.16);
        return p.addScaledVector(across, Math.sin(turn) * 0.0155 * size).addScaledVector(out, Math.sin(turn * 2) * 0.0075 * size);
      });
      m.tube(pts, (t) => 0.0125 * (0.45 + 0.55 * smoothstep(t, 0, 0.16)), V(0, 1, 0), (u, t) => [HAIR[0] + 60 + u * 120, HAIR[1] + 60 + ((t * 5) % 1) * 90], HEAD, { nu: 7, shade: (u) => 0.9 + 0.1 * Math.cos(u * Math.PI * 2) });
    }
  }
  // bun: a coiled rope of hair around a round heart
  m.ellipsoid(bunAt.clone().add(V(0, -0.012, -0.028)), [0.066, 0.056, 0.052], (d) => [HAIR[0] + 30 + (d.x + 1) * 90, HAIR[1] + 60 + (1 - d.y) * 60], HEAD, { nu: 20, nv: 12 });
  const coil = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2 + Math.PI / 2;
    return bunAt.clone().add(V(Math.cos(a) * 0.075, Math.sin(a) * 0.062 - 0.006, -0.004));
  });
  m.tube(coil, () => 0.036, V(0, 0, 1), (u, t) => [HAIR[0] + 10 + ((u * 0.5 + t * 6) % 1) * 236, HAIR[1] + 70 + u * 110], HEAD, { nu: 10, caps: false });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26; // strands crossing the coil give it its twist
    const c = bunAt.clone().add(V(Math.cos(a) * 0.075, Math.sin(a) * 0.062 - 0.006, -0.022));
    m.ellipsoid(c, [0.034, 0.0165, 0.0245], (d) => [HAIR[0] + 128 + d.y * 50, HAIR[1] + 84 + d.x * 40], HEAD, { nu: 10, nv: 7, quat: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a + 0.75), shade: (d) => 0.86 + 0.14 * -d.z });
  }

  // ---- ribbon: a band over the bun and two long tails
  const ribbonUv = (u, t) => [RIBBON[0] + 4 + t * (RIBBON[2] - 8), RIBBON[1] + 4 + (0.5 - Math.cos(u * Math.PI * 2) * 0.5) * (RIBBON[3] - 8)];
  const plainRibbon = (u, t) => [RIBBON[0] + 10 + t * 100, RIBBON[1] + 8 + (0.5 - Math.cos(u * Math.PI * 2) * 0.5) * 64];
  m.tube(new T.CatmullRomCurve3([V(0, 1.338, -0.165), V(0, 1.352, -0.215), V(0, 1.325, -0.256), V(0, 1.28, -0.265)]).getPoints(8), () => [0.034, 0.008], V(1, 0, 0), plainRibbon, HEAD, { nu: 10 });
  const ribbonWeights = (p) => {
    const a = smoothstep(p.y, 1.0, 1.1);
    const b = smoothstep(p.y, 0.77, 0.88);
    return { Head: smoothstep(p.y, 1.2, 1.27), Ribbon1: a * (1 - smoothstep(p.y, 1.2, 1.27)), Ribbon2: b * (1 - a), Ribbon3: 1 - b };
  };
  for (const [s, end, back] of [[-1, 0.66, 0], [1, 0.56, 0.012]]) {
    const pts = new T.CatmullRomCurve3([V(s * 0.006, 1.275, -0.235 - back), V(s * 0.012, 1.15, -0.262 - back), V(s * 0.02, 0.98, -0.272 - back), V(s * 0.027, 0.8, -0.3 - back), V(s * 0.034, end, -0.345 - back)]).getPoints(24);
    m.tube(pts, (t) => [lerp(0.02, 0.036, smoothstep(t, 0, 0.45)) * (1 - 0.55 * smoothstep(t, 0.94, 1)), 0.0035], V(1, 0, 0.12 * s), ribbonUv, ribbonWeights, { nu: 8 });
  }

  // ---- jade butterfly on its gold pin
  const pinY = 1.243;
  const pinZ = -0.226;
  m.tube([V(-0.25, pinY, pinZ), V(-0.1, pinY, pinZ), V(0.1, pinY, pinZ), V(0.225, pinY, pinZ), V(0.238, pinY, pinZ)], (t) => (t > 0.95 ? 0.003 : 0.0062), V(0, 1, 0), flat('gold'), HEAD, { nu: 8 });
  m.ellipsoid(V(-0.236, pinY, pinZ), [0.014, 0.0095, 0.0095], sw('goldDeep'), HEAD, { nu: 10, nv: 6 });
  const fly = V(-0.268, pinY + 0.006, pinZ + 0.012);
  const wing = (s, tall, lobes) => {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, s * -0.42, 0));
    lobes.forEach(([x, y, rx, ry, tilt]) => m.ellipsoid(fly.clone().add(V(s * x, y, 0).applyQuaternion(q)), [rx, ry, 0.0042], (d) => sw(Math.hypot(d.x, d.y) > 0.8 ? 'jadeDeep' : 'jade'), HEAD, { nu: 14, nv: 8, quat: q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), s * tilt)) }));
  };
  for (const s of [-1, 1]) {
    wing(s, 1, [[0.03, 0.02, 0.032, 0.021, 0.62], [0.022, -0.017, 0.022, 0.016, -0.62]]);
    m.tube(new T.CatmullRomCurve3([V(0, 0.018, 0.003), V(s * 0.008, 0.036, 0.004), V(s * 0.019, 0.043, 0.004)].map((p) => p.add(fly))).getPoints(5), () => 0.0016, V(1, 0, 0), flat('gold'), HEAD, { nu: 5 });
    m.ellipsoid(fly.clone().add(V(s * 0.03, 0.021, 0.0055)), [0.008, 0.008, 0.003], sw('gold'), HEAD, { nu: 8, nv: 5 });
  }
  m.ellipsoid(fly.clone().add(V(0, 0, 0.003)), [0.0055, 0.024, 0.0065], sw('gold'), HEAD, { nu: 8, nv: 7 });

  // ---- chima
  m.onSkirt = 1;
  m.grid(100, 18, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.925, 0.125, v);
    const p = skirtAt(a, y);
    return {
      p,
      uv: [SKIRT[0] + 2 + (Math.abs(a) / Math.PI) * (SKIRT[2] - 4), SKIRT[1] + 3 + v * (SKIRT[3] - 6)],
      w: skirtWeights(p),
      shade: (0.86 + 0.14 * smoothstep(folds(a), -1, 0.5)) * (0.84 + 0.16 * smoothstep(v, 0.03, 0.2))
    };
  });
  m.onSkirt = 2;
  m.grid(56, 3, (u, v) => { // lining, seen from below when she sits or dances
    const a = (u - 0.5) * Math.PI * 2;
    const p = skirtAt(a, lerp(0.125, 0.5, v), -0.004 - 0.09 * v);
    return { p, uv: sw('skinDeep'), w: skirtWeights(p), shade: 0.6 };
  }, { flip: true });

  m.onSkirt = 0;

  // ---- vest
  m.grid(44, 14, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const y = lerp(0.868, 1.146, v);
    const p = torsoAt(a, y);
    return { p, uv: [VEST[0] + 2 + u * (VEST[2] - 4), VEST[1] + VEST[3] - 3 - v * (VEST[3] - 6)], w: torsoWeights(p), shade: 0.9 + 0.1 * smoothstep(v, 0, 0.25) };
  });
  m.grid(40, 1, (u, v) => { // turned-in edge at the waist
    const a = (u - 0.5) * Math.PI * 2;
    const p = torsoAt(a, 0.868, -0.022 * v);
    return { p, uv: sw('sageDeep'), w: torsoWeights(p), shade: 0.7 };
  }, { flip: true });
  // collars: bands that follow the body, white under plum, her left side over the right
  const collar = (stops, width, lift, key) => {
    const path = new T.CatmullRomCurve3(stops.map(([x, y, back]) => {
      const r = torsoHalf(y);
      const a = Math.asin(clamp(x / r, -1, 1));
      return torsoAt(back ? Math.PI - a : a, y, lift);
    }));
    const pts = path.getPoints(26);
    m.grid(4, 26, (u, v, i, j) => {
      const p = pts[j].clone();
      const tan = pts[Math.min(26, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize();
      const out = V(p.x, 0.02, p.z).normalize();
      const across = V(0, 0, 0).crossVectors(tan, out).normalize();
      const k = (u - 0.5) * 2;
      p.addScaledVector(across, k * width).addScaledVector(out, 0.0055 * (1 - k * k * k * k) - 0.004);
      return { p, uv: sw(key), w: torsoWeights(p), shade: 0.92 + 0.08 * (1 - k * k) };
    }, { flip: true });
  };
  const neckBack = [[0, 1.148, 1], [0.034, 1.146, 1], [0.05, 1.14, 0]];
  const mirrored = (list) => list.map(([x, ...rest]) => [-x, ...rest]);
  collar([...mirrored(neckBack), [-0.044, 1.112, 0], [-0.02, 1.07, 0], [0.012, 1.03, 0]], 0.011, 0.004, 'white');
  collar([...neckBack, [0.044, 1.112, 0], [0.02, 1.07, 0], [-0.012, 1.03, 0]], 0.011, 0.006, 'white');
  const neckWide = [[0, 1.136, 1], [0.045, 1.132, 1], [0.064, 1.124, 0]];
  collar([...mirrored(neckWide), [-0.06, 1.098, 0], [-0.036, 1.055, 0], [-0.004, 1.01, 0]], 0.0135, 0.005, 'plum');
  collar([...neckWide, [0.06, 1.098, 0], [0.036, 1.055, 0], [0, 1.004, 0], [-0.03, 0.968, 0]], 0.0135, 0.008, 'plum');

  // bow (goreum): knot, one loop, two tails lying on the skirt
  const chest = (x, y, out) => torsoAt(Math.asin(clamp(x / torsoHalf(y), -1, 1)), y, out);
  const SPINE = { Spine: 1 };
  m.ellipsoid(chest(-0.022, 0.985, 0.017), [0.017, 0.015, 0.012], sw('plum'), SPINE, { nu: 10, nv: 7 });
  const loop = new T.CatmullRomCurve3([chest(-0.02, 0.988, 0.02), chest(0.022, 1.0, 0.032), chest(0.056, 0.99, 0.027), chest(0.05, 0.976, 0.018), chest(-0.016, 0.98, 0.014)]);
  m.tube(loop.getPoints(16), () => [0.0145, 0.004], V(0, 1, 0), flat('plum'), SPINE, { nu: 8, shade: (u, t) => (t < 0.5 ? 1 : 0.78) });
  m.onSkirt = 1;
  for (const [x, end, lift] of [[-0.044, 0.7, 0.022], [-0.068, 0.62, 0.016]]) {
    const pts = [chest(-0.026, 0.98, 0.016), chest(-0.036, 0.93, 0.016), chest(x, 0.88, 0.018)];
    for (const y of [0.83, 0.76, 0.69, 0.62]) if (y >= end) pts.push(skirtAt(Math.asin(clamp((x * 1.35) / skirtHalf(y), -1, 1)), y, lift));
    m.tube(new T.CatmullRomCurve3(pts).getPoints(16), (t) => [lerp(0.011, 0.018, t), 0.003], V(1, 0, 0), flat('plum'), (p) => {
      const k = smoothstep(p.y, 0.84, 0.92);
      return { Spine: k, SkirtFront: 1 - k };
    }, { nu: 8, shade: (u) => 0.88 + 0.12 * Math.sin(u * Math.PI * 2) });
  }

  m.onSkirt = 0;

  // ---- arms
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Left' : 'Right';
    const [UA, FA, HA] = [`${side}UpperArm`, `${side}Forearm`, `${side}Hand`];
    const at = (x, y, z = 0) => V(s * x, y, z);
    const armWeights = (p) => {
      const x = Math.abs(p.x) + (1 - p.y) * 0.35;
      const upper = smoothstep(x, 0.085, 0.17);
      const fore = smoothstep(x, 0.255, 0.335);
      return { Spine: 1 - upper, [UA]: upper * (1 - fore), [FA]: upper * fore };
    };
    const sleeve = new T.CatmullRomCurve3([at(0.075, 1.054), at(0.125, 1.026), at(0.19, 0.972), at(0.262, 0.905), at(0.32, 0.856), at(0.352, 0.829)]).getPoints(20);
    m.tube(sleeve, (t) => curve([[0, 0.05], [0.2, 0.066], [0.5, 0.061], [0.8, 0.063], [1, 0.057]])(t), V(0, 0, 1), flat('cream'), armWeights, {
      nu: 18,
      shade: (u, t) => 0.93 + 0.07 * Math.sin(t * 24 + Math.sin(u * Math.PI * 2) * 2.4) * smoothstep(t, 0.15, 0.4)
    });
    const cuffAxis = [at(0.333, 0.845), at(0.342, 0.8375), at(0.376, 0.809), at(0.381, 0.805), at(0.372, 0.8125)];
    m.tube(cuffAxis, (t) => [0.0585, 0.0615, 0.062, 0.059, 0.05][Math.round(t * 4)], V(0, 0, 1), (u, t) => (t > 0.7 ? [CUFF[0] + 60, CUFF[1] + 2] : [CUFF[0] + 2 + u * (CUFF[2] - 4), CUFF[1] + 4 + clamp(t * 2, 0, 1) * (CUFF[3] - 8)]), { [FA]: 1 }, { nu: 24 });

    // hand: palm, four fingers and a thumb
    const dir = at(0.766, -0.643).normalize();
    const palmUp = V(0, 0, 1);
    const across = V(0, 0, 0).crossVectors(dir, palmUp).multiplyScalar(s); // back of the hand
    const from = at(0.372, 0.8125);
    const spot = (f, z, b = 0) => from.clone().addScaledVector(dir, f).add(V(0, 0, z)).addScaledVector(across, b);
    const HANDW = { [HA]: 1 };
    m.tube([spot(-0.01, 0), spot(0.02, 0), spot(0.045, 0), spot(0.068, 0.001)], (t) => [curve([[0, 0.02], [0.4, 0.025], [0.75, 0.028], [1, 0.024]])(t), 0.0145], V(0, 0, 1), flat('skin'), HANDW, { nu: 12 });
    [[-0.019, 0.034, 0.0068], [-0.0065, 0.043, 0.0074], [0.0065, 0.045, 0.0076], [0.0195, 0.04, 0.0074]].forEach(([z, len, r]) => {
      const bend = -0.006;
      m.tube([spot(0.055, z * 0.95), spot(0.066 + len * 0.45, z * 1.1, bend * 0.4), spot(0.066 + len, z * 1.18, bend * 1.6), spot(0.069 + len, z * 1.18, bend * 1.8)], (t) => [r, r * 1.02, r * 0.8, r * 0.35][Math.round(t * 3)], V(0, 0, 1), flat('skin'), HANDW, { nu: 8, shade: () => 0.97 });
    });
    m.tube([spot(0.012, 0.018, -0.002), spot(0.036, 0.034, -0.007), spot(0.057, 0.041, -0.012), spot(0.061, 0.0415, -0.013)], (t) => [0.0095, 0.009, 0.0072, 0.003][Math.round(t * 3)], V(0, 0, 1), flat('skin'), HANDW, { nu: 8, shade: () => 0.97 });
  }

  // ---- legs: white socks and embroidered shoes with turned-up toes
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Left' : 'Right';
    const x = s * 0.066;
    m.tube([V(x, 0.45, 0), V(x, 0.3, 0), V(x, 0.14, 0), V(x, 0.055, 0.004)], (t) => lerp(0.044, 0.036, t), V(1, 0, 0), flat('sock'), (p) => {
      const k = smoothstep(p.y, 0.09, 0.15);
      return { [`${side}Thigh`]: k, [`${side}Foot`]: 1 - k };
    }, { nu: 12 });
    const footW = { [`${side}Foot`]: 1 };
    const shoe = (grow, key) => m.ellipsoid(V(x, 0.04, 0.034), [0.045 + grow, 0.045, 0.094 + grow], key ? sw(key) : (d) => [SHOE[0] + 64 + d.z * 58, SHOE[1] + 34 - d.y * 26], footW, {
      nu: 20,
      nv: 12,
      warp: (p, d) => {
        const toe = smoothstep(d.z, 0.25, 1);
        p.x *= 1 - 0.3 * toe * toe;
        if (key) p.y = clamp(p.y, -0.04, -0.031) + 0.012 * toe * toe;
        else p.y = Math.max(p.y, -0.034) * (1 - 0.35 * smoothstep(d.z, -0.1, 0.75) * (d.y > 0 ? 1 : 0)) + 0.02 * toe * toe * (d.y > -0.3 ? 1 : 0.4);
      }
    });
    shoe(0, null);
    shoe(0.003, 'sole');
    m.ellipsoid(V(x, 0.064, 0.128), [0.007, 0.013, 0.008], sw('shoe'), footW, { nu: 8, nv: 6 });
  }

  m.onSkirt = 1;
  // ---- norigae at the waist: gold knots, a jade flower, two tassels
  const hang = (y, out) => skirtAt(Math.asin(clamp(0.112 / skirtHalf(y), -1, 1)), y, out);
  const swing = (p) => (p.y > 0.845 ? { SkirtFront: 0.6, Pelvis: 0.4 } : { Tassel: 1 });
  const TASSEL = { Tassel: 1 };
  m.tube([0.9, 0.86, 0.82, 0.77, 0.72, 0.67].map((y) => hang(y, 0.022)), () => 0.0032, V(1, 0, 0), flat('gold'), swing, { nu: 6 });
  const knot = (y, r) => {
    const c = hang(y, 0.026);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const loopPts = Array.from({ length: 11 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return c.clone().add(V((dx * 0.62 + Math.cos(a) * 0.46) * r, (dy * 0.62 + Math.sin(a) * 0.46) * r, 0.002));
      });
      m.tube(loopPts, () => r * 0.13, V(0, 0, 1), flat('gold'), TASSEL, { nu: 6, caps: false });
    }
    m.ellipsoid(c.clone().add(V(0, 0, 0.003)), [r * 0.32, r * 0.32, r * 0.24], sw('goldDeep'), TASSEL, { nu: 8, nv: 5 });
  };
  knot(0.838, 0.021);
  knot(0.722, 0.021);
  const jade = hang(0.781, 0.03);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.ellipsoid(jade.clone().add(V(Math.cos(a) * 0.021, Math.sin(a) * 0.021, 0)), [0.0165, 0.0165, 0.0075], (d) => sw(d.z > 0.75 ? 'jade' : 'jadeDeep'), TASSEL, { nu: 10, nv: 8 });
  }
  m.ellipsoid(jade.clone().add(V(0, 0, 0.005)), [0.011, 0.011, 0.007], sw('gold'), TASSEL, { nu: 10, nv: 6 });
  for (const dx of [-0.012, 0.013]) {
    const top = hang(0.692, 0.028).add(V(dx, 0, 0));
    m.ellipsoid(top, [0.0105, 0.014, 0.0105], sw('gold'), TASSEL, { nu: 10, nv: 6 });
    const end = hang(0.535, 0.03).add(V(dx * 1.5, 0, 0));
    m.tube([top.clone().add(V(0, -0.008, 0)), top.clone().lerp(end, 0.3), top.clone().lerp(end, 0.7), end], (t) => lerp(0.0095, 0.0155, t), V(1, 0, 0), flat('tassel'), TASSEL, { nu: 14, shade: (u, t) => (t > 0.99 ? 0.7 : 0.88 + 0.12 * Math.sin(u * Math.PI * 14)) });
  }

  m.onSkirt = 0;

  // ---- round fan, held by the right hand (shrunk away while the hand is needed)
  const FANW = { Fan: 1 };
  const f = V(...SKELETON.Fan.slice(1));
  m.tube([f.clone().add(V(0, -0.055, 0)), f, f.clone().add(V(0, 0.075, 0)), f.clone().add(V(0, 0.262, 0))], (t) => (t < 0.7 ? 0.0065 : 0.003), V(1, 0, 0), flat('wood'), FANW, { nu: 8 });
  const disc = f.clone().add(V(0, 0.172, 0));
  m.ellipsoid(disc, [0.1, 0.1, 0.003], (d) => [FAN[0] + 64 + d.x * 60, FAN[1] + 64 - d.y * 60], FANW, { nu: 24, nv: 6 });
  m.tube(Array.from({ length: 25 }, (_, i) => disc.clone().add(V(Math.cos((i / 24) * Math.PI * 2) * 0.1, Math.sin((i / 24) * Math.PI * 2) * 0.1, 0))), () => 0.0045, V(0, 0, 1), flat('wood'), FANW, { nu: 6, caps: false });
  m.tube([f.clone().add(V(0, -0.055, 0)), f.clone().add(V(0.002, -0.1, 0))], () => 0.0018, V(1, 0, 0), flat('gold'), FANW, { nu: 5 });
  m.tube([f.clone().add(V(0.002, -0.095, 0)), f.clone().add(V(0.002, -0.15, 0))], (t) => lerp(0.005, 0.009, t), V(1, 0, 0), flat('tassel'), FANW, { nu: 9 });

  return m.build();
}

let geometry = null;
/** A fresh skinned copy; geometry and texture are shared between the players. */
export function buildHerbalistModel() {
  const { root, list, index } = createAvatarSkeleton(SKELETON);
  geometry ??= buildGeometry(index);
  const mesh = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial({ map: paintTexture(), vertexColors: true }));
  mesh.name = 'Herbalist';
  const group = new T.Group();
  group.add(root, mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(list));
  return group;
}

// ---------------------------------------------------------------------------- movement of her own parts
function createExtras() {
  let still = 0;
  let fan = 0;
  let drag = 0;
  const toward = (from, to, k) => from + (to - from) * k;
  const q = new T.Quaternion();
  const facing = new T.Quaternion();
  const tilt = new T.Euler();
  return (b, { dt, time, walk, speed, sit, floorSit, emote, handsFree }) => {
    // On the floor she kneels: shins tucked back under the skirt
    if (floorSit > 0.01) {
      for (const side of ['Left', 'Right']) {
        b[`${side}Thigh`].rotation.x = toward(b[`${side}Thigh`].rotation.x, 1.42, floorSit);
        b[`${side}Foot`].rotation.x = toward(b[`${side}Foot`].rotation.x, 0.9, floorSit);
      }
    }
    // Ribbon: trails behind at speed, hangs straight when she bends forward
    drag = toward(drag, speed, Math.min(1, dt * 4));
    const lean = b.Spine.rotation.x + b.Neck.rotation.x + b.Head.rotation.x + b.Pelvis.rotation.x;
    const air = Math.sin(time * 1.7) * 0.03 + Math.sin(time * 2.9 + 1) * 0.015;
    b.Ribbon1.rotation.x = -lean * 0.85 + drag * 0.2 + air;
    b.Ribbon2.rotation.x = drag * (0.24 + 0.08 * Math.sin(time * 7)) + air * 1.3 + sit * 0.1;
    b.Ribbon3.rotation.x = drag * (0.22 + 0.13 * Math.sin(time * 7 - 0.9)) + air * 1.7 + sit * 0.5;
    b.Ribbon1.rotation.z = -b.Head.rotation.z * 0.8 - walk * 0.05 * speed;
    b.Ribbon2.rotation.z = -walk * 0.08 * speed + air;
    b.Ribbon3.rotation.z = -walk * 0.1 * speed - air;
    b.Tassel.rotation.z = walk * 0.14 * speed + Math.sin(time * 1.9) * 0.025;
    b.Tassel.rotation.x = -Math.abs(walk) * 0.1 * speed;

    // Fan: comes out after a few quiet seconds, and to hide a laugh
    const idle = handsFree && speed < 0.06 && sit < 0.05;
    still = idle && !emote ? still + dt : 0;
    fan = toward(fan, idle && (still > 3.5 || emote === 'laugh') ? 1 : 0, Math.min(1, dt * 5));
    const size = smoothstep(fan, 0.15, 0.7);
    b.Fan.scale.setScalar(Math.max(0.0001, size));
    if (fan < 0.01) return;
    const sway = Math.sin(time * 2.6);
    const up = emote === 'laugh' ? 0.34 : 0;
    const pose = (bone, x, y, z) => {
      bone.rotation.x = toward(bone.rotation.x, x, fan);
      bone.rotation.y = toward(bone.rotation.y, y, fan);
      bone.rotation.z = toward(bone.rotation.z, z, fan);
    };
    pose(b.RightUpperArm, 0, 0.62, 0.36 - up);
    pose(b.RightForearm, 0, 1.05, -0.5 - up);
    pose(b.RightHand, 0, 0.35, -0.2);
    // Upright in front of her, whatever the arm does
    b.RightHand.updateWorldMatrix(true, false);
    b.RightHand.getWorldQuaternion(q).invert();
    b.Root.getWorldQuaternion(facing);
    b.Fan.quaternion.copy(q).multiply(facing).multiply(q.setFromEuler(tilt.set(0.12 + sway * 0.1, 0.35, emote === 'laugh' ? -0.35 : 0.3 + sway * 0.05)));
  };
}

export const HERBALIST_OUTFITS = [{ id: 'sage-crane', name: 'Sage & Coral Chima', skirtTint: null }];

export function buildHerbalistAvatar(scene) {
  return createRiggedCharacterAvatar(scene, {
    buildModel: buildHerbalistModel,
    animateExtras: createExtras(),
    skirtPools: 0.27,
    shaderKey: 'herbalist',
    faceSpec: {
      eyeX: EYE.x + 0.002,
      eyeY: EYE.y + 0.002,
      eyeRx: 0.047,
      eyeRy: 0.037,
      eyeMinZ: 0.08,
      skinCol: COLOURS.skin,
      lashCol: '#241a1f',
      blushCol: '#f0938f'
    },
    armRelaxZ: 0.44,
    sitDropY: 0.27,
    outfits: HERBALIST_OUTFITS,
    storageKey: 'hir_garden_wardrobe_herbal_v1',
    loadWardrobeFn: () => ({ outfitId: HERBALIST_OUTFITS[0].id, headbandId: null })
  });
}
