import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, batchStaticGroup } from './materials.js';
import {
  WATER_LEVEL,
  PATH_CURVES,
  PATH_HALF_WIDTH,
  FOREGROUND_STEPPING_STONES,
  HERO_SITES,
  KEEP_OUT_ZONES,
  pondSignedDistance,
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
  const baseGeo = new T.IcosahedronGeometry(1, 1);
  const pos = baseGeo.attributes.position;
  const v = new T.Vector3();
  const off1 = rng() * 10;
  const off2 = rng() * 10;

  // 4 angular rock-cleave planes for hand-chiseled stylized granite facets
  const cleavePlanes = [
    { n: new T.Vector3(0.45, 0.85, 0.25).normalize(), d: 0.62 },
    { n: new T.Vector3(-0.62, 0.68, -0.38).normalize(), d: 0.66 },
    { n: new T.Vector3(0.32, 0.42, -0.84).normalize(), d: 0.78 },
    { n: new T.Vector3(-0.75, 0.25, 0.60).normalize(), d: 0.80 }
  ];

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const angular =
      Math.sin(v.x * 2.1 + off1) * Math.cos(v.y * 1.9 + off2) * 0.14 +
      Math.sin(v.z * 2.8 - off1) * 0.08;
    v.multiplyScalar(1.0 + angular);

    // Flatten underside solidly into the bank
    if (v.y < -0.22) v.y = -0.22 + (v.y + 0.22) * 0.22;

    // Apply crisp planar chisel bevels
    for (let p = 0; p < cleavePlanes.length; p++) {
      const cp = cleavePlanes[p];
      const proj = v.dot(cp.n);
      if (proj > cp.d) {
        v.addScaledVector(cp.n, -(proj - cp.d) * 0.82);
      }
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  // Non-indexed flat faces so both flatShading & custom shader world-normals read crisp facets
  const geo = baseGeo.toNonIndexed();
  baseGeo.dispose();
  geo.computeVertexNormals();

  const gPos = geo.attributes.position;
  const gNorm = geo.attributes.normal;
  const cols = new Float32Array(gPos.count * 3);
  const cBaseAO = new T.Color('#3c4657');   // deep cool alpine-slate crevice AO at base
  const cMidStone = new T.Color('#6a7382'); // rich hand-painted Albion highland granite midtone
  const cSunTop = new T.Color('#9ea6b4');   // crisp sunlit chiseled top ridge highlight
  const cMossTint = new T.Color('#4f6a4b'); // subtle spring moss kiss on lower ledges
  const tmp = new T.Color();

  for (let i = 0; i < gPos.count; i++) {
    const py = gPos.getY(i);
    const ny = gNorm.getY(i);
    const hNorm = T.MathUtils.clamp((py + 0.25) / 0.92, 0, 1);
    const upFacet = T.MathUtils.clamp(ny * 0.5 + 0.5, 0, 1);
    const shadeT = T.MathUtils.clamp(hNorm * 0.62 + upFacet * 0.38, 0, 1);

    if (shadeT < 0.52) tmp.lerpColors(cBaseAO, cMidStone, shadeT / 0.52);
    else tmp.lerpColors(cMidStone, cSunTop, (shadeT - 0.52) / 0.48);

    // Subtle mossy shelf blend on upward-facing lower-mid ledges
    if (ny > 0.45 && hNorm > 0.18 && hNorm < 0.62) {
      tmp.lerp(cMossTint, 0.22);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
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
  const lobeSpecs = [
    { x: 0.0, y: 0.38, z: 0.0, rx: 0.96, ry: 0.58, rz: 0.88 },
    { x: 0.46, y: 0.28, z: 0.20, rx: 0.62, ry: 0.44, rz: 0.58 },
    { x: -0.44, y: 0.30, z: -0.15, rx: 0.66, ry: 0.46, rz: 0.60 },
    { x: 0.12, y: 0.26, z: -0.44, rx: 0.58, ry: 0.40, rz: 0.54 },
    { x: -0.20, y: 0.24, z: 0.42, rx: 0.56, ry: 0.38, rz: 0.52 }
  ];

  const cBase = new T.Color('#193428'); // deep cool spruce-teal ground AO
  const cMid = new T.Color('#3a653b');  // rich Albion spring meadow-sage
  const cTop = new T.Color('#6b9855');  // warm sunlit crown facet highlight
  const tmp = new T.Color();

  for (let l = 0; l < lobeSpecs.length; l++) {
    const s = lobeSpecs[l];
    // Detail 1 gives bold, hand-sculpted Albion faceted foliage silhouettes!
    const g = new T.IcosahedronGeometry(1, 1);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    const pos = nonIdx.attributes.position;
    const seed = l * 3.7 + rng() * 6;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const bump =
        1 +
        Math.sin(x * 5.2 + seed) * Math.cos(z * 4.8 - seed) * 0.085 +
        Math.cos((x - z) * 6.5 + y * 5.0) * 0.04;
      x *= s.rx * bump;
      y = (y < -0.15 ? -0.15 + (y + 0.15) * 0.22 : y) * s.ry * bump;
      z *= s.rz * bump;
      const wy = Math.max(0.02, y + s.y);
      pos.setXYZ(i, x + s.x, wy, z + s.z);
    }
    nonIdx.computeVertexNormals();

    const norm = nonIdx.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const wy = pos.getY(i);
      const ny = norm.getY(i);
      const hNorm = T.MathUtils.clamp(wy / 0.90, 0, 1);
      const facetSun = T.MathUtils.clamp(ny * 0.5 + 0.5, 0, 1);
      const t = T.MathUtils.clamp(hNorm * 0.65 + facetSun * 0.35, 0, 1);
      if (t < 0.48) tmp.lerpColors(cBase, cMid, t / 0.48);
      else tmp.lerpColors(cMid, cTop, (t - 0.48) / 0.52);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    nonIdx.setAttribute('color', new T.BufferAttribute(cols, 3));
    parts.push(nonIdx);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Distant hazy snow-capped blue Korean mountain ridge (matching the iconic
 * pale-blue snow-dusted peaks behind the cherry blossoms in the reference photo).
 */
function buildDistantMountainRidge(scene) {
  const segs = 128;
  const rows = 14;
  const span = 210;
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
      const x = -span * 0.5 + u * span;
      // Graceful snow-capped distant Korean ridge shifted gently center-right (exact reference photo scale!)
      const peak1 = Math.exp(-Math.pow((x - 14) / 22, 2)) * 18.2;
      const peak2 = Math.exp(-Math.pow((x - 38) / 18, 2)) * 12.0;
      const peak3 = Math.exp(-Math.pow((x + 26) / 28, 2)) * 10.5;
      const ridgeNoise =
        Math.sin(x * 0.095 + 0.4) * 2.1 +
        Math.cos(x * 0.22 - 0.9) * 1.15 +
        Math.sin(x * 0.45 + 1.1) * 0.45;
      const crestH = Math.max(3.8, 4.8 + peak1 + peak2 + peak3 + ridgeNoise);

      const y = -2.0 + v * (crestH + 2.0);
      const z = -98 - (1 - v) * 10 + Math.sin(x * 0.14) * 2.0 * v;
      positions.push(x, y, z);

      // Snow line on higher peaks & ridges
      const snowLine = 0.64 + Math.sin(x * 0.26) * 0.08 + Math.cos(x * 0.58) * 0.05;
      const snowMix = T.MathUtils.smoothstep(v, snowLine, snowLine + 0.22) * T.MathUtils.smoothstep(crestH, 10.5, 18.5);
      const ridgeShade = Math.sin(x * 0.16 + v * 2.0) * 0.5 + 0.5;
      tmp.lerpColors(cBase, ridgeShade > 0.5 ? cSlope : cShadow, T.MathUtils.smoothstep(v, 0.12, 0.72));
      tmp.lerp(cSnow, snowMix * 0.90);
      colors.push(tmp.r, tmp.g, tmp.b);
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

  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    fog: false
  });
  const ridge = new T.Mesh(geo, mat);
  scene.add(ridge);
  return ridge;
}

export function buildTerrainAndFoliage(scene, lib) {
  const rng = createRng(1042);
  const { materials } = lib;
  const dummy = new T.Object3D();

  // 1. Sculpted mossy Korean spring terrain mesh (single draw call)
  const gGeo = new T.PlaneGeometry(86, 86, 132, 132);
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
    const x = pos.getX(i);
    const z = pos.getZ(i) - 2.0;
    pos.setZ(i, z);
    const y = getGroundHeight(x, z);
    pos.setY(i, y);

    const dPond = pondSignedDistance(x, z);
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

  const gravelGeo = mergeGeometries([leftRibbon, rightRibbon, westApproach, eastApproach, northRibbon], false);
  [leftRibbon, rightRibbon, westApproach, eastApproach, northRibbon].forEach((g) => g.dispose());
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
  const postGeo = new T.CylinderGeometry(0.062, 0.078, 0.64, 6);
  const ropeMat = materials.ropeMat || materials.woodMat;
  getRopeFenceRuns().forEach((run) => {
    for (let i = 0; i < run.length; i++) {
      const [px, pz] = run[i];
      const py = getGroundHeight(px, pz);
      const post = new T.Mesh(postGeo, materials.woodDarkMat);
      post.position.set(px, py + 0.28, pz);
      post.rotation.z = (rng() - 0.5) * 0.04;
      post.castShadow = true;
      post.receiveShadow = true;
      ropeGroup.add(post);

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
  // A few natural accent garden rocks along outer lawn clearings
  for (let i = 0; i < 40; i++) {
    const bx = (rng() - 0.5) * 38;
    const bz = -20 + rng() * 36;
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
    const shade = 0.80 + rng() * 0.22;
    boulderInst.setColorAt(i, new T.Color(shade * 0.96, shade * 0.99, shade * 1.02));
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

  // Additional outer garden rounded cushions passing strict canPlace()
  for (let i = 0; i < 85; i++) {
    const sx = (rng() - 0.5) * 40;
    const sz = -22 + rng() * 38;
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
