import * as T from 'three';

/**
 * Painted leaf and blossom cards, and bark. Everything is drawn here, no image files.
 * Cards are painted in light values; the plants' vertex colours give them their hue.
 *
 * Card sheet layout (0..1, y down): three clusters, then the last quarter:
 *   (0,0) (.5,0) (0,.5) clusters · (.5,.5) and (.5,.75) two small extras · (.75,.5) one round flower head
 */
const TAU = Math.PI * 2;
const SIZE = 1024;
const HALF = SIZE / 2;

const cell = (x, y, s) => ({ u0: x + 0.003, v0: y + 0.003, u1: x + s - 0.003, v1: y + s - 0.003 });
export const CLUSTERS = [cell(0, 0, 0.5), cell(0.5, 0, 0.5), cell(0, 0.5, 0.5)];
export const EXTRAS = [cell(0.5, 0.5, 0.25), cell(0.5, 0.75, 0.25)];
export const HEAD = cell(0.75, 0.5, 0.25);

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sheet(size = SIZE) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d', { willReadFrequently: true });
}

const grey = (v, warm = 0) => `rgb(${Math.min(255, Math.round(v + warm))},${Math.min(255, Math.round(v))},${Math.min(255, Math.round(v - warm))})`;

/** Transparent pixels keep a matching colour, so that small mip levels never get dark or white fringes. */
function toCards(ctx, bleed, aniso) {
  const d = new Uint8Array(ctx.getImageData(0, 0, SIZE, SIZE).data.buffer.slice(0));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 24) {
      d[i] = bleed[0];
      d[i + 1] = bleed[1];
      d[i + 2] = bleed[2];
    }
  }
  const tex = new T.DataTexture(d, SIZE, SIZE, T.RGBAFormat);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(4, aniso);
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Runs paint(cx, cy) once per cluster cell, clipped to it. */
function eachCluster(ctx, paint) {
  [[0, 0], [HALF, 0], [0, HALF]].forEach(([x, y], i) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, y + 4, HALF - 8, HALF - 8);
    ctx.clip();
    paint(x + HALF / 2, y + HALF / 2, i);
    ctx.restore();
  });
}

/** Soft shade on what is already painted, so that the next leaf or flower stands in front of it. */
function shadeBehind(ctx, x, y, r, color) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// ------------------------------------------------------------------ cherry
function cherryFlower(ctx, rng, x, y, r, lean, tilt, tone) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(tilt, 1); // seen from the side the flower gets narrow along its lean
  ctx.rotate(rng() * TAU);
  for (let p = 0; p < 5; p++) {
    ctx.save();
    ctx.rotate((p / 5) * TAU + (rng() - 0.5) * 0.14);
    const l = r * (0.93 + rng() * 0.12);
    const v = tone * (0.95 + rng() * 0.07);
    const c = (R, G, B) => `rgb(${Math.min(255, Math.round(R * v))},${Math.min(255, Math.round(G * v))},${Math.min(255, Math.round(B * v))})`;
    const g = ctx.createLinearGradient(0, 0, 0, l);
    g.addColorStop(0, c(214, 142, 172));
    g.addColorStop(0.26, c(240, 200, 218));
    g.addColorStop(0.62, c(253, 236, 243));
    g.addColorStop(1, c(255, 250, 252));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, l * 0.04);
    ctx.bezierCurveTo(-l * 0.26, l * 0.22, -l * 0.62, l * 0.62, -l * 0.34, l * 0.93);
    ctx.quadraticCurveTo(-l * 0.2, l * 1.04, -l * 0.06, l * 0.97);
    ctx.lineTo(0, l * 0.86);
    ctx.lineTo(l * 0.06, l * 0.97);
    ctx.quadraticCurveTo(l * 0.2, l * 1.04, l * 0.34, l * 0.93);
    ctx.bezierCurveTo(l * 0.62, l * 0.62, l * 0.26, l * 0.22, 0, l * 0.04);
    ctx.fill();
    // One side of every petal lies in its own shade: this is what makes it look cupped
    const s = ctx.createLinearGradient(-l * 0.5, 0, l * 0.5, 0);
    s.addColorStop(0, 'rgba(196,120,160,0.30)');
    s.addColorStop(0.42, 'rgba(196,120,160,0.0)');
    ctx.fillStyle = s;
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(190,84,126,0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, TAU);
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.028);
  for (let s = 0; s < 9; s++) {
    const a = (s / 9) * TAU + rng() * 0.4;
    const d = r * (0.24 + rng() * 0.14);
    ctx.strokeStyle = 'rgba(226,138,170,0.75)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    ctx.stroke();
    ctx.fillStyle = 'rgb(255,226,158)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(1.2, r * 0.046), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function paintCherryCards(aniso) {
  const rng = makeRng(4211);
  const ctx = sheet();
  eachCluster(ctx, (cx, cy, i) => {
    // A few bunches of different size, off centre: a loose outline instead of a disc
    const bunches = Array.from({ length: 5 }, (_, k) => {
      const a = (k / 5) * TAU + i * 0.9 + rng() * 0.8;
      const d = 70 + rng() * 62;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, 52 + rng() * 44];
    });
    bunches.push([cx, cy, 86]);
    // Buds on stalks reach past the edge
    for (let k = 0; k < 9; k++) {
      const a = rng() * TAU;
      const x = cx + Math.cos(a) * 178;
      const y = cy + Math.sin(a) * 172;
      ctx.strokeStyle = 'rgb(150,120,104)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110);
      ctx.quadraticCurveTo(cx + Math.cos(a + 0.1) * 150, cy + Math.sin(a + 0.1) * 150, x, y);
      ctx.stroke();
      ctx.fillStyle = 'rgb(236,150,184)';
      ctx.beginPath();
      ctx.ellipse(x, y, 17, 12, a, 0, TAU);
      ctx.fill();
    }
    for (const [layer, count, tone] of [[0, 5, 0.84], [1, 4, 0.94], [2, 3, 1.0]]) {
      for (const [bx, by, br] of bunches) {
        for (let k = 0; k < count; k++) {
          const a = k * 2.4 + rng() * 0.9 + layer;
          const d = Math.sqrt((k + 0.4) / count) * br * (1 - layer * 0.2);
          const x = bx + Math.cos(a) * d;
          const y = by + Math.sin(a) * d - layer * 7;
          const r = 31 + rng() * 13;
          const out = Math.min(1, d / br);
          if (layer) shadeBehind(ctx, x + 3, y + 7, r * 1.35, 'rgba(196,110,150,0.36)');
          cherryFlower(ctx, rng, x, y, r, Math.atan2(y - by, x - bx), 1 - out * out * 0.42, tone * (1 - Math.max(0, (y - cy) / HALF) * 0.22));
        }
      }
    }
  });
  // Single blossoms, and a hanging pair of buds
  cherryFlower(ctx, rng, 640, 640, 104, 0, 1, 1);
  for (const [x, y, r] of [[590, 850, 40], [690, 836, 36], [640, 900, 44], [580, 940, 34], [704, 930, 38], [642, 820, 30]]) cherryFlower(ctx, rng, x, y, r, rng() * TAU, 0.7 + rng() * 0.3, 0.94 + rng() * 0.06);
  return toCards(ctx, [240, 204, 218], aniso);
}

// ------------------------------------------------------------------ pine
export function paintPineCards(aniso) {
  const rng = makeRng(5119);
  const ctx = sheet();
  const tuft = (x, y, len, tone, open) => {
    const needles = 30;
    for (let i = 0; i < needles; i++) {
      const u = (i / (needles - 1)) * 2 - 1;
      const a = -Math.PI / 2 + Math.sign(u) * Math.pow(Math.abs(u), 0.85) * open + (rng() - 0.5) * 0.1;
      const l = len * (0.8 + rng() * 0.26) * (1 - Math.abs(u) * 0.16);
      const droop = Math.sin(a + Math.PI / 2) * l * 0.12;
      const ex = x + Math.cos(a) * l;
      const ey = y + Math.sin(a) * l + Math.abs(droop);
      const mx = x + Math.cos(a) * l * 0.5;
      const my = y + Math.sin(a) * l * 0.5 - Math.abs(droop) * 0.25;
      const v = tone * (0.86 + rng() * 0.18);
      const g = ctx.createLinearGradient(x, y, ex, ey);
      g.addColorStop(0, grey(112 * v, 6));
      g.addColorStop(0.45, grey(196 * v, 2));
      g.addColorStop(1, grey(250 * v, 6));
      ctx.strokeStyle = g;
      ctx.lineCap = 'round';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    }
    // Spring candle
    ctx.strokeStyle = grey(236 * tone, 22);
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + (rng() - 0.5) * 8, y - len * 0.42);
    ctx.stroke();
  };
  eachCluster(ctx, (cx, cy) => {
    for (const [count, spread, tone, dy] of [[5, 122, 0.66, 66], [4, 96, 0.84, 92], [3, 58, 1.0, 122]]) {
      for (let k = 0; k < count; k++) {
        const u = (k / (count - 1)) * 2 - 1;
        const x = cx + u * spread + (rng() - 0.5) * 20;
        const y = cy + dy - Math.abs(u) * 18 + (rng() - 0.5) * 26;
        if (tone > 0.7) shadeBehind(ctx, x, y - 40, 110, 'rgba(30,40,34,0.30)');
        tuft(x, y, 128 + rng() * 40, tone, 1.62);
      }
    }
  });
  return toCards(ctx, [160, 162, 148], aniso);
}

// ------------------------------------------------------------------ maple
const MAPLE_LOBES = [[-1.95, 0.4], [-1.24, 0.7], [-0.6, 0.92], [0, 1], [0.6, 0.92], [1.24, 0.7], [1.95, 0.4]];

function mapleLeaf(ctx, x, y, r, ang, tone, squash) {
  const ray = (a, d) => [Math.sin(a) * d * r, -Math.cos(a) * d * r];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(squash, 1);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.1);
  MAPLE_LOBES.forEach(([a, d], i) => {
    // Shoulder, long tip, shoulder, then the notch before the next finger
    ctx.lineTo(...ray(a - 0.2, d * 0.56));
    ctx.lineTo(...ray(a, d));
    ctx.lineTo(...ray(a + 0.2, d * 0.56));
    const next = MAPLE_LOBES[i + 1];
    if (next) ctx.lineTo(...ray((a + next[0]) / 2, 0.27));
  });
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r);
  g.addColorStop(0, grey(176 * tone, 6));
  g.addColorStop(0.5, grey(216 * tone, 8));
  g.addColorStop(1, grey(250 * tone, 10));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(255,240,214,${0.45 * tone})`;
  ctx.lineWidth = Math.max(1.4, r * 0.03);
  for (const [a, d] of MAPLE_LOBES) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(...ray(a, d * 0.82));
    ctx.stroke();
  }
  ctx.restore();
}

export function paintMapleCards(aniso) {
  const rng = makeRng(8123);
  const ctx = sheet();
  eachCluster(ctx, (cx, cy) => {
    for (const [count, spread, tone] of [[15, 176, 0.62], [12, 150, 0.82], [8, 112, 1.0]]) {
      for (let k = 0; k < count; k++) {
        const a = k * 2.4 + rng() * 0.7;
        const d = Math.sqrt((k + 0.4) / count) * spread;
        const x = cx + Math.cos(a) * d;
        const y = cy + Math.sin(a) * d * 0.86;
        const r = 62 + rng() * 18;
        if (tone > 0.7) shadeBehind(ctx, x, y + 8, r * 1.15, 'rgba(60,24,30,0.34)');
        // Tips point outward and hang a little, as on a real twig
        mapleLeaf(ctx, x, y, r, a + Math.PI / 2 + (Math.PI - ((a + Math.PI / 2) % TAU)) * 0.25 + (rng() - 0.5) * 0.7, tone * (0.92 + rng() * 0.1), 0.72 + rng() * 0.28);
      }
    }
  });
  for (const y of [640, 896]) mapleLeaf(ctx, 640, y + 14, 112, 0, 1, 1);
  return toCards(ctx, [196, 184, 170], aniso);
}

// ------------------------------------------------------------------ shrubs
function ovalLeaf(ctx, rng, x, y, len, ang, tone, wide) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w = len * wide;
  const g = ctx.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, grey(140 * tone, -4));
  g.addColorStop(0.55, grey(206 * tone, 0));
  g.addColorStop(1, grey(246 * tone, 4));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.22, -w * 1.1, len * 0.7, -w, len, 0);
  ctx.bezierCurveTo(len * 0.7, w, len * 0.22, w * 1.1, 0, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(24,44,34,0.24)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.22, w * 1.1, len * 0.7, w, len, 0);
  ctx.quadraticCurveTo(len * 0.5, w * 0.08, 0, 0);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,255,232,${0.5 * tone})`;
  ctx.lineWidth = Math.max(1.4, len * 0.026);
  ctx.beginPath();
  ctx.moveTo(len * 0.05, 0);
  ctx.lineTo(len * 0.92, 0);
  for (const t of [0.3, 0.5, 0.7]) {
    ctx.moveTo(len * t, 0);
    ctx.lineTo(len * (t + 0.14), -w * 0.62 * (1.1 - t * 0.5));
    ctx.moveTo(len * t, 0);
    ctx.lineTo(len * (t + 0.14), w * 0.62 * (1.1 - t * 0.5));
  }
  ctx.stroke();
  ctx.restore();
}

function azalea(ctx, rng, x, y, r, turn) {
  for (let p = 0; p < 5; p++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn + (p / 5) * TAU);
    const g = ctx.createLinearGradient(0, 0, 0, r);
    g.addColorStop(0, 'rgb(196,120,150)');
    g.addColorStop(0.4, 'rgb(236,196,212)');
    g.addColorStop(1, 'rgb(255,244,248)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.66, r * 0.26, -r * 0.62, r * 1.0, -r * 0.2, r * 0.98);
    ctx.quadraticCurveTo(-r * 0.06, r * 0.9, r * 0.04, r);
    ctx.quadraticCurveTo(r * 0.2, r * 0.9, r * 0.26, r * 0.97);
    ctx.bezierCurveTo(r * 0.62, r * 0.96, r * 0.66, r * 0.26, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(176,86,124,0.38)';
    ctx.lineWidth = Math.max(1.5, r * 0.025);
    ctx.stroke();
    if (p === 0 || p === 4) {
      ctx.fillStyle = 'rgba(176,54,104,0.5)';
      for (let k = 0; k < 9; k++) {
        ctx.beginPath();
        ctx.arc((rng() - 0.5) * r * 0.4, r * (0.24 + rng() * 0.36), r * 0.025, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.lineWidth = Math.max(2, r * 0.035);
  for (let s = 0; s < 6; s++) {
    const a = turn + 1.2 + s * 0.28;
    const ex = x + Math.cos(a) * r * (0.5 + rng() * 0.14);
    const ey = y + Math.sin(a) * r * (0.5 + rng() * 0.14);
    ctx.strokeStyle = 'rgb(255,226,232)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + ex) / 2 + 6, (y + ey) / 2 - 8, ex, ey);
    ctx.stroke();
    ctx.fillStyle = 'rgb(196,120,96)';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.04, 0, TAU);
    ctx.fill();
  }
}

export function paintShrubCards(aniso) {
  const rng = makeRng(7339);
  const ctx = sheet();
  // Two sheets of small azalea whorls, one of broad hydrangea leaves
  eachCluster(ctx, (cx, cy, i) => {
    const broad = i === 2;
    const layers = broad ? [[8, 120, 0.62], [7, 92, 0.84], [5, 46, 1.0]] : [[17, 172, 0.6], [14, 146, 0.8], [9, 104, 1.0]];
    for (const [count, spread, tone] of layers) {
      for (let k = 0; k < count; k++) {
        const a = k * 2.4 + rng() * 0.7;
        const d = Math.sqrt((k + 0.4) / count) * spread;
        const x = cx + Math.cos(a) * d;
        const y = cy + Math.sin(a) * d;
        if (tone > 0.7) shadeBehind(ctx, x, y + 6, broad ? 120 : 62, 'rgba(18,34,28,0.34)');
        if (broad) ovalLeaf(ctx, rng, x, y, 118 + rng() * 22, a + (rng() - 0.5) * 0.7, tone, 0.34);
        else {
          // A whorl: five or six leaves around one twig end
          const n = 5 + Math.floor(rng() * 2);
          const turn = rng() * TAU;
          for (let l = 0; l < n; l++) ovalLeaf(ctx, rng, x, y, 46 + rng() * 14, turn + (l / n) * TAU + (rng() - 0.5) * 0.3, tone * (0.9 + rng() * 0.12), 0.25);
        }
      }
    }
  });
  azalea(ctx, rng, 640, 640, 118, 0.3);
  // Three azaleas together
  for (const [x, y, r, t] of [[598, 850, 74, 0.1], [690, 868, 72, 1.1], [636, 942, 72, 2.0]]) {
    shadeBehind(ctx, x, y, r * 1.2, 'rgba(150,60,104,0.4)');
    azalea(ctx, rng, x, y, r, t);
  }
  // Hydrangea head: a ball of small four-petal flowers
  const [hx, hy, hr] = [896, 640, 92];
  const florets = [];
  for (let k = 0; k < 46; k++) {
    const y = 1 - ((k + 0.5) / 46) * 1.02;
    const s = Math.sqrt(Math.max(0, 1 - y * y));
    const a = k * 2.39996;
    florets.push([Math.cos(a) * s, Math.sin(a) * s, y]);
  }
  florets.sort((a, b) => a[2] - b[2]);
  for (const [fx, fy, fz] of florets) {
    const x = hx + fx * hr * (0.92 + rng() * 0.1);
    const y = hy + fy * hr * (0.92 + rng() * 0.1);
    const r = 31 * (0.7 + fz * 0.3) * (0.9 + rng() * 0.2);
    const v = (0.66 + 0.34 * fz) * (1 - fy * 0.16);
    shadeBehind(ctx, x, y + 3, r * 1.5, 'rgba(60,60,120,0.28)');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(fy, fx));
    ctx.scale(0.45 + 0.55 * fz, 1);
    ctx.rotate(rng() * TAU);
    for (let p = 0; p < 4; p++) {
      ctx.rotate(TAU / 4);
      const g = ctx.createLinearGradient(0, 0, 0, r);
      g.addColorStop(0, grey(190 * v));
      g.addColorStop(1, grey(255 * v));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.75, r * 0.3, -r * 0.6, r * 1.02, 0, r);
      ctx.bezierCurveTo(r * 0.6, r * 1.02, r * 0.75, r * 0.3, 0, 0);
      ctx.fill();
    }
    ctx.fillStyle = grey(250 * v, 12);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  return toCards(ctx, [176, 182, 166], aniso);
}

// ------------------------------------------------------------------ bark
function barkTextures(paint, aniso) {
  const size = 512;
  const col = sheet(size);
  const bump = sheet(size);
  // Draws every stroke at its wrapped positions too, so the bark tiles without a seam
  const tiled = (x, y, w, h, draw) => {
    for (const oy of [0, -size, size]) for (const ox of [0, -size, size]) if (x + ox < size + 4 && x + ox + w > -4 && y + oy < size + 4 && y + oy + h > -4) draw(x + ox, y + oy);
  };
  paint(col, bump, size, tiled);
  const tex = (ctx, srgb) => {
    const t = new T.CanvasTexture(ctx.canvas);
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = aniso;
    return t;
  };
  return { map: tex(col, true), bumpMap: tex(bump, false) };
}

/** Cherry: smooth, satin bark with rows of corky dashes around the trunk. */
export const paintCherryBark = (aniso) =>
  barkTextures((col, bump, size, tiled) => {
    const rng = makeRng(6133);
    col.fillStyle = '#cfc4bd';
    col.fillRect(0, 0, size, size);
    bump.fillStyle = '#8a8a8a';
    bump.fillRect(0, 0, size, size);
    for (let i = 0; i < 150; i++) {
      const w = 90 + rng() * 240;
      const h = 8 + rng() * 34;
      const x = rng() * size;
      const y = rng() * size;
      const v = rng();
      tiled(x, y, w, h, (X, Y) => {
        const g = col.createRadialGradient(X + w / 2, Y + h / 2, 2, X + w / 2, Y + h / 2, w / 2);
        const c = v > 0.5 ? '238,228,220' : '158,138,130';
        g.addColorStop(0, `rgba(${c},0.26)`);
        g.addColorStop(1, `rgba(${c},0)`);
        col.save();
        col.translate(0, Y + h / 2);
        col.scale(1, h / w);
        col.translate(0, -(Y + h / 2));
        col.fillStyle = g;
        col.fillRect(X, Y + h / 2 - w / 2, w, w);
        col.restore();
      });
    }
    for (let row = 0; row < 17; row++) {
      const y0 = (row + rng() * 0.7) * (size / 17);
      let x = rng() * 60;
      while (x < size) {
        const w = 18 + Math.pow(rng(), 2) * 92;
        const h = 4 + rng() * 6;
        const y = y0 + (rng() - 0.5) * 9;
        if (rng() < 0.68) {
          tiled(x, y - h, w, h * 2, (X, Y) => {
            for (const [ctx, dark, light] of [[col, 'rgba(104,78,72,0.75)', 'rgba(246,230,214,0.8)'], [bump, '#4a4a4a', '#e2e2e2']]) {
              ctx.fillStyle = dark;
              ctx.beginPath();
              ctx.ellipse(X + w / 2, Y + h + 2, w / 2, h * 0.72, 0, 0, TAU);
              ctx.fill();
              ctx.fillStyle = light;
              ctx.beginPath();
              ctx.ellipse(X + w / 2, Y + h - 1, w / 2 - 2, h * 0.42, 0, 0, TAU);
              ctx.fill();
            }
          });
        }
        x += w + 14 + rng() * 60;
      }
    }
  }, aniso);

/** Red pine: thick plates like a turtle shell, with warm light on their edges. */
export const paintPineBark = (aniso) =>
  barkTextures((col, bump, size, tiled) => {
    const rng = makeRng(6151);
    col.fillStyle = '#93806f';
    col.fillRect(0, 0, size, size);
    bump.fillStyle = '#1a1a1a';
    bump.fillRect(0, 0, size, size);
    const cols = 4;
    const cw = size / cols;
    const rows = 4;
    const rh = size / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const w = cw * (0.86 + rng() * 0.1);
        const h = rh * (0.86 + rng() * 0.1);
        const x = c * cw + (cw - w) / 2;
        const y = r * rh + (c % 2) * rh * 0.5 + (rh - h) / 2;
        const v = 0.86 + rng() * 0.18;
        const jag = Array.from({ length: 12 }, () => 0.8 + rng() * 0.24);
        tiled(x, y, w, h, (X, Y) => {
          for (const [k, inset] of [[0, 1], [1, 0.84], [2, 0.6]]) {
            for (const [ctx, tones] of [[col, ['#b39c8d', '#ccb6a6', '#d9c6b7']], [bump, ['#8c8c8c', '#d0d0d0', '#ececec']]]) {
              ctx.fillStyle = tones[k];
              ctx.globalAlpha = ctx === col ? v * (k === 2 ? 0.65 : 1) : 1;
              ctx.beginPath();
              for (let q = 0; q <= 12; q++) {
                const a = (q / 12) * TAU;
                const e = Math.pow(Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), -0.65) * jag[q % 12] * inset;
                const px = X + w / 2 + Math.cos(a) * w * 0.5 * e;
                const py = Y + h / 2 + Math.sin(a) * h * 0.5 * e - k * 1.5;
                if (q) ctx.lineTo(px, py);
                else ctx.moveTo(px, py);
              }
              ctx.fill();
              ctx.globalAlpha = 1;
            }
          }
        });
      }
    }
  }, aniso);

/** Maple: fine grey bark with long shallow furrows. */
export const paintMapleBark = (aniso) =>
  barkTextures((col, bump, size, tiled) => {
    const rng = makeRng(6163);
    col.fillStyle = '#cbc3bb';
    col.fillRect(0, 0, size, size);
    bump.fillStyle = '#9a9a9a';
    bump.fillRect(0, 0, size, size);
    for (let i = 0; i < 230; i++) {
      const h = 60 + rng() * 210;
      const w = 3 + rng() * 9;
      const x = rng() * size;
      const y = rng() * size;
      const sway = (rng() - 0.5) * 22;
      const dark = rng() < 0.55;
      tiled(x - 12, y, w + 24, h, (X, Y) => {
        for (const [ctx, c] of [[col, dark ? 'rgba(120,104,96,0.42)' : 'rgba(244,236,226,0.46)'], [bump, dark ? 'rgba(50,50,50,0.6)' : 'rgba(230,230,230,0.55)']]) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(X + 12, Y);
          ctx.quadraticCurveTo(X + 12 + sway + w, Y + h / 2, X + 12, Y + h);
          ctx.quadraticCurveTo(X + 12 + sway - w, Y + h / 2, X + 12, Y);
          ctx.fill();
        }
      });
    }
  }, aniso);
