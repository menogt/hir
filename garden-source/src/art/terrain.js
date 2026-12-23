import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, batchStaticGroup, moodUniforms } from './materials.js';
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
 */
function buildPathRibbonGeometry(curve, divisions, halfWidth, yLift = 0.024) {
  const pts = curve.getPoints(divisions);
  const positions = [];
  const uvs = [];
  const indices = [];
  let accumLen = 0;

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

    // 4-vertex cross-section: outer feathered edge -> crown left -> crown right -> outer feathered edge
    const offsets = [-halfWidth - 0.16, -halfWidth * 0.82, halfWidth * 0.82, halfWidth + 0.16];
    const lifts = [-0.012, yLift, yLift, -0.012];
    const uVals = [0.0, 0.14, 0.86, 1.0];

    for (let k = 0; k < 4; k++) {
      const wx = p.x + nx * offsets[k];
      const wz = p.z + nz * offsets[k];
      // Do not dip gravel ribbon into open water under the bridge span
      const baseH = isOnBridge(wx, wz, 0.1, 0.4) ? 0.04 : getGroundHeight(wx, wz);
      const wy = Math.max(WATER_LEVEL + 0.16, baseH) + lifts[k];
      positions.push(wx, wy, wz);
      uvs.push(uVals[k], accumLen * 0.38);
    }

    if (i < pts.length - 1) {
      const r0 = i * 4;
      const r1 = (i + 1) * 4;
      for (let k = 0; k < 3; k++) {
        indices.push(r0 + k, r0 + k + 1, r1 + k);
        indices.push(r0 + k + 1, r1 + k + 1, r1 + k);
      }
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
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
 * Chiseled, faceted Albion Online style weathered granite boulder geometry
 * with crisp planar bevel cuts, flat face normals, and baked vertical AO/sunlit vertex colors.
 */
function createMossyBoulderGeometry(rng) {
  // Detail-2 icosphere (320 faces) carved by many random cleave planes → bold chiseled rock facets
  const baseGeo = new T.IcosahedronGeometry(1, 1);
  const pos = baseGeo.attributes.position;
  const v = new T.Vector3();
  const off1 = rng() * 10;
  const off2 = rng() * 10;

  const cleavePlanes = [];
  for (let i = 0; i < 13; i++) {
    const theta = rng() * Math.PI * 2;
    const ny = i < 3 ? 0.75 + rng() * 0.25 : -0.15 + rng() * 0.85;
    const nr = Math.sqrt(Math.max(0, 1 - ny * ny));
    cleavePlanes.push({
      n: new T.Vector3(Math.cos(theta) * nr, ny, Math.sin(theta) * nr).normalize(),
      d: 0.6 + rng() * 0.22
    });
  }

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const angular =
      Math.sin(v.x * 2.1 + off1) * Math.cos(v.y * 1.9 + off2) * 0.12 +
      Math.sin(v.z * 3.4 - off1) * 0.06;
    v.multiplyScalar(1.0 + angular);
    // Slightly taller-than-wide silhouette, flattened solidly into the bank
    v.y *= 0.92;
    if (v.y < -0.22) v.y = -0.22 + (v.y + 0.22) * 0.2;

    for (let p = 0; p < cleavePlanes.length; p++) {
      const cp = cleavePlanes[p];
      const proj = v.dot(cp.n);
      if (proj > cp.d) v.addScaledVector(cp.n, -(proj - cp.d));
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  const geo = baseGeo.toNonIndexed();
  baseGeo.dispose();
  geo.computeVertexNormals();

  const gPos = geo.attributes.position;
  const gNorm = geo.attributes.normal;
  const cols = new Float32Array(gPos.count * 3);
  const cBaseAO = new T.Color('#4a4655');   // cool crevice shadow at the base
  const cMidStone = new T.Color('#8f877b'); // warm hand-painted granite midtone
  const cSunTop = new T.Color('#d8ccb4');   // warm sunlit ridge highlight
  const cMossDeep = new T.Color('#46703a');
  const cMossLit = new T.Color('#7ea24a');
  const tmp = new T.Color();
  const faceTint = new T.Color();

  for (let f = 0; f < gPos.count; f += 3) {
    // Face-level values so every chiseled plane reads as one painted stroke
    const cy = (gPos.getY(f) + gPos.getY(f + 1) + gPos.getY(f + 2)) / 3;
    const cx = (gPos.getX(f) + gPos.getX(f + 1) + gPos.getX(f + 2)) / 3;
    const cz = (gPos.getZ(f) + gPos.getZ(f + 1) + gPos.getZ(f + 2)) / 3;
    const ny = gNorm.getY(f);
    const hNorm = T.MathUtils.clamp((cy + 0.25) / 0.95, 0, 1);
    const upFacet = T.MathUtils.clamp(ny * 0.5 + 0.5, 0, 1);
    const shadeT = T.MathUtils.clamp(hNorm * 0.55 + upFacet * 0.45, 0, 1);
    if (shadeT < 0.5) tmp.lerpColors(cBaseAO, cMidStone, shadeT / 0.5);
    else tmp.lerpColors(cMidStone, cSunTop, (shadeT - 0.5) / 0.5);

    // Painterly jitter per chiseled plane (all triangles on one cleave plane share a tone)
    let planeId = -1;
    for (let p = 0; p < cleavePlanes.length; p++) {
      const cp = cleavePlanes[p];
      let onPlane = true;
      for (let k = 0; k < 3 && onPlane; k++) {
        v.fromBufferAttribute(gPos, f + k);
        if (Math.abs(v.dot(cp.n) - cp.d) > 0.02) onPlane = false;
      }
      if (onPlane) { planeId = p; break; }
    }
    const j = Math.sin((planeId >= 0 ? planeId * 17.3 + off1 : cx * 3.1 + cz * 2.7) * 12.9898) * 43758.5453;
    const r = planeId >= 0 ? j - Math.floor(j) : 0.5;
    faceTint.setRGB(0.88 + r * 0.22, 0.89 + r * 0.19, 0.9 + (1 - r) * 0.12);
    tmp.multiply(faceTint);

    // Moss caps: soft green blanket on upward-facing upper planes, ragged edge via noise
    const mossNoise = Math.sin(cx * 7.1 + off1) * Math.cos(cz * 6.3 + off2) * 0.18;
    const mossAmt = T.MathUtils.smoothstep(ny + mossNoise, 0.5, 0.82) * T.MathUtils.smoothstep(hNorm, 0.25, 0.6);
    if (mossAmt > 0.01) {
      const moss = new T.Color().lerpColors(cMossDeep, cMossLit, T.MathUtils.clamp(ny * 1.1 - 0.1 + r * 0.2, 0, 1));
      tmp.lerp(moss, mossAmt * 0.85);
    }
    for (let k = 0; k < 3; k++) {
      cols[(f + k) * 3] = tmp.r;
      cols[(f + k) * 3 + 1] = tmp.g;
      cols[(f + k) * 3 + 2] = tmp.b;
    }
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Chunky stylized Albion Online faceted layered shrub cushion
 * (sculpted low-poly multi-lobe foliage puffs with crisp flat planes and painted AO gradient).
 */
function createShrubCushionGeometry(rng) {
  const parts = [];
  // Irregular multi-lobe clump: one big crown lobe + a ring of smaller lobes
  const lobeSpecs = [{ x: 0.0, y: 0.42, z: 0.0, rx: 0.9, ry: 0.6, rz: 0.84 }];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.4;
    const d = 0.42 + rng() * 0.16;
    const r = 0.42 + rng() * 0.2;
    lobeSpecs.push({ x: Math.cos(a) * d, y: 0.22 + rng() * 0.16, z: Math.sin(a) * d, rx: r, ry: r * 0.78, rz: r });
  }

  const cBase = new T.Color('#1b4032'); // deep teal ground AO
  const cMid = new T.Color('#3f8040');  // lush leaf green
  const cTop = new T.Color('#9fcb55');  // warm sunlit leaf tips
  const tmp = new T.Color();
  const v = new T.Vector3();
  const c = new T.Vector3();
  const n = new T.Vector3();
  const e1 = new T.Vector3();
  const e2 = new T.Vector3();

  const shadeFor = (wy, ny, jitter) => {
    const hNorm = T.MathUtils.clamp(wy / 0.95, 0, 1);
    const facetSun = T.MathUtils.clamp(ny * 0.5 + 0.5, 0, 1);
    const t = T.MathUtils.clamp(hNorm * 0.6 + facetSun * 0.4 + jitter, 0, 1);
    if (t < 0.48) tmp.lerpColors(cBase, cMid, t / 0.48);
    else tmp.lerpColors(cMid, cTop, (t - 0.48) / 0.52);
    return tmp;
  };

  const lobeGeo = (s, scale, seed) => {
    const g = new T.IcosahedronGeometry(1, 1);
    const ni = g.toNonIndexed();
    g.dispose();
    const pos = ni.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const bump = 1 + Math.sin(x * 5.2 + seed) * Math.cos(z * 4.8 - seed) * 0.08;
      x *= s.rx * bump * scale;
      y = (y < -0.15 ? -0.15 + (y + 0.15) * 0.2 : y) * s.ry * bump * scale;
      z *= s.rz * bump * scale;
      pos.setXYZ(i, x + s.x, Math.max(0.02, y + s.y), z + s.z);
    }
    return ni;
  };

  for (let l = 0; l < lobeSpecs.length; l++) {
    const s = lobeSpecs[l];
    const seed = l * 3.7 + rng() * 6;

    // 1) Solid inner core (fills gaps between leaves)
    const core = lobeGeo(s, 0.86, seed);
    core.computeVertexNormals();
    {
      const pos = core.attributes.position;
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        shadeFor(pos.getY(i), core.attributes.normal.getY(i), -0.12);
        cols.set([tmp.r * 0.82, tmp.g * 0.82, tmp.b * 0.86], i * 3);
      }
      core.setAttribute('color', new T.BufferAttribute(cols, 3));
    }
    parts.push(core);

    // 2) Outer leaf shingles: every facet becomes an enlarged, outward-tilted leaf plate
    const shell = lobeGeo(s, 1.0, seed);
    const pos = shell.attributes.position;
    for (let f = 0; f < pos.count; f += 3) {
      v.fromBufferAttribute(pos, f);
      e1.fromBufferAttribute(pos, f + 1).sub(v);
      e2.fromBufferAttribute(pos, f + 2).sub(v);
      n.crossVectors(e1, e2).normalize();
      c.set(0, 0, 0);
      for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, f + k));
      c.multiplyScalar(1 / 3);
      const grow = 1.28 + rng() * 0.22;
      const lift = 0.03 + rng() * 0.05;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, f + k).sub(c).multiplyScalar(grow);
        // tip the leaf's lowest corner outward so plates overlap like shingles
        const tip = k === 0 ? 0.05 : 0;
        v.add(c).addScaledVector(n, lift + tip);
        pos.setXYZ(f + k, v.x, Math.max(0.02, v.y), v.z);
      }
    }
    shell.computeVertexNormals();
    const sNorm = shell.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    for (let f = 0; f < pos.count; f += 3) {
      const jitter = (rng() - 0.5) * 0.22;
      const cy = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
      shadeFor(cy, sNorm.getY(f), jitter);
      for (let k = 0; k < 3; k++) cols.set([tmp.r, tmp.g, tmp.b], (f + k) * 3);
    }
    shell.setAttribute('color', new T.BufferAttribute(cols, 3));
    parts.push(shell);
  }

  // 3) Tiny blossoms dotted over the crown (pink, cream, a few golden centres)
  const blossomCols = ['#f4a9c4', '#fbe3ec', '#ffd27a', '#f08bb0'];
  for (let b = 0; b < 14; b++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * 0.95;
    const fx = Math.cos(a) * d;
    const fz = Math.sin(a) * d;
    const fy = 0.36 + (1 - d) * 0.62 + rng() * 0.06;
    const fl = new T.OctahedronGeometry(0.055 + rng() * 0.03, 0);
    fl.scale(1, 0.55, 1);
    fl.translate(fx, fy, fz);
    const ni = fl.toNonIndexed();
    fl.dispose();
    ni.computeVertexNormals();
    const col = new T.Color(blossomCols[b % blossomCols.length]);
    const cols = new Float32Array(ni.attributes.position.count * 3);
    for (let i = 0; i < ni.attributes.position.count; i++) cols.set([col.r, col.g, col.b], i * 3);
    ni.setAttribute('color', new T.BufferAttribute(cols, 3));
    ni.deleteAttribute('uv');
    parts.push(ni);
  }

  parts.forEach((p) => {
    if (!p.attributes.uv) {
      p.setAttribute('uv', new T.BufferAttribute(new Float32Array(p.attributes.position.count * 2), 2));
    }
  });
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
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
    shader.vertexShader =
      'attribute vec3 aAfternoon;\nuniform float uAfternoon;\n' +
      shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n  vColor = mix(vColor, aAfternoon, uAfternoon);');
  };
  const ridge = new T.Mesh(geo, mat);
  scene.add(ridge);
  return ridge;
}

export function buildTerrainAndFoliage(scene, lib) {
  const rng = createRng(1042);
  const { materials } = lib;
  const dummy = new T.Object3D();

  // 1. Sculpted mossy Korean spring terrain mesh (expanded to support the full 5-zone Joseon Palace + Expanded Secret Garden + 10x Swan Lake Archipelago)
  const gGeo = new T.PlaneGeometry(292, 292, 232, 232);
  gGeo.rotateX(-Math.PI / 2);
  const pos = gGeo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cMoss = new T.Color('#5f9a3c');
  const cMossLight = new T.Color('#93c24c');
  const cBank = new T.Color('#3a7840');
  const cPondBed = new T.Color('#1f4a4c');
  const cPocket = new T.Color('#b49a6c');
  const tmp = new T.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 38.0;
    const z = pos.getZ(i) + 26.0;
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

  const gravelGeo = mergeGeometries(
    [leftRibbon, rightRibbon, westApproach, eastApproach, northRibbon, pierRibbon, balloonRibbon, palaceAxisRibbon, northLoopRibbon],
    false
  );
  [leftRibbon, rightRibbon, westApproach, eastApproach, northRibbon, pierRibbon, balloonRibbon, palaceAxisRibbon, northLoopRibbon].forEach((g) => g.dispose());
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

  const boulderGeo = createMossyBoulderGeometry(rng);
  const boulderMat = materials.boulderMat || materials.stoneMat;
  const boulderInst = new T.InstancedMesh(boulderGeo, boulderMat, Math.max(1, boulderData.length));
  boulderInst.castShadow = false;
  boulderInst.receiveShadow = true;
  boulderData.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.rx, b.ry, b.rz);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
    // Keep neutral-bright variation so baked Albion rock facet colors & sunlit bevels pop cleanly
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

  const shrubGeo = createShrubCushionGeometry(rng);
  const shrubMat = materials.shrubMat || materials.foliage3DMat;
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

  // 7. Distant hazy snow-capped blue Korean mountain ridge
  const mountainRidge = buildDistantMountainRidge(scene);

  return { ground, gravelMesh, stepInst, boulderInst, shrubInst, ropeGroup, mountainRidge };
}
