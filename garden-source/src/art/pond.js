import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, cataclysmUniforms, moodUniforms } from './materials.js';
import {
  WATER_LEVEL,
  SWAN_LAKE,
  PALACE_LAYOUT,
  pondSignedDistance,
  lakeSignedDistance,
  waterSignedDistance,
  getPlacedObstacles,
  pathCorridorSignedDistance,
  isOnBridge,
  isOnSwanPier,
  isOnFishingDeck
} from '../../layout.js';
import { GOLDEN_SKY_GLSL, GOLDEN_SUN } from './goldenHour.js';
import { cineUniforms, CINE_WAVE_GLSL, bakeWaves } from './cineSurface.js';

// Only compiled for the Very High preset (#ifdef CINE)
const CINE_WATER_PARS = `
      #ifdef CINE
        uniform sampler2D uCineWaves;
        uniform vec3 uCineSun;
        uniform vec3 uCineSunColor;
        uniform vec3 uCineSky;
        ${CINE_WAVE_GLSL}
        // Two nets of light sliding over each other: only where both are bright does the bottom light up
        float cineCaustic(vec2 p, float t) {
          float a = texture2D(uCineWaves, p * 0.23 + vec2(0.017, 0.011) * t).r;
          float b = texture2D(uCineWaves, p.yx * 0.19 - vec2(0.013, 0.019) * t).r;
          return min(a, b) * 1.6 + a * b * 0.9;
        }
        // Tiny mirrors that flash when they happen to face the sun
        float cineSparkle(vec2 p, vec3 view, float t) {
          vec2 s = (texture2D(uCineWaves, p * 0.83 + vec2(0.05, 0.03) * t).gb + texture2D(uCineWaves, p * 1.31 - vec2(0.04, 0.06) * t).bg - 1.0) * 0.55;
          return pow(max(dot(reflect(-view, normalize(vec3(s.x, 1.0, s.y))), uCineSun), 0.0), 420.0);
        }
      #endif`;

/**
 * Centered Reflecting Pond at (0, 0) spanning the north & south lobes under the arched stone bridge.
 *  - HIGH preset: Three.js planar Reflector blended with subtle ripple Fresnel overlay so the
 *    arched stone bridge, central pier, cherry blossoms, tea house, and stone lanterns reflect clearly.
 *  - LOW / MEDIUM presets: Lightweight sky-and-blossom reflection Fresnel ripple shader (1 draw call).
 */
export function buildReflectivePond(scene, lib) {
  const rng = createRng(2026);
  const { textures, materials } = lib;
  const pondGroup = new T.Group();
  scene.add(pondGroup);

  const waterW = 14.5;
  const waterD = 25.5;
  const waterGeo = new T.PlaneGeometry(waterW, waterD);

  // 1. Planar Reflector for HIGH preset (true mirror reflections of bridge, cherry blossoms, clouds & tea house)
  const reflector = new Reflector(waterGeo, {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0xc2d8eb
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, WATER_LEVEL, -0.5);
  pondGroup.add(reflector);

  // Subtle translucent normal-ripple Fresnel surface film sitting 0.004 units above the Reflector
  const rippleOverlayMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uCataclysm: cataclysmUniforms.uCataclysm,
      uWinter: moodUniforms.uWinter,
      uGolden: moodUniforms.uGolden,
      uCool: moodUniforms.uCool,
      uSkyTop: { value: new T.Color('#3e84cf') },
      uSkyHorizon: { value: new T.Color('#8bc0eb') },
      uWaterTint: { value: new T.Color('#1d3b42') },
      uBlossomTint: { value: new T.Color('#f1c8d5') }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      float lSmin(float a, float b, float k) {
        float h = max(k - abs(a - b), 0.0) / k;
        return min(a, b) - h * h * k * 0.25;
      }

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCataclysm;
      uniform float uWinter;
      uniform float uGolden;
      uniform float uCool;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uWaterTint;
      uniform vec3 uBlossomTint;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      ${CINE_WATER_PARS}

      vec2 pHash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }
      float pVoronoiEdge(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float d1 = 8.0, d2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = pHash2(n + g);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; }
            else if (d < d2) { d2 = d; }
          }
        }
        return sqrt(d2) - sqrt(d1);
      }

      float lSmin(float a, float b, float k) {
        float h = max(k - abs(a - b), 0.0) / k;
        return min(a, b) - h * h * k * 0.25;
      }

      // Same outline as pondSignedDistance() in layout.js: < 0 in the water
      float pondDistance(vec2 p) {
        float north = (length((p + vec2(0.15, 6.1)) / vec2(4.55, 5.25)) - 1.0) * 4.7;
        float south = (length((p - vec2(0.25, 5.1)) / vec2(5.35, 4.95)) - 1.0) * 5.0;
        float waist = (length(p / vec2(2.55, 3.35)) - 1.0) * 2.75;
        float ang = atan(p.y, p.x);
        return lSmin(lSmin(north, south, 1.35), waist, 1.15) + sin(ang * 4.0 + 0.6) * 0.14 + cos(ang * 5.0 - 0.4) * 0.1;
      }
      // x = shallow tint, y = foam: thin broken lines lapping at the pebbles
      vec2 pondShore(vec2 p, float t) {
        float d = max(0.0, -pondDistance(p) - 0.15);
        float wob = sin(p.x * 3.1 + t * 0.7) * 0.5 + sin(p.y * 3.7 - t * 0.55 + p.x * 1.3) * 0.5;
        float reach = 0.09 + 0.05 * wob + 0.03 * sin(t * 0.9 + p.x + p.y);
        float edge = 1.0 - smoothstep(reach * 0.5, reach, d);
        float second = (1.0 - smoothstep(0.0, 0.03, abs(d - 0.30 - 0.07 * wob - 0.05 * sin(t * 0.6)))) * smoothstep(0.1, 0.7, wob);
        return vec2(1.0 - smoothstep(0.0, 1.5, d), clamp(edge * 0.8 + second * 0.45, 0.0, 1.0));
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Very gentle spring breeze micro-ripples
        float r1 = sin(vWorldPos.x * 2.4 + uTime * 0.85 + cos(vWorldPos.z * 1.9 - uTime * 0.6));
        float r2 = cos(vWorldPos.z * 3.1 - uTime * 0.7 + sin(vWorldPos.x * 2.1));
        vec3 n = normalize(vec3((r1 + r2) * 0.014, 1.0, (r1 - r2) * 0.014));

        float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 3.2);
        vec3 skyMix = mix(uWaterTint, mix(uSkyHorizon, uSkyTop, 0.45), 0.35 + fresnel * 0.55);
        skyMix = mix(skyMix, vec3(0.012, 0.075, 0.13), uWinter);
        skyMix = mix(skyMix, mix(vec3(0.055, 0.075, 0.055), vec3(0.040, 0.095, 0.135), uCool), uGolden);
        float glint = smoothstep(0.92, 1.0, (r1 * r2) * 0.5 + 0.5) * 0.14;
        vec3 col = skyMix + uBlossomTint * 0.06 + vec3(glint);
        float alpha = mix(mix(0.16, 0.30, fresnel), mix(0.50, 0.24, fresnel), max(uWinter, uGolden));
        // Clear teal shallows over the reflection, then foam at the water line
        vec2 shore = pondShore(vWorldPos.xz, uTime);
        float shallow = shore.x * shore.x * (0.62 - fresnel * 0.25);
        col = mix(col, mix(mix(vec3(0.13, 0.36, 0.36), vec3(0.03, 0.17, 0.20), uWinter), mix(vec3(0.17, 0.17, 0.10), vec3(0.11, 0.24, 0.27), uCool), uGolden) + glint, shallow / max(alpha, shallow));
        alpha = max(alpha, shallow);
        #ifdef CINE
          // The mirror below carries the picture; this layer adds depth, light on the bottom and sparks of sun
          alpha *= 0.62;
          alpha = max(alpha, shallow * 0.8);
          col *= 0.8;
          vec3 sunlight = uCineSunColor * (1.0 - 0.7 * uWinter) * (1.0 - uCataclysm);
          float net = cineCaustic(vWorldPos.xz, uTime) * (0.18 + 0.82 * shore.x) * (1.0 - fresnel);
          col += sunlight * vec3(0.36, 0.46, 0.38) * net / max(alpha, 0.2);
          col += sunlight * cineSparkle(vWorldPos.xz, viewDir, uTime) * 2.6 / max(alpha, 0.2);
        #endif
        col = mix(col, uSkyHorizon * 0.35 + vec3(0.62), shore.y);
        alpha = mix(alpha, 0.85, shore.y);
        if (uCataclysm > 0.001) {
          // 82% pitch-dark cooled obsidian crust split by 18% sharp angular glowing magma fissures (NO polka dots!)
          vec2 flow = vec2(uTime * 0.06, -uTime * 0.04);
          float e1 = pVoronoiEdge(vWorldPos.xz * 0.42 + flow);
          float e2 = pVoronoiEdge(vWorldPos.xz * 0.95 - flow * 0.6);
          float seam = (1.0 - smoothstep(0.012, 0.075, e1)) + (1.0 - smoothstep(0.01, 0.045, e2)) * 0.45;
          float pulse = 0.82 + 0.18 * sin(uTime * 3.4 + vWorldPos.x * 0.5);
          vec3 obsidian = mix(vec3(0.035, 0.022, 0.024), vec3(0.12, 0.045, 0.03), fresnel * 0.85);
          vec3 magmaCol = mix(vec3(1.1, 0.22, 0.02), vec3(1.6, 0.82, 0.20), clamp(seam * 1.1, 0.0, 1.0));
          vec3 lavaWater = obsidian + magmaCol * clamp(seam, 0.0, 1.0) * pulse * 1.05;
          col = mix(col, lavaWater, uCataclysm);
          alpha = mix(alpha, 0.98, uCataclysm);
        }
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const rippleOverlay = new T.Mesh(waterGeo, rippleOverlayMat);
  rippleOverlay.rotation.x = -Math.PI / 2;
  rippleOverlay.position.set(0, WATER_LEVEL + 0.004, -0.5);
  rippleOverlay.layers.set(1);
  pondGroup.add(rippleOverlay);

  // 2. Stylized Genshin-inspired Water Shader (Moonlight Swan Lake + LOW/MEDIUM pond)
  const fallbackMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCataclysm: cataclysmUniforms.uCataclysm,
      uWinter: moodUniforms.uWinter,
      uGolden: moodUniforms.uGolden,
      uCool: moodUniforms.uCool,
      uSkyTop: { value: new T.Color('#3a7fc9') },
      uSkyHorizon: { value: new T.Color('#8ec3ec') },
      uDeepWater: { value: new T.Color('#1d4b64') },
      uShallowWater: { value: new T.Color('#42b8be') },
      uFoamColor: { value: new T.Color('#e8fbff') },
      uBlossomRefl: { value: new T.Color('#ecc6d4') },
      uShimmerColor: { value: new T.Color('#fff2cc') },
      uLightDir: { value: new T.Vector3(0.45, 0.55, -0.70).normalize() },
      uIslandPos: { value: new T.Vector2(SWAN_LAKE.islandX, SWAN_LAKE.islandZ) },
      uIslandR: { value: SWAN_LAKE.islandR },
      uLakeCenter: { value: new T.Vector2(SWAN_LAKE.cx, SWAN_LAKE.cz) },
      uLakeRadii: { value: new T.Vector2(SWAN_LAKE.rx, SWAN_LAKE.rz) },
      uMode: { value: 1.0 } // 0 = LOW sky gradient, 1 = MEDIUM/HIGH Genshin turquoise ripple + foam
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      float lSmin(float a, float b, float k) {
        float h = max(k - abs(a - b), 0.0) / k;
        return min(a, b) - h * h * k * 0.25;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCataclysm;
      uniform float uWinter;
      uniform float uGolden;
      const vec3 goldenSunDir = vec3(${GOLDEN_SUN.x.toFixed(5)}, ${GOLDEN_SUN.y.toFixed(5)}, ${GOLDEN_SUN.z.toFixed(5)});
      ${GOLDEN_SKY_GLSL}
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uDeepWater;
      uniform vec3 uShallowWater;
      uniform vec3 uFoamColor;
      uniform vec3 uBlossomRefl;
      uniform vec3 uShimmerColor;
      uniform vec3 uLightDir;
      uniform vec2 uIslandPos;
      uniform float uIslandR;
      uniform vec2 uLakeCenter;
      uniform vec2 uLakeRadii;
      uniform float uMode;
      #ifdef CINE
        #define CINE_FOAM 0.30
      #else
        #define CINE_FOAM 0.64
      #endif
      varying vec3 vWorldPos;
      ${CINE_WATER_PARS}

      vec2 lHash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }
      float lVoronoiEdge(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float d1 = 8.0, d2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = lHash2(n + g);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; }
            else if (d < d2) { d2 = d; }
          }
        }
        return sqrt(d2) - sqrt(d1);
      }

      float lSmin(float a, float b, float k) {
        float h = max(k - abs(a - b), 0.0) / k;
        return min(a, b) - h * h * k * 0.25;
      }

      // Same outline as pondSignedDistance() in layout.js: < 0 in the water
      float pondDistance(vec2 p) {
        float north = (length((p + vec2(0.15, 6.1)) / vec2(4.55, 5.25)) - 1.0) * 4.7;
        float south = (length((p - vec2(0.25, 5.1)) / vec2(5.35, 4.95)) - 1.0) * 5.0;
        float waist = (length(p / vec2(2.55, 3.35)) - 1.0) * 2.75;
        float ang = atan(p.y, p.x);
        return lSmin(lSmin(north, south, 1.35), waist, 1.15) + sin(ang * 4.0 + 0.6) * 0.14 + cos(ang * 5.0 - 0.4) * 0.1;
      }
      // x = shallow tint, y = foam: thin broken lines lapping at the pebbles
      vec2 pondShore(vec2 p, float t) {
        float d = max(0.0, -pondDistance(p) - 0.15);
        float wob = sin(p.x * 3.1 + t * 0.7) * 0.5 + sin(p.y * 3.7 - t * 0.55 + p.x * 1.3) * 0.5;
        float reach = 0.09 + 0.05 * wob + 0.03 * sin(t * 0.9 + p.x + p.y);
        float edge = 1.0 - smoothstep(reach * 0.5, reach, d);
        float second = (1.0 - smoothstep(0.0, 0.03, abs(d - 0.30 - 0.07 * wob - 0.05 * sin(t * 0.6)))) * smoothstep(0.1, 0.7, wob);
        return vec2(1.0 - smoothstep(0.0, 1.5, d), clamp(edge * 0.8 + second * 0.45, 0.0, 1.0));
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float d1 = dot(vWorldPos.xz, vec2(0.82, 0.57));
        float d2 = dot(vWorldPos.xz, vec2(-0.54, 0.84));
        float d3 = dot(vWorldPos.xz, vec2(0.28, -0.96));
        float w1 = sin(d1 * 1.15 + uTime * 0.78) * 0.5 + sin(d2 * 1.65 - uTime * 0.58) * 0.5;
        float w2 = cos(d2 * 1.35 + uTime * 0.68) * 0.5 + sin(d3 * 2.1 - uTime * 0.85) * 0.5;
        vec3 n = normalize(vec3(w1 * 0.038 * uMode, 1.0, w2 * 0.038 * uMode));
        if (uGolden > 0.001) {
          // Finer wavelets that fade with distance, so the low sun breaks into glitter instead of one blob
          float fine = uMode / (1.0 + 0.0022 * dot(vWorldPos - cameraPosition, vWorldPos - cameraPosition));
          vec2 q = vWorldPos.xz + vec2(w2, w1) * 0.22;
          n.xz *= mix(1.0, 0.25 + 0.75 * fine, uGolden);
          n = normalize(n + vec3(sin(q.x * 5.3 + q.y * 2.9 + uTime * 1.5) + sin(q.x * 9.7 - q.y * 7.1 - uTime * 2.1) * 0.7, 0.0,
                                 sin(q.y * 6.1 - q.x * 3.3 - uTime * 1.3) + sin(q.y * 11.3 + q.x * 8.3 + uTime * 2.3) * 0.7) * 0.030 * fine * uGolden);
        }

        #ifdef CINE
          float cineFar = length(vWorldPos - cameraPosition);
          vec2 slope = cineWave(uCineWaves, vWorldPos.xz, uTime) * (0.34 / (1.0 + cineFar * 0.012));
          n = normalize(vec3(slope.x, 1.0, slope.y));
        #endif
        float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = mix(0.24, 0.88, pow(1.0 - ndotv, 2.5));
        float skyGrad = clamp((vWorldPos.z + 12.0) / 24.0, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, skyGrad * 0.65);

        // Soft reflected cherry blossom cloud hint in central pond & Moonlight Swan Lake
        float blossomBand = smoothstep(5.2, 0.5, abs(vWorldPos.z + 1.5)) * smoothstep(5.5, 0.8, abs(vWorldPos.x));
        float lakeBlossom = smoothstep(12.0, 2.0, length(vWorldPos.xz - vec2(37.5, -2.5)));
        skyRefl = mix(skyRefl, uBlossomRefl, max(blossomBand * 0.24, lakeBlossom * 0.20));

        // Stylized Genshin shallow turquoise tint & animated white-aqua shoreline foam across 10x Swan Lake Archipelago, Gyeonghoeru & Geumcheon!
        float inLake = step(18.0, vWorldPos.x) * step(vWorldPos.z, 24.0);
        float inGh = step(vWorldPos.x, -28.0) * step(30.0, vWorldPos.z) * step(vWorldPos.z, 76.0);
        float inCanal = step(89.0, vWorldPos.z) * step(vWorldPos.z, 103.0);

        float shoreDist = 5.0;
        if (inLake > 0.5) {
          // Distance to all 6 Archipelago Islands
          float dIsl = length(vWorldPos.xz - uIslandPos) - uIslandR;
          dIsl = min(dIsl, length(vWorldPos.xz - vec2(68.0, -10.5)) - 8.4);
          dIsl = min(dIsl, length(vWorldPos.xz - vec2(98.0, -15.0)) - 7.8);
          dIsl = min(dIsl, length(vWorldPos.xz - vec2(58.0, -52.0)) - 5.8);
          dIsl = min(dIsl, length(vWorldPos.xz - vec2(126.0, -52.0)) - 9.6);
          dIsl = min(dIsl, length(vWorldPos.xz - vec2(84.0, 7.5)) - 5.0);
          // Smooth smin-blended outer 4 basins (matches layout.js lakeSignedDistance seamlessly — zero circle seams!)
          float b1 = (length((vWorldPos.xz - uLakeCenter) / uLakeRadii) - 1.0) * 15.0;
          float b1s = (length((vWorldPos.xz - vec2(41.5, 8.2)) / vec2(9.2, 7.8)) - 1.0) * 8.2;
          float b2 = (length((vWorldPos.xz - vec2(82.0, -16.0)) / vec2(40.0, 32.0)) - 1.0) * 32.0;
          float b3 = (length((vWorldPos.xz - vec2(66.0, -52.0)) / vec2(30.0, 23.0)) - 1.0) * 23.0;
          float b4 = (length((vWorldPos.xz - vec2(118.0, -44.0)) / vec2(26.0, 27.0)) - 1.0) * 25.0;
          float dOuter = lSmin(b1, b1s, 3.2);
          dOuter = lSmin(dOuter, b2, 8.5);
          dOuter = lSmin(dOuter, b3, 7.5);
          dOuter = lSmin(dOuter, b4, 8.0);
          shoreDist = min(max(dIsl, 0.0), max(-dOuter, 0.0));
        } else if (inGh > 0.5) {
          // Gyeonghoeru outer granite quay walls & central 24-pillar island plinth
          vec2 qOuter = vec2(15.8, 18.8) - abs(vWorldPos.xz - vec2(-47.5, 53.0));
          float dQuay = max(min(qOuter.x, qOuter.y), 0.0);
          vec2 qIsl = abs(vWorldPos.xz - vec2(-48.0, 53.0)) - vec2(8.0, 10.2);
          float dPlinth = max(max(qIsl.x, qIsl.y), 0.0);
          shoreDist = min(dQuay, dPlinth);
        } else if (inCanal > 0.5) {
          // Geumcheon stone canal banks at z = 96 +/- 3.3
          shoreDist = max(3.3 - abs(vWorldPos.z - 96.0), 0.0);
        }

        float waterZone = max(inLake, max(inGh, inCanal));
        float shallowMask = smoothstep(3.4, 0.0, shoreDist) * waterZone;
        vec3 waterBase = mix(uDeepWater, uShallowWater, shallowMask * 0.78);
        // Winter: dark, still water under a dusk sky
        waterBase = mix(waterBase, mix(vec3(0.008, 0.045, 0.10), vec3(0.03, 0.17, 0.21), shallowMask), uWinter);
        skyRefl = mix(skyRefl, mix(vec3(0.20, 0.14, 0.30), vec3(0.045, 0.06, 0.20), clamp(ndotv * 2.2, 0.0, 1.0)), uWinter);
        // Golden Hour: olive depths that mirror the real sky in the direction the ray leaves
        if (uGolden > 0.001) {
          waterBase = mix(waterBase, mix(mix(vec3(0.018, 0.040, 0.036), vec3(0.012, 0.050, 0.085), uCool), mix(vec3(0.13, 0.15, 0.10), vec3(0.07, 0.20, 0.25), uCool), shallowMask), uGolden);
          vec3 mirror = reflect(-viewDir, n);
          mirror.y = abs(mirror.y);
          vec3 seen = goldenAir(mirror) * mix(vec3(0.80), vec3(0.56, 0.66, 0.78), uCool);
          if (abs(vWorldPos.x) < 8.0 && abs(vWorldPos.z) < 14.0) {
            // The garden pond lies among trees: low rays meet dark trunks and blossom before they reach the sky
            float crown = 0.5 + 0.5 * sin(mirror.x * 9.0 + n.x * 60.0) * cos(mirror.x * 4.0 - n.z * 40.0);
            vec3 grove = mix(vec3(0.060, 0.068, 0.048), vec3(0.40, 0.27, 0.23), smoothstep(0.08, 0.26, mirror.y) * (0.45 + 0.55 * crown));
            seen = mix(grove, seen, smoothstep(0.30, 0.62, mirror.y + 0.10 * crown));
          }
          skyRefl = mix(skyRefl, seen, uGolden);
          fresnel = mix(fresnel, 0.05 + 0.90 * pow(1.0 - ndotv, 3.2), uGolden);
        }
        // Subtle palace pavilion reflection tint on Gyeonghoeru lotus lake
        if (inGh > 0.5) {
          float pavRefl = smoothstep(14.0, 2.0, length(vWorldPos.xz - vec2(-48.0, 53.0)));
          skyRefl = mix(skyRefl, vec3(0.42, 0.34, 0.38), pavRefl * 0.24);
        }

        #ifdef CINE
          // Clear, deep water in place of the bright turquoise, and a mirror that follows the angle of view
          float day = (1.0 - uGolden) * (1.0 - uWinter);
          vec3 deep = mix(vec3(0.010, 0.050, 0.068), vec3(0.055, 0.215, 0.215), shallowMask);
          waterBase = mix(waterBase, deep * (0.35 + 0.65 * clamp(uCineSunColor.g, 0.0, 1.2)), day);
          vec3 up = reflect(-viewDir, n);
          skyRefl = mix(skyRefl, uCineSky * mix(1.35, 0.62, smoothstep(0.0, 0.55, abs(up.y))), day);
          fresnel = 0.035 + 0.965 * pow(1.0 - ndotv, 4.2);
          vec3 sunlight = uCineSunColor * (1.0 - 0.8 * uWinter);
          waterBase += sunlight * vec3(0.26, 0.38, 0.32) * cineCaustic(vWorldPos.xz, uTime) * (0.10 + 0.90 * shallowMask) / (1.0 + cineFar * 0.02);
        #endif
        vec3 col = mix(waterBase, skyRefl, fresnel);

        // Stylized dual-sine turquoise water caustics (not drawn in Golden Hour)
        #ifndef CINE
        if (uGolden < 0.999) {
        float caustic = smoothstep(0.62, 0.98, (sin(vWorldPos.x * 1.9 + uTime * 0.9 + w2) * 0.5 + 0.5) * (cos(vWorldPos.z * 2.1 - uTime * 0.75 + w1) * 0.5 + 0.5));
        col += vec3(0.08, 0.16, 0.17) * caustic * (0.45 + shallowMask * 0.85) * uMode * (1.0 - 0.75 * uWinter) * (1.0 - uGolden);
        }
        #endif

        // Animated crisp shoreline foam ring hugging Moon Island, Gyeonghoeru quay/island & Geumcheon canal banks
        float foamWave = sin(shoreDist * 6.5 - uTime * 2.4 + w1 * 1.4) * 0.5 + 0.5;
        float foamLine = smoothstep(0.95, 0.08, shoreDist) * smoothstep(0.45, 0.88, foamWave + (1.0 - clamp(shoreDist, 0.0, 1.0)) * 0.55) * waterZone;
        col = mix(col, uFoamColor, foamLine * CINE_FOAM * uMode * (1.0 - uWinter) * (1.0 - 0.8 * uGolden));
        // Ice grown out from the banks, with a paler broken edge
        float iceEdge = 0.75 + 0.35 * w1 + 0.2 * sin(vWorldPos.x * 3.7 + vWorldPos.z * 2.9);
        float ice = (1.0 - smoothstep(iceEdge - 0.12, iceEdge, shoreDist)) * waterZone * uWinter;
        col = mix(col, vec3(0.42, 0.53, 0.70), ice * 0.72);

        // Garden pond: teal shallows and a thin foam edge, in place of the lake's wide foam ring
        if (abs(vWorldPos.x) < 8.0 && abs(vWorldPos.z) < 14.0) {
          vec2 shore = pondShore(vWorldPos.xz, uTime * uMode);
          col = mix(col, mix(mix(vec3(0.16, 0.42, 0.42), vec3(0.03, 0.17, 0.20), uWinter), mix(vec3(0.17, 0.17, 0.10), vec3(0.11, 0.24, 0.27), uCool), uGolden), shore.x * shore.x * 0.55);
          col = mix(col, uSkyHorizon * 0.35 + vec3(0.62), shore.y * 0.85);
        }

        // Crisp anime sun sparkle glint
        #ifdef CINE
          col += uCineSunColor * cineSparkle(vWorldPos.xz, viewDir, uTime) * 3.0 * (1.0 - 0.6 * uWinter);
        #else
        if (uGolden < 0.999) {
        vec3 reflDir = reflect(-normalize(uLightDir), n);
        float spec = pow(max(dot(reflDir, viewDir), 0.0), 56.0);
        col += uShimmerColor * spec * 0.68 * uMode * (1.0 - 0.6 * uWinter) * (1.0 - uGolden);
        }
        #endif
        if (uGolden > 0.001) {
          float toSun = max(dot(reflect(-viewDir, n), goldenSunDir), 0.0);
          col += mix(vec3(1.0, 0.62, 0.32), vec3(0.95, 0.88, 0.84), uCool) * (pow(toSun, 340.0) * 2.6 + pow(toSun, 40.0) * 0.16) * uGolden;
        }

        // Cataclysm volcanic obsidian crust split by sharp angular glowing magma seams (zero polka dots!)
        if (uCataclysm > 0.001) {
          vec2 flow = vec2(uTime * 0.05, -uTime * 0.04);
          float e1 = lVoronoiEdge(vWorldPos.xz * 0.34 + flow);
          float e2 = lVoronoiEdge(vWorldPos.xz * 0.78 - flow * 0.5);
          float seam = (1.0 - smoothstep(0.014, 0.082, e1)) + (1.0 - smoothstep(0.01, 0.048, e2)) * 0.45;
          float shoreMelt = smoothstep(1.3, 0.05, shoreDist) * waterZone * 0.55;
          float pulse = 0.82 + 0.18 * sin(uTime * 3.1 + vWorldPos.x * 0.35 + vWorldPos.z * 0.25);
          vec3 obsCrust = mix(vec3(0.032, 0.022, 0.026), vec3(0.11, 0.04, 0.03), fresnel * 0.80);
          float glow = clamp(seam + shoreMelt * (1.0 - smoothstep(0.02, 0.14, e1)), 0.0, 1.0) * pulse;
          vec3 magmaCol = mix(vec3(1.05, 0.20, 0.02), vec3(1.65, 0.85, 0.22), smoothstep(0.32, 0.90, glow));
          vec3 catWater = obsCrust + magmaCol * glow * 1.1;
          col = mix(col, catWater, uCataclysm);
        }
        gl_FragColor = vec4(col, 1.0);
        #ifdef CINE
          // Tells the reflection rays how much of a mirror this spot is
          gl_FragColor.a = 1.0 - fresnel * (1.0 - uCataclysm) * (1.0 - foamLine * 0.5);
        #endif
      }
    `
  });
  const waterFallback = new T.Mesh(waterGeo, fallbackMat);
  waterFallback.rotation.x = -Math.PI / 2;
  waterFallback.position.set(0, WATER_LEVEL, -0.5);
  waterFallback.visible = false;
  pondGroup.add(waterFallback);

  // 10x Expanded Moonlight Swan Lake Archipelago (East & Northeast) sharing the Fresnel sky-ripple shader
  const lakeGeo = new T.PlaneGeometry(148, 122);
  const lakeMesh = new T.Mesh(lakeGeo, fallbackMat);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.set(SWAN_LAKE.archCx, WATER_LEVEL, SWAN_LAKE.archCz);
  pondGroup.add(lakeMesh);

  // Geumcheon Royal Canal (Zone 2) & Gyeonghoeru Square Lotus Lake (Zone 4A) sharing the stylized water shader
  const gc = PALACE_LAYOUT.geumcheon;
  const canalGeo = new T.PlaneGeometry(gc.maxX - gc.minX + 1.2, gc.halfW * 2 + 0.8);
  const canalMesh = new T.Mesh(canalGeo, fallbackMat);
  canalMesh.rotation.x = -Math.PI / 2;
  canalMesh.position.set(0, WATER_LEVEL, gc.z);
  pondGroup.add(canalMesh);

  const gh = PALACE_LAYOUT.gyeonghoeru;
  const ghLakeGeo = new T.PlaneGeometry(gh.pondHalfX * 2 + 1.0, gh.pondHalfZ * 2 + 1.0);
  const ghLakeMesh = new T.Mesh(ghLakeGeo, fallbackMat);
  ghLakeMesh.rotation.x = -Math.PI / 2;
  ghLakeMesh.position.set(gh.pondCx, WATER_LEVEL, gh.pondCz);
  pondGroup.add(ghLakeMesh);

  // 3. Quiet floating cherry-blossom petals & a few shoreline lily pads (2 InstancedMeshes)
  const dummy = new T.Object3D();
  const padGeo = new T.PlaneGeometry(0.46, 0.46);
  padGeo.rotateX(-Math.PI / 2);
  const padSpots = [];
  for (let i = 0; i < 18; i++) {
    const px = (rng() - 0.5) * 8.5;
    const pz = -10.5 + rng() * 19.5;
    const d = pondSignedDistance(px, pz);
    // Cluster lily pads near quiet shoreline coves, leaving the center bridge reflection crystal-clear
    if (d < -0.45 && d > -1.75 && Math.abs(pz) > 1.8) {
      padSpots.push([px, pz, 0.78 + rng() * 0.45]);
    }
  }
  for (let i = 0; i < 180; i++) {
    const lx = SWAN_LAKE.archCx + (rng() - 0.5) * 124.0;
    const lz = SWAN_LAKE.archCz + (rng() - 0.5) * 96.0;
    const dl = lakeSignedDistance(lx, lz);
    if (dl < -0.55 && dl > -2.85 && Math.hypot(lx - SWAN_LAKE.pierX1, lz - SWAN_LAKE.pierZ) > 3.6 && !isOnFishingDeck(lx, lz, 0.9)) {
      padSpots.push([lx, lz, 0.88 + rng() * 0.55]);
    }
  }
  // Floating Royal Lotus Pads adorning Gyeonghoeru Square Lotus Lake (outside the island plinth & bridges)
  for (let i = 0; i < 42; i++) {
    const gx = gh.pondCx + (rng() - 0.5) * (gh.pondHalfX * 2 - 2.2);
    const gz = gh.pondCz + (rng() - 0.5) * (gh.pondHalfZ * 2 - 2.2);
    const onIsland = Math.abs(gx - gh.hallCx) < gh.hallHalfX + 1.5 && Math.abs(gz - gh.hallCz) < gh.hallHalfZ + 1.5;
    const onBridge = gx > gh.bridgeX0 - 0.8 && gx < gh.bridgeX1 + 0.8 && gh.bridgeZs.some((bz) => Math.abs(gz - bz) < gh.bridgeHalfW + 0.8);
    if (!onIsland && !onBridge) {
      padSpots.push([gx, gz, 0.92 + rng() * 0.58]);
    }
  }
  const padInst = new T.InstancedMesh(padGeo, materials.lilyPadMat, Math.max(1, padSpots.length));
  padSpots.forEach(([px, pz, ps], i) => {
    dummy.position.set(px, WATER_LEVEL + 0.012, pz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(ps);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);
  });
  padInst.count = padSpots.length;
  padInst.layers.set(1);
  pondGroup.add(padInst);

  // Sparse floating pink sakura petals resting on water margins
  const floatPetalGeo = new T.PlaneGeometry(0.11, 0.11);
  floatPetalGeo.rotateX(-Math.PI / 2);
  const floatSpots = [];
  for (let i = 0; i < 64; i++) {
    const fx = (rng() - 0.5) * 9.5;
    const fz = -11.0 + rng() * 20.5;
    if (pondSignedDistance(fx, fz) < -0.35) {
      floatSpots.push([fx, fz, 0.75 + rng() * 0.65, rng() * Math.PI * 2]);
    }
  }
  for (let i = 0; i < 190; i++) {
    const fx = SWAN_LAKE.archCx + (rng() - 0.5) * 124.0;
    const fz = SWAN_LAKE.archCz + (rng() - 0.5) * 96.0;
    if (lakeSignedDistance(fx, fz) < -0.55) {
      floatSpots.push([fx, fz, 0.85 + rng() * 0.72, rng() * Math.PI * 2]);
    }
  }
  const floatPetals = new T.InstancedMesh(floatPetalGeo, materials.cherryPetalMat, Math.max(1, floatSpots.length));
  floatSpots.forEach(([fx, fz, sc, rot], i) => {
    dummy.position.set(fx, WATER_LEVEL + 0.014, fz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    floatPetals.setMatrixAt(i, dummy.matrix);
  });
  floatPetals.count = floatSpots.length;
  floatPetals.layers.set(1);
  pondGroup.add(floatPetals);

  // Subtle concentric ripples when falling petals touch the water (1 InstancedMesh)
  const rippleCount = 10;
  const rippleGeo = new T.RingGeometry(0.15, 0.185, 20);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new T.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const rippleInst = new T.InstancedMesh(rippleGeo, rippleMat, rippleCount);
  const ripples = Array.from({ length: rippleCount }, () => ({
    x: (rng() - 0.5) * 4.5,
    z: (rng() - 0.5) * 14.0,
    phase: rng(),
    speed: 0.22 + rng() * 0.1,
    maxScale: 1.25 + rng() * 1.1
  }));
  rippleInst.layers.set(1);
  pondGroup.add(rippleInst);

  // 4. Stylized Albion Swimming Pond Koi (6 fish in ONE InstancedMesh on Layer 1 — hidden on LOW!)
  const koiCount = 6;
  const koiBody = new T.SphereGeometry(0.11, 8, 6);
  koiBody.scale(0.65, 0.55, 2.25);
  const koiTail = new T.ConeGeometry(0.08, 0.18, 4);
  koiTail.rotateX(-Math.PI / 2);
  koiTail.scale(0.32, 1.0, 1.0);
  koiTail.translate(0, 0, -0.26);
  // Combine body + tail cleanly into 1 BufferGeometry
  const kbNon = koiBody.toNonIndexed();
  const ktNon = koiTail.toNonIndexed();
  koiBody.dispose();
  koiTail.dispose();
  for (const g of [kbNon, ktNon]) {
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
  }
  const koiPos = new Float32Array(
    kbNon.attributes.position.array.length + ktNon.attributes.position.array.length
  );
  koiPos.set(kbNon.attributes.position.array, 0);
  koiPos.set(ktNon.attributes.position.array, kbNon.attributes.position.array.length);
  const koiNorm = new Float32Array(
    kbNon.attributes.normal.array.length + ktNon.attributes.normal.array.length
  );
  koiNorm.set(kbNon.attributes.normal.array, 0);
  koiNorm.set(ktNon.attributes.normal.array, kbNon.attributes.normal.array.length);
  kbNon.dispose();
  ktNon.dispose();
  const koiGeo = new T.BufferGeometry();
  koiGeo.setAttribute('position', new T.BufferAttribute(koiPos, 3));
  koiGeo.setAttribute('normal', new T.BufferAttribute(koiNorm, 3));

  const koiMat = new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0.08 });
  const koiInst = new T.InstancedMesh(koiGeo, koiMat, koiCount);
  const koiPalette = ['#f27a44', '#fff2df', '#eb5e48', '#f5b858', '#f48c64', '#ffe7cc'];
  const koiFish = Array.from({ length: koiCount }, (_, i) => {
    koiInst.setColorAt(i, new T.Color(koiPalette[i % koiPalette.length]));
    const lobe = i % 2 === 0 ? -4.2 : 4.2;
    return {
      x: (i - 2.5) * 0.7,
      z: lobe + (rng() - 0.5) * 2.2,
      homeZ: lobe,
      ang: rng() * Math.PI * 2,
      speed: 0.65 + rng() * 0.35,
      orbitRx: 1.4 + rng() * 1.1,
      orbitRz: 1.8 + rng() * 1.2,
      phase: i * 1.15,
      scale: 0.85 + rng() * 0.32
    };
  });
  if (koiInst.instanceColor) koiInst.instanceColor.needsUpdate = true;
  koiInst.layers.set(1);
  pondGroup.add(koiInst);

  // 5. Stylized Shoreline Cattail Reeds & Water-Iris Tufts (1 InstancedMesh along quiet pond/lake banks)
  const reedParts = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + 0.2;
    const h = 0.62 + (b % 3) * 0.16;
    const stalk = new T.CylinderGeometry(0.012, 0.024, h, 5, 1);
    stalk.translate(Math.cos(a) * 0.08, h * 0.5, Math.sin(a) * 0.08);
    stalk.rotateZ((b % 2 === 0 ? 1 : -1) * 0.08);
    const sNI = stalk.toNonIndexed();
    stalk.dispose();
    const sp = sNI.attributes.position;
    const sc = new Float32Array(sp.count * 3);
    for (let k = 0; k < sp.count; k++) {
      const f = T.MathUtils.clamp(sp.getY(k) / h, 0, 1);
      sc[k * 3] = 0.18 + f * 0.16;
      sc[k * 3 + 1] = 0.42 + f * 0.24;
      sc[k * 3 + 2] = 0.18 + f * 0.10;
    }
    sNI.setAttribute('color', new T.BufferAttribute(sc, 3));
    reedParts.push(sNI);
    if (b < 2) {
      const head = new T.CylinderGeometry(0.032, 0.032, 0.14, 6, 1);
      head.translate(Math.cos(a) * 0.08, h - 0.12, Math.sin(a) * 0.08);
      const hNI = head.toNonIndexed();
      head.dispose();
      const hp = hNI.attributes.position;
      const hc = new Float32Array(hp.count * 3);
      for (let k = 0; k < hp.count; k++) {
        hc[k * 3] = 0.42;
        hc[k * 3 + 1] = 0.26;
        hc[k * 3 + 2] = 0.16;
      }
      hNI.setAttribute('color', new T.BufferAttribute(hc, 3));
      reedParts.push(hNI);
    }
  }
  const reedGeo = mergeGeometries(reedParts, false);
  reedParts.forEach((p) => p.dispose());
  reedGeo.computeVertexNormals();
  const reedMat = new T.MeshLambertMaterial({ vertexColors: true });

  const reedSpots = [];
  for (let i = 0; i < 420 && reedSpots.length < 68; i++) {
    const inLake = i % 3 !== 0;
    const rx = inLake ? SWAN_LAKE.cx + (rng() - 0.5) * 32.0 : (rng() - 0.5) * 12.0;
    const rz = inLake ? SWAN_LAKE.cz + (rng() - 0.5) * 35.0 : -12.0 + rng() * 23.0;
    const dw = waterSignedDistance(rx, rz);
    if (dw < -0.18 || dw > 0.32) continue;
    if (pathCorridorSignedDistance(rx, rz) < 0.7) continue;
    if (isOnBridge(rx, rz, 1.4, 1.4) || isOnSwanPier(rx, rz, 1.8, 1.6) || isOnFishingDeck(rx, rz, 0.45)) continue;
    reedSpots.push([rx, rz, 0.78 + rng() * 0.48, rng() * Math.PI * 2]);
  }
  const reedInst = new T.InstancedMesh(reedGeo, reedMat, Math.max(1, reedSpots.length));
  const boulders = getPlacedObstacles().filter((o) => o.kind === 'boulder');
  reedSpots.forEach(([rx, rz, sc, rot], i) => {
    // A reed that would sprout through a boulder grows beside it instead
    const rock = boulders.find((o) => Math.hypot(o.x - rx, o.z - rz) < o.radius * 1.15);
    if (rock) {
      const a = Math.atan2(rz - rock.z, rx - rock.x);
      rx = rock.x + Math.cos(a) * rock.radius * 1.2;
      rz = rock.z + Math.sin(a) * rock.radius * 1.2;
    }
    dummy.position.set(rx, WATER_LEVEL - 0.05, rz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    reedInst.setMatrixAt(i, dummy.matrix);
  });
  reedInst.count = reedSpots.length;
  reedInst.layers.set(1);
  pondGroup.add(reedInst);

  const cShimDay = new T.Color('#fff4d4');
  const cShimGold = new T.Color('#ffd088');
  const cShimTwil = new T.Color('#d2e4ff');

  let feedTimer = 0;
  const feedTarget = new T.Vector2(0, 2.2);
  let nextRippleIdx = 0;
  let curTime = 0;

  // Very High: the pond's mirror bends with the wavelets
  let cineMirror = null;
  const plainMirror = reflector.material;
  function buildCineWater(renderer) {
    cineUniforms.uCineWaves.value ??= bakeWaves(renderer);
    const plain = plainMirror.uniforms;
    cineMirror = new T.ShaderMaterial({
      uniforms: { tDiffuse: plain.tDiffuse, textureMatrix: plain.textureMatrix, uTime: fallbackMat.uniforms.uTime, uCineWaves: cineUniforms.uCineWaves },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vMirror;
        varying vec3 vWorldPos;
        void main() {
          vMirror = textureMatrix * vec4(position, 1.0);
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D uCineWaves;
        uniform float uTime;
        varying vec4 vMirror;
        varying vec3 vWorldPos;
        ${CINE_WAVE_GLSL}
        void main() {
          vec3 view = normalize(cameraPosition - vWorldPos);
          vec2 slope = cineWave(uCineWaves, vWorldPos.xz, uTime);
          vec2 at = vMirror.xy / vMirror.w;
          // Ripples stretch a mirror image up and down more than sideways; three taps soften its pixels
          vec2 bend = slope * vec2(0.035, 0.085);
          vec3 seen = texture2D(tDiffuse, at + bend).rgb * 0.5 + texture2D(tDiffuse, at + bend * 1.25 + vec2(0.0, 0.0022)).rgb * 0.25 + texture2D(tDiffuse, at + bend * 0.75 - vec2(0.0012, 0.0)).rgb * 0.25;
          float facing = clamp(dot(normalize(vec3(slope.x * 0.25, 1.0, slope.y * 0.25)), view), 0.0, 1.0);
          float mirror = 0.16 + 0.84 * pow(1.0 - facing, 2.6);
          gl_FragColor = vec4(mix(vec3(0.012, 0.040, 0.044), seen, mirror), 1.0);
        }`
    });
    for (const m of [rippleOverlayMat, fallbackMat]) {
      const { uCineWaves, uCineSun, uCineSunColor, uCineSky } = cineUniforms;
      Object.assign(m.uniforms, { uCineWaves, uCineSun, uCineSunColor, uCineSky });
    }
  }

  return {
    /** Shows the Very High water. Its shaders are built the first time. */
    setCinematic(on, renderer) {
      if (on && !cineMirror) buildCineWater(renderer);
      if (!cineMirror) return;
      reflector.material = on ? cineMirror : plainMirror;
      for (const m of [rippleOverlayMat, fallbackMat]) {
        if (!!m.defines?.CINE === on) continue;
        if (on) (m.defines ??= {}).CINE = 1;
        else delete m.defines.CINE;
        m.needsUpdate = true;
      }
    },
    reflector,
    rippleOverlay,
    waterFallback,
    lakeMesh,
    setWaterMode(preset) {
      const isHigh = preset === 'high' || preset === 'very_high';
      const isLow = preset === 'low';
      reflector.visible = isHigh;
      rippleOverlay.visible = isHigh;
      waterFallback.visible = !isHigh;
      fallbackMat.uniforms.uMode.value = isLow ? 0.0 : 1.0;
      padInst.visible = !isLow;
      floatPetals.visible = !isLow;
      rippleInst.visible = !isLow;
      koiInst.visible = !isLow;
      reedInst.visible = !isLow;
    },
    setShimmerMood(moodKey) {
      const target = moodKey === 'twilight' ? cShimTwil : moodKey === 'golden' ? cShimGold : cShimDay;
      fallbackMat.uniforms.uShimmerColor.value.lerp(target, 0.08);
    },
    setReflectiveEnabled(enabled) {
      this.setWaterMode(enabled ? 'high' : 'medium');
    },
    setSkyPalette(skyTop, skyHorizon) {
      rippleOverlayMat.uniforms.uSkyTop.value.copy(skyTop);
      rippleOverlayMat.uniforms.uSkyHorizon.value.copy(skyHorizon);
      fallbackMat.uniforms.uSkyTop.value.copy(skyTop);
      fallbackMat.uniforms.uSkyHorizon.value.copy(skyHorizon);
    },
    spawnRipple(rx, rz) {
      const rp = ripples[nextRippleIdx];
      nextRippleIdx = (nextRippleIdx + 1) % rippleCount;
      rp.x = rx;
      rp.z = rz;
      rp.phase = (-(curTime * rp.speed) % 1 + 1) % 1;
    },
    feedKoi(fx = 0, fz = 2.4) {
      // Clamp feed spot cleanly inside pond water so koi gather visibly right beside the bridge/bank
      const clampedX = T.MathUtils.clamp(fx, -2.6, 2.6);
      const clampedZ = Math.abs(fz) < 1.2 ? (fz >= 0 ? 1.8 : -1.8) : T.MathUtils.clamp(fz, -6.5, 6.5);
      feedTarget.set(clampedX, clampedZ);
      feedTimer = 9.0;
      for (let k = 0; k < 4; k++) {
        this.spawnRipple(clampedX + (k - 1.5) * 0.35, clampedZ + ((k % 2) - 0.5) * 0.45);
      }
    },
    update(dt, t) {
      curTime = t;
      const cat = cataclysmUniforms.uCataclysm.value;
      // Hide unburnt pink floating petals, bright green lily pads & pond koi during full volcanic cataclysm!
      const hidePondLife = cat > 0.28;
      if (floatPetals.visible && hidePondLife) floatPetals.visible = false;
      else if (!floatPetals.visible && !hidePondLife && fallbackMat.uniforms.uMode.value > 0.5) floatPetals.visible = true;
      if (padInst.visible && hidePondLife) padInst.visible = false;
      else if (!padInst.visible && !hidePondLife && fallbackMat.uniforms.uMode.value > 0.5) padInst.visible = true;
      if (koiInst.visible && hidePondLife) koiInst.visible = false;
      else if (!koiInst.visible && !hidePondLife && fallbackMat.uniforms.uMode.value > 0.5) koiInst.visible = true;
      if (rippleInst.visible && hidePondLife) rippleInst.visible = false;
      else if (!rippleInst.visible && !hidePondLife && fallbackMat.uniforms.uMode.value > 0.5) rippleInst.visible = true;
      rippleOverlayMat.uniforms.uTime.value = t;
      fallbackMat.uniforms.uTime.value = t;
      if (feedTimer > 0) feedTimer = Math.max(0, feedTimer - dt);

      for (let i = 0; i < rippleCount; i++) {
        const rp = ripples[i];
        const life = (t * rp.speed + rp.phase) % 1;
        const sc = 0.22 + life * rp.maxScale;
        dummy.position.set(rp.x, WATER_LEVEL + 0.015, rp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, 1, sc);
        dummy.updateMatrix();
        rippleInst.setMatrixAt(i, dummy.matrix);
      }
      rippleInst.instanceMatrix.needsUpdate = true;

      if (koiInst.visible) {
        for (let i = 0; i < koiCount; i++) {
          const k = koiFish[i];
          let tx, tz;
          if (feedTimer > 0) {
            const swirlA = t * 1.9 + k.phase;
            tx = feedTarget.x + Math.cos(swirlA) * (0.45 + (i % 3) * 0.28);
            tz = feedTarget.y + Math.sin(swirlA) * (0.45 + (i % 3) * 0.28);
          } else {
            const a = t * 0.38 * k.speed + k.phase;
            tx = Math.sin(a) * k.orbitRx;
            tz = k.homeZ + Math.cos(a * 0.8) * k.orbitRz;
          }
          const dx = tx - k.x;
          const dz = tz - k.z;
          const stepRate = feedTimer > 0 ? 2.4 : 0.9;
          k.x += dx * Math.min(1, dt * stepRate);
          k.z += dz * Math.min(1, dt * stepRate);
          if (Math.hypot(dx, dz) > 0.02) {
            const targetAng = Math.atan2(dx, dz);
            const diff = Math.atan2(Math.sin(targetAng - k.ang), Math.cos(targetAng - k.ang));
            k.ang += diff * Math.min(1, dt * 4.5);
          }
          const swimWiggle = Math.sin(t * (feedTimer > 0 ? 11 : 6.5) + k.phase) * 0.16;
          // Skim just above opaque mirror plane so colorful koi backs & tails read vividly over water reflections!
          const bobY = feedTimer > 0 ? Math.sin(t * 7.5 + k.phase) * 0.012 : 0;
          dummy.position.set(k.x, WATER_LEVEL + 0.026 + bobY, k.z);
          dummy.rotation.set(0, k.ang + swimWiggle, 0);
          dummy.scale.set(k.scale * 1.25, k.scale * 0.65, k.scale * 1.25);
          dummy.updateMatrix();
          koiInst.setMatrixAt(i, dummy.matrix);
        }
        koiInst.instanceMatrix.needsUpdate = true;
      }
    }
  };
}
