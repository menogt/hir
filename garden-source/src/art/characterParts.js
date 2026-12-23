import * as T from 'three';
import { V, clamp, lerp, smoothstep } from './characterKit.js';

/** What the characters modelled in code share: head and face, collar bands and hands. */
export const FACE_AT = [-0.2, 1.138, 0.4]; // left edge, bottom edge and extent of the face picture in model space
export const HEAD_Y = 1.345; // widest point of the head
const CHIN = 0.184; // from there down to the chin
const CROWN = 0.208;

/**
 * Head surface in direction `d`, `out` above the skin (for hair and hats). Below the widest point the face stays
 * upright down to a small chin; the chin sits at the front, and from there the jaw rises back towards the ears.
 */
export function headAt(d, out = 0) {
  const level = Math.hypot(d.x, d.z);
  const [sx, sz] = level > 1e-6 ? [d.x / level, d.z / level] : [0, 0];
  // seen from above the face is a little flatter than a circle, so that both eyes look forward
  const flat = level < 1e-6 ? 1 : lerp(1, Math.pow(Math.pow(Math.abs(sx), 2.7) + Math.pow(Math.abs(sz), 2.7), -1 / 2.7), smoothstep(sz, 0, 0.35));
  if (d.y >= 0) return V(d.x * (0.174 * flat + out), HEAD_Y + d.y * (CROWN + out), d.z * ((d.z > 0 ? 0.166 * flat : 0.172) + out));
  const t = -d.y;
  const round = Math.pow(1 - Math.pow(t, 2.2), 0.5);
  const chin = 0.085 * t * t * t; // the jaw's middle moves forward on the way down
  const front = flat * (0.166 - chin) * Math.pow(1 - Math.pow(t, 4), 0.385);
  const back = (0.172 + chin) * Math.sqrt(1 - t * t);
  const x = sx * flat * 0.174 * (1 - 0.09 * t) * round;
  const z = chin + sz * lerp(back, front, smoothstep(sz, -0.3, 0.45));
  const rise = 0.05 * t * t * smoothstep(0.085 - z, 0, 0.24);
  return V(x + d.x * out, HEAD_Y - t * CHIN + rise + d.y * out, z + d.z * out);
}

/** Point `out` above the skin at height `y`; `a` is measured from the front towards the character's left. */
export function onHead(a, y, out) {
  let lo = -1;
  let hi = 1;
  const at = (dy) => {
    const level = Math.sqrt(1 - dy * dy);
    return headAt(V(Math.sin(a) * level, dy, Math.cos(a) * level), out);
  };
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid).y < y) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2);
}

export const EYE = { x: 0.081, y: 1.3 };
/** Paints the face picture; `look`: { skin, lashes, brow: [thickness, slant], lip, blush }. */
export function paintFace(g, look) {
  return (w, h) => {
    const X = (x) => ((x - FACE_AT[0]) / FACE_AT[2]) * w;
    const Y = (y) => h - ((y - FACE_AT[1]) / FACE_AT[2]) * h;
    const k = w / FACE_AT[2]; // pixels per unit
    g.fillStyle = look.skin;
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
    glow(0, 1.37, 0.15, 0.13, 'rgba(255,240,230,@)');
    g.globalAlpha = look.blush;
    for (const d of [-1, 1]) glow(d * 0.097, 1.244, 0.042, 0.032, 'rgba(238,120,118,@)');
    g.globalAlpha = 0.3;
    glow(0, 1.25, 0.02, 0.014, 'rgba(236,130,115,@)');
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
      if (look.lashes) {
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
      } else {
        g.beginPath(); // a plain firm lid line
        g.moveTo(-38, 9);
        g.bezierCurveTo(-28, -27, 14, -43, 42, -9);
        g.lineTo(45, -5);
        g.bezierCurveTo(14, -35, -25, -21, -38, 9);
        g.fill();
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
      const [thick, slant] = look.brow;
      g.beginPath();
      g.moveTo(-30, -66 + slant);
      g.bezierCurveTo(-10, -80, 20, -84, 47, -66 - slant * 0.4);
      g.bezierCurveTo(22, -84 + thick, -8, -80 + thick, -29, -66 + slant + thick * 0.75);
      g.closePath();
      g.fill();
      g.restore();
    }

    // small smiling mouth, nose shadow
    g.save();
    g.translate(X(0), Y(1.211));
    g.scale(k * 0.00088, k * 0.00092);
    g.fillStyle = look.lip;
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

/** Head with nose, lips and chin, ears and neck. `face` is the texture region of the face picture. */
export function addHead(m, face, skin, skinDeep) {
  const HEAD = { Head: 1 };
  m.ellipsoid(V(0, 0, 0), [1, 1, 1], (d) => {
    const p = headAt(d);
    const u = d.z < -0.12 ? (d.x > 0 ? 0.985 : 0.015) : clamp((p.x - FACE_AT[0]) / FACE_AT[2], 0.015, 0.985);
    const v = clamp((p.y - FACE_AT[1]) / FACE_AT[2], 0.01, 0.99);
    return [face[0] + u * face[2], face[1] + (1 - v) * face[3]];
  }, HEAD, {
    nu: 48,
    nv: 38,
    shade: (d) => 1 - 0.12 * smoothstep(-d.y, 0.95, 1),
    warp: (p, d) => {
      p.copy(headAt(d));
      if (d.z <= 0) return;
      const bump = (x, y, rx, ry) => Math.exp(-Math.pow((Math.abs(p.x) - x) / rx, 2) - Math.pow((p.y - y) / ry, 2));
      p.z += 0.02 * bump(0, 1.251, 0.017, 0.017) + 0.006 * bump(0, 1.212, 0.026, 0.012) + 0.005 * bump(0, 1.178, 0.032, 0.012) - 0.005 * bump(EYE.x, EYE.y, 0.045, 0.035);
      p.addScaledVector(V(d.x, 0, d.z), 0.006 * bump(0.102, 1.244, 0.05, 0.034)); // cheeks
    }
  });
  m.tube([V(0, 1.06, -0.012), V(0, 1.12, -0.01), V(0, 1.22, -0.006)], () => 0.052, V(1, 0, 0), () => skin, (p) => ({ Neck: 1 - smoothstep(p.y, 1.12, 1.2), Head: smoothstep(p.y, 1.12, 1.2) }), { nu: 14, shade: (u, t) => 0.86 - 0.08 * t });
  for (const s of [-1, 1]) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0.1, s * 0.5, s * -0.12));
    m.ellipsoid(V(s * 0.178, 1.286, -0.012), [0.021, 0.043, 0.03], () => skin, HEAD, { nu: 12, nv: 8, quat: q });
    m.ellipsoid(V(s * 0.192, 1.285, 0.003), [0.008, 0.028, 0.017], () => skinDeep, HEAD, { nu: 10, nv: 6, quat: q });
  }
}

/** Collar band over the body: stops are [x, y, onBack]; `uv(across, along)` picks the colour. */
export function addCollar(m, half, bodyAt, weights, stops, width, lift, uv) {
  const n = 26;
  const pts = new T.CatmullRomCurve3(stops.map(([x, y, back]) => {
    const a = Math.asin(clamp(x / half(y), -1, 1));
    return bodyAt(back ? Math.PI - a : a, y, lift);
  })).getPoints(n);
  m.grid(4, n, (u, v, i, j) => {
    const p = pts[j].clone();
    const tan = pts[Math.min(n, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize();
    const out = V(p.x, 0.02, p.z).normalize();
    const across = V(0, 0, 0).crossVectors(tan, out).normalize();
    const k = (u - 0.5) * 2;
    p.addScaledVector(across, k * width).addScaledVector(out, 0.0055 * (1 - k * k * k * k) - 0.004);
    return { p, uv: uv(u, v), w: weights(p), shade: 0.92 + 0.08 * (1 - k * k) };
  }, { flip: true });
}

/** Hand at the end of the bind-pose arm (s = 1 left, -1 right): palm, four fingers and a thumb. */
export function addHand(m, s, skin) {
  const HANDW = { [`${s > 0 ? 'Left' : 'Right'}Hand`]: 1 };
  const dir = V(s * 0.766, -0.643, 0).normalize();
  const across = V(0, 0, 0).crossVectors(dir, V(0, 0, 1)).multiplyScalar(s); // back of the hand
  const from = V(s * 0.372, 0.8125, 0);
  const spot = (f, z, b = 0) => from.clone().addScaledVector(dir, f).add(V(0, 0, z)).addScaledVector(across, b);
  const uv = () => skin;
  m.tube([spot(-0.01, 0), spot(0.02, 0), spot(0.045, 0), spot(0.068, 0.001)], (t) => [[0.02, 0.0245, 0.028, 0.024][Math.round(t * 3)], 0.0145], V(0, 0, 1), uv, HANDW, { nu: 12 });
  [[-0.019, 0.034, 0.0068], [-0.0065, 0.043, 0.0074], [0.0065, 0.045, 0.0076], [0.0195, 0.04, 0.0074]].forEach(([z, len, r]) => {
    m.tube([spot(0.055, z * 0.95), spot(0.066 + len * 0.45, z * 1.1, -0.0024), spot(0.066 + len, z * 1.18, -0.0096), spot(0.069 + len, z * 1.18, -0.0108)], (t) => [r, r * 1.02, r * 0.8, r * 0.35][Math.round(t * 3)], V(0, 0, 1), uv, HANDW, { nu: 8, shade: () => 0.97 });
  });
  m.tube([spot(0.012, 0.018, -0.002), spot(0.036, 0.034, -0.007), spot(0.057, 0.041, -0.012), spot(0.061, 0.0415, -0.013)], (t) => [0.0095, 0.009, 0.0072, 0.003][Math.round(t * 3)], V(0, 0, 1), uv, HANDW, { nu: 8, shade: () => 0.97 });
}

/** Ornamental knot: four loops around a heart. */
export function addKnot(m, c, r, cord, heart, w) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const loop = Array.from({ length: 11 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return c.clone().add(V((dx * 0.62 + Math.cos(a) * 0.46) * r, (dy * 0.62 + Math.sin(a) * 0.46) * r, 0.002));
    });
    m.tube(loop, () => r * 0.13, V(0, 0, 1), () => cord, w, { nu: 6, caps: false });
  }
  m.ellipsoid(c.clone().add(V(0, 0, 0.003)), [r * 0.32, r * 0.32, r * 0.24], heart, w, { nu: 8, nv: 5 });
}

/** Silk tassel hanging from `top` to `end` under a round cap. */
export function addTassel(m, top, end, cap, silk, w, r = 0.0155) {
  m.ellipsoid(top, [r * 0.68, r * 0.9, r * 0.68], cap, w, { nu: 10, nv: 6 });
  m.tube([top.clone().add(V(0, -0.008, 0)), top.clone().lerp(end, 0.3), top.clone().lerp(end, 0.7), end], (t) => lerp(r * 0.62, r, t), V(1, 0, 0), () => silk, w, { nu: 14, shade: (u, t) => (t > 0.99 ? 0.7 : 0.88 + 0.12 * Math.sin(u * Math.PI * 14)) });
}

// ---------------------------------------------------------------------------- movement
export const toward = (from, to, k) => from + (to - from) * k;

/** Sitting on the floor under a long skirt: shins tucked back. */
export function kneel(b, amount) {
  if (amount < 0.01) return;
  for (const side of ['Left', 'Right']) {
    b[`${side}Thigh`].rotation.x = toward(b[`${side}Thigh`].rotation.x, 1.42, amount);
    b[`${side}Foot`].rotation.x = toward(b[`${side}Foot`].rotation.x, 0.9, amount);
  }
}
