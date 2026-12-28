import * as T from 'three';
import { V, clamp, curve, lerp, smoothstep } from './characterKit.js';

/** What the characters modelled in code share: head and face, collar bands and hands. */
export const FACE_AT = [-0.2, 1.138, 0.4]; // left edge, bottom edge and extent of the face picture in model space
export const HEAD_Y = 1.345; // widest point of the head
const CROWN = 0.208;
/**
 * The face from the widest point (0) to the middle of the jaw's underside (1): [step, height, half width, front].
 * Measured on the portraits: full cheeks down to the mouth, from there almost straight to a small chin; from the
 * side the brow slopes in to the bridge of the nose, the lips stand forward and the chin steps back.
 */
const JAW = curve([
  [0, 1.345, 0.174, 0.166], [0.1, 1.326, 0.1728, 0.1648], [0.2, 1.306, 0.171, 0.1615], [0.3, 1.284, 0.1685, 0.158], [0.4, 1.262, 0.1645, 0.1585],
  [0.5, 1.24, 0.156, 0.162], [0.6, 1.218, 0.141, 0.1625], [0.7, 1.196, 0.1145, 0.158], [0.8, 1.173, 0.0745, 0.148], [0.9, 1.154, 0.034, 0.132], [1, 1.148, 0, 0.085]
]);

/**
 * Head surface in direction `d`, `out` above the skin (for hair and hats). The chin sits at the front; from there
 * the jaw runs back below the cheeks and rises towards the ears.
 */
export function headAt(d, out = 0) {
  const level = Math.hypot(d.x, d.z);
  const [sx, sz] = level > 1e-6 ? [d.x / level, d.z / level] : [0, 0];
  // seen from above the face is a little flatter than a circle, so that both eyes look forward
  const box = 2.7 - 0.62 * smoothstep(-d.y, 0.35, 0.85); // rounder around the mouth, which lets the lips stand out
  const flat = level < 1e-6 ? 1 : lerp(1, Math.pow(Math.pow(Math.abs(sx), box) + Math.pow(Math.abs(sz), box), -1 / box), smoothstep(sz, 0, 0.35));
  if (d.y >= 0) return V(d.x * (0.174 * flat + out), HEAD_Y + d.y * (CROWN + out), d.z * ((d.z > 0 ? 0.166 * flat : 0.172) + out));
  const t = Math.min(1, -d.y);
  const step = Math.asin(t) / (Math.PI / 2);
  const chin = 0.085 * t * t * t; // the jaw's middle moves forward on the way down
  const front = flat * (JAW(step, 3) - chin);
  const back = (0.172 + chin) * Math.sqrt(1 - t * t);
  const x = sx * flat * JAW(step, 2);
  const z = chin + sz * lerp(back, front, smoothstep(sz, -0.3, 0.45));
  const rise = 0.05 * t * t * smoothstep(0.045 - z, 0, 0.2);
  return V(x + d.x * out, JAW(step, 1) + rise + d.y * out, z + d.z * out);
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

export const EYE = { x: 0.0975, y: 1.3 };
/** Paints the face picture; `look`: { skin, lashes, brow: [thickness, slant], lip, blush, iris?: [middle, ring], mouth?: [width, curve] }. */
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
    glow(0, 1.36, 0.15, 0.13, 'rgba(255,240,230,@)');
    // the jaw turns away from the light: a warm shade along its edge, soft towards the cheeks
    g.strokeStyle = '#d98468';
    g.lineCap = g.lineJoin = 'round';
    for (const [wide, alpha] of [[0.07, 0.04], [0.052, 0.05], [0.036, 0.06], [0.022, 0.07], [0.01, 0.08]]) {
      g.globalAlpha = alpha;
      g.lineWidth = wide * k;
      g.beginPath();
      for (let i = -30; i <= 30; i++) {
        const step = 1 - Math.abs(i) / 75; // from cheek to cheek
        g.lineTo(X(Math.sign(i) * JAW(step, 2) * 1.03), Y(JAW(step, 1) - 0.004));
      }
      g.stroke();
    }
    g.globalAlpha = look.blush;
    for (const d of [-1, 1]) glow(d * 0.12, 1.238, 0.056, 0.042, 'rgba(240,122,108,@)');
    g.globalAlpha = 0.5;
    glow(0, 1.246, 0.024, 0.015, 'rgba(236,130,115,@)');
    g.globalAlpha = 1;
    g.lineCap = g.lineJoin = 'round';

    for (const d of [-1, 1]) {
      g.save();
      g.translate(X(d * EYE.x), Y(EYE.y));
      g.scale(d * k * 0.00124, k * 0.00124); // +x points to the temple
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
      const iris = g.createLinearGradient(0, -28, 0, 28); // dark under the lid, light below
      iris.addColorStop(0, '#100d11');
      iris.addColorStop(0.4, look.iris?.[0] || '#26222a');
      iris.addColorStop(0.78, look.iris?.[1] || '#5a525c');
      iris.addColorStop(1, '#9a8a8c');
      g.fillStyle = iris;
      g.beginPath();
      g.ellipse(-6, 0, 25, 28, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#1d171b';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#0d0b0e'; // pupil
      g.beginPath();
      g.ellipse(-6, -1, 11.5, 13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(60,40,50,0.28)'; // shade of the upper lid
      g.fillRect(-45, -40, 95, 22);
      g.restore();
      g.fillStyle = '#ffffff'; // catchlights, both from the same side
      g.beginPath();
      g.ellipse(-6 - 8 * d, -10, 6.8, 7.8, 0, 0, Math.PI * 2);
      g.ellipse(-6 + 10 * d, 11, 3, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = g.fillStyle = '#241a1f';
      if (look.lashes) {
        g.beginPath(); // upper lashes, thicker outwards, with a wing
        g.moveTo(-39, 10);
        g.bezierCurveTo(-30, -33, 12, -48, 42, -17);
        g.lineTo(53, -21);
        g.bezierCurveTo(48, -10, 43, -4, 39, 0);
        g.bezierCurveTo(33, -20, 8, -33, -12, -26);
        g.bezierCurveTo(-27, -20, -34, -6, -39, 10);
        g.fill();
        g.lineWidth = 3;
        for (const [x0, y0, x1, y1] of [[27, -27, 35, -36], [36, -19, 47, -28]]) {
          g.beginPath();
          g.moveTo(x0, y0);
          g.quadraticCurveTo(x0 + 6, y0 - 3, x1, y1);
          g.stroke();
        }
      } else {
        g.beginPath(); // a firm lid line, broad above and pointed at the temple
        g.moveTo(-39, 10);
        g.bezierCurveTo(-30, -33, 10, -46, 49, -15);
        g.bezierCurveTo(45, -10, 42, -5, 39, 1);
        g.bezierCurveTo(33, -20, 6, -32, -14, -25);
        g.bezierCurveTo(-27, -19, -34, -6, -39, 10);
        g.fill();
      }
      g.globalAlpha = 0.6;
      g.lineWidth = 2.2;
      g.strokeStyle = '#8a5347';
      g.beginPath(); // crease and lower lid
      g.moveTo(-26, -29);
      g.bezierCurveTo(-8, -47, 18, -48, 38, -30);
      g.moveTo(34, 12);
      g.bezierCurveTo(26, 26, 10, 29, -4, 28);
      g.stroke();
      g.globalAlpha = 0.85;
      g.fillStyle = '#3a2b2e';
      const [thick, slant] = look.brow; // a positive slant draws the inner end down
      g.scale(0.94, 0.87);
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
    g.translate(X(0), Y(1.2075));
    const [wide, smile] = look.mouth || [1, 1];
    g.scale(k * 0.00102 * wide, k * 0.00098 * smile);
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
    g.moveTo(-9, -36);
    g.quadraticCurveTo(0, -29, 9, -36);
    g.stroke();
    g.restore();
  };
}

/** Head with nose, lips and chin, ears and neck. `face` is the texture region of the face picture; `long` lengthens the chin, `ears` < 1 keeps the ears under hair that falls over them. */
export function addHead(m, face, skin, skinDeep, { long = 0, ears = 1 } = {}) {
  const HEAD = { Head: 1 };
  m.ellipsoid(V(0, 0, 0), [1, 1, 1], (d) => {
    const p = headAt(d);
    p.y -= long * smoothstep(1.24 - p.y, 0, 0.09);
    // towards the ears the picture runs out into plain skin, so that no edge shows
    const x = lerp(p.x, Math.sign(d.x) * 0.194, smoothstep(0.3 - d.z, 0, 0.42));
    const u = clamp((x - FACE_AT[0]) / FACE_AT[2], 0.015, 0.985);
    const v = clamp((p.y - FACE_AT[1]) / FACE_AT[2], 0.01, 0.99);
    return [face[0] + u * face[2], face[1] + (1 - v) * face[3]];
  }, HEAD, {
    nu: 56,
    nv: 50,
    shade: (d) => 1 - 0.12 * smoothstep(-d.y, 0.95, 1),
    warp: (p, d) => {
      p.copy(headAt(d));
      if (d.z <= 0) return;
      const bump = (x, y, rx, ry) => Math.exp(-Math.pow((Math.abs(p.x) - x) / rx, 2) - Math.pow((p.y - y) / ry, 2));
      const nose = p.y > 1.252 ? 0.03 : 0.0135; // long slope down from the bridge, short underside
      p.z += 0.0255 * bump(0, 1.252, 0.0165, nose) + 0.0075 * bump(0, 1.217, 0.026, 0.0085) - 0.002 * bump(0, 1.2075, 0.026, 0.0035) + 0.0068 * bump(0, 1.2005, 0.022, 0.0065) - 0.0025 * bump(0, 1.188, 0.026, 0.006) + 0.003 * bump(0, 1.172, 0.026, 0.01);
      p.z -= 0.004 * bump(EYE.x - 0.01, EYE.y, 0.045, 0.034);
      p.addScaledVector(V(d.x, 0, d.z * 0.4), 0.0055 * bump(0.112, 1.236, 0.05, 0.036)); // cheeks
      p.y -= long * smoothstep(1.24 - p.y, 0, 0.09);
    }
  });
  m.tube([V(0, 1.06, -0.014), V(0, 1.12, -0.018), V(0, 1.22, -0.018)], () => 0.052, V(1, 0, 0), () => skin, (p) => ({ Neck: 1 - smoothstep(p.y, 1.12, 1.2), Head: smoothstep(p.y, 1.12, 1.2) }), { nu: 14, shade: (u, t) => 0.86 - 0.08 * t });
  for (const s of [-1, 1]) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0.1, s * 0.5, s * -0.12));
    m.ellipsoid(V(s * 0.184 * ears, 1.29, -0.022), [0.023, 0.05, 0.035], () => skin, HEAD, { nu: 18, nv: 12, quat: q });
    const ear = V(s * 0.184 * ears, 1.29, -0.022);
    const out = (x, y, z) => V(s * x, y, z).applyQuaternion(q).add(ear); // on the outer side of the ear
    m.ellipsoid(out(0.0135, 0.001, 0.003), [0.0125, 0.036, 0.0235], () => skinDeep, HEAD, { nu: 16, nv: 10, quat: q });
    const fold = new T.CatmullRomCurve3([out(0.021, -0.008, 0.019), out(0.0245, 0.012, 0.016), out(0.0255, 0.019, 0.003), out(0.0245, 0.008, -0.008), out(0.0225, -0.012, -0.009)]);
    m.tube(fold.getPoints(14), (t) => 0.0042 * Math.sin(Math.PI * clamp(t, 0.12, 0.88)) + 0.0004, V(0, 0, 1), () => skin, HEAD, { nu: 8 }); // inner fold
  }
}

/**
 * Hair close to the head, from the crown down to a hairline (`line`: height as d.y by angle from the front). The rows
 * of the mesh follow the hairline, so that its edge is smooth where it dives under the skin.
 */
export function addHairCap(m, nu, nv, line, uv, w, { shade, warp }) {
  m.grid(nu, nv, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2;
    const low = Math.asin(clamp(line(Math.abs(a)) - 0.056, -0.999, 0.999));
    const e = lerp(Math.PI / 2, low, 1 - Math.pow(1 - v, 1.35)); // closer rows at the edge
    const d = V(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
    const p = V(0, 0, 0);
    warp(p, d);
    return { p, uv: uv(d), w, shade: shade(d) };
  });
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
  b.LeftFoot.scale.setScalar(1 - 0.75 * amount); // the soles would come out of the skirt behind
  b.RightFoot.scale.setScalar(1 - 0.75 * amount);
  if (amount < 0.01) return;
  for (const side of ['Left', 'Right']) {
    b[`${side}Thigh`].rotation.x = toward(b[`${side}Thigh`].rotation.x, 1.42, amount);
    b[`${side}Foot`].rotation.x = toward(b[`${side}Foot`].rotation.x, 0.9, amount);
  }
}
