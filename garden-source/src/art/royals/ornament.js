import { goldInk, paintBlossom, paintLeaf } from '../characterKit.js';

/** Gold patterns for court clothes, drawn for this project after traditional motifs: clouds, waves, dragons, frets. */
export const INK = ['#f6df95', '#dfb553', '#bf8f38'];
export const inkFor = (g, y, h, colours = INK) => goldInk(g, 0, y, h, colours);

export const weave = (g, w, h, alpha = 0.045, warm = '90,40,40') => {
  for (let i = 0; i < w * h * 0.012; i++) {
    g.fillStyle = `rgba(${i % 2 ? '255,250,240' : warm},${alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1);
  }
};

/** Cloth with soft vertical folds. */
export function paintFolds(g, w, h, n, dark, light) {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w + Math.sin(i * 5.1) * (w / n) * 0.3;
    const r = (w / n) * (0.3 + 0.2 * Math.sin(i * 3.7));
    const f = g.createLinearGradient(x - r, 0, x + r, 0);
    f.addColorStop(0, 'rgba(0,0,0,0)');
    f.addColorStop(0.5, i % 2 ? dark : light);
    f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f;
    g.fillRect(x - r, 0, r * 2, h);
  }
}

const curl = (g, x, y, r, dir, turns = 1.35) => {
  g.beginPath();
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const a = dir * t * Math.PI * 2 * turns + Math.PI / 2;
    const k = r * (1 - t * 0.86);
    const [px, py] = [x + Math.cos(a) * k, y + Math.sin(a) * k];
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.stroke();
};

/** Auspicious cloud: three curls on a trailing base. */
export function paintCloud(g, x, y, s, ink, width = 0.1) {
  g.save();
  g.strokeStyle = ink;
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = s * width;
  curl(g, x - s * 0.36, y, s * 0.27, 1);
  curl(g, x + s * 0.36, y, s * 0.27, -1);
  curl(g, x, y - s * 0.24, s * 0.32, 1);
  g.beginPath();
  g.moveTo(x - s * 0.95, y + s * 0.3);
  g.quadraticCurveTo(x - s * 0.4, y + s * 0.42, x, y + s * 0.3);
  g.quadraticCurveTo(x + s * 0.4, y + s * 0.42, x + s * 0.95, y + s * 0.3);
  g.stroke();
  g.restore();
}

/** Row of round waves with cloud heads, for a hem; the band runs along x, `y` is its lower edge. */
export function paintWaves(g, w, y, h, ink, base) {
  g.save();
  g.lineCap = 'round';
  const r = h * 0.36;
  const n = Math.round(w / (r * 1.5));
  const step = w / n;
  const heads = Math.round(w / (h * 1.9));
  for (let i = 0; i < heads; i++) {
    const x = ((i + 0.5) / heads) * w;
    paintCloud(g, x, y - h * (i % 2 ? 0.62 : 0.76), h * 0.3, ink, 0.12);
  }
  for (const row of [1, 0]) for (let i = -1; i <= n; i++) {
    const x = (i + (row ? 0.5 : 0)) * step;
    const cy = y - row * r * 0.52;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(x, cy, r * (1 - k * 0.24), Math.PI, 0);
      g.fillStyle = base;
      if (!k) g.fill();
      g.strokeStyle = ink;
      g.lineWidth = Math.max(1.4, h * 0.024);
      g.stroke();
    }
  }
  g.restore();
}

/** Square fret in a corner; `dx`, `dy` point into the cloth. */
export function paintFret(g, x, y, s, dx, dy, ink, width) {
  g.strokeStyle = ink;
  g.lineWidth = width;
  g.lineJoin = 'miter';
  g.beginPath();
  [[1, 0.12], [0.12, 0.12], [0.12, 1], [0.44, 1], [0.44, 0.44], [1, 0.44], [1, 0.74], [0.72, 0.74]].forEach(([a, b], i) => (i ? g.lineTo(x + dx * a * s, y + dy * b * s) : g.moveTo(x + dx * a * s, y + dy * b * s)));
  g.stroke();
}

/** Round longevity sign. */
export function paintLongevity(g, x, y, r, ink) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = ink;
  g.lineWidth = r * 0.13;
  g.lineCap = 'butt';
  g.beginPath();
  g.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  g.stroke();
  const line = (...p) => {
    g.beginPath();
    p.forEach(([a, b], i) => (i ? g.lineTo(a * r, b * r) : g.moveTo(a * r, b * r)));
    g.stroke();
  };
  line([0, -0.86], [0, 0.86]);
  for (const s of [-1, 1]) {
    line([-0.62, s * 0.12], [0.62, s * 0.12]);
    line([-0.5, s * 0.66], [-0.5, s * 0.38], [0.5, s * 0.38], [0.5, s * 0.66]);
    line([-0.26, s * 0.64], [0.26, s * 0.64]);
  }
  g.restore();
}

/** Round medallion with a coiled dragon that looks at the viewer; `ground` is the cloth between the gold. */
export function paintDragonRoundel(g, x, y, r, ink, ground) {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.fillStyle = ground;
  g.beginPath();
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = g.fillStyle = ink;
  g.lineCap = g.lineJoin = 'round';
  for (const [k, w] of [[0.96, 0.06], [0.86, 0.022]]) {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, k, 0, Math.PI * 2);
    g.stroke();
  }
  for (const [cx, cy, s] of [[-0.6, -0.34, 0.2], [0.62, -0.3, 0.2], [-0.62, 0.32, 0.17], [0.6, 0.42, 0.18], [0.02, 0.72, 0.17], [-0.34, -0.7, 0.14], [0.36, -0.68, 0.14]]) paintCloud(g, cx, cy, s, ink, 0.16);
  // the body winds from the head down and around
  const body = Array.from({ length: 61 }, (_, i) => {
    const t = i / 60;
    const a = -0.5 * Math.PI + 0.7 + t * Math.PI * 1.95;
    const k = 0.3 + 0.27 * Math.sin(t * Math.PI) + 0.1 * t;
    return [Math.cos(a) * k * (1 + 0.1 * Math.sin(t * 9)), 0.12 + Math.sin(a) * k * 0.92, 0.2 * (1 - t * 0.72) * Math.min(1, 0.55 + t * 5)];
  });
  for (const [col, extra] of [[ground, 0.06], [ink, 0]]) {
    g.strokeStyle = col;
    for (let i = 1; i < body.length; i++) {
      g.lineWidth = body[i][2] + extra;
      g.beginPath();
      g.moveTo(body[i - 1][0], body[i - 1][1]);
      g.lineTo(body[i][0], body[i][1]);
      g.stroke();
    }
  }
  g.strokeStyle = ground; // scales
  g.lineWidth = 0.022;
  for (let i = 4; i < 58; i += 3) {
    const [ax, ay, w] = body[i];
    g.beginPath();
    g.arc(ax, ay, w * 0.36, i * 0.105, i * 0.105 + Math.PI);
    g.stroke();
  }
  g.strokeStyle = ink; // claws
  g.lineWidth = 0.05;
  for (const [cx, cy, a] of [[-0.44, 0.02, 2.7], [0.5, 0.08, 0.3], [-0.24, 0.6, 2.2], [0.3, 0.56, 0.8]]) for (const d of [-0.5, 0, 0.5]) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + Math.cos(a + d) * 0.12, cy + Math.sin(a + d) * 0.12, cx + Math.cos(a + d * 1.5) * 0.19, cy + Math.sin(a + d * 1.5) * 0.19);
    g.stroke();
  }
  g.fillStyle = ground; // head: mane, brow, eyes, muzzle, horns, whiskers
  g.beginPath();
  g.arc(0, -0.24, 0.33, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = ink;
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 1.12 + (i / 10) * Math.PI * 1.24;
    g.beginPath();
    g.moveTo(Math.cos(a - 0.16) * 0.2, -0.24 + Math.sin(a - 0.16) * 0.2);
    g.lineTo(Math.cos(a) * 0.33, -0.24 + Math.sin(a) * 0.33);
    g.lineTo(Math.cos(a + 0.16) * 0.2, -0.24 + Math.sin(a + 0.16) * 0.2);
    g.fill();
  }
  g.beginPath();
  g.ellipse(0, -0.24, 0.215, 0.2, 0, 0, Math.PI * 2);
  g.ellipse(0, -0.09, 0.155, 0.115, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = ground;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.09, -0.27, 0.052, 0.036, s * 0.35, 0, Math.PI * 2);
    g.ellipse(s * 0.05, -0.12, 0.024, 0.018, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillRect(-0.1, -0.055, 0.2, 0.024);
  g.strokeStyle = ink;
  g.lineWidth = 0.035;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 0.09, -0.4);
    g.bezierCurveTo(s * 0.14, -0.58, s * 0.22, -0.52, s * 0.27, -0.66);
    g.moveTo(s * 0.13, -0.1);
    g.bezierCurveTo(s * 0.3, -0.02, s * 0.3, 0.12, s * 0.42, 0.1);
    g.stroke();
  }
  g.restore();
}

/** Round medallion of a flower in curling leaves. */
export function paintFlowerRoundel(g, x, y, r, ink, ground) {
  g.save();
  g.translate(x, y);
  g.fillStyle = ground;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = r * 0.06;
  g.beginPath();
  g.arc(0, 0, r * 0.95, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = r * 0.035;
  g.beginPath();
  g.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * Math.PI * 2);
    g.lineWidth = r * 0.055;
    curl(g, r * 0.08, -r * 0.66, r * 0.17, i % 2 ? 1 : -1, 1.2);
    paintLeaf(g, 0, -r * 0.44, r * 0.26, -0.9, ink);
    g.restore();
  }
  paintBlossom(g, 0, 0, r * 0.42, ink, ground);
  g.restore();
}

/** Peony-like flower in an outline, as woven into silk. */
export function paintSilkFlower(g, x, y, r, ink, ground) {
  for (const [k, n, off] of [[1, 8, 0], [0.62, 6, 0.4]]) {
    g.save();
    g.translate(x, y);
    g.rotate(off);
    for (let i = 0; i < n; i++) {
      g.rotate((Math.PI * 2) / n);
      g.beginPath();
      g.ellipse(0, -r * 0.58 * k, r * 0.3 * k, r * 0.4 * k, 0, 0, Math.PI * 2);
      g.fillStyle = ink;
      g.fill();
      g.strokeStyle = ground;
      g.lineWidth = Math.max(1, r * 0.07);
      g.stroke();
    }
    g.restore();
  }
  g.fillStyle = ink;
  g.beginPath();
  g.arc(x, y, r * 0.16, 0, Math.PI * 2);
  g.fill();
}

export function paintHair(g, w, h, [root, light, deep]) {
  const f = g.createLinearGradient(0, 0, 0, h);
  [[0, root], [0.24, light], [0.42, root], [0.7, light], [1, deep]].forEach(([at, c]) => f.addColorStop(at, c));
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 640; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h * 0.85 - 20;
    const len = 40 + Math.random() * 140;
    const k = Math.random();
    g.strokeStyle = k > 0.6 ? `rgba(158,134,130,${0.03 + 0.06 * Math.random()})` : `rgba(10,7,10,${0.05 + 0.13 * Math.random()})`;
    g.lineWidth = 0.6 + Math.random() * 1.8;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.random() * 6 - 3, y + len / 2, x + Math.random() * 6 - 3, y + len);
    g.stroke();
  }
}
