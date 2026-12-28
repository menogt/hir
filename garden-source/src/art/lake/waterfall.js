import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cataclysmUniforms } from '../materials.js';
import { carve, egg, paintSkin, skin } from '../props/sculpt.js';

/**
 * Waterfall cliff in three steps: a stream drops from the top onto a ledge, from there into a rock basin, and
 * runs down a few stones into the lake. Local space: +z is the front, y = 0 the surface of the lake.
 */
const LEDGE = 4.32; // water levels
const BASIN = 1.78;

// Each block is a stack of slabs: [x, z, half width, half depth, foot, top, turn, slabs]
const BLOCKS = [
  [-0.3, -3.1, 3.3, 1.7, 0, 7.75, 0.04, 6], // back wall; the stream leaves it between the two peaks
  [-2.5, -3.5, 1.45, 1.35, 6.4, 9.5, 0.3, 3],
  [2.5, -3.3, 1.7, 1.5, 6.2, 10.6, -0.2, 4],
  [-4.2, -1.3, 1.75, 1.9, 0, 7.3, 0.22, 6],
  [4.3, -1.5, 1.8, 1.9, 0, 8.4, -0.18, 7],
  [0.1, -0.5, 2.7, 1.9, 0, 4.5, 0.02, 4], // the ledge
  [-4.9, 1.4, 1.6, 1.6, 0, 4.2, -0.12, 4],
  [4.9, 1.2, 1.6, 1.7, 0, 5.0, 0.15, 4],
  [-4.4, 3.7, 1.35, 1.4, 0, 2.5, 0.35, 3],
  [4.6, 3.9, 1.35, 1.4, 0, 2.9, -0.3, 3],
  [-6.0, -0.2, 1.0, 1.3, 0, 3.1, 0.4, 2], // smaller rocks leaning against its foot
  [6.1, 0.0, 0.95, 1.4, 0, 3.5, -0.35, 3],
  [-5.9, 3.0, 0.9, 0.9, 0, 1.95, 0.7, 2],
  [6.0, 3.0, 0.85, 1.0, 0, 2.15, -0.6, 2],
  [-3.3, 5.7, 0.8, 0.75, 0, 1.95, 0.5, 1],
  [3.2, 5.9, 0.85, 0.7, 0, 2.05, 0.2, 1],
  [-2.4, 2.1, 0.8, 0.7, 0, 3.0, 0.5, 3],
  [2.7, 2.2, 0.75, 0.8, 0, 3.4, -0.4, 3],
  [0.1, 4.3, 3.6, 2.7, 0, 1.95, 0, 2], // basin
  [0.1, 7.4, 1.7, 0.75, -0.6, 1.6, 0.1, 2], // stones below the basin
  [-0.1, 8.5, 1.6, 0.7, -0.8, 1.16, -0.12, 2],
  [0.2, 9.5, 1.45, 0.65, -0.9, 0.54, 0.08, 1]
];

function cliffShape(rng) {
  const slabs = [];
  for (const [x, z, w, d, foot, top, turn, n] of BLOCKS) {
    const bold = Math.abs(x) > 1 ? 1 : 0.35; // calmer where the water runs
    let y = foot;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      const next = last ? top : foot + ((top - foot) * (i + 1 + (rng() - 0.5) * 0.4)) / n;
      const grow = 1 - 0.09 * (i / n) + (rng() - 0.5) * 0.24 * bold;
      const a = turn + (rng() - 0.5) * 0.42 * bold;
      const lean = [(rng() - 0.5) * 0.3 * bold, (rng() - 0.5) * 0.3 * bold];
      slabs.push({
        c: [x + (rng() - 0.5) * 0.5 * bold, (y + next) / 2, z + (rng() - 0.5) * 0.5 * bold],
        h: [w * grow - 0.2, Math.max(0.05, (next - y) / 2 - 0.12), d * grow - 0.2],
        cos: Math.cos(a),
        sin: Math.sin(a),
        lean,
        reach: 0
      });
      const s = slabs[slabs.length - 1];
      s.reach = Math.hypot(...s.h) + 0.3;
      y = next - 0.06;
    }
  }
  const bowl = egg([0.1, 2.1, 4.35], [2.55, 1.0, 1.95]);
  const pool = egg([0.1, 4.75, 0.55], [1.9, 0.7, 0.95]);
  const stream = egg([0, 7.95, -2.2], [1.0, 0.75, 2.6]);
  const gap = egg([0.1, 1.95, 6.7], [1.15, 0.55, 1.4]);
  return (x, y, z) => {
    // Rough faces: broad dents plus thin horizontal beds
    const dent = 0.09 * Math.sin(x * 1.9 + z * 1.3 + 0.7) * Math.sin(y * 1.6 + x * 0.8) + 0.05 * Math.sin(x * 4.3 - z * 3.7 + y * 2.1);
    let best = 1e3;
    for (const s of slabs) {
      const dx = x - s.c[0];
      const dy = y - s.c[1];
      const dz = z - s.c[2];
      const far = Math.sqrt(dx * dx + dy * dy + dz * dz) - s.reach;
      if (far > best) continue;
      const qx = Math.abs(dx * s.cos - dz * s.sin + dy * s.lean[0]) - s.h[0];
      const qz = Math.abs(dx * s.sin + dz * s.cos + dy * s.lean[1]) - s.h[2];
      const qy = Math.abs(dy) - s.h[1];
      const [mx, my, mz] = [Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)];
      const dist = Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(0, Math.max(qx, qy, qz)) - 0.2;
      if (dist < best) best = dist;
    }
    if (best > 1.2) return best;
    best += dent;
    if (y > 0.6 && y < 3.2 && z > 1.8) best = carve(carve(best, bowl(x, y, z), 0.25), gap(x, y, z), 0.2);
    if (y > 3.5 && y < 5.8) best = carve(best, pool(x, y, z), 0.25);
    if (y > 6.6 && y < 9) best = carve(best, stream(x, y, z), 0.3);
    return best;
  };
}

export function createCliff(rng) {
  const shape = cliffShape(rng);
  const smooth = skin(shape, [-7.4, -1.0, -5.6], [7.4, 11.4, 10.8], 0.27);
  const deep = new T.Color('#5a5f72');
  const stone = new T.Color('#949cab');
  const light = new T.Color('#cfd0d6');
  const moss = new T.Color('#7a9a4a');
  const mossDeep = new T.Color('#4f7440');
  const c2 = new T.Color();
  paintSkin(smooth, (p, n, c) => {
    // Shade where the rock closes in on itself
    const open = T.MathUtils.clamp((shape(p.x + n.x * 0.55, p.y + n.y * 0.55, p.z + n.z * 0.55) / 0.55) * 0.55 + (shape(p.x + n.x * 1.3, p.y + n.y * 1.3 + 0.2, p.z + n.z * 1.3) / 1.4) * 0.45, 0, 1);
    const bed = 0.5 + 0.5 * Math.sin(p.y * 5.2 + Math.sin(p.x * 0.8 + p.z * 0.6) * 1.4);
    const t = T.MathUtils.clamp(0.1 + open * 0.52 + n.y * 0.16 + p.y * 0.018 + bed * 0.13, 0, 1);
    if (t < 0.55) c.lerpColors(deep, stone, t / 0.55);
    else c.lerpColors(stone, light, (t - 0.55) / 0.45);
    c.multiplyScalar(0.66 + 0.4 * open);
    // Dark and wet beside the falling water
    const beside = Math.abs(p.x) < 2.2 && p.z > -1.5 ? 1 - T.MathUtils.smoothstep(Math.abs(p.x), 1.3, 2.2) : 0;
    c.multiplyScalar(1 - 0.24 * beside);
    // Moss lies on every ledge and hangs a little over its edge
    const above = shape(p.x - n.x * 0.35, p.y + 0.34, p.z - n.z * 0.35);
    const rough = 0.5 * Math.sin(p.x * 3.7 + p.z * 1.9) + 0.5 * Math.sin(p.z * 4.6 - p.x * 1.3 + p.y);
    const cover = T.MathUtils.smoothstep(n.y + 0.22 * rough, 0.5, 0.8);
    const drip = T.MathUtils.smoothstep(above + 0.14 * rough, 0.1, 0.32) * 0.85;
    const wetStone = T.MathUtils.smoothstep(p.z, 6.6, 7.2);
    c2.lerpColors(mossDeep, moss, T.MathUtils.clamp(0.45 + 0.4 * rough + 0.3 * n.y, 0, 1)).multiplyScalar(0.7 + 0.42 * open);
    c.lerp(c2, Math.max(cover, drip) * (1 - 0.6 * wetStone) * T.MathUtils.smoothstep(p.y, 0.1, 0.7));
  });
  // Texture laid on from whichever side each face looks to
  const g = smooth.toNonIndexed();
  smooth.dispose();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) {
    const [nx, ny, nz] = ['getX', 'getY', 'getZ'].map((axis) => Math.abs(n[axis](i) + n[axis](i + 1) + n[axis](i + 2)));
    for (let k = i; k < i + 3; k++) {
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      if (ny > nx && ny > nz) uv.setXY(k, x * 0.3, z * 0.3);
      else uv.setXY(k, (nx > nz ? z : x) * 0.3, y * 0.3);
    }
  }
  return { geometry: g, shape };
}

/** Height of the rock at a place, found from above; null where there is none. */
export function rockTop(shape, x, z, from = 11) {
  let y = from;
  for (let i = 0; i < 60 && y > 0; i++) {
    const d = shape(x, y, z);
    if (d < 0.03) return y - d;
    y -= Math.max(0.04, d * 0.8);
  }
  return null;
}

// ------------------------------------------------------------------ water
/**
 * Sheet of water along a path of [y, z, half width, x]. uv.y counts seconds of travel, not metres, so the pattern
 * speeds up and stretches as the water falls. `aKind.x` = foam, `aKind.y` = 0 for falling water.
 */
function sheet(path, { bulge = 0.12, seed = 0, steps = 26, splash = 0.3 } = {}) {
  const curve = new T.CatmullRomCurve3(path.map(([y, z]) => new T.Vector3(0, y, z)), false, 'centripetal');
  const side = new T.CatmullRomCurve3(path.map(([, , w, x]) => new T.Vector3(w, x, 0)), false, 'centripetal');
  const cols = 10;
  const position = [];
  const uv = [];
  const kind = [];
  const index = [];
  const p = new T.Vector3();
  const s = new T.Vector3();
  const last = new T.Vector3();
  let time = seed;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    curve.getPoint(t, p);
    side.getPoint(t, s);
    if (i) time += p.distanceTo(last) / (1.1 + 1.5 * Math.sqrt(Math.max(0, path[0][0] - p.y)));
    last.copy(p);
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      position.push(s.y + u * s.x, p.y, p.z + bulge * (1 - u * u) + 0.05 * Math.sin(u * 7 + seed * 3) * t);
      uv.push(u, time);
      kind.push(T.MathUtils.smoothstep(t, 1 - splash, 1), 0);
      if (i < steps && j < cols) {
        const q = i * (cols + 1) + j;
        index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2);
      }
    }
  }
  return pack(position, uv, kind, index);
}

/** Still water: uv is measured in metres from where the fall lands, `soft` fades the rim. */
function pool(x, y, z, rx, rz, [lx, lz], soft) {
  const position = [x, y, z];
  const uv = [x - lx, z - lz];
  const kind = [0, 1];
  const index = [];
  const n = 28;
  [0.55, 1].forEach((r, ring) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r];
      position.push(px, y, pz);
      uv.push(px - lx, pz - lz);
      kind.push(0, soft && ring ? 0.02 : 1); // aKind.y: how solid the pool is here (0 is falling water)
      const [a0, a1] = [1 + ring * n + i, 1 + ring * n + ((i + 1) % n)];
      if (!ring) index.push(0, a1, a0);
      else index.push(a0 - n, a1 - n, a0, a0, a1 - n, a1);
    }
  });
  return pack(position, uv, kind, index);
}

function pack(position, uv, kind, index) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 2));
  g.setIndex(index);
  return g;
}

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(0.3183, 0.3678) + 0.1); p += dot(p, p + 19.19); return fract(p.x * p.y * 95.43); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

export function createWaterfall() {
  const uniforms = T.UniformsUtils.merge([T.UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: new T.Color(1, 1, 1) } }]);
  uniforms.uCataclysm = cataclysmUniforms.uCataclysm;

  const water = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: true,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec2 aKind;
      varying vec2 vUv;
      varying vec2 vKind;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vKind = aKind;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCataclysm;
      uniform vec3 uLight;
      varying vec2 vUv;
      varying vec2 vKind;
      #include <fog_pars_fragment>
      ${NOISE}
      void main() {
        float foam;
        float body;
        float alpha;
        if (vKind.y < 0.01) {
          // Falling: long strands at two speeds, torn open toward the sides
          vec2 q = vec2(vUv.x * 4.6, vUv.y * 3.4 - uTime * 3.4);
          q.x += (noise(vec2(vUv.x * 3.0, vUv.y * 1.6 - uTime * 1.4)) - 0.5) * 0.9;
          float a = noise(q);
          float b = noise(vec2(vUv.x * 11.0 + 7.0, vUv.y * 5.2 - uTime * 5.2));
          float strand = a * 0.62 + b * 0.38;
          foam = smoothstep(0.50, 0.66, strand) * 0.75 + smoothstep(0.40, 0.95, vKind.x + strand * 0.55) * 0.9;
          body = strand;
          float edge = 1.0 - abs(vUv.x);
          alpha = smoothstep(0.02, 0.34, edge + (strand - 0.5) * 0.5) * (0.80 + 0.2 * foam);
        } else {
          // Still: rings run outward from where the water lands
          float r = length(vUv);
          float wob = noise(vUv * 1.7 + uTime * 0.12);
          float ring = sin(r * 5.2 - uTime * 2.6 + wob * 5.0) * 0.5 + 0.5;
          float churn = noise(vUv * 3.4 + vec2(uTime * 0.5, -uTime * 0.7));
          foam = smoothstep(1.35, 0.35, r + churn * 0.7) + smoothstep(0.80, 0.96, ring + (churn - 0.5) * 0.3) * smoothstep(3.2, 0.8, r) * 0.65;
          body = 0.32 + 0.3 * wob;
          alpha = mix(foam * smoothstep(0.02, 0.6, vKind.y), 0.9, step(0.999, vKind.y));
        }
        foam = clamp(foam, 0.0, 1.0);
        vec3 col = mix(vec3(0.09, 0.36, 0.50), vec3(0.36, 0.70, 0.80), smoothstep(0.15, 0.75, body));
        col = mix(col, vec3(0.86, 0.95, 0.97), foam) * uLight;
        vec3 lava = mix(vec3(0.62, 0.10, 0.02), vec3(1.0, 0.56, 0.14), max(foam, body * 0.6));
        gl_FragColor = vec4(mix(col, lava, uCataclysm), clamp(alpha, 0.0, 0.97));
        #include <fog_fragment>
      }`
  });

  const falls = [
    // The stream on top, the long drop onto the ledge, and a thinner sheet in front of it
    sheet([[7.52, -4.2, 0.7, 0], [7.5, -2.6, 0.85, 0], [7.46, -1.5, 0.95, 0], [7.1, -0.98, 1.0, 0.02], [5.8, -0.55, 1.08, 0.05], [LEDGE - 0.06, -0.12, 1.2, 0.08]], { seed: 0.3 }),
    sheet([[7.3, -1.12, 0.55, 0.2], [6.6, -0.6, 0.6, 0.24], [5.4, -0.2, 0.66, 0.2], [LEDGE, 0.2, 0.75, 0.16]], { seed: 4.1, splash: 0.4 }),
    // From the ledge into the basin
    sheet([[LEDGE, 0.7, 1.25, 0.1], [LEDGE - 0.02, 1.45, 1.4, 0.1], [LEDGE - 0.3, 1.86, 1.5, 0.1], [2.9, 2.2, 1.55, 0.1], [BASIN - 0.05, 2.5, 1.7, 0.1]], { seed: 8.7, splash: 0.35 }),
    sheet([[LEDGE - 0.1, 1.72, 0.5, -0.75], [3.4, 2.24, 0.55, -0.8], [BASIN, 2.72, 0.7, -0.85]], { seed: 12.2, splash: 0.45 }),
    // Over the stones into the lake
    sheet([[BASIN, 5.9, 0.75, 0.1], [BASIN - 0.01, 7.2, 0.85, 0.1], [1.74, 7.95, 0.95, 0.1], [1.36, 8.28, 1.0, 0.08], [1.28, 8.7, 1.05, 0.02], [1.22, 9.05, 1.1, 0], [0.76, 9.32, 1.12, 0.08], [0.64, 9.9, 1.15, 0.14], [0.02, 10.4, 1.25, 0.16]], { seed: 16.9, bulge: 0.02, steps: 40, splash: 0.25 }),
    pool(0.1, LEDGE, 0.55, 1.75, 1.05, [0.1, 0.05]),
    pool(0.1, BASIN, 4.35, 2.5, 2.05, [0.1, 2.75]),
    pool(0.2, 0.05, 11.0, 3.2, 2.4, [0.16, 10.4], true)
  ];
  const mesh = new T.Mesh(mergeGeometries(falls, false), water);
  falls.forEach((g) => g.dispose());
  mesh.renderOrder = 1;

  // Mist: soft round puffs that always face the camera and rise by themselves
  const spots = [[0.1, LEDGE, 0.2, 0.55, 4], [0.1, BASIN, 2.9, 0.85, 7], [0.2, 0.1, 10.5, 0.6, 4]];
  const corner = [];
  const centre = [];
  const life = [];
  const index = [];
  let k = 0;
  for (const [x, y, z, size, n] of spots) {
    for (let i = 0; i < n; i++, k++) {
      const across = (((k * 0.618) % 1) - 0.5) * 2.6;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        corner.push(a, b, 0);
        centre.push(x + across, y, z + ((k * 0.383) % 1) * 0.7);
        life.push((k * 0.437) % 1, size * (0.8 + ((k * 0.271) % 1) * 0.6));
      }
      const q = k * 4;
      index.push(q, q + 1, q + 2, q, q + 2, q + 3);
    }
  }
  const puffs = new T.BufferGeometry();
  puffs.setAttribute('position', new T.Float32BufferAttribute(corner, 3));
  puffs.setAttribute('aCentre', new T.Float32BufferAttribute(centre, 3));
  puffs.setAttribute('aLife', new T.Float32BufferAttribute(life, 2));
  puffs.setIndex(index);
  puffs.boundingSphere = new T.Sphere(new T.Vector3(0, 3, 4), 9);
  const mist = new T.Mesh(puffs, new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aCentre;
      attribute vec2 aLife;
      varying vec2 vAt;
      varying float vFade;
      #include <fog_pars_vertex>
      void main() {
        float t = fract(uTime * 0.17 + aLife.x);
        vAt = position.xy;
        vFade = sin(t * 3.14159) * 0.34;
        vec4 mvPosition = modelViewMatrix * vec4(aCentre + vec3(sin(uTime * 0.6 + aLife.x * 20.0) * 0.18, t * aLife.y * 1.7, t * 0.5), 1.0);
        mvPosition.xy += position.xy * aLife.y * (0.7 + t * 0.9);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      varying vec2 vAt;
      varying float vFade;
      #include <fog_pars_fragment>
      void main() {
        float soft = smoothstep(1.0, 0.0, length(vAt));
        gl_FragColor = vec4(vec3(0.90, 0.96, 0.98) * uLight, soft * soft * vFade);
        #include <fog_fragment>
      }`
  }));
  mist.renderOrder = 2;
  for (const m of [mesh, mist]) m.layers.set(1);
  return { mesh, mist, uniforms };
}
