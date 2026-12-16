import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cataclysmUniforms, createRng } from './materials.js';
import { getGroundHeight, HERO_SITES, PALACE_LAYOUT, SWAN_LAKE } from '../../layout.js';

/**
 * Builds a 3-plane crossed star geometry (0, 60, 120 deg) centered at bottom y = 0 -> height = 1
 * so volumetric fire pillars & towering smoke plumes read rich and 3D from every viewing angle.
 */
function createCrossedPlumeGeometry() {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const p = new T.PlaneGeometry(1.0, 1.0, 1, 4);
    p.translate(0, 0.5, 0);
    p.rotateY((i / 3) * Math.PI);
    planes.push(p);
  }
  const merged = mergeGeometries(planes, false);
  planes.forEach((p) => p.dispose());
  return merged;
}

/**
 * Builds a jagged shattered stone / timber debris shard geometry with flat facets.
 */
function createRubbleShardGeometry(rng) {
  const g = new T.DodecahedronGeometry(0.46, 0).toNonIndexed();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const jag = 0.78 + Math.abs(Math.sin(x * 7.3 + y * 5.1 + z * 9.7)) * 0.48;
    pos.setXYZ(i, x * jag * 1.15, y * jag * 0.72, z * jag * 1.05);
  }
  g.computeVertexNormals();
  // Store tiny local crack intensity attribute for glowing ember edges on rubble
  const ember = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    ember[i] = rng() > 0.52 ? 0.65 + rng() * 0.35 : 0.15;
  }
  g.setAttribute('aEmber', new T.BufferAttribute(ember, 1));
  return g;
}

/**
 * Builds a jagged sky-splitting crimson lightning bolt polyline mesh.
 */
function createLightningBoltGeometry(seed) {
  const segs = 12;
  const pts = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const y = (1 - f) * 58.0;
    if (i > 0 && i < segs) {
      x += Math.sin(seed * 19.3 + i * 7.1) * 3.2;
      z += Math.cos(seed * 13.7 + i * 5.9) * 2.4;
    }
    pts.push(new T.Vector3(x, y, z));
  }
  const curve = new T.CatmullRomCurve3(pts);
  return new T.TubeGeometry(curve, 22, 0.24, 5, false);
}

/**
 * Dual-State World Cataclysm System ("Shatter & Burn").
 *  - Completely dormant (visible = false, 0 draw calls, 0 GPU shader displacement) in the Uncorrupted Chill Version.
 *  - Smoothly choreographs a ~9-second apocalyptic world shattering & burning ruin state on trigger(),
 *    and smoothly rewinds time back to the untouched peaceful version on restore().
 */
export function createCataclysmSystem({ scene, getAudioCtx, isSoundEnabled, reduced = false, mobile = false }) {
  const rng = createRng(6661);
  const root = new T.Group();
  root.name = 'WorldCataclysmFX';
  root.visible = false;
  scene.add(root);

  // ============================================================================
  // 1. CURATED BURNING LANDMARK SITES ACROSS ALL 5 PALACE ZONES + SECRET GARDEN
  // ============================================================================
  const fireSites = [
    // Zone 1: Gwanghwamun Fortress Gate, Haetae Plaza, Battlements & Watchtowers
    { x: 0.0, y: 5.2, z: 126.0, w: 6.5, h: 11.5, delay: 0.18 },
    { x: -7.8, y: 4.8, z: 126.2, w: 4.8, h: 9.2, delay: 0.24 },
    { x: 7.8, y: 4.8, z: 126.2, w: 4.8, h: 9.2, delay: 0.26 },
    { x: -4.2, y: 0.4, z: 132.0, w: 3.4, h: 6.2, delay: 0.14 },
    { x: 4.2, y: 0.4, z: 132.0, w: 3.4, h: 6.2, delay: 0.16 },
    { x: -24.0, y: 4.6, z: 126.0, w: 4.6, h: 8.5, delay: 0.34 },
    { x: 24.0, y: 4.6, z: 126.0, w: 4.6, h: 8.5, delay: 0.36 },
    { x: -64.5, y: 6.2, z: 126.0, w: 6.2, h: 12.5, delay: 0.46 },
    { x: 64.5, y: 6.2, z: 126.0, w: 6.2, h: 12.5, delay: 0.48 },

    // Zone 2: Heungnyemun, Outer Forecourt, Sinmungo Drum, Geumcheon & Yeongjegyo
    { x: 0.0, y: 3.6, z: 112.0, w: 5.8, h: 10.2, delay: 0.22 },
    { x: -13.5, y: 2.2, z: 112.0, w: 4.2, h: 7.6, delay: 0.28 },
    { x: 13.5, y: 2.2, z: 112.0, w: 4.2, h: 7.6, delay: 0.30 },
    { x: PALACE_LAYOUT.royalDrum.x, y: 0.8, z: PALACE_LAYOUT.royalDrum.z, w: 3.6, h: 6.8, delay: 0.20 },
    { x: -3.2, y: 0.6, z: 96.0, w: 3.8, h: 6.6, delay: 0.25 },
    { x: 3.2, y: 0.6, z: 96.0, w: 3.8, h: 6.6, delay: 0.27 },
    { x: -27.5, y: 2.4, z: 104.0, w: 4.2, h: 8.0, delay: 0.34 },
    { x: 27.5, y: 2.4, z: 104.0, w: 4.2, h: 8.0, delay: 0.36 },
    { x: -27.5, y: 2.4, z: 86.0, w: 4.2, h: 8.0, delay: 0.32 },
    { x: 27.5, y: 2.4, z: 86.0, w: 4.2, h: 8.0, delay: 0.33 },

    // Zone 3: Geunjeongmun, Jojeong Courtyard, Double Haenggak & Monumental Geunjeongjeon Inferno!
    { x: 0.0, y: 3.6, z: 78.0, w: 6.0, h: 10.5, delay: 0.22 },
    { x: -15.0, y: 2.4, z: 78.0, w: 4.4, h: 8.0, delay: 0.28 },
    { x: 15.0, y: 2.4, z: 78.0, w: 4.4, h: 8.0, delay: 0.29 },
    { x: -9.5, y: 0.2, z: 64.5, w: 4.0, h: 7.4, delay: 0.19 },
    { x: 9.5, y: 0.2, z: 64.5, w: 4.0, h: 7.4, delay: 0.21 },
    { x: -16.8, y: 0.4, z: 52.5, w: 4.4, h: 7.8, delay: 0.24 },
    { x: 16.8, y: 0.4, z: 52.5, w: 4.4, h: 7.8, delay: 0.25 },
    { x: -27.8, y: 2.8, z: 66.0, w: 4.6, h: 8.6, delay: 0.30 },
    { x: 27.8, y: 2.8, z: 66.0, w: 4.6, h: 8.6, delay: 0.31 },
    { x: -27.8, y: 2.8, z: 54.0, w: 4.8, h: 9.0, delay: 0.28 },
    { x: 27.8, y: 2.8, z: 54.0, w: 4.8, h: 9.0, delay: 0.29 },
    { x: -27.8, y: 2.8, z: 38.0, w: 4.6, h: 8.6, delay: 0.34 },
    { x: 27.8, y: 2.8, z: 38.0, w: 4.6, h: 8.6, delay: 0.35 },
    // Geunjeongjeon Throne Hall centerpiece roaring pyre + interior doorway & collapsed roofline flames!
    { x: 0.0, y: 4.8, z: 41.8, w: 8.4, h: 15.5, delay: 0.12 },
    { x: 0.0, y: 2.1, z: 46.8, w: 5.2, h: 9.2, delay: 0.14 },
    { x: -3.6, y: 5.4, z: 42.2, w: 4.8, h: 9.6, delay: 0.15 },
    { x: 3.6, y: 5.4, z: 42.2, w: 4.8, h: 9.6, delay: 0.16 },
    { x: -6.8, y: 3.4, z: 42.5, w: 5.6, h: 10.8, delay: 0.18 },
    { x: 6.8, y: 3.4, z: 42.5, w: 5.6, h: 10.8, delay: 0.19 },
    { x: 0.0, y: 1.5, z: 49.5, w: 4.6, h: 8.2, delay: 0.16 },
    { x: -11.0, y: 1.0, z: 35.5, w: 4.2, h: 7.5, delay: 0.22 },
    { x: 11.0, y: 1.0, z: 35.5, w: 4.2, h: 7.5, delay: 0.23 },

    // Zone 4A: Gyeonghoeru 2-Story Water Pavilion Burning Across the Lotus Lake
    { x: -48.0, y: 5.2, z: 53.0, w: 6.8, h: 12.8, delay: 0.22 },
    { x: -44.2, y: 4.2, z: 53.0, w: 4.6, h: 8.6, delay: 0.24 },
    { x: -48.0, y: 4.2, z: 46.2, w: 4.8, h: 9.2, delay: 0.26 },
    { x: -48.0, y: 4.2, z: 59.8, w: 4.8, h: 9.2, delay: 0.27 },
    { x: -35.8, y: 0.5, z: 53.0, w: 3.2, h: 6.0, delay: 0.25 },

    // Zone 4B: Donggung Crown Prince Residence & Amisan Chimneys Belching Fire!
    { x: 46.5, y: 3.2, z: 54.5, w: 6.4, h: 11.8, delay: 0.32 },
    { x: 41.5, y: 1.0, z: 55.2, w: 4.2, h: 7.8, delay: 0.36 },
    { x: 51.5, y: 1.0, z: 55.2, w: 4.2, h: 7.8, delay: 0.37 },
    { x: 43.0, y: 4.6, z: 39.6, w: 3.2, h: 8.2, delay: 0.40 },
    { x: 49.8, y: 4.6, z: 39.6, w: 3.2, h: 8.2, delay: 0.42 },

    // Kkotdam Gates & Zone 5: Huwon Secret Garden Burning Down
    { x: 0.0, y: 2.8, z: 26.2, w: 4.8, h: 8.6, delay: 0.26 },
    { x: 44.0, y: 2.6, z: 26.2, w: 4.2, h: 7.8, delay: 0.38 },
    { x: -36.0, y: 2.6, z: 26.2, w: 4.2, h: 7.8, delay: 0.38 },
    { x: HERO_SITES.teaHouse.x, y: 2.2, z: HERO_SITES.teaHouse.z, w: 5.8, h: 11.2, delay: 0.24 },
    { x: HERO_SITES.jeongja.x, y: 1.8, z: HERO_SITES.jeongja.z, w: 4.8, h: 9.2, delay: 0.26 },
    { x: 0.0, y: 0.6, z: 0.0, w: 3.6, h: 6.6, delay: 0.20 },
    { x: -5.2, y: 0.3, z: 16.4, w: 3.8, h: 7.2, delay: 0.18 },
    { x: 6.8, y: 0.3, z: 14.2, w: 4.0, h: 7.6, delay: 0.24 },
    { x: -13.6, y: 0.5, z: 6.2, w: 4.4, h: 8.4, delay: 0.28 },
    { x: 13.8, y: 0.5, z: 3.6, w: 4.4, h: 8.4, delay: 0.29 },
    { x: -17.5, y: 0.6, z: -12.5, w: 4.6, h: 8.8, delay: 0.34 },
    { x: 15.2, y: 0.6, z: -13.2, w: 4.6, h: 8.8, delay: 0.35 },
    { x: 0.0, y: 0.8, z: -21.8, w: 6.2, h: 11.6, delay: 0.32 },
    { x: SWAN_LAKE.pierX1, y: 0.5, z: SWAN_LAKE.pierZ, w: 4.2, h: 7.6, delay: 0.36 },
    { x: SWAN_LAKE.islandX, y: 0.8, z: SWAN_LAKE.islandZ, w: 5.2, h: 9.8, delay: 0.40 },
    { x: HERO_SITES.balloonPad.x, y: 0.6, z: HERO_SITES.balloonPad.z, w: 5.0, h: 9.2, delay: 0.34 }
  ];

  const plumeGeo = createCrossedPlumeGeometry();

  // ============================================================================
  // 2. CRISP LAYERED VOLUMETRIC GPU FIRE PILLARS (Alpha-blended — zero milky whiteout!)
  // ============================================================================
  const fireMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec3 p = position;
        float sway = pow(uv.y, 1.35);
        p.x += sin(uTime * 7.8 + aPhase * 12.0 + uv.y * 6.5) * 0.20 * sway;
        p.z += cos(uTime * 6.9 + aPhase * 9.0 + uv.y * 5.8) * 0.16 * sway;
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying float vPhase;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        v += 0.52 * vnoise(p);
        v += 0.30 * vnoise(p * 2.25 + vec2(1.7, 3.1));
        v += 0.18 * vnoise(p * 4.8 - vec2(2.3, 1.4));
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float cx = abs(uv.x - 0.5) * 2.0;
        float speed = 3.8 + fract(vPhase * 3.7) * 1.8;
        // Domain-warped jagged flame tongues (sharp realistic fire licks, NOT soft blurry cones!)
        float warp = fbm(vec2(uv.x * 5.2 + vPhase * 9.0, uv.y * 4.2 - uTime * speed)) - 0.5;
        float n1 = fbm(vec2((uv.x + warp * 0.24) * 5.5 + vPhase * 11.0, uv.y * 4.5 - uTime * speed * 1.15));
        float n2 = fbm(vec2((uv.x - warp * 0.18) * 10.5 - vPhase * 7.0, uv.y * 8.2 - uTime * speed * 1.65));
        float tongues = n1 * 0.60 + n2 * 0.40;

        float taper = max(0.10, 1.0 - pow(uv.y, 0.85) * 0.92);
        float widthMask = 1.0 - smoothstep(0.05, taper, cx + warp * 0.28);
        float body = widthMask * (1.0 - pow(uv.y, 1.15)) + (tongues - 0.48) * 0.72 * (1.0 - uv.y * 0.35);
        float alpha = smoothstep(0.24, 0.48, body) * smoothstep(0.0, 0.10, uv.y) * smoothstep(1.0, 0.78, uv.y);
        if (alpha < 0.04) discard;

        // Disciplined saturated furnace ramp (zero white-peach bloom washout!)
        vec3 colDarkRed = vec3(0.45, 0.03, 0.005);
        vec3 colCrimson = vec3(0.95, 0.14, 0.015);
        vec3 colOrange = vec3(1.18, 0.44, 0.04);
        vec3 colCore = vec3(1.38, 1.08, 0.38);
        float heat = clamp(body * 1.18 - uv.y * 0.45 + n2 * 0.22, 0.0, 1.0);
        vec3 col = mix(colDarkRed, colCrimson, smoothstep(0.05, 0.32, heat));
        col = mix(col, colOrange, smoothstep(0.32, 0.65, heat));
        col = mix(col, colCore, smoothstep(0.68, 0.95, heat));

        gl_FragColor = vec4(col, alpha * 0.92 * uIntensity);
      }
    `
  });

  const fireCount = fireSites.length;
  const firePhaseArr = new Float32Array(fireCount);
  const fireGeo = plumeGeo.clone();
  const firePhaseAttr = new T.InstancedBufferAttribute(firePhaseArr, 1);
  fireGeo.setAttribute('aPhase', firePhaseAttr);
  const fireInst = new T.InstancedMesh(fireGeo, fireMat, fireCount);
  fireInst.frustumCulled = false;
  fireInst.renderOrder = 3;
  fireSites.forEach((_, i) => {
    firePhaseArr[i] = rng() * 10.0;
  });
  root.add(fireInst);

  // ============================================================================
  // 3. TOWERING BILLOWING BLACK ASH SMOKE PLUMES (Under-lit by firelight!)
  // ============================================================================
  const smokeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec3 p = position;
        float drift = pow(uv.y, 1.2);
        p.x += (0.8 + sin(uTime * 0.9 + aPhase * 8.0 + uv.y * 2.5) * 0.55) * drift;
        p.z += cos(uTime * 0.75 + aPhase * 6.0 + uv.y * 2.2) * 0.45 * drift;
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying float vPhase;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float cx = abs(vUv.x - 0.5) * 2.0;
        float n = vnoise(vec2(vUv.x * 3.6 + vPhase * 5.0, vUv.y * 3.8 - uTime * 0.85)) * 0.62
                + vnoise(vec2(vUv.x * 7.2 - vPhase * 3.0, vUv.y * 6.8 - uTime * 1.35)) * 0.38;
        float body = (1.0 - smoothstep(0.14, 0.90, cx)) * smoothstep(0.0, 0.20, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        float alpha = smoothstep(0.18, 0.58, body + (n - 0.42) * 0.46) * 0.68 * uIntensity;
        if (alpha < 0.02) discard;

        // Billowing charcoal smoke rising ABOVE burning roofs without blocking architectural silhouettes below!
        vec3 soot = vec3(0.032, 0.024, 0.026);
        vec3 underglow = vec3(0.46, 0.13, 0.025);
        float fireLight = smoothstep(0.32, 0.04, vUv.y) * (0.65 + 0.35 * sin(uTime * 5.2 + vPhase * 9.0));
        vec3 col = mix(soot, underglow, fireLight * 0.62);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const smokeSites = fireSites.filter((_, i) => i % 2 === 0 || fireSites[i].h >= 9.0);
  const smokeGeo = plumeGeo.clone();
  const smokePhaseArr = new Float32Array(smokeSites.length);
  smokeSites.forEach((_, i) => {
    smokePhaseArr[i] = rng() * 10.0;
  });
  smokeGeo.setAttribute('aPhase', new T.InstancedBufferAttribute(smokePhaseArr, 1));
  const smokeInst = new T.InstancedMesh(smokeGeo, smokeMat, smokeSites.length);
  smokeInst.frustumCulled = false;
  smokeInst.renderOrder = 2;
  root.add(smokeInst);

  // ============================================================================
  // 4. 240 PHYSICS FLYING, SPINNING & BOUNCING CHARRED DEBRIS CHUNKS!
  // ============================================================================
  const debrisCount = mobile ? 140 : 240;
  const debrisGeo = createRubbleShardGeometry(rng);
  const debrisMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute float aEmber;
      varying vec3 vNormalW;
      varying float vEmber;
      void main() {
        vEmber = aEmber;
        vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec3 vNormalW;
      varying float vEmber;
      void main() {
        vec3 lDir = normalize(vec3(0.4, 0.7, 0.3));
        float ndl = max(dot(normalize(vNormalW), lDir), 0.0);
        // Matte dark charred granite & burnt timber rubble (never shiny metallic origami!)
        vec3 stone = mix(vec3(0.028, 0.020, 0.020), vec3(0.125, 0.085, 0.070), ndl * 0.85);
        float glow = smoothstep(0.62, 0.96, vEmber) * (0.75 + 0.25 * sin(uTime * 6.0 + vEmber * 18.0));
        vec3 col = stone + vec3(1.25, 0.32, 0.04) * glow * uIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const debrisInst = new T.InstancedMesh(debrisGeo, debrisMat, debrisCount);
  debrisInst.frustumCulled = false;
  root.add(debrisInst);

  const debris = Array.from({ length: debrisCount }, (_, i) => {
    const anchor = fireSites[i % fireSites.length];
    return {
      homeX: anchor.x + (rng() - 0.5) * 8.0,
      homeY: Math.max(1.2, anchor.y + 1.0 + rng() * 4.5),
      homeZ: anchor.z + (rng() - 0.5) * 8.0,
      x: anchor.x,
      y: -10,
      z: anchor.z,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: rng() * Math.PI * 2,
      ry: rng() * Math.PI * 2,
      rz: rng() * Math.PI * 2,
      vrx: (rng() - 0.5) * 7.5,
      vry: (rng() - 0.5) * 7.5,
      vrz: (rng() - 0.5) * 7.5,
      sx: 0.42 + rng() * 1.35,
      sy: 0.32 + rng() * 0.95,
      sz: 0.42 + rng() * 1.25,
      launchDelay: 0.4 + rng() * 4.2,
      launched: false,
      settled: false,
      relaunchTimer: 4.0 + rng() * 14.0
    };
  });

  // ============================================================================
  // 5. EXPANDING MOLTEN SHOCKWAVE RINGS + SKY-SPLITTING CRIMSON LIGHTNING RIFTS
  // ============================================================================
  const shockRings = [0, 1].map((idx) => {
    const geo = new T.RingGeometry(0.76, 1.0, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new T.MeshBasicMaterial({
      color: idx === 0 ? '#ff6a18' : '#ff2208',
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const m = new T.Mesh(geo, mat);
    m.position.y = 0.35 + idx * 0.12;
    m.visible = false;
    root.add(m);
    return { mesh: m, mat, delay: idx * 1.35 };
  });

  const boltSpecs = [
    { x: -18, z: 42 },
    { x: 22, z: 54 },
    { x: -48, z: 53 },
    { x: 46, z: 48 },
    { x: 0, z: 122 },
    { x: 0, z: -12 }
  ];
  const bolts = boltSpecs.map((sp, i) => {
    const mat = new T.MeshBasicMaterial({
      color: '#ff9050',
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const m = new T.Mesh(createLightningBoltGeometry(i + 1.7), mat);
    m.position.set(sp.x, 0.5, sp.z);
    m.visible = false;
    root.add(m);
    return { mesh: m, mat, flash: 0, cooldown: 0.8 + i * 1.1 };
  });

  // ============================================================================
  // 6. 700-PARTICLE GPU RISING EMBER SPARKS & FALLING VOLCANIC ASH STORM!
  // ============================================================================
  const emberCount = mobile ? 380 : 720;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeed = new Float32Array(emberCount * 2); // [phase, isAsh (0=hot ember, 1=dark ash)]
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (rng() - 0.5) * 145;
    emberPos[i * 3 + 1] = rng() * 30;
    emberPos[i * 3 + 2] = -26 + rng() * 168;
    emberSeed[i * 2] = rng() * 100.0;
    emberSeed[i * 2 + 1] = i < emberCount * 0.58 ? 0.0 : 1.0;
  }
  const emberGeo = new T.BufferGeometry();
  emberGeo.setAttribute('position', new T.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aSeed', new T.BufferAttribute(emberSeed, 2));
  const emberMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uPixelRatio: { value: Math.min(devicePixelRatio, 2) }
    },
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vIsAsh;
      varying float vFlicker;
      void main() {
        vIsAsh = aSeed.y;
        vec3 p = position;
        float ph = aSeed.x;
        if (vIsAsh < 0.5) {
          // Hot sparks whipping rapidly UPWARD in turbulent firestorm thermals!
          p.y = mod(p.y + uTime * (2.8 + fract(ph) * 3.4), 30.0);
          p.x += sin(uTime * 1.9 + ph + p.y * 0.25) * 2.4;
          p.z += cos(uTime * 1.6 + ph * 1.3 + p.y * 0.22) * 2.4;
          vFlicker = 0.65 + 0.35 * sin(uTime * 11.0 + ph * 17.0);
        } else {
          // Charcoal volcanic ash flakes drifting darkly DOWNWARD across the city!
          p.y = mod(p.y - uTime * (1.2 + fract(ph) * 1.4), 28.0);
          p.x += sin(uTime * 0.8 + ph + p.y * 0.18) * 3.2;
          p.z += cos(uTime * 0.65 + ph * 1.1) * 2.6;
          vFlicker = 0.85;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float baseSz = vIsAsh < 0.5 ? 24.0 : 18.0;
        gl_PointSize = clamp(baseSz * uPixelRatio / max(1.2, -mv.z), 2.5, 16.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      varying float vIsAsh;
      varying float vFlicker;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.08, d);
        if (vIsAsh < 0.5) {
          vec3 spark = mix(vec3(1.5, 0.36, 0.04), vec3(2.3, 1.35, 0.42), soft);
          gl_FragColor = vec4(spark, soft * vFlicker * uIntensity * 0.95);
        } else {
          gl_FragColor = vec4(vec3(0.08, 0.06, 0.06), soft * 0.72 * uIntensity);
        }
      }
    `
  });
  const emberPoints = new T.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  root.add(emberPoints);

  // ============================================================================
  // 7. FLICKERING INFERNO POINT LIGHTS (Dynamically positioned near camera/player)
  // ============================================================================
  const fireLights = [0, 1, 2].map(() => {
    const pl = new T.PointLight('#ff5614', 0, 26, 1.5);
    pl.position.set(0, -100, 0);
    root.add(pl);
    return pl;
  });

  // ============================================================================
  // 8. SYNTHESIZED WEB AUDIO EARTHQUAKE, EXPLOSIONS & ROARING FIRESTORM
  // ============================================================================
  let fireNoiseNode = null;
  let fireGainNode = null;
  let rumbleOscNode = null;
  let rumbleGainNode = null;

  function ensureInfernoAudio() {
    if (!isSoundEnabled?.()) return null;
    const ctx = getAudioCtx?.();
    if (!ctx || ctx.state !== 'running') return null;
    if (!fireGainNode) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Crackling firestorm noise with occasional hot timber snap spikes
        data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.996 ? 1.8 : 0.42);
      }
      fireNoiseNode = ctx.createBufferSource();
      fireNoiseNode.buffer = buf;
      fireNoiseNode.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 340;
      bp.Q.value = 0.65;
      fireGainNode = ctx.createGain();
      fireGainNode.gain.value = 0.0001;
      fireNoiseNode.connect(bp);
      bp.connect(fireGainNode);
      fireGainNode.connect(ctx.destination);
      fireNoiseNode.start();

      rumbleOscNode = ctx.createOscillator();
      rumbleOscNode.type = 'sawtooth';
      rumbleOscNode.frequency.value = 38;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 95;
      rumbleGainNode = ctx.createGain();
      rumbleGainNode.gain.value = 0.0001;
      rumbleOscNode.connect(lp);
      lp.connect(rumbleGainNode);
      rumbleGainNode.connect(ctx.destination);
      rumbleOscNode.start();
    }
    return ctx;
  }

  function playExplosionBoom(delaySec = 0, power = 1.0) {
    const ctx = ensureInfernoAudio();
    if (!ctx) return;
    const t = ctx.currentTime + delaySec;
    // Sub-bass shockwave thud
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(135 * power, t);
    o.frequency.exponentialRampToValueAtTime(26, t + 0.55);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.32 * power, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 1.45);

    // Cracking masonry & blast burst
    const bLen = Math.floor(ctx.sampleRate * 0.9);
    const buf = ctx.createBuffer(1, bLen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.22));
    }
    const n = ctx.createBufferSource();
    n.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.85);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24 * power, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.88);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(ctx.destination);
    n.start(t);
    n.stop(t + 0.9);
  }

  // ============================================================================
  // 9. STATE MACHINE: SMOOTH DESTROY (0 -> 1) & SMOOTH RESTORE (1 -> 0)
  // ============================================================================
  let target = 0;      // 0 = uncorrupted chill version, 1 = corrupted ruined inferno
  let progress = 0;    // smoothly animated 0..1
  let elapsed = 0;     // seconds since trigger
  let shakeMag = 0;
  let flashPulse = 0;
  const dummy = new T.Object3D();
  const quakeOffset = new T.Vector3();

  function launchDebrisChunk(d, immediateNear = false) {
    d.x = d.homeX + (rng() - 0.5) * 4.5;
    d.y = d.homeY;
    d.z = d.homeZ + (rng() - 0.5) * 4.5;
    const ang = rng() * Math.PI * 2;
    const spd = (immediateNear ? 5.5 : 3.5) + rng() * 9.5;
    d.vx = Math.cos(ang) * spd;
    d.vy = 6.5 + rng() * 12.5;
    d.vz = Math.sin(ang) * spd;
    d.vrx = (rng() - 0.5) * 9.0;
    d.vry = (rng() - 0.5) * 9.0;
    d.vrz = (rng() - 0.5) * 9.0;
    d.launched = true;
    d.settled = false;
  }

  function trigger(epicenterVec, { instant = false } = {}) {
    if (epicenterVec) {
      cataclysmUniforms.uEpicenter.value.copy(epicenterVec);
    }
    target = 1;
    root.visible = true;
    if (instant) {
      progress = 1.0;
      elapsed = 12.0;
      shakeMag = 0.0;
      flashPulse = 0.0;
      cataclysmUniforms.uCataclysm.value = 1.0;
      // Scatter settled smoking rubble immediately across the ruined city
      debris.forEach((d) => {
        d.x = d.homeX + (rng() - 0.5) * 9.0;
        d.z = d.homeZ + (rng() - 0.5) * 9.0;
        d.y = Math.max(-0.1, getGroundHeight(d.x, d.z)) + d.sy * 0.22;
        d.launched = true;
        d.settled = true;
      });
      return;
    }

    elapsed = 0;
    shakeMag = 1.0;
    flashPulse = 1.0;
    debris.forEach((d, idx) => {
      d.launched = false;
      d.settled = false;
      d.launchDelay = 0.10 + (idx % 24) * 0.10 + rng() * 0.25;
      d.y = -20;
    });
    // Choreographed rolling demolition explosions!
    playExplosionBoom(0.05, 1.15);
    playExplosionBoom(1.15, 0.95);
    playExplosionBoom(2.25, 1.05);
    playExplosionBoom(3.55, 0.85);
    playExplosionBoom(4.95, 0.72);
  }

  function restore({ instant = false } = {}) {
    target = 0;
    if (instant) {
      progress = 0.0;
      elapsed = 0;
      shakeMag = 0;
      flashPulse = 0;
      cataclysmUniforms.uCataclysm.value = 0.0;
      root.visible = false;
    } else {
      shakeMag = 0.28;
      flashPulse = 0.45;
    }
  }

  function update(dt, t, playerPos) {
    // Fast zero-cost exit when completely in the Uncorrupted Chill Version!
    if (target === 0 && progress <= 0.0005) {
      if (root.visible) root.visible = false;
      cataclysmUniforms.uCataclysm.value = 0.0;
      quakeOffset.set(0, 0, 0);
      if (fireGainNode) {
        const ctx = getAudioCtx?.();
        if (ctx) {
          fireGainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
          rumbleGainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
        }
      }
      return { intensity: 0, shakeOffset: quakeOffset, flash: 0 };
    }

    root.visible = true;
    // Punchy ~4.6s apocalyptic shattering wave (so t=1.5s..3.5s is pure mid-explosion chaos!) & ~3.8s smooth rewind!
    const rate = target > progress ? 1 / 4.6 : 1 / 3.8;
    if (target > progress) {
      progress = Math.min(1.0, progress + dt * rate);
      elapsed += dt;
    } else {
      progress = Math.max(0.0, progress - dt * rate);
    }

    // Front-loaded shattering curve so buildings visibly crack & blow apart within 0.4s!
    const eased = target > progress ? Math.pow(progress, 0.78) : progress * progress * (3.0 - 2.0 * progress);
    cataclysmUniforms.uCataclysm.value = eased;
    cataclysmUniforms.uCataclysmTime.value = t;
    fireMat.uniforms.uTime.value = t;
    fireMat.uniforms.uIntensity.value = T.MathUtils.smoothstep(progress, 0.04, 0.36);
    smokeMat.uniforms.uTime.value = t;
    smokeMat.uniforms.uIntensity.value = T.MathUtils.smoothstep(progress, 0.08, 0.44);
    debrisMat.uniforms.uTime.value = t;
    debrisMat.uniforms.uIntensity.value = eased;
    emberMat.uniforms.uTime.value = t;
    emberMat.uniforms.uIntensity.value = T.MathUtils.smoothstep(progress, 0.04, 0.35);

    // 1. Update Localized Crisp Fire Pillars & Towering Black Smoke Columns!
    const ep = cataclysmUniforms.uEpicenter.value;
    for (let i = 0; i < fireCount; i++) {
      const f = fireSites[i];
      const localP = T.MathUtils.smoothstep(progress, f.delay * 0.32, Math.min(0.85, f.delay * 0.32 + 0.28));
      if (localP <= 0.01) {
        dummy.scale.setScalar(0.0001);
        dummy.position.set(f.x, -50, f.z);
      } else {
        const flicker = 0.86 + 0.20 * Math.sin(t * 8.2 + i * 2.1);
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(0, (i * 1.17) % Math.PI, 0);
        // Tighter, crisper flame width so fire roars out of broken roofs/windows without swallowing silhouettes!
        dummy.scale.set(f.w * 0.68 * localP, f.h * 0.72 * localP * flicker, f.w * 0.68 * localP);
      }
      dummy.updateMatrix();
      fireInst.setMatrixAt(i, dummy.matrix);
    }
    fireInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < smokeSites.length; i++) {
      const s = smokeSites[i];
      const localP = T.MathUtils.smoothstep(progress, s.delay * 0.36 + 0.04, Math.min(0.92, s.delay * 0.36 + 0.34));
      if (localP <= 0.01) {
        dummy.scale.setScalar(0.0001);
        dummy.position.set(s.x, -50, s.z);
      } else {
        // Lift smoke plumes above the burning roofline & keep columns slimmer so buildings underneath stay legible!
        dummy.position.set(s.x, s.y + s.h * 0.44, s.z);
        dummy.rotation.set(0, (i * 0.83) % Math.PI, 0);
        dummy.scale.set(s.w * 1.38 * localP, s.h * 2.45 * localP, s.w * 1.38 * localP);
      }
      dummy.updateMatrix();
      smokeInst.setMatrixAt(i, dummy.matrix);
    }
    smokeInst.instanceMatrix.needsUpdate = true;

    // 2. Update 240 Physical Flying & Bouncing Debris Shards!
    const gravity = -19.5;
    for (let i = 0; i < debrisCount; i++) {
      const d = debris[i];
      if (target === 1) {
        if (!d.launched && elapsed >= d.launchDelay) {
          launchDebrisChunk(d, false);
        }
        if (d.launched) {
          if (!d.settled) {
            d.vy += gravity * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.z += d.vz * dt;
            d.rx += d.vrx * dt;
            d.ry += d.vry * dt;
            d.rz += d.vrz * dt;
            const floorY = Math.max(-0.1, getGroundHeight(d.x, d.z)) + d.sy * 0.22;
            if (d.y <= floorY) {
              d.y = floorY;
              d.vy = -d.vy * 0.34;
              d.vx *= 0.56;
              d.vz *= 0.56;
              d.vrx *= 0.45;
              d.vry *= 0.45;
              d.vrz *= 0.45;
              if (Math.abs(d.vy) < 0.75) {
                d.settled = true;
                d.vx = d.vy = d.vz = 0;
              }
            }
          } else if (progress >= 0.98) {
            // Periodic secondary fiery roof eruptions so the ruined city feels alive & chaotic!
            d.relaunchTimer -= dt;
            if (d.relaunchTimer <= 0) {
              d.relaunchTimer = 8.0 + rng() * 18.0;
              launchDebrisChunk(d, false);
            }
          }
        }
      } else {
        // Rewind time on /restore: rubble levitates back up and dissolves cleanly!
        d.y += dt * 5.2;
        d.rx -= d.vrx * dt * 0.5;
        d.ry -= d.vry * dt * 0.5;
      }

      if (!d.launched || progress < 0.04) {
        dummy.scale.setScalar(0.0001);
        dummy.position.set(0, -50, 0);
      } else {
        const scFade = target === 0 ? T.MathUtils.clamp(progress * 1.4, 0.001, 1.0) : 1.0;
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(d.rx, d.ry, d.rz);
        dummy.scale.set(d.sx * scFade, d.sy * scFade, d.sz * scFade);
      }
      dummy.updateMatrix();
      debrisInst.setMatrixAt(i, dummy.matrix);
    }
    debrisInst.instanceMatrix.needsUpdate = true;

    // 3. Expanding Molten Shockwave Rings
    shockRings.forEach((sr) => {
      const age = elapsed - sr.delay;
      if (target === 1 && age > 0 && age < 4.5) {
        const u = age / 4.5;
        const rad = 1.5 + Math.pow(u, 0.78) * 165.0;
        sr.mesh.visible = true;
        sr.mesh.position.set(ep.x, Math.max(0.35, ep.y + 0.35), ep.z);
        sr.mesh.scale.set(rad, 1, rad);
        sr.mat.opacity = (1.0 - u) * (1.0 - u) * 0.88;
      } else {
        sr.mesh.visible = false;
      }
    });

    // 4. Sky-Splitting Hellfire Lightning Bolts
    bolts.forEach((b) => {
      if (target === 1 && progress > 0.25) {
        b.cooldown -= dt;
        if (b.cooldown <= 0) {
          b.flash = 1.0;
          b.cooldown = 2.6 + rng() * 5.5;
          b.mesh.rotation.y = rng() * Math.PI * 2;
          if (progress > 0.5 && rng() > 0.45) playExplosionBoom(0, 0.42);
        }
        if (b.flash > 0.01) {
          b.flash = Math.max(0, b.flash - dt * 4.2);
          b.mesh.visible = true;
          b.mat.opacity = b.flash * 0.92;
        } else {
          b.mesh.visible = false;
        }
      } else {
        b.mesh.visible = false;
      }
    });

    // 5. Nearest Flickering Inferno Firelights around the player
    if (playerPos) {
      const sorted = fireSites
        .map((f) => ({ f, d: Math.hypot(f.x - playerPos.x, f.z - playerPos.z) }))
        .sort((a, b) => a.d - b.d);
      for (let i = 0; i < fireLights.length; i++) {
        const pick = sorted[i]?.f;
        const pl = fireLights[i];
        if (pick && progress > 0.15) {
          pl.position.set(pick.x, pick.y + 2.8, pick.z);
          pl.intensity = (2.4 + 0.9 * Math.sin(t * 13.0 + i * 3.7)) * eased;
        } else {
          pl.intensity = 0;
        }
      }
    }

    // 6. Camera Earthquake Shake + Impact Flash Decay
    const activeQuake = target === 1 && elapsed < 6.5 ? Math.sin(Math.min(1, elapsed / 6.5) * Math.PI) * 0.65 : 0;
    shakeMag = Math.max(activeQuake, shakeMag * Math.exp(-dt * 1.4));
    flashPulse = Math.max(0, flashPulse - dt * 1.25);

    if (!reduced && shakeMag > 0.005) {
      quakeOffset.set(
        (Math.sin(t * 47.0) + Math.cos(t * 63.0) * 0.5) * shakeMag * 0.42,
        (Math.cos(t * 53.0) + Math.sin(t * 39.0) * 0.5) * shakeMag * 0.34,
        (Math.sin(t * 41.0) - Math.cos(t * 59.0) * 0.5) * shakeMag * 0.38
      );
    } else {
      quakeOffset.set(0, 0, 0);
    }

    // 7. Continuous Crackling Firestorm & Low Seismic Rumble Audio
    if (fireGainNode && isSoundEnabled?.()) {
      const ctx = getAudioCtx?.();
      if (ctx && ctx.state === 'running') {
        const fireVol = Math.max(0.0001, eased * 0.14);
        const rumbleVol = Math.max(0.0001, (activeQuake * 0.18 + eased * 0.045));
        fireGainNode.gain.setTargetAtTime(fireVol, ctx.currentTime, 0.25);
        rumbleGainNode.gain.setTargetAtTime(rumbleVol, ctx.currentTime, 0.2);
      }
    }

    return { intensity: eased, shakeOffset: quakeOffset, flash: flashPulse };
  }

  return {
    root,
    trigger,
    restore,
    update,
    isCorrupted: () => target === 1,
    getIntensity: () => cataclysmUniforms.uCataclysm.value
  };
}
