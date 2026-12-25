import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, batchStaticGroup, moodUniforms } from './materials.js';
import { createPuffGeometry } from './foliageGeometry.js';
import { createBoulderGeometry } from './rocks.js';
import { buildGroundCover } from './groundCover.js';
import {
  WATER_LEVEL,
  SWAN_LAKE,
  PATH_CURVES,
  PATH_HALF_WIDTH,
  FOREGROUND_STEPPING_STONES,
  HERO_SITES,
  KEEP_OUT_ZONES,
  pondSignedDistance,
  lakeSignedDistance,
  waterSignedDistance,
  pathCorridorSignedDistance,
  getGroundHeight,
  getWalkableHeight,
  getRopeFenceRuns,
  registerPlacement,
  isOnBridge
} from '../../layout.js';
import { GOLDEN_SKY_GLSL } from './goldenHour.js';

// Re-export unified height & pond queries so every module stays synchronized with layout.js
export function getTerrainHeight(x, z) {
  return getGroundHeight(x, z);
}

export function getWalkableElevation(x, z) {
  return getWalkableHeight(x, z);
}

export function pondDistance(x, z) {
  return pondSignedDistance(x, z);
}

export function pathX() {
  return 0;
}

/**
 * Builds a smooth terrain-conforming pale-gravel ribbon along a CatmullRomCurve3.
 * `aEdge` runs from 1 on the path to 0 out in the grass; the gravel shader breaks the surface up along it.
 */
function buildPathRibbonGeometry(curve, divisions, halfWidth, yLift = 0.024) {
  const pts = curve.getPoints(divisions);
  const positions = [];
  const uvs = [];
  const edges = [];
  const indices = [];
  let accumLen = 0;
  const outer = halfWidth + 0.36;
  const offsets = [-outer, -halfWidth, -halfWidth + 0.5, halfWidth - 0.5, halfWidth, outer];
  const lifts = [0.004, yLift * 0.7, yLift, yLift, yLift * 0.7, 0.004];
  const edgeVals = [0, 0.55, 1, 1, 0.55, 0];
  const across = offsets.length;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0) accumLen += p.distanceTo(pts[i - 1]);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    for (let k = 0; k < across; k++) {
      const wx = p.x + nx * offsets[k];
      const wz = p.z + nz * offsets[k];
      // Do not dip gravel ribbon into open water under the bridge span
      const baseH = isOnBridge(wx, wz, 0.1, 0.4) ? 0.04 : getGroundHeight(wx, wz);
      const wy = Math.max(WATER_LEVEL + 0.16, baseH) + lifts[k];
      positions.push(wx, wy, wz);
      uvs.push(0.5 + offsets[k] / (2 * halfWidth + 0.32), accumLen * 0.38);
      // Where another path crosses, this ribbon's edge is mid-path: keep it solid
      const inside = 1 - T.MathUtils.smoothstep(pathCorridorSignedDistance(wx, wz), -0.9, -0.35);
      edges.push(Math.max(edgeVals[k], inside));
    }

    if (i < pts.length - 1) {
      const r0 = i * across;
      const r1 = (i + 1) * across;
      for (let k = 0; k < across - 1; k++) {
        indices.push(r0 + k, r0 + k + 1, r1 + k);
        indices.push(r0 + k + 1, r1 + k + 1, r1 + k);
      }
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aEdge', new T.Float32BufferAttribute(edges, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Irregular flat weathered granite stepping stone geometry (foreground entrance).
 */
function createSteppingStoneGeometry(rng) {
  const shape = new T.Shape();
  const sides = 7;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const r = 0.82 + rng() * 0.28;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 1
  });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.55 + 0.5, pos.getZ(i) * 0.55 + 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Distant hazy snow-capped blue Korean mountain ridge (matching the iconic
 * pale-blue snow-dusted peaks behind the cherry blossoms in the reference photo).
 */
function buildDistantMountainRidge(scene) {
  const segs = 160;
  const rows = 14;
  const span = 440;
  const snowAt = [];
  const xOffset = 38;
  const positions = [];
  const colors = [];
  const indices = [];

  const cBase = new T.Color('#7caad6');     // clear alpine sky-blue base blending cleanly into horizon
  const cSlope = new T.Color('#4a6d9c');    // crisp Albion highland cobalt-blue slope
  const cShadow = new T.Color('#35517a');   // deep stylized mountain ridge crease
  const cSnow = new T.Color('#eef5fc');     // crisp sunlit snow cap
  const tmp = new T.Color();

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = base, 1 = ridge crest
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = xOffset - span * 0.5 + u * span;
      // Smooth edge taper so mountain skirts sink gently below horizon on both ends (zero floating wedge!)
      const edgeTaper = T.MathUtils.smoothstep(u, 0.0, 0.08) * T.MathUtils.smoothstep(1.0 - u, 0.0, 0.08);
      const peak1 = Math.exp(-Math.pow((x - 14) / 26, 2)) * 21.0;
      const peak2 = Math.exp(-Math.pow((x - 76) / 30, 2)) * 24.5;
      const peak3 = Math.exp(-Math.pow((x + 32) / 32, 2)) * 16.5;
      const peak4 = Math.exp(-Math.pow((x - 138) / 28, 2)) * 19.0;
      const ridgeNoise =
        Math.sin(x * 0.085 + 0.4) * 2.4 +
        Math.cos(x * 0.19 - 0.9) * 1.35 +
        Math.sin(x * 0.41 + 1.1) * 0.55;
      const crestH = Math.max(0.0, (5.4 + peak1 + peak2 + peak3 + peak4 + ridgeNoise) * edgeTaper);

      const y = -2.6 + v * (crestH + 2.6);
      const z = -126 - (1 - v) * 12 + Math.sin(x * 0.11) * 2.5 * v;
      positions.push(x, y, z);

      // Snow line on higher peaks & ridges
      const snowLine = 0.64 + Math.sin(x * 0.26) * 0.08 + Math.cos(x * 0.58) * 0.05;
      const snowMix = T.MathUtils.smoothstep(v, snowLine, snowLine + 0.22) * T.MathUtils.smoothstep(crestH, 10.5, 18.5);
      const ridgeShade = Math.sin(x * 0.16 + v * 2.0) * 0.5 + 0.5;
      tmp.lerpColors(cBase, ridgeShade > 0.5 ? cSlope : cShadow, T.MathUtils.smoothstep(v, 0.12, 0.72));
      tmp.lerp(cSnow, snowMix * 0.90);
      colors.push(tmp.r, tmp.g, tmp.b);
      snowAt.push(v, crestH);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * stride + i;
      const b = (r + 1) * stride + i;
      const c = (r + 1) * stride + i + 1;
      const d = r * stride + i + 1;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Afternoon colours: grey-brown rock, broken snow, lavender haze at the foot, lit from the upper right
  const afternoon = new Float32Array(colors.length);
  const nrm = geo.attributes.normal;
  const aHaze = new T.Color('#a893b8');
  const aRock = new T.Color('#645a68');
  const aRockLit = new T.Color('#9c877e');
  const aSnow = new T.Color('#aba4c4');
  const aSnowLit = new T.Color('#eedfd8');
  const lit = new T.Color();
  for (let i = 0; i < nrm.count; i++) {
    const x = positions[i * 3];
    const [v, crestH] = [snowAt[i * 2], snowAt[i * 2 + 1]];
    const gully = Math.sin(x * 0.9 + v * 5.0) * 0.5 + Math.sin(x * 1.7 - v * 9.0) * 0.3;
    const sunlit = T.MathUtils.clamp(nrm.getX(i) * 1.9 + 0.42 + gully * 0.42, 0, 1);
    tmp.lerpColors(aRock, aRockLit, sunlit);
    const line = 0.79 + gully * 0.15 + (1 - T.MathUtils.smoothstep(crestH, 9, 22)) * 0.45;
    tmp.lerp(lit.lerpColors(aSnow, aSnowLit, sunlit), T.MathUtils.smoothstep(v, line, line + 0.06));
    tmp.lerp(aHaze, 1 - T.MathUtils.smoothstep(v, 0.15, 0.55));
    tmp.toArray(afternoon, i * 3);
  }
  geo.setAttribute('aAfternoon', new T.BufferAttribute(afternoon, 3));

  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    fog: false
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAfternoon = moodUniforms.uAfternoon;
    shader.uniforms.uWinter = moodUniforms.uWinter;
    shader.uniforms.uGolden = moodUniforms.uGolden;
    shader.uniforms.uCool = moodUniforms.uCool;
    shader.vertexShader =
      'attribute vec3 aAfternoon;\nuniform float uAfternoon;\nuniform float uWinter;\nuniform float uGolden;\n' +
      GOLDEN_SKY_GLSL + '\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vColor = mix(vColor, aAfternoon, uAfternoon);
        // Winter: the same slopes under snow, fading into the dusk
        float ridgeLight = dot(aAfternoon, vec3(0.3, 0.6, 0.1));
        vColor = mix(vColor, mix(vec3(0.13, 0.14, 0.29), vec3(0.47, 0.44, 0.62), smoothstep(0.10, 0.62, ridgeLight)), uWinter);
        // Golden Hour: far slopes take on the colour of the air in front of them
        vec3 ridgeAir = goldenAir(normalize(vec3(position.x, 1.5, position.z)));
        vColor = mix(vColor, mix(vec3(0.13, 0.15, 0.16), mix(vec3(0.42, 0.33, 0.25), vec3(0.30, 0.36, 0.48), uCool), ridgeLight) * 0.45 + ridgeAir * 0.50, uGolden);`
      );
  };
  const ridge = new T.Mesh(geo, mat);
  scene.add(ridge);
  return ridge;
}

/**
 * Pebble shore around the pond: a narrow band from just under the water to the grass.
 * It shares the gravel mesh and material, whose edge breaks up into the lawn along `aEdge`.
 */
function buildPondShoreGeometry(lawnAt) {
  const across = [-0.75, -0.4, -0.15, 0.08, 0.26, 0.5]; // distance from the pond's outline
  const edges = [1, 1, 1, 1, 0.6, 0];
  const steps = 220;
  const positions = [];
  const uvs = [];
  const edge = [];
  const indices = [];
  let along = 0;
  let last = null;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    across.forEach((target, k) => {
      let r = 3;
      for (let s = 0; s < 60; s++) {
        const d = pondSignedDistance(cos * r, sin * r) - target;
        if (Math.abs(d) < 0.004) break;
        r = Math.max(0.5, r - d * 0.7);
      }
      const x = cos * r;
      const z = sin * r;
      if (k === 2) {
        if (last) along += Math.hypot(x - last[0], z - last[1]);
        last = [x, z];
      }
      positions.push(x, Math.max(getGroundHeight(x, z), lawnAt(x, z)) + (k === across.length - 1 ? 0.004 : 0.022), z);
      uvs.push(target * 0.38, along * 0.38);
      edge.push(edges[k]);
      if (i < steps && k < across.length - 1) {
        const q = i * across.length + k;
        const n = q + across.length;
        indices.push(q, n, q + 1, q + 1, n, n + 1);
      }
    });
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aEdge', new T.Float32BufferAttribute(edge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const LAWN = { size: 292, segments: 232, cx: 38, cz: 26 };

/** Height of the visible lawn mesh (its grid is coarser than getGroundHeight), so small plants sit on it. */
function createLawnSampler(geometry) {
  const pos = geometry.attributes.position;
  const step = LAWN.size / LAWN.segments;
  const row = LAWN.segments + 1;
  return (x, z) => {
    const gx = T.MathUtils.clamp((x - LAWN.cx + LAWN.size / 2) / step, 0, LAWN.segments - 0.001);
    const gz = T.MathUtils.clamp((z - LAWN.cz + LAWN.size / 2) / step, 0, LAWN.segments - 0.001);
    const i = Math.floor(gz) * row + Math.floor(gx);
    const u = gx % 1;
    const v = gz % 1;
    const [a, b, c, d] = [pos.getY(i), pos.getY(i + 1), pos.getY(i + row), pos.getY(i + row + 1)];
    // Same diagonal as PlaneGeometry's two triangles per cell
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}

/** Soft contact shade painted into the lawn under rocks and shrubs. */
function shadeLawnUnder(geometry, objects) {
  const col = geometry.attributes.color;
  const pos = geometry.attributes.position;
  const step = LAWN.size / LAWN.segments;
  const row = LAWN.segments + 1;
  for (const o of objects) {
    const reach = o.sx * 1.1 + step;
    const gx = (o.x - LAWN.cx + LAWN.size / 2) / step;
    const gz = (o.z - LAWN.cz + LAWN.size / 2) / step;
    const span = Math.ceil(reach / step);
    for (let j = Math.floor(gz) - span; j <= gz + span; j++) {
      for (let i = Math.floor(gx) - span; i <= gx + span; i++) {
        if (i < 0 || j < 0 || i >= row || j >= row) continue;
        const k = j * row + i;
        const near = 1 - Math.hypot(pos.getX(k) - o.x, pos.getZ(k) - o.z) / reach;
        if (near <= 0) continue;
        const shade = 1 - 0.42 * near;
        col.setXYZ(k, col.getX(k) * shade, col.getY(k) * shade, col.getZ(k) * (shade * 0.94 + 0.06));
      }
    }
  }
  col.needsUpdate = true;
}

/** Azalea cushion: a many-lobed cloud of leaf sprays with a scatter of single pink blooms. */
function createAzaleaGeometry(rng) {
  const cell = (x, y) => ({ u0: (x + 0.01), v0: (y + 0.01), u1: (x + 0.49), v1: (y + 0.49) });
  const bloom = (y) => ({ u0: 0.504, v0: y + 0.004, u1: 0.746, v1: y + 0.246 });
  const deep = new T.Color('#23502c');
  const leaf = new T.Color('#4f8a38');
  const tip = new T.Color('#a5c95a');
  const geo = createPuffGeometry({
    rng,
    cards: 120,
    cardSize: 0.27,
    flat: 0.8,
    lobes: 8,
    lobeDepth: 0.2,
    minY: -0.35,
    upBias: 0.3,
    ramp: (t, out) => (t < 0.55 ? out.lerpColors(deep, leaf, t / 0.55) : out.lerpColors(leaf, tip, (t - 0.55) / 0.45)),
    coreColor: new T.Color('#1f4427'),
    shellJitter: 0.14,
    coreScale: 0.84,
    coreDetail: 1,
    tiles: [cell(0, 0), cell(0.5, 0), cell(0, 0.5)],
    coreUv: [0.88, 0.75],
    blooms: { count: 17, size: 0.105, tiles: [bloom(0.5), bloom(0.75)], colors: ['#ffffff', '#ffe9ee', '#fff4ec'] }
  });
  geo.translate(0, 0.28, 0);
  return geo;
}

export function buildTerrainAndFoliage(scene, lib) {
  const rng = createRng(1042);
  const { materials } = lib;
  const dummy = new T.Object3D();

  // 1. Sculpted mossy Korean spring terrain mesh (expanded to support the full 5-zone Joseon Palace + Expanded Secret Garden + 10x Swan Lake Archipelago)
  const gGeo = new T.PlaneGeometry(LAWN.size, LAWN.size, LAWN.segments, LAWN.segments);
  gGeo.rotateX(-Math.PI / 2);
  const pos = gGeo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cMoss = new T.Color('#6ba341');
  const cMossLight = new T.Color('#93c24c');
  const cBank = new T.Color('#4c8a3f');
  const cPondBed = new T.Color('#1f4a4c');
  const cPocket = new T.Color('#b49a6c');
  const tmp = new T.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + LAWN.cx;
    const z = pos.getZ(i) + LAWN.cz;
    pos.setX(i, x);
    pos.setZ(i, z);
    const y = getGroundHeight(x, z);
    pos.setY(i, y);

    const dPond = waterSignedDistance(x, z);
    const dPath = pathCorridorSignedDistance(x, z);
    const n = (Math.sin(x * 0.35 + z * 0.28) * 0.5 + 0.5) * 0.55 + (Math.cos(x * 0.7 - z * 0.55) * 0.5 + 0.5) * 0.45;
    tmp.lerpColors(cBank, cMossLight, n);
    tmp.lerp(cMoss, 0.35);

    // Subtle soft-stone pocket tint inside memory clearings
    for (let k = 0; k < KEEP_OUT_ZONES.length; k++) {
      const kz = KEEP_OUT_ZONES[k];
      if (kz.kind === 'memory' || kz.id === 'discovery-04') {
        const dist = Math.hypot(x - kz.x, z - kz.z);
        if (dist < 2.2) {
          tmp.lerp(cPocket, (1 - dist / 2.2) * 0.48);
        }
      }
    }

    if (dPath < 0.4) {
      tmp.lerp(cPocket, T.MathUtils.clamp(1 - (dPath + 0.3) / 0.9, 0, 1) * 0.55);
    }
    if (dPond < 0.75) {
      tmp.lerp(cPondBed, T.MathUtils.clamp(1 - (dPond + 0.5) / 1.25, 0, 1));
    }

    // Albion painted ground contact AO underneath hero architecture & bridge abutments
    const dTea = Math.hypot(x - HERO_SITES.teaHouse.x, z - HERO_SITES.teaHouse.z);
    if (dTea < 4.4) {
      tmp.multiplyScalar(1 - (1 - dTea / 4.4) * 0.34);
    }
    const dJeo = Math.hypot(x - HERO_SITES.jeongja.x, z - HERO_SITES.jeongja.z);
    if (dJeo < 3.4) {
      tmp.multiplyScalar(1 - (1 - dJeo / 3.4) * 0.32);
    }
    const dAbutW = Math.hypot(x + 3.85, z);
    const dAbutE = Math.hypot(x - 3.85, z);
    const dAbut = Math.min(dAbutW, dAbutE);
    if (dAbut < 2.0) {
      tmp.multiplyScalar(1 - (1 - dAbut / 2.0) * 0.26);
    }

    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  gGeo.setAttribute('color', new T.BufferAttribute(col, 3));
  gGeo.computeVertexNormals();

  const ground = new T.Mesh(gGeo, materials.groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Winding pale-gravel pathways (left loop, right loop, bridge approaches, north spur — merged into 1 draw call!)
  const leftRibbon = buildPathRibbonGeometry(PATH_CURVES.left, 96, PATH_HALF_WIDTH, 0.036);
  const rightRibbon = buildPathRibbonGeometry(PATH_CURVES.right, 96, PATH_HALF_WIDTH, 0.035);
  const westApproach = buildPathRibbonGeometry(
    new T.CatmullRomCurve3([new T.Vector3(-8.6, 0, 0), new T.Vector3(-5.8, 0, 0), new T.Vector3(-3.75, 0, 0)]),
    14,
    1.18,
    0.04
  );
  const eastApproach = buildPathRibbonGeometry(
    new T.CatmullRomCurve3([new T.Vector3(3.75, 0, 0), new T.Vector3(5.8, 0, 0), new T.Vector3(8.6, 0, 0)]),
    14,
    1.18,
    0.04
  );
  const northRibbon = buildPathRibbonGeometry(PATH_CURVES.northSpur, 14, 1.15, 0.036);
  const pierRibbon = buildPathRibbonGeometry(PATH_CURVES.pierSpur, 22, 1.16, 0.036);
  const balloonRibbon = buildPathRibbonGeometry(PATH_CURVES.balloonSpur, 18, 1.12, 0.036);
  const palaceAxisRibbon = buildPathRibbonGeometry(PATH_CURVES.palaceAxis, 24, 1.38, 0.036);
  const northLoopRibbon = buildPathRibbonGeometry(PATH_CURVES.northGardenLoop, 110, 1.24, 0.036);

  const heightAt = createLawnSampler(gGeo);
  const gravelParts = [
    leftRibbon, rightRibbon, westApproach, eastApproach, northRibbon, pierRibbon, balloonRibbon, palaceAxisRibbon, northLoopRibbon,
    buildPondShoreGeometry(heightAt)
  ];
  const gravelGeo = mergeGeometries(gravelParts, false);
  gravelParts.forEach((g) => g.dispose());
  const gravelMat = materials.gravelMat || materials.stoneMat;
  const gravelMesh = new T.Mesh(gravelGeo, gravelMat);
  gravelMesh.receiveShadow = true;
  scene.add(gravelMesh);

  // 3. Irregular flat foreground granite stepping stones (1 InstancedMesh)
  const stepGeo = createSteppingStoneGeometry(rng);
  const stepInst = new T.InstancedMesh(stepGeo, materials.stoneMat, FOREGROUND_STEPPING_STONES.length);
  stepInst.receiveShadow = true;
  stepInst.castShadow = false;
  FOREGROUND_STEPPING_STONES.forEach((st, i) => {
    const sy = getGroundHeight(st.x, st.z);
    dummy.position.set(st.x, sy + 0.015, st.z);
    dummy.rotation.set(0, st.rot, 0);
    dummy.scale.set(st.rx, 1.0, st.rz);
    dummy.updateMatrix();
    stepInst.setMatrixAt(i, dummy.matrix);
    const shade = 0.88 + rng() * 0.16;
    stepInst.setColorAt(i, new T.Color(shade, shade * 0.99, shade * 0.97));
  });
  scene.add(stepInst);

  // 4. Chunky wooden post-and-rope pond edge borders (batched into 2 draw calls: timber posts + hemp rope)
  const ropeGroup = new T.Group();
  // Hand-hewn timber post: 8-sided tapered shaft, chamfered pyramid cap, and a hemp lashing ring
  const postGeo = (() => {
    const shaft = new T.CylinderGeometry(0.066, 0.082, 0.6, 8, 3);
    const sp = shaft.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      // subtle adze-cut irregularity so posts don't look machine turned
      const y = sp.getY(i);
      const k = 1 + Math.sin(y * 9.0 + sp.getX(i) * 30.0) * 0.06;
      sp.setX(i, sp.getX(i) * k);
      sp.setZ(i, sp.getZ(i) * k);
    }
    shaft.translate(0, -0.02, 0);
    const cap = new T.ConeGeometry(0.086, 0.1, 8, 1);
    cap.translate(0, 0.33, 0);
    const collar = new T.CylinderGeometry(0.08, 0.08, 0.025, 8, 1);
    collar.translate(0, 0.27, 0);
    const g = mergeGeometries([shaft.toNonIndexed(), cap.toNonIndexed(), collar.toNonIndexed()], false);
    g.computeVertexNormals();
    return g;
  })();
  const lashGeo = new T.TorusGeometry(0.075, 0.016, 5, 10);
  lashGeo.rotateX(Math.PI / 2);
  const ropeMat = materials.ropeMat || materials.woodMat;
  getRopeFenceRuns().forEach((run) => {
    for (let i = 0; i < run.length; i++) {
      const [px, pz] = run[i];
      const py = getGroundHeight(px, pz);
      const post = new T.Mesh(postGeo, materials.woodMat);
      post.position.set(px, py + 0.28, pz);
      post.rotation.z = (rng() - 0.5) * 0.04;
      post.castShadow = true;
      post.receiveShadow = true;
      ropeGroup.add(post);
      const lash = new T.Mesh(lashGeo, ropeMat);
      lash.position.set(px, py + 0.52, pz);
      ropeGroup.add(lash);

      if (i < run.length - 1) {
        const [nx, nz] = run[i + 1];
        const ny = getGroundHeight(nx, nz);
        const midX = (px + nx) * 0.5;
        const midZ = (pz + nz) * 0.5;
        const midY = (py + ny) * 0.5 + 0.44; // natural gentle catenary sag
        const ropeCurve = new T.CatmullRomCurve3([
          new T.Vector3(px, py + 0.52, pz),
          new T.Vector3(midX, midY, midZ),
          new T.Vector3(nx, ny + 0.52, nz)
        ]);
        const ropeMesh = new T.Mesh(new T.TubeGeometry(ropeCurve, 10, 0.018, 5, false), ropeMat);
        ropeMesh.castShadow = true;
        ropeGroup.add(ropeMesh);
      }
    }
  });
  batchStaticGroup(ropeGroup);
  scene.add(ropeGroup);

  // 5. Mossy granite pond-edge boulders (100% validated through layout.js registerPlacement!)
  const boulderData = [];
  // Trace shoreline around the pond and place mossy boulders cleanly on dry bank edges
  for (let i = 0; i < 96; i++) {
    const theta = (i / 96) * Math.PI * 2 + (rng() - 0.5) * 0.05;
    // Raymarch from (0, 0) to pond shoreline
    let r = 1.0;
    for (let step = 0; step < 50; step++) {
      const d = pondSignedDistance(Math.cos(theta) * r, Math.sin(theta) * r);
      if (Math.abs(d) < 0.04) break;
      r = Math.max(0.5, r - d * 0.75);
    }
    const offset = 0.25 + rng() * 0.85;
    const bx = Math.cos(theta) * (r + offset);
    const bz = Math.sin(theta) * (r + offset);
    const rad = 0.42 + rng() * 0.34;
    if (
      registerPlacement(bx, bz, rad, 'boulder', {
        allowBankEdge: true,
        minPondMargin: 0.05,
        minPathMargin: 0.25
      })
    ) {
      const by = getGroundHeight(bx, bz);
      boulderData.push({
        x: bx,
        y: by + rad * 0.18,
        z: bz,
        rx: (rng() - 0.5) * 0.25,
        ry: rng() * Math.PI * 2,
        rz: (rng() - 0.5) * 0.25,
        sx: rad * (0.95 + rng() * 0.35),
        sy: rad * (0.55 + rng() * 0.35),
        sz: rad * (0.9 + rng() * 0.35)
      });
    }
  }
  // Trace outer shoreline boulders around Moonlight Swan Lake + Moon Island
  for (let i = 0; i < 48; i++) {
    const theta = (i / 48) * Math.PI * 2 + (rng() - 0.5) * 0.06;
    let r = 8.0;
    for (let step = 0; step < 50; step++) {
      const d = lakeSignedDistance(
        SWAN_LAKE.cx + Math.cos(theta) * r,
        SWAN_LAKE.cz + Math.sin(theta) * r
      );
      if (Math.abs(d) < 0.05) break;
      r = Math.max(6.0, r - d * 0.75);
    }
    const offset = 0.28 + rng() * 0.9;
    const bx = SWAN_LAKE.cx + Math.cos(theta) * (r + offset);
    const bz = SWAN_LAKE.cz + Math.sin(theta) * (r + offset);
    const rad = 0.45 + rng() * 0.36;
    if (
      registerPlacement(bx, bz, rad, 'boulder', {
        allowBankEdge: true,
        minPondMargin: 0.08,
        minPathMargin: 0.3
      })
    ) {
      const by = getGroundHeight(bx, bz);
      boulderData.push({
        x: bx,
        y: by + rad * 0.18,
        z: bz,
        rx: (rng() - 0.5) * 0.25,
        ry: rng() * Math.PI * 2,
        rz: (rng() - 0.5) * 0.25,
        sx: rad * (0.95 + rng() * 0.35),
        sy: rad * (0.55 + rng() * 0.35),
        sz: rad * (0.9 + rng() * 0.35)
      });
    }
  }
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2 + 0.35;
    const bx = SWAN_LAKE.islandX + Math.cos(theta) * 3.6;
    const bz = SWAN_LAKE.islandZ + Math.sin(theta) * 3.5;
    const rad = 0.38 + rng() * 0.2;
    if (
      registerPlacement(bx, bz, rad, 'boulder', {
        allowBankEdge: true,
        minPondMargin: 0.06,
        ignoreKeepOutKinds: ['island']
      })
    ) {
      const by = getGroundHeight(bx, bz);
      boulderData.push({
        x: bx,
        y: by + rad * 0.16,
        z: bz,
        rx: (rng() - 0.5) * 0.2,
        ry: rng() * Math.PI * 2,
        rz: (rng() - 0.5) * 0.2,
        sx: rad * 1.05,
        sy: rad * 0.55,
        sz: rad * 0.95
      });
    }
  }
  // Natural accent garden rocks across the outer lawn & expanded North-West Blossom Promenade
  for (let i = 0; i < 64; i++) {
    const bx = -44 + rng() * 68;
    const bz = -46 + rng() * 62;
    const rad = 0.55 + rng() * 0.38;
    if (registerPlacement(bx, bz, rad, 'boulder')) {
      const by = getGroundHeight(bx, bz);
      boulderData.push({
        x: bx,
        y: by + rad * 0.16,
        z: bz,
        rx: (rng() - 0.5) * 0.22,
        ry: rng() * Math.PI * 2,
        rz: (rng() - 0.5) * 0.22,
        sx: rad * 1.1,
        sy: rad * 0.58,
        sz: rad * 0.98
      });
    }
  }
  // Shoreline boulders ringing the new Swan Lake Archipelago islands
  for (let ii = 1; ii < SWAN_LAKE.islands.length; ii++) {
    const isl = SWAN_LAKE.islands[ii];
    const count = isl.id === 'waterfall-bluff' ? 10 : 7;
    for (let j = 0; j < count; j++) {
      const th = (j / count) * Math.PI * 2 + rng() * 0.45;
      const dist = isl.r * (0.72 + rng() * 0.22);
      const bx = isl.x + Math.cos(th) * dist;
      const bz = isl.z + Math.sin(th) * dist;
      const rad = isl.id === 'waterfall-bluff' ? 0.95 + rng() * 0.65 : 0.48 + rng() * 0.32;
      const by = getGroundHeight(bx, bz);
      boulderData.push({
        x: bx,
        y: by + rad * 0.14,
        z: bz,
        rx: (rng() - 0.5) * 0.24,
        ry: rng() * Math.PI * 2,
        rz: (rng() - 0.5) * 0.24,
        sx: rad * 1.18,
        sy: rad * 0.68,
        sz: rad * 1.04
      });
    }
  }

  // The old boulder shape drew 41 numbers from this generator. Skipping them keeps every shrub in its place.
  for (let i = 0; i < 41; i++) rng();
  const boulderGeo = createBoulderGeometry(createRng(5150));
  const boulderMat = materials.boulderMat || materials.stoneMat;
  const boulderInst = new T.InstancedMesh(boulderGeo, boulderMat, Math.max(1, boulderData.length));
  boulderInst.castShadow = false;
  boulderInst.receiveShadow = true;
  boulderData.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.rx, b.ry, b.rz);
    dummy.scale.set(b.sx, b.sy * 1.25, b.sz);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
    const shade = 0.88 + rng() * 0.18;
    boulderInst.setColorAt(i, new T.Color(shade * 1.0, shade * 0.98, shade * 0.97));
  });
  boulderInst.count = boulderData.length;
  scene.add(boulderInst);

  // 6. Sculpted dark-green clipped rounded shrub cushions (matching foreground & pond-bank mounds in photo)
  const shrubData = [];
  // Curated hero foreground & pond-bank rounded shrub cushions (validated through registerPlacement!)
  const heroShrubCandidates = [
    // Bottom-right & south foreground cushions framing the pond just like the reference photo
    [-2.5, 11.1, 1.05],
    [1.8, 10.9, 1.12],
    [4.4, 10.2, 0.98],
    [-4.8, 10.6, 0.92],
    // Left bank cushions stepping up toward west bridge landing
    [-6.9, 8.6, 1.15],
    [-7.1, 6.4, 1.08],
    [-6.6, 4.1, 1.02],
    [-7.9, 10.4, 0.92],
    // Outer-left foreground cushions framing the stepping stones
    [-9.8, 15.6, 1.18],
    [-11.2, 9.6, 1.05],
    // Right bank cushions near east landing & foreground right
    [6.8, 7.6, 1.10],
    [6.6, 4.8, 1.04],
    [5.8, 2.5, 0.88],
    [9.4, 9.4, 1.15],
    // Mid-north shore cushions flanking tea house & jeongja
    [-5.4, -2.9, 0.85],
    [5.4, -2.5, 0.85],
    [-3.2, -12.6, 1.05],
    [0.2, -13.0, 1.18],
    [3.4, -12.5, 1.02]
  ];
  heroShrubCandidates.forEach(([sx, sz, srad]) => {
    if (
      registerPlacement(sx, sz, srad, 'shrub', {
        allowBankEdge: true,
        minPondMargin: 0.14,
        minPathMargin: 0.18
      })
    ) {
      shrubData.push({
        x: sx,
        y: getGroundHeight(sx, sz) - 0.04,
        z: sz,
        sx: srad * 1.18,
        sy: srad * 0.72,
        sz: srad * 1.06,
        rot: rng() * Math.PI * 2
      });
    }
  });

  // Additional outer garden & expanded North-West Blossom Promenade rounded cushions passing strict canPlace()
  for (let i = 0; i < 145; i++) {
    const sx = -44 + rng() * 98;
    const sz = -46 + rng() * 64;
    const srad = 0.78 + rng() * 0.42;
    if (registerPlacement(sx, sz, srad, 'shrub')) {
      shrubData.push({
        x: sx,
        y: getGroundHeight(sx, sz) - 0.04,
        z: sz,
        sx: srad * (1.05 + rng() * 0.25),
        sy: srad * (0.64 + rng() * 0.24),
        sz: srad * (0.98 + rng() * 0.25),
        rot: rng() * Math.PI * 2
      });
    }
  }
  for (let i = 0; i < 4; i++) {
    const theta = (i / 4) * Math.PI * 2 + 0.8;
    const sx = SWAN_LAKE.islandX + Math.cos(theta) * 3.15;
    const sz = SWAN_LAKE.islandZ + Math.sin(theta) * 3.1;
    const srad = 0.62 + rng() * 0.18;
    if (
      registerPlacement(sx, sz, srad, 'shrub', {
        allowBankEdge: true,
        minPondMargin: 0.12,
        ignoreKeepOutKinds: ['island']
      })
    ) {
      shrubData.push({
        x: sx,
        y: getGroundHeight(sx, sz) - 0.04,
        z: sz,
        sx: srad * 1.15,
        sy: srad * 0.68,
        sz: srad * 1.05,
        rot: rng() * Math.PI * 2
      });
    }
  }

  const shrubGeo = createAzaleaGeometry(createRng(777));
  const shrubMat = materials.shrubMat;
  const shrubInst = new T.InstancedMesh(shrubGeo, shrubMat, Math.max(1, shrubData.length));
  shrubInst.castShadow = false;
  shrubInst.receiveShadow = true;
  shrubData.forEach((s, i) => {
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(i, dummy.matrix);
    const shade = 0.84 + rng() * 0.24;
    shrubInst.setColorAt(i, new T.Color(shade * 0.96, shade * 1.02, shade * 0.94));
  });
  shrubInst.count = shrubData.length;
  scene.add(shrubInst);

  // 7. Contact shade, then grass, wildflowers and edging cobbles
  shadeLawnUnder(gGeo, [...boulderData, ...shrubData]);
  const groundCover = buildGroundCover(scene, materials, { heightAt, boulders: boulderData, shrubs: shrubData });

  // 8. Distant hazy snow-capped blue Korean mountain ridge
  const mountainRidge = buildDistantMountainRidge(scene);

  return { ground, gravelMesh, stepInst, boulderInst, shrubInst, ropeGroup, mountainRidge, groundCover, heightAt };
}
