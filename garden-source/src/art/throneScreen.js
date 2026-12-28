/**
 * The folding screen behind the throne: sun, moon and five peaks over the sea, painted on eight panels.
 * Returns a canvas of 1408 x 640, the shape of the screen's surface.
 */
export function paintThroneScreen(rng) {
  const W = 1408;
  const H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const vertical = (y0, y1, stops) => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([t, color]) => g.addColorStop(t, color));
    return g;
  };
  const line = (color, width, draw) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    draw();
    c.stroke();
  };

  // ---- evening sky with ribbons of cloud
  c.fillStyle = vertical(0, 460, [[0, '#23496f'], [0.45, '#4f8a96'], [0.8, '#e6c791'], [1, '#f3dcae']]);
  c.fillRect(0, 0, W, H);
  const cloud = (x, y, s, flip) => {
    c.save();
    c.translate(x, y);
    c.scale(s * flip, s);
    c.fillStyle = 'rgba(253,244,224,0.88)';
    c.beginPath();
    c.moveTo(-130, 18);
    c.bezierCurveTo(-112, -8, -74, -4, -66, 0);
    c.bezierCurveTo(-60, -34, -10, -38, 2, -10);
    c.bezierCurveTo(26, -30, 66, -14, 62, 8);
    c.bezierCurveTo(90, 0, 130, 4, 150, 20);
    c.closePath();
    c.fill();
    for (const [cx, cy, r] of [[-34, -8, 15], [30, 0, 12], [-92, 8, 8]]) line('#c98f58', 2.6, () => {
      for (let i = 0; i <= 22; i++) c.lineTo(cx + Math.cos(i * 0.36 + 2.6) * r * (1 - i / 27), cy + Math.sin(i * 0.36 + 2.6) * r * (1 - i / 27));
    });
    line('#d9a868', 2.4, () => {
      c.moveTo(-130, 18);
      c.bezierCurveTo(-112, -8, -74, -4, -66, 0);
      c.bezierCurveTo(-60, -34, -10, -38, 2, -10);
      c.bezierCurveTo(26, -30, 66, -14, 62, 8);
      c.bezierCurveTo(90, 0, 130, 4, 150, 20);
    });
    c.restore();
  };
  [[170, 82, 0.8, 1], [510, 66, 0.62, -1], [900, 62, 0.66, 1], [1240, 90, 0.8, -1], [60, 196, 0.6, 1], [1350, 200, 0.6, -1]].forEach((a) => cloud(...a));

  // ---- moon on the left, sun on the right
  for (const [x, rim, fill, halo] of [[352, '#fff9e6', '#fdf3d6', '255,250,226'], [1056, '#ffd28a', '#d9432f', '255,170,110']]) {
    const g = c.createRadialGradient(x, 128, 40, x, 128, 112);
    g.addColorStop(0, `rgba(${halo},0.62)`);
    g.addColorStop(1, `rgba(${halo},0)`);
    c.fillStyle = g;
    c.fillRect(x - 120, 8, 240, 240);
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, 128, 50, 0, TAU);
    c.fill();
    line(rim, 5, () => c.arc(x, 128, 50, 0, TAU));
  }

  // ---- five peaks: blue rock with green shoulders, gold ridges and brushed folds
  const peak = (x, top, half, base) => {
    const at = (s, t) => [x + s * half * Math.pow(t, 0.72) * (1 + 0.035 * Math.sin(t * 17 + x)), top + (base - top) * Math.pow(t, 1.18)];
    const shape = () => {
      c.beginPath();
      for (let i = 24; i >= 0; i--) c.lineTo(...at(-1, i / 24));
      for (let i = 1; i <= 24; i++) c.lineTo(...at(1, i / 24));
      c.closePath();
    };
    shape();
    c.fillStyle = vertical(top, base, [[0, '#57b096'], [0.28, '#2f8590'], [0.62, '#23608a'], [1, '#1c4468']]);
    c.fill();
    c.save();
    shape();
    c.clip();
    for (let k = 0; k < 15; k++) {
      const s = (k / 14) * 2 - 1;
      const lean = s * half * 0.92;
      line(k % 2 ? 'rgba(150,224,190,0.42)' : 'rgba(14,44,74,0.42)', 5 + rng() * 6, () => {
        c.moveTo(x + s * 9, top + 8);
        c.bezierCurveTo(x + lean * 0.35, top + (base - top) * 0.3, x + lean * 0.62 + (rng() - 0.5) * 20, top + (base - top) * 0.6, x + lean, base);
      });
    }
    // Rounded green spurs climbing the sides
    for (let k = 0; k < 13; k++) {
      const t = 0.3 + rng() * 0.68;
      const s = rng() * 2 - 1;
      const [px, py] = [at(s, t)[0], at(s, t)[1]];
      const r = 15 + 25 * t * rng();
      const g = c.createLinearGradient(0, py - r, 0, py + r);
      g.addColorStop(0, '#7cc08c');
      g.addColorStop(1, 'rgba(36,106,110,0)');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(px, py, r * 0.95, r, 0, Math.PI, TAU);
      c.fill();
      line('rgba(236,208,130,0.75)', 1.8, () => c.ellipse(px, py, r * 0.95, r, 0, Math.PI * 1.05, TAU - 0.15));
    }
    c.restore();
    shape();
    c.strokeStyle = '#e9c878';
    c.lineWidth = 4;
    c.stroke();
  };
  const base = 470;
  [[300, 232, 176], [1108, 232, 176], [500, 168, 172], [908, 168, 172], [704, 92, 214]].forEach(([x, top, half]) => peak(x, top, half, base));
  // Mist between their feet
  for (let i = 0; i < 9; i++) {
    const x = 210 + i * 124;
    const g = c.createRadialGradient(x, 462, 4, x, 462, 88);
    g.addColorStop(0, 'rgba(252,240,214,0.7)');
    g.addColorStop(1, 'rgba(252,240,214,0)');
    c.fillStyle = g;
    c.fillRect(x - 90, 372, 180, 180);
  }
  // Two waterfalls
  for (const x of [604, 804]) {
    line('#3c7f9c', 22, () => { c.moveTo(x, 296); c.bezierCurveTo(x + 6, 350, x - 7, 410, x, 474); });
    line('#eef8fb', 15, () => { c.moveTo(x, 296); c.bezierCurveTo(x + 6, 350, x - 7, 410, x, 474); });
    for (const d of [-4, 3]) line('#9ccbdc', 1.8, () => { c.moveTo(x + d, 300); c.bezierCurveTo(x + 6 + d, 350, x - 7 + d, 410, x + d, 470); });
    c.fillStyle = 'rgba(250,253,255,0.92)';
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.arc(x + (i - 4) * 9, 474 + (i % 2) * 5, 9, 0, TAU);
      c.fill();
    }
  }

  // ---- the sea: overlapping scales of water with foam on every crest
  c.fillStyle = '#1d4f74';
  c.fillRect(0, 482, W, H - 482);
  for (let row = 0; row < 6; row++) {
    const y = 508 + row * 29;
    for (let i = -1; i < 24; i++) {
      const x = i * 62 + (row % 2) * 31;
      ['#1d4f74', '#2f7f9e', '#63b3c1', '#e9f6f6'].forEach((color, k) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y + 6, 34 - [0, 4, 12, 21][k], Math.PI, TAU);
        c.fill();
      });
      line('#f7f3df', 2.6, () => c.arc(x, y + 6, 33, Math.PI, TAU));
    }
  }
  c.fillStyle = '#f8f6ea';
  for (let i = 0; i < 46; i++) {
    c.beginPath();
    c.arc(rng() * W, 474 + rng() * 14, 2.5 + rng() * 4, 0, TAU);
    c.fill();
  }

  // ---- banks with two old pines on each side
  const fan = (x, y, r) => {
    c.fillStyle = '#17503f';
    c.beginPath();
    c.ellipse(x, y + r * 0.1, r * 1.04, r * 0.46, 0, 0, TAU);
    c.fill();
    for (const [dx, dy, k] of [[-0.55, 0, 0.5], [0.5, 0.02, 0.52], [0, -0.16, 0.62]]) {
      const g = c.createLinearGradient(0, y - r * 0.6, 0, y + r * 0.3);
      g.addColorStop(0, '#5fae72');
      g.addColorStop(1, '#216a50');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(x + dx * r, y + dy * r, r * k, r * k * 0.66, 0, 0, TAU);
      c.fill();
      for (let i = 0; i <= 12; i++) line('rgba(178,226,150,0.75)', 1.4, () => {
        const a = Math.PI + (i / 12) * Math.PI;
        c.moveTo(x + dx * r, y + dy * r + r * 0.12);
        c.lineTo(x + dx * r + Math.cos(a) * r * k * 0.92, y + dy * r + Math.sin(a) * r * k * 0.6);
      });
    }
  };
  for (const side of [-1, 1]) {
    c.save();
    if (side > 0) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    c.fillStyle = vertical(430, H, [[0, '#4f9a72'], [0.4, '#2f7566'], [1, '#234f62']]);
    c.beginPath();
    c.moveTo(0, 428);
    c.bezierCurveTo(90, 420, 150, 470, 206, 520);
    c.bezierCurveTo(236, 556, 236, 600, 262, H);
    c.lineTo(0, H);
    c.fill();
    line('#e9c878', 3.4, () => { c.moveTo(0, 428); c.bezierCurveTo(90, 420, 150, 470, 206, 520); c.bezierCurveTo(236, 556, 236, 600, 262, H); });
    for (const [pts, w] of [[[74, 470, 116, 380, 52, 320, 88, 210], 21], [[152, 500, 128, 440, 190, 390, 168, 312], 15]]) {
      const trunk = () => { c.moveTo(pts[0], pts[1]); c.bezierCurveTo(...pts.slice(2)); };
      line('#5f2a24', w + 5, trunk);
      line('#b4513a', w, trunk);
      line('rgba(240,150,100,0.6)', w * 0.3, trunk);
      c.setLineDash([5, 9]);
      line('rgba(80,30,26,0.6)', w * 0.8, trunk);
      c.setLineDash([]);
    }
    line('#8c3d2f', 9, () => { c.moveTo(80, 330); c.quadraticCurveTo(40, 300, 26, 286); c.moveTo(74, 286); c.quadraticCurveTo(126, 262, 146, 250); });
    [[24, 278, 46], [148, 244, 48], [92, 198, 62], [54, 238, 36], [200, 330, 34], [166, 300, 46]].forEach((a) => fan(...a));
    c.restore();
  }

  // ---- eight panels with silk edges and gold hinges
  for (let i = 0; i <= 8; i++) {
    const x = (i / 8) * W;
    const g = c.createLinearGradient(x - 26, 0, x + 26, 0);
    [[0, 0], [0.48, 0.3], [0.52, 0.3], [1, 0]].forEach(([t, a]) => g.addColorStop(t, `rgba(26,18,34,${a})`));
    c.fillStyle = g;
    c.fillRect(x - 26, 0, 52, H);
    line('#7c2c2f', 9, () => { c.moveTo(x, 0); c.lineTo(x, H); });
    line('#e0b25c', 2, () => { for (const d of [-6, 6]) { c.moveTo(x + d, 0); c.lineTo(x + d, H); } });
  }
  line('#7c2c2f', 22, () => c.rect(0, 0, W, H));
  line('#e0b25c', 3, () => c.rect(13, 13, W - 26, H - 26));
  return canvas;
}
