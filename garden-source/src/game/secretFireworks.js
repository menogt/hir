// ============================================================================
// SKY SHOWS — one pooled GPU point system for rockets, bursts, sky-writing and formations,
// plus an aurora curtain. Shows are started with trigger(kind, opts) and replayed on the
// partner's client from the same anchor so both see the same sky.
// ============================================================================
import * as T from 'three';

// 5×7 dot font (rows separated by "/")
const G = (s) => s.split('/');
const FONT_5X7 = {
  A: G('.###./#...#/#...#/#####/#...#/#...#/#...#'),
  B: G('####./#...#/#...#/####./#...#/#...#/####.'),
  C: G('.###./#...#/#..../#..../#..../#...#/.###.'),
  D: G('####./#...#/#...#/#...#/#...#/#...#/####.'),
  E: G('#####/#..../#..../####./#..../#..../#####'),
  F: G('#####/#..../#..../####./#..../#..../#....'),
  G: G('.###./#...#/#..../#.###/#...#/#...#/.###.'),
  H: G('#...#/#...#/#...#/#####/#...#/#...#/#...#'),
  I: G('#####/..#../..#../..#../..#../..#../#####'),
  J: G('..###/...#./...#./...#./...#./#..#./.##..'),
  K: G('#...#/#..#./#.#../##.../#.#../#..#./#...#'),
  L: G('#..../#..../#..../#..../#..../#..../#####'),
  M: G('#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#'),
  N: G('#...#/##..#/#.#.#/#..##/#...#/#...#/#...#'),
  O: G('.###./#...#/#...#/#...#/#...#/#...#/.###.'),
  P: G('####./#...#/#...#/####./#..../#..../#....'),
  Q: G('.###./#...#/#...#/#...#/#.#.#/#..#./.##.#'),
  R: G('####./#...#/#...#/####./#.#../#..#./#...#'),
  S: G('.####/#..../#..../.###./....#/....#/####.'),
  T: G('#####/..#../..#../..#../..#../..#../..#..'),
  U: G('#...#/#...#/#...#/#...#/#...#/#...#/.###.'),
  V: G('#...#/#...#/#...#/#...#/#...#/.#.#./..#..'),
  W: G('#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#'),
  X: G('#...#/#...#/.#.#./..#../.#.#./#...#/#...#'),
  Y: G('#...#/#...#/.#.#./..#../..#../..#../..#..'),
  Z: G('#####/....#/...#./..#../.#.../#..../#####'),
  0: G('.###./#...#/#..##/#.#.#/##..#/#...#/.###.'),
  1: G('..#../.##../..#../..#../..#../..#../.###.'),
  2: G('.###./#...#/....#/...#./..#../.#.../#####'),
  3: G('####./....#/....#/.###./....#/....#/####.'),
  4: G('...#./..##./.#.#./#..#./#####/...#./...#.'),
  5: G('#####/#..../####./....#/....#/#...#/.###.'),
  6: G('.###./#..../#..../####./#...#/#...#/.###.'),
  7: G('#####/....#/...#./..#../.#.../.#.../.#...'),
  8: G('.###./#...#/#...#/.###./#...#/#...#/.###.'),
  9: G('.###./#...#/#...#/.####/....#/....#/.###.'),
  '!': G('..#../..#../..#../..#../..#../...../..#..'),
  '?': G('.###./#...#/....#/...#./..#../...../..#..'),
  '.': G('...../...../...../...../...../...../..#..'),
  ',': G('...../...../...../...../..#../..#../.#...'),
  "'": G('..#../..#../...../...../...../...../.....'),
  '-': G('...../...../...../.###./...../...../.....'),
  '♥': G('.#.#./#####/#####/#####/.###./..#../.....'),
  ' ': G('...../...../...../...../...../...../.....')
};

/** Uppercase, "<3" → ♥, unsupported characters dropped, wrapped into at most 3 rows. */
export function layoutSkyText(raw, maxChars = 36) {
  const clean = String(raw || '')
    .replace(/<3/g, '♥')
    .toUpperCase()
    .split('')
    .filter((ch) => FONT_5X7[ch])
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
  if (!clean) return [];
  const words = clean.split(' ');
  const rowMax = clean.length <= 12 ? 12 : Math.max(8, Math.ceil(clean.length / (clean.length > 24 ? 3 : 2)) + 2);
  const rows = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > rowMax && rows.length < 2) {
      rows.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) rows.push(cur);
  return rows;
}

const MAX = 6000;
// particle modes
const OFF = 0;
const SPARK = 1; // burst spark: drag + gravity, fades
const FORM = 2; // formation dot: eases to a target, hovers, twinkles, can pulse / drift
const ROCKET = 3; // rises to a point, leaves a trail, runs a payload on arrival
const WILLOW = 4; // long slow drooping spark that leaves a trail
const TRAIL = 5; // tiny static fading spark
const CRACKLE = 6; // burst spark that pops into white sparks when it dies
const GLITTER = 7; // slow falling, hard twinkling
const FLASH = 8; // one big quick glow at a burst centre

const VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uScale;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(1.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float halo = smoothstep(0.5, 0.0, d);
  float core = smoothstep(0.16, 0.0, d);
  gl_FragColor = vec4(vColor * (halo * halo * 1.25 + core * 1.1) + vec3(core * core * 0.55), 1.0);
}`;

const AURORA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uAmt;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
float noise(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
void main() {
  float x = vUv.x * 9.0;
  float wave = noise(x + uTime * 0.22) * 0.6 + noise(x * 2.3 - uTime * 0.31) * 0.4;
  float rays = 0.55 + 0.45 * noise(vUv.x * 70.0 + uTime * 0.8);
  float base = 0.18 + wave * 0.32;
  float h = (vUv.y - base) / (1.0 - base);
  float band = smoothstep(0.0, 0.08, h) * pow(max(0.0, 1.0 - h), 1.6);
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  vec3 col = mix(vec3(0.25, 1.0, 0.62), vec3(0.36, 0.62, 1.0), smoothstep(0.1, 0.7, h));
  col = mix(col, vec3(0.86, 0.42, 1.0), smoothstep(0.55, 1.0, h));
  float a = band * rays * edge * (0.55 + 0.45 * wave) * uAmt;
  gl_FragColor = vec4(col * a * 1.35, a);
}`;

const PAL = {
  gold: [[1.0, 0.84, 0.45], [1.0, 0.93, 0.7], [1.0, 0.7, 0.3]],
  rose: [[1.0, 0.56, 0.72], [1.0, 0.75, 0.86], [1.0, 0.92, 0.94]],
  ice: [[0.62, 0.9, 1.0], [0.8, 0.96, 1.0], [0.55, 0.7, 1.0]],
  violet: [[0.78, 0.6, 1.0], [0.95, 0.7, 1.0], [0.6, 0.75, 1.0]],
  mint: [[0.55, 1.0, 0.75], [0.85, 1.0, 0.8], [0.5, 0.95, 1.0]],
  red: [[1.0, 0.35, 0.4], [1.0, 0.6, 0.5], [1.0, 0.85, 0.7]]
};
const PAL_KEYS = Object.keys(PAL);
const WILLOW_GOLD = [1.0, 0.78, 0.36];

export function createSecretFireworks({ scene, setMoodByKey, spawnSkyLantern, chime }) {
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  const size = new Float32Array(MAX);
  const vx = new Float32Array(MAX);
  const vy = new Float32Array(MAX);
  const vz = new Float32Array(MAX);
  const bR = new Float32Array(MAX);
  const bG = new Float32Array(MAX);
  const bB = new Float32Array(MAX);
  const bSize = new Float32Array(MAX);
  const life = new Float32Array(MAX);
  const maxLife = new Float32Array(MAX);
  const delay = new Float32Array(MAX);
  const phase = new Float32Array(MAX);
  const drag = new Float32Array(MAX);
  const grav = new Float32Array(MAX);
  const acc = new Float32Array(MAX); // trail emit accumulator
  // formation data (targets are stored in vx/vy/vz; centre here)
  const cX = new Float32Array(MAX);
  const cY = new Float32Array(MAX);
  const cZ = new Float32Array(MAX);
  const pulse = new Float32Array(MAX);
  const fall = new Float32Array(MAX);
  const mode = new Uint8Array(MAX);
  const payload = new Array(MAX).fill(null);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -999;

  const geo = new T.BufferGeometry();
  const posAttr = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
  const colAttr = new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage);
  const sizeAttr = new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aSize', sizeAttr);
  const mat = new T.ShaderMaterial({
    uniforms: { uScale: { value: 600 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.layers.enable(0);
  points.layers.enable(1);
  points.visible = false;
  scene.add(points);

  // aurora curtain (hidden until used)
  const auroraMat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: AURORA_FRAG,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending
  });
  const auroraGeo = new T.CylinderGeometry(95, 95, 46, 48, 1, true, -1.15, 2.3);
  const aurora = new T.Mesh(auroraGeo, auroraMat);
  aurora.visible = false;
  aurora.frustumCulled = false;
  aurora.renderOrder = -1;
  scene.add(aurora);
  let auroraT = 0; // seconds remaining
  let auroraDur = 0;

  let cursor = 0;
  let activeCount = 0;
  let spawned = 0;
  const waves = [];
  const at = (timer, fn) => waves.push({ timer, fn });
  const rnd = (a, b) => a + Math.random() * (b - a);

  function alloc() {
    // never recycle a slot that holds a live formation dot or a rocket in flight
    let tries = 0;
    while ((mode[cursor] === FORM || mode[cursor] === ROCKET) && tries++ < 512) cursor = (cursor + 1) % MAX;
    const i = cursor;
    cursor = (cursor + 1) % MAX;
    payload[i] = null;
    return i;
  }
  function put(i, m, x, y, z, r, g, b, sz, dur, wait = 0) {
    const k = i * 3;
    pos[k] = x;
    pos[k + 1] = wait > 0 ? -999 : y;
    pos[k + 2] = z;
    bR[i] = r;
    bG[i] = g;
    bB[i] = b;
    col[k] = col[k + 1] = col[k + 2] = 0;
    bSize[i] = sz;
    size[i] = sz;
    life[i] = maxLife[i] = dur;
    delay[i] = wait;
    mode[i] = m;
    phase[i] = Math.random() * 6.283;
    acc[i] = 0;
    spawned++;
  }
  function spark(m, x, y, z, velX, velY, velZ, rgb, sz, dur, dr = 1.45, gr = 1.55, wait = 0) {
    const i = alloc();
    put(i, m, x, y, z, rgb[0], rgb[1], rgb[2], sz, dur, wait);
    if (wait > 0) {
      cX[i] = x;
      cY[i] = y;
      cZ[i] = z;
    }
    vx[i] = velX;
    vy[i] = velY;
    vz[i] = velZ;
    drag[i] = dr;
    grav[i] = gr;
    return i;
  }
  /** formation dot: grows from (cx,cy,cz) to (tx,ty,tz), then hovers */
  function dot(tx, ty, tz, cx, cy, cz, rgb, sz, dur, wait = 0, pulseAmt = 0, fallSpeed = 0) {
    const i = alloc();
    put(i, FORM, cx, cy, cz, rgb[0], rgb[1], rgb[2], sz, dur, wait);
    vx[i] = tx;
    vy[i] = ty;
    vz[i] = tz;
    cX[i] = cx;
    cY[i] = cy;
    cZ[i] = cz;
    pulse[i] = pulseAmt;
    fall[i] = fallSpeed;
    return i;
  }
  function flash(x, y, z, rgb, sz = 16) {
    const i = alloc();
    put(i, FLASH, x, y, z, rgb[0], rgb[1], rgb[2], sz, 0.32);
  }

  // ---------------------------------------------------------------- burst library
  function sphereDir(k, n, out) {
    const u = (k + 0.5) / n;
    const phi = Math.acos(1 - 2 * u);
    const th = Math.PI * (1 + Math.sqrt(5)) * k + phase[0];
    out[0] = Math.sin(phi) * Math.cos(th);
    out[1] = Math.cos(phi);
    out[2] = Math.sin(phi) * Math.sin(th);
  }
  const dir = [0, 0, 0];
  function chrysanthemum(x, y, z, speed, count, pal, crackle = false) {
    flash(x, y, z, pal[1] || pal[0]);
    for (let k = 0; k < count; k++) {
      sphereDir(k, count, dir);
      const sp = speed * rnd(0.82, 1.08);
      spark(crackle ? CRACKLE : SPARK, x, y, z, dir[0] * sp, dir[1] * sp + 0.8, dir[2] * sp, pal[k % pal.length], rnd(0.8, 1.15), rnd(2.2, 3.1));
    }
    // bright inner pistil
    for (let k = 0; k < count * 0.3; k++) {
      sphereDir(k, count * 0.3, dir);
      spark(SPARK, x, y, z, dir[0] * speed * 0.42, dir[1] * speed * 0.42 + 0.5, dir[2] * speed * 0.42, [1, 0.97, 0.9], 0.7, rnd(1.3, 1.9));
    }
  }
  function willow(x, y, z, speed, count) {
    flash(x, y, z, WILLOW_GOLD, 13);
    for (let k = 0; k < count; k++) {
      sphereDir(k, count, dir);
      const sp = speed * rnd(0.75, 1.05);
      spark(WILLOW, x, y, z, dir[0] * sp, dir[1] * sp + 1.6, dir[2] * sp, WILLOW_GOLD, 0.8, rnd(3.6, 4.8), 0.75, 1.05);
    }
  }
  function ring(x, y, z, rightX, rightZ, speed, count, pal, tilt = 0.5) {
    flash(x, y, z, pal[0], 11);
    // ring in the plane spanned by "right" and a tilted up vector
    const ux = -rightZ * Math.sin(tilt);
    const uy = Math.cos(tilt);
    const uz = rightX * Math.sin(tilt);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const c = Math.cos(a) * speed;
      const s = Math.sin(a) * speed;
      spark(SPARK, x, y, z, rightX * c + ux * s, uy * s + 0.5, rightZ * c + uz * s, pal[k % pal.length], 0.95, rnd(2.2, 2.8), 1.25, 0.9);
    }
  }
  function heartBurst(x, y, z, rightX, rightZ, speed, count, pal) {
    flash(x, y, z, pal[0], 12);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const hx = Math.pow(Math.sin(a), 3);
      const hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
      spark(SPARK, x, y, z, rightX * hx * speed, hy * speed + 0.35, rightZ * hx * speed, pal[k % pal.length], 1.0, rnd(2.6, 3.1), 1.9, 0.35);
    }
  }
  function glitterRain(x, y, z, rightX, rightZ, width, count, rgb) {
    for (let k = 0; k < count; k++) {
      const u = rnd(-0.5, 0.5) * width;
      const i = spark(GLITTER, x + rightX * u + rnd(-2, 2), y + rnd(-3, 5), z + rightZ * u + rnd(-2, 2), rnd(-0.3, 0.3), rnd(-1.6, -0.7), rnd(-0.3, 0.3), rgb, rnd(0.55, 0.9), rnd(3.5, 6.5), 0, 0, rnd(0, 2.4));
      phase[i] = Math.random() * 6.283;
    }
  }
  /** launch a rocket from near the ground to (tx,ty,tz); `fn(x,y,z)` runs when it arrives */
  function rocket(tx, ty, tz, fn, wait = 0, flight = 1.15) {
    const sx = tx + rnd(-2.5, 2.5);
    const sz = tz + rnd(-2.5, 2.5);
    const sy = Math.min(2, ty - 12);
    const i = spark(ROCKET, sx, sy, sz, (tx - sx) / flight, (ty - sy) / flight, (tz - sz) / flight, [1, 0.86, 0.6], 1.1, flight, 0, 0, wait);
    payload[i] = fn;
  }
  const burstAny = (x, y, z, a, palKey, type) => {
    const pal = PAL[palKey] || PAL.gold;
    if (type === 'willow') willow(x, y, z, 6.2, 90);
    else if (type === 'ring') ring(x, y, z, a.rightX, a.rightZ, 6.4, 64, pal, rnd(0.2, 1.0));
    else if (type === 'heart') heartBurst(x, y, z, a.rightX, a.rightZ, 7.2, 74, pal);
    else if (type === 'crackle') chrysanthemum(x, y, z, 5.6, 80, pal, true);
    else chrysanthemum(x, y, z, 5.8, 96, pal);
  };
  /** a = anchor; u = offset along "right", h = height offset, d = depth offset (away from viewer) */
  function shell(a, u, h, d, palKey, type, wait = 0) {
    const x = a.anchorX + a.rightX * u + a.rightZ * d; // forward = (rightZ, -rightX)
    const z = a.anchorZ + a.rightZ * u - a.rightX * d;
    rocket(x, a.anchorY + h, z, (bx, by, bz) => burstAny(bx, by, bz, a, palKey, type), wait);
  }

  // ---------------------------------------------------------------- formations
  function writeRows(rows, a, centerY, dotStep, rgbA, rgbB, dur, startWait = 0, perLetter = 0.11, dotSize = 0.6) {
    let wait = startWait;
    const rowH = 9.4 * dotStep;
    const y0 = centerY + ((rows.length - 1) * rowH) / 2;
    rows.forEach((word, ri) => {
      const chars = word.split('');
      const totalCols = chars.length * 5 + (chars.length - 1) * 2;
      const startCol = -(totalCols - 1) * 0.5;
      const cy = y0 - ri * rowH;
      const rgb = rows.length > 1 && ri % 2 === 1 ? rgbB : rgbA;
      chars.forEach((ch, ci) => {
        const glyph = FONT_5X7[ch] || FONT_5X7[' '];
        const colOffset = startCol + ci * 7;
        // each letter pops out of its own centre
        const lu = (colOffset + 2) * dotStep;
        const lx = a.anchorX + a.rightX * lu;
        const lz = a.anchorZ + a.rightZ * lu;
        for (let row = 0; row < 7; row++) {
          for (let c = 0; c < 5; c++) {
            if (glyph[row][c] !== '#') continue;
            const u = (colOffset + c) * dotStep;
            dot(a.anchorX + a.rightX * u, cy + (3 - row) * dotStep, a.anchorZ + a.rightZ * u, lx, cy, lz, rgb, dotSize, dur - wait, wait);
          }
        }
        if (ch !== ' ') wait += perLetter;
      });
      wait += perLetter * 1.5;
    });
    return wait;
  }
  function heartPoint(a, out) {
    out[0] = Math.pow(Math.sin(a), 3);
    out[1] = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
  }
  const hp = [0, 0];
  /** heart that draws itself around the outline, then beats */
  function heart(a, centerY, sx, sy, dur, drawTime = 1.7, beat = 0.045, startWait = 0, fallSpeed = 0, cxOff = 0, dotSize = 0.72) {
    const cx = a.anchorX + a.rightX * cxOff;
    const cz = a.anchorZ + a.rightZ * cxOff;
    const layers = sx > 4 ? [[1, 110, 1], [0.86, 70, 0.42], [0.7, 44, 0.24]] : [[1, 26, 1]];
    for (const [scale, count, bright] of layers) {
      for (let i = 0; i < count; i++) {
        const t = i / count;
        heartPoint(t * Math.PI * 2, hp);
        const u = hp[0] * sx * scale;
        const pink = i % 2 === 0;
        const rgb = [bright, (pink ? 0.3 : 0.62) * bright, (pink ? 0.58 : 0.4) * bright];
        // draw both halves from the bottom tip up to the cleft
        const w = startWait + (scale === 1 ? Math.abs(t - 0.5) * 2 * drawTime : drawTime + 0.2);
        dot(cx + a.rightX * u, centerY + hp[1] * sy * scale, cz + a.rightZ * u, cx, centerY, cz, rgb, dotSize * (scale === 1 ? 1 : 0.8), dur - w, w, beat, fallSpeed);
      }
    }
  }

  // Computes right & centre anchor so sky-writing is always right-way-round facing the viewer
  function computeBillboardAnchor(opts) {
    if (typeof opts.anchorX === 'number' && typeof opts.rightX === 'number') {
      return { anchorX: opts.anchorX, anchorY: opts.anchorY, anchorZ: opts.anchorZ, rightX: opts.rightX, rightZ: opts.rightZ };
    }
    let fwdX = typeof opts.fwdX === 'number' ? opts.fwdX : 0;
    let fwdZ = typeof opts.fwdZ === 'number' ? opts.fwdZ : -1;
    const fLen = Math.hypot(fwdX, fwdZ);
    if (fLen < 0.01) {
      fwdX = 0;
      fwdZ = -1;
    } else {
      fwdX /= fLen;
      fwdZ /= fLen;
    }
    return {
      anchorX: (opts.viewerX ?? 0) + fwdX * 30.0,
      anchorY: Math.max(16.2, (opts.viewerY ?? 0) + 12.2),
      anchorZ: (opts.viewerZ ?? 0) + fwdZ * 30.0,
      rightX: -fwdZ, // viewer right = forward × up
      rightZ: fwdX
    };
  }

  // ---------------------------------------------------------------- shows
  const TYPES = ['peony', 'crackle', 'ring', 'willow', 'peony'];
  function randomShell(a, wait, spread = 20) {
    // keep the middle of the sky clear so a message there stays readable
    const side = Math.random() < 0.5 ? -1 : 1;
    const high = Math.random() < 0.3;
    shell(a, high ? rnd(-12, 12) : side * rnd(13, spread + 6), high ? rnd(11, 15) : rnd(-3, 9), rnd(-4, 6), PAL_KEYS[(Math.random() * PAL_KEYS.length) | 0], TYPES[(Math.random() * TYPES.length) | 0], wait);
  }
  function finale(a, start, seconds = 6, density = 5) {
    for (let k = 0; k < seconds * density; k++) randomShell(a, start + (k / density) * rnd(0.85, 1.15), 22);
    // closing gold curtain
    for (let k = -2; k <= 2; k++) shell(a, k * 8.5, 7.5, 1, 'gold', 'willow', start + seconds + 0.25 + Math.abs(k) * 0.12);
    at(start + seconds + 1.6, () => {
      glitterRain(a.anchorX, a.anchorY + 6, a.anchorZ, a.rightX, a.rightZ, 44, 260, [1, 0.88, 0.55]);
      chime?.([523.25, 659.25, 783.99, 1046.5, 1318.5]);
    });
  }

  function showIly(a) {
    setMoodByKey?.('twilight', true);
    chime?.([392, 523.25, 659.25]);
    // overture: five rockets fan out and bloom
    [-17, -8.5, 0, 8.5, 17].forEach((u, k) => shell(a, u, 6.5 - Math.abs(u) * 0.12, 2, k % 2 ? 'rose' : 'gold', k === 2 ? 'crackle' : 'peony', 0.15 + Math.abs(k - 2) * 0.16));
    // the heart draws itself, then the words appear letter by letter inside it
    at(2.0, () => {
      chime?.([523.25, 659.25, 783.99, 1046.5]);
      heart(a, a.anchorY + 0.1, 15.2, 11.6, 30, 1.8, 0.05, 0, 0, 0, 1.15);
    });
    at(4.2, () => {
      const end = writeRows(['I LOVE', 'YOU'], { ...a }, a.anchorY + 0.9, 0.5, [1.0, 0.86, 0.5], [1.0, 0.55, 0.74], 27.5, 0, 0.16, 1.05);
      at(end, () => {
        chime?.([659.25, 830.61, 987.77, 1318.5]);
        heartBurst(a.anchorX - a.rightX * 19, a.anchorY + 6, a.anchorZ - a.rightZ * 19, a.rightX, a.rightZ, 5.4, 60, PAL.rose);
        heartBurst(a.anchorX + a.rightX * 19, a.anchorY + 6, a.anchorZ + a.rightZ * 19, a.rightX, a.rightZ, 5.4, 60, PAL.rose);
      });
    });
    // accompaniment: alternating flanking shells while the message glows
    const sides = [
      [-21, 3, 'rose', 'heart'], [21, 3, 'rose', 'heart'], [-24, -3, 'gold', 'willow'], [24, -3, 'gold', 'willow'],
      [-19, 8, 'violet', 'ring'], [19, 8, 'ice', 'ring'], [-23, 1, 'rose', 'crackle'], [23, 1, 'gold', 'crackle'],
      [-20, 6, 'rose', 'heart'], [20, 6, 'rose', 'heart']
    ];
    sides.forEach(([u, h, p, ty], k) => shell(a, u, h, 3, p, ty, 8.2 + k * 0.95));
    at(12, () => glitterRain(a.anchorX, a.anchorY + 9, a.anchorZ, a.rightX, a.rightZ, 40, 160, [1, 0.8, 0.88]));
    // finale
    at(18.5, () => chime?.([587.33, 739.99, 880, 1174.66]));
    finale(a, 18.5, 5.5, 5);
    at(25.5, () => {
      heartBurst(a.anchorX, a.anchorY + 13.5, a.anchorZ, a.rightX, a.rightZ, 8.5, 96, PAL.rose);
      flash(a.anchorX, a.anchorY + 13.5, a.anchorZ, [1, 0.7, 0.85], 26);
    });
  }

  function showHeart(a) {
    setMoodByKey?.('twilight', true);
    chime?.([440, 554.37, 659.25, 880]);
    heart(a, a.anchorY + 1.0, 12.5, 9.8, 24, 2.0, 0.06, 0, 0, 0, 1.15);
    [-18, 18].forEach((u, k) => shell(a, u, 3, 2, 'rose', 'peony', 2.2 + k * 0.3));
    at(6, () => glitterRain(a.anchorX, a.anchorY + 8, a.anchorZ, a.rightX, a.rightZ, 30, 120, [1, 0.78, 0.86]));
  }

  function showHearts(a) {
    chime?.([659.25, 783.99, 987.77]);
    // a drifting shower of little hearts around the viewer
    for (let k = 0; k < 16; k++) {
      const local = { ...a, anchorX: a.anchorX + a.rightX * rnd(-20, 20) + a.rightZ * rnd(-6, 12), anchorZ: a.anchorZ + a.rightZ * rnd(-20, 20) - a.rightX * rnd(-6, 12) };
      heart(local, a.anchorY + rnd(-2, 12), 1.5, 1.25, rnd(7, 10), 0.5, 0.1, k * 0.42, rnd(0.7, 1.4), 0, 0.8);
    }
    at(3, () => chime?.([783.99, 987.77, 1174.66]));
  }

  function showStars(a) {
    setMoodByKey?.('twilight', true);
    chime?.([1046.5, 1318.5, 1567.98]);
    // meteor shower: long streaks crossing high above
    for (let k = 0; k < 22; k++) {
      const wait = k * rnd(0.35, 0.75);
      const u = rnd(-34, 30);
      const sx = a.anchorX + a.rightX * u;
      const sz = a.anchorZ + a.rightZ * u;
      const sy = a.anchorY + rnd(14, 24);
      const dirU = rnd(8, 15);
      const i = spark(ROCKET, sx, sy, sz, a.rightX * dirU, -rnd(6.5, 10), a.rightZ * dirU, [0.85, 0.94, 1.0], 1.3, rnd(1.1, 1.7), 0, 0, wait);
      payload[i] = (x, y, z) => flash(x, y, z, [0.8, 0.9, 1], 7);
    }
    at(5, () => chime?.([1318.5, 1567.98, 2093]));
  }

  function showAurora(a) {
    setMoodByKey?.('twilight', true);
    chime?.([329.63, 493.88, 659.25, 987.77]);
    // curtain centred on the viewer, opening toward where they look
    const fwdX = a.rightZ;
    const fwdZ = -a.rightX;
    aurora.position.set(a.anchorX - fwdX * 30, a.anchorY + 16, a.anchorZ - fwdZ * 30); // centred on the viewer
    aurora.rotation.y = Math.atan2(fwdX, fwdZ); // arc opens toward where they look
    aurora.visible = true;
    auroraDur = auroraT = 45;
  }

  function showSky(a, text) {
    const rows = layoutSkyText(text);
    if (!rows.length) return;
    setMoodByKey?.('twilight', true);
    chime?.([523.25, 659.25, 783.99]);
    const longest = rows.reduce((m, r) => Math.max(m, r.length), 1);
    const dotStep = Math.min(0.56, 30 / (longest * 7));
    [-16, 0, 16].forEach((u, k) => shell(a, u, 8 + (k === 1 ? 2 : 0), 3, k === 1 ? 'gold' : 'ice', 'peony', k * 0.2));
    at(1.6, () => {
      const end = writeRows(rows, a, a.anchorY + 0.5, dotStep, [1.0, 0.93, 0.7], [0.8, 0.92, 1.0], 24, 0, 0.1, Math.max(0.7, dotStep * 2.0));
      at(end + 0.3, () => {
        chime?.([659.25, 783.99, 1046.5, 1318.5]);
        [-22, 22].forEach((u) => shell(a, u, 4, 2, 'gold', 'willow', 0));
        glitterRain(a.anchorX, a.anchorY + 8, a.anchorZ, a.rightX, a.rightZ, 36, 140, [1, 0.9, 0.6]);
      });
    });
  }

  function showFireworks(a) {
    setMoodByKey?.('twilight', true);
    chime?.([392, 523.25, 659.25, 783.99]);
    for (let k = 0; k < 14; k++) randomShell(a, k * 0.55, 20);
    finale(a, 8, 6, 5);
  }

  function showCountdown(a) {
    setMoodByKey?.('twilight', true);
    ['3', '2', '1'].forEach((d, k) => {
      at(k * 1.25, () => {
        chime?.([440 + k * 110]);
        writeRows([d], a, a.anchorY + 1, 1.25, [1, 0.86, 0.5], [1, 0.86, 0.5], 1.15, 0, 0, 1.9);
      });
    });
    at(3.75, () => showFireworks(a));
  }

  function trigger(kind, opts = {}) {
    points.visible = true;
    const a = computeBillboardAnchor(opts);
    switch (kind) {
      case 'ily':
        return showIly(a);
      case 'heart':
      case 'constellation':
        return showHeart(a);
      case 'hearts':
        return showHearts(a);
      case 'stars':
        return showStars(a);
      case 'aurora':
        return showAurora(a);
      case 'sky':
        return showSky(a, opts.text);
      case 'fireworks':
        return showFireworks(a);
      case 'countdown':
        return showCountdown(a);
      case 'petals': {
        chime?.([523.25, 659.25, 783.99]);
        const cx = opts.viewerX ?? 0;
        const cy = opts.viewerY ?? 0.5;
        const cz = opts.viewerZ ?? 0;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          spawnSkyLantern?.(cx + Math.cos(ang) * (3.2 + (i % 3)), cy + 0.8 + (i % 3) * 0.4, cz + Math.sin(ang) * (3.2 + (i % 3)));
        }
        shell(a, 0, 4, -8, 'rose', 'peony', 0.4);
        return undefined;
      }
      default:
        return undefined;
    }
  }

  function update(dt, t) {
    for (let w = waves.length - 1; w >= 0; w--) {
      waves[w].timer -= dt;
      if (waves[w].timer <= 0) {
        const fn = waves[w].fn;
        waves.splice(w, 1);
        fn();
      }
    }
    if (auroraT > 0) {
      auroraT -= dt;
      auroraMat.uniforms.uTime.value = t;
      auroraMat.uniforms.uAmt.value = Math.min(1, (auroraDur - auroraT) / 5, auroraT / 6) * 0.9;
      if (auroraT <= 0) aurora.visible = false;
    }
    if (activeCount <= 0 && spawned === 0) {
      if (points.visible && waves.length === 0) points.visible = false;
      return;
    }
    mat.uniforms.uScale.value = innerHeight * 0.92;
    // two-thump heartbeat shared by all pulsing formations
    const ph = (t * 1.05) % 1;
    const beat = Math.exp(-ph * 7) + 0.6 * Math.exp(-Math.abs(ph - 0.27) * 16);

    spawned = 0;
    let alive = 0;
    for (let i = 0; i < MAX; i++) {
      const m = mode[i];
      if (m === OFF) continue;
      const k = i * 3;
      if (delay[i] > 0) {
        delay[i] -= dt;
        alive++;
        if (delay[i] > 0) continue;
        if (m !== FORM) pos[k + 1] = cY[i];
      }
      life[i] -= dt;
      if (life[i] <= 0) {
        mode[i] = OFF;
        const x = pos[k];
        const y = pos[k + 1];
        const z = pos[k + 2];
        pos[k + 1] = -999;
        col[k] = col[k + 1] = col[k + 2] = 0;
        if (m === ROCKET && payload[i]) {
          const fn = payload[i];
          payload[i] = null;
          fn(x, y, z);
        } else if (m === CRACKLE) {
          for (let c = 0; c < 2; c++) spark(TRAIL, x + rnd(-0.3, 0.3), y + rnd(-0.3, 0.3), z + rnd(-0.3, 0.3), 0, 0, 0, [1, 0.98, 0.9], rnd(0.45, 0.8), rnd(0.12, 0.3));
        }
        continue;
      }
      alive++;
      const age = maxLife[i] - life[i];
      if (m === FORM) {
        const g = age < 0.7 ? 1 - Math.pow(1 - age / 0.7, 3) : 1;
        if (fall[i]) {
          cY[i] -= fall[i] * dt;
          vy[i] -= fall[i] * dt;
        }
        const s = g * (1 + pulse[i] * beat);
        pos[k] = cX[i] + (vx[i] - cX[i]) * s;
        pos[k + 1] = cY[i] + (vy[i] - cY[i]) * s;
        pos[k + 2] = cZ[i] + (vz[i] - cZ[i]) * s;
        const tw = 0.8 + Math.sin(t * 6.5 + phase[i]) * 0.2;
        const fade = Math.min(1, life[i] / Math.min(2.4, maxLife[i] * 0.35)) * Math.min(1, age / 0.25);
        const amp = tw * fade * (1 + pulse[i] * beat * 5);
        col[k] = bR[i] * amp;
        col[k + 1] = bG[i] * amp;
        col[k + 2] = bB[i] * amp;
        size[i] = bSize[i] * (0.9 + 0.25 * Math.max(0, Math.sin(t * 3.1 + phase[i] * 3)));
      } else if (m === ROCKET) {
        pos[k] += vx[i] * dt + Math.sin(t * 30 + phase[i]) * 0.012;
        pos[k + 1] += vy[i] * dt;
        pos[k + 2] += vz[i] * dt;
        col[k] = bR[i] * 1.4;
        col[k + 1] = bG[i] * 1.4;
        col[k + 2] = bB[i] * 1.4;
        acc[i] += dt;
        if (acc[i] > 0.03) {
          acc[i] = 0;
          spark(TRAIL, pos[k] + rnd(-0.06, 0.06), pos[k + 1], pos[k + 2] + rnd(-0.06, 0.06), 0, 0, 0, [bR[i], bG[i] * 0.85, bB[i] * 0.6], 0.6, rnd(0.35, 0.6));
        }
      } else if (m === TRAIL) {
        pos[k + 1] -= 0.35 * dt;
        const f = life[i] / maxLife[i];
        col[k] = bR[i] * f;
        col[k + 1] = bG[i] * f;
        col[k + 2] = bB[i] * f;
        size[i] = bSize[i] * (0.5 + 0.5 * f);
      } else if (m === FLASH) {
        const f = life[i] / maxLife[i];
        col[k] = bR[i] * f * 0.55;
        col[k + 1] = bG[i] * f * 0.55;
        col[k + 2] = bB[i] * f * 0.55;
        size[i] = bSize[i] * (0.6 + 0.6 * (1 - f));
      } else if (m === GLITTER) {
        pos[k] += (vx[i] + Math.sin(t * 1.7 + phase[i]) * 0.4) * dt;
        pos[k + 1] += vy[i] * dt;
        pos[k + 2] += (vz[i] + Math.cos(t * 1.4 + phase[i]) * 0.4) * dt;
        const on = Math.sin(t * 17 + phase[i] * 5) > 0.2 ? 1 : 0.12;
        const f = Math.min(1, life[i] / 1.2) * on;
        col[k] = bR[i] * f;
        col[k + 1] = bG[i] * f;
        col[k + 2] = bB[i] * f;
      } else {
        // SPARK / CRACKLE / WILLOW ballistic motion
        const dr = Math.exp(-dt * drag[i]);
        vx[i] *= dr;
        vy[i] = vy[i] * dr - grav[i] * dt;
        vz[i] *= dr;
        pos[k] += vx[i] * dt;
        pos[k + 1] += vy[i] * dt;
        pos[k + 2] += vz[i] * dt;
        const f = Math.min(1, life[i] / (maxLife[i] * 0.5));
        const tw = m === CRACKLE && life[i] < 0.9 ? (Math.sin(t * 40 + phase[i]) > 0 ? 1.3 : 0.25) : 0.85 + Math.sin(t * 11 + phase[i]) * 0.15;
        col[k] = bR[i] * f * tw;
        col[k + 1] = bG[i] * f * tw;
        col[k + 2] = bB[i] * f * tw;
        size[i] = bSize[i] * (0.55 + 0.45 * f);
        if (m === WILLOW) {
          acc[i] += dt;
          if (acc[i] > 0.09) {
            acc[i] = 0;
            spark(TRAIL, pos[k], pos[k + 1], pos[k + 2], 0, 0, 0, [bR[i] * f, bG[i] * f * 0.9, bB[i] * f * 0.7], 0.52, rnd(0.5, 0.9));
          }
        }
      }
    }
    activeCount = alive + spawned;
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  }

  return {
    trigger,
    computeBillboardAnchor,
    update,
    kinds: ['ily', 'heart', 'hearts', 'stars', 'aurora', 'sky', 'fireworks', 'countdown', 'petals', 'constellation'],
    get count() {
      return activeCount;
    },
    get isActive() {
      return activeCount > 0 || waves.length > 0 || auroraT > 0;
    }
  };
}
