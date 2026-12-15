import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE, createRng } from './materials.js';
import { getGroundHeight, waterSignedDistance, registerPlacement } from '../../layout.js';

function createTaperedSplineTube(
  points,
  tubularSegs,
  radialSegs,
  rStart,
  rEnd,
  gnarl = 0.03,
  collarOrigin = null,
  rootFlare = 0
) {
  const curve = new T.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const v = new T.Vector3();
  const n = new T.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = T.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.84));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const flute = 1 + Math.sin(theta * 5 + t * 4.0) * gnarl * (1 - t * 0.6);
      // Continuous organic root flare integrated directly into the trunk mesh (zero root seam intersections!)
      let flare = 1.0;
      if (rootFlare > 0 && t < 0.28) {
        const uFlare = 1 - t / 0.28;
        const lobe = 0.64 + 0.44 * Math.sin(theta * 5.0 + 0.65) + 0.16 * Math.cos(theta * 3.0 - 0.9);
        flare = 1.0 + Math.pow(uFlare, 2.05) * rootFlare * Math.max(0.28, lobe);
      }
      const r = baseR * flute * flare;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      n.set(0, 0, 0).addScaledVector(N, cos).addScaledVector(B, sin).normalize();
      v.copy(p).addScaledVector(n, r);

      positions.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(u * 2, t * 3);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld longitudinal UV seam normals so cylindrical bark has zero crease lines
  const normAttr = geo.attributes.normal;
  const posAttr = geo.attributes.position;
  const n0 = new T.Vector3();
  const n1 = new T.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const idxA = i * stride;
    const idxB = i * stride + radialSegs;
    n0.fromBufferAttribute(normAttr, idxA);
    n1.fromBufferAttribute(normAttr, idxB);
    n0.add(n1).normalize();
    normAttr.setXYZ(idxA, n0.x, n0.y, n0.z);
    normAttr.setXYZ(idxB, n0.x, n0.y, n0.z);
  }

  // Softly blend branch collar rings into parent trunk shading
  if (collarOrigin) {
    const blendRings = Math.min(3, tubularSegs);
    const outVec = new T.Vector3();
    for (let i = 0; i < blendRings; i++) {
      const weight = (1 - i / blendRings) * 0.65;
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * stride + j;
        v.fromBufferAttribute(posAttr, idx);
        outVec.copy(v).sub(collarOrigin);
        if (outVec.lengthSq() > 1e-5) outVec.normalize();
        else continue;
        n0.fromBufferAttribute(normAttr, idx).lerp(outVec, weight).normalize();
        normAttr.setXYZ(idx, n0.x, n0.y, n0.z);
      }
    }
  }

  return geo;
}

/**
 * Broad, flat-bottomed, softly domed Genshin Inazuma Sakura horizontal blossom pad
 * (wider than it is tall, 8 cupped crossed alpha-cards with sphericalized upward-biased normals).
 */
function createBlossomClusterGeometry() {
  const pieces = [];
  const angles = [
    // Broad horizontal umbrella crown layers
    [0.14, 0, 0.08, 0, 0.10, 0, 1.85, 1.05],
    [-0.16, Math.PI / 3, -0.10, 0.22, 0.04, -0.14, 1.75, 1.02],
    [0.18, -Math.PI / 3, 0.12, -0.22, 0.05, 0.16, 1.75, 1.02],
    [0.24, Math.PI * 0.66, -0.12, 0.12, -0.06, 0.22, 1.68, 0.96],
    [-0.22, -Math.PI * 0.68, 0.12, -0.14, -0.04, -0.20, 1.68, 0.96],
    // Softly arched top cap planes catching overhead sunlight
    [Math.PI * 0.44, 0.2, 0.08, 0, 0.26, 0, 1.65, 1.48],
    [Math.PI * 0.38, 1.8, -0.10, 0.18, 0.20, -0.12, 1.50, 1.32],
    // Gentle lower blossom fringe
    [0.32, 0.85, -0.14, -0.10, -0.14, 0.10, 1.58, 0.90]
  ];
  for (const [rx, ry, rz, tx, ty, tz, pw, ph] of angles) {
    const p = new T.PlaneGeometry(pw, ph, 2, 2);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / (pw * 0.5);
      const py = pos.getY(i) / (ph * 0.5);
      const r2 = Math.min(1, (px * px + py * py) * 0.65);
      pos.setZ(i, 0.20 * (1 - r2));
    }
    p.computeVertexNormals();
    p.rotateX(rx);
    p.rotateY(ry);
    p.rotateZ(rz);
    p.translate(tx, ty, tz);
    pieces.push(p);
  }

  const merged = mergeGeometries(pieces, false);
  pieces.forEach((p) => p.dispose());

  // Sphericalized normal transfer biased slightly upward for luminous Genshin anime cloud shading
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.34, pos.getZ(i));
    if (v.lengthSq() > 1e-5) v.normalize();
    else v.set(0, 1, 0);
    n.fromBufferAttribute(norm, i).lerp(v, 0.88).normalize();
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  return merged;
}

/**
 * Tiered horizontal Genshin / Korean Pine needle fan pad (wide airy bough umbrella with sphericalized normals).
 */
function createEvergreenClusterGeometry() {
  const pieces = [];
  const planes = [
    [Math.PI * 0.38, 0.0, 0.0, 0, 0.08, 0, 1.95, 1.65],
    [Math.PI * 0.32, Math.PI * 0.5, 0.08, 0, 0.04, 0, 1.85, 1.55],
    [0.26, 0.2, 0.12, 0.14, -0.06, -0.10, 1.75, 1.05],
    [-0.24, Math.PI * 0.62, -0.10, -0.14, -0.05, 0.12, 1.75, 1.05],
    [0.22, -Math.PI * 0.58, 0.08, 0.08, -0.08, 0.14, 1.68, 1.02]
  ];
  for (const [rx, ry, rz, tx, ty, tz, pw, ph] of planes) {
    const p = new T.PlaneGeometry(pw, ph, 2, 2);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / (pw * 0.5);
      const py = pos.getY(i) / (ph * 0.5);
      const r2 = Math.min(1, (px * px + py * py) * 0.6);
      pos.setZ(i, 0.16 * (1 - r2));
    }
    p.computeVertexNormals();
    p.rotateX(rx);
    p.rotateY(ry);
    p.rotateZ(rz);
    p.translate(tx, ty, tz);
    pieces.push(p);
  }
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((p) => p.dispose());
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.36, pos.getZ(i));
    if (v.lengthSq() > 1e-5) v.normalize();
    else v.set(0, 1, 0);
    n.fromBufferAttribute(norm, i).lerp(v, 0.85).normalize();
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  return merged;
}

/**
 * Painterly Genshin/Ghibli sakura canopy puff: smooth multi-lobe cloud volume
 * with sphericalized outward normals so crowns shade like soft anime clouds (zero faceted triangles).
 */
function createBlossomClumpGeometry(rng) {
  const parts = [];
  const lobes = [{ x: 0, y: 0.06, z: 0, r: 0.64 }];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.45;
    lobes.push({
      x: Math.cos(a) * 0.44,
      y: -0.06 + rng() * 0.24,
      z: Math.sin(a) * 0.44,
      r: 0.38 + rng() * 0.13
    });
  }
  const v = new T.Vector3();
  const n = new T.Vector3();
  const center = new T.Vector3(0, -0.18, 0);

  lobes.forEach((L, li) => {
    const g = new T.IcosahedronGeometry(L.r, 2).toNonIndexed();
    const pos = g.attributes.position;
    const norm = new Float32Array(pos.count * 3);
    const cols = new Float32Array(pos.count * 3);
    const seed = li * 2.3;

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const puff = 1 + Math.sin(v.x * 5.2 + seed) * Math.cos(v.z * 4.8 - seed) * 0.07;
      v.multiplyScalar(puff);
      v.y *= 0.80;
      const wx = v.x + L.x;
      const wy = v.y + L.y;
      const wz = v.z + L.z;
      pos.setXYZ(i, wx, wy, wz);

      // Sphericalized outward normal transfer (Genshin / Ghibli painterly foliage shading)
      n.set(wx - center.x, (wy - center.y) + 0.28, wz - center.z);
      if (n.lengthSq() > 1e-5) n.normalize();
      else n.set(0, 1, 0);
      norm[i * 3] = n.x;
      norm[i * 3 + 1] = n.y;
      norm[i * 3 + 2] = n.z;

      const t = T.MathUtils.clamp((wy + 0.55) / 1.25 * 0.58 + (n.y * 0.5 + 0.5) * 0.42, 0, 1);
      const val = 0.80 + t * 0.30;
      // Subtle warm blush variation on underside vs bright sunlit upper puff
      cols[i * 3] = val * (0.98 + t * 0.04);
      cols[i * 3 + 1] = val * (0.92 + t * 0.08);
      cols[i * 3 + 2] = val * (0.95 + t * 0.05);
    }

    g.setAttribute('normal', new T.BufferAttribute(norm, 3));
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    parts.push(g);
  });

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

export function buildSakuraTrees(scene, lib) {
  const rng = createRng(708);
  const { materials } = lib;

  const barkGeos = [];
  const blossomMatrices = [];
  const blossomColors = [];
  const evergreenMatrices = [];
  const evergreenColors = [];
  const colliders = [];
  const placedTreeCenters = [];

  const dummy = new T.Object3D();
  // Vibrant Genshin Inazuma Sakura palette (luminous sunlit top -> vibrant rose mid -> rich magenta-violet underside)
  const cPale = new T.Color('#FFF2F7');
  const cMid = new T.Color('#F5A2C6');
  const cDeep = new T.Color('#C45C8E');
  // Rich sunlit Korean / Genshin Pine palette (deep jade-spruce underside -> emerald -> sunlit sage top)
  const cEverDark = new T.Color('#27624c');
  const cEverMid = new T.Color('#47945c');
  const cEverTip = new T.Color('#86c870');
  const tmpColor = new T.Color();

  /**
   * Strict tree placement ruleset:
   * - Never plant a tree in or touching any pond/lake (minWaterDist >= 1.45m)
   * - Never allow two trees to clip into each other (trunk-to-trunk >= 3.2m)
   */
  function passesTreeRules(x, z, minWaterDist = 1.65, minTreeSpacing = 3.2) {
    if (waterSignedDistance(x, z) < minWaterDist) return false;
    for (let i = 0; i < placedTreeCenters.length; i++) {
      const t = placedTreeCenters[i];
      if (Math.hypot(x - t.x, z - t.z) < minTreeSpacing) return false;
    }
    return true;
  }

  function addSakuraTree(x, z, scale = 1.0, leanX = 0, leanZ = 0, options = {}) {
    const minWater = options.minWaterDist ?? 1.65;
    const minSpacing = options.minTreeSpacing ?? 3.2;
    if (!passesTreeRules(x, z, minWater, minSpacing)) return false;

    const trunkRadius = 0.56 * scale;
    if (!registerPlacement(x, z, trunkRadius + 0.45, 'tree', options)) return false;
    placedTreeCenters.push({ x, z });

    const y = getGroundHeight(x, z) - 0.06;
    const h = (3.55 + rng() * 1.05) * scale;
    const rBase = 0.40 * scale;
    const rFork = 0.21 * scale;

    // 1. Sculptural calligraphic S-curved Inazuma Sakura trunk with continuous organic root flare
    const p0 = new T.Vector3(x, y - 0.16, z);
    const p1 = new T.Vector3(x + leanX * 0.22 + (rng() - 0.5) * 0.35, y + h * 0.32, z + leanZ * 0.22 + (rng() - 0.5) * 0.35);
    const p2 = new T.Vector3(x + leanX * 0.58 + (rng() - 0.5) * 0.38, y + h * 0.64, z + leanZ * 0.58 + (rng() - 0.5) * 0.38);
    const p3 = new T.Vector3(x + leanX * 0.92, y + h * 0.96, z + leanZ * 0.92);
    barkGeos.push(createTaperedSplineTube([p0, p1, p2, p3], 14, 12, rBase, rFork, 0.055, null, 0.82));

    // 2. Sweeping horizontal primary boughs & arching secondary forks (visible underneath tiered blossom clouds!)
    const branchCount = 4 + Math.floor(rng() * 2);
    const canopyPads = [];
    // High sunlit central crown tier
    canopyPads.push({ pos: p3.clone().add(new T.Vector3(0, 0.55 * scale, 0)), sc: 1.38 * scale, tier: 1.0 });

    for (let b = 0; b < branchCount; b++) {
      const ang = (b / branchCount) * Math.PI * 2 + rng() * 0.48;
      const bLen = (2.55 + rng() * 1.25) * scale;
      const bRise = (0.85 + rng() * 0.95) * scale;
      const startFrac = b % 2 === 0 ? 0.25 : 0.78;
      const startPt = p2.clone().lerp(p3, startFrac);
      // Graceful calligraphic arch: dips slightly outward then sweeps up at the tip
      const midPt = startPt.clone().add(
        new T.Vector3(
          Math.cos(ang) * bLen * 0.54 + leanX * 0.18,
          bRise * 0.46,
          Math.sin(ang) * bLen * 0.54 + leanZ * 0.18
        )
      );
      const endPt = startPt.clone().add(
        new T.Vector3(
          Math.cos(ang) * bLen + leanX * 0.32,
          bRise,
          Math.sin(ang) * bLen + leanZ * 0.32
        )
      );
      barkGeos.push(createTaperedSplineTube([startPt, midPt, endPt], 8, 8, rFork * 0.82, rFork * 0.22, 0.035, startPt));

      const tierH = T.MathUtils.clamp((endPt.y - (y + h * 0.65)) / (2.4 * scale), 0, 1);
      canopyPads.push({ pos: endPt.clone().add(new T.Vector3(0, 0.22 * scale, 0)), sc: (1.18 + rng() * 0.28) * scale, tier: tierH });
      canopyPads.push({ pos: midPt.clone().add(new T.Vector3(0, 0.48 * scale, 0)), sc: (1.02 + rng() * 0.24) * scale, tier: Math.min(1, tierH + 0.18) });

      // Secondary spreading fork twig
      const twigAng = ang + (b % 2 === 0 ? 0.62 : -0.62);
      const twigEnd = midPt.clone().add(
        new T.Vector3(Math.cos(twigAng) * bLen * 0.58, bRise * 0.48, Math.sin(twigAng) * bLen * 0.58)
      );
      barkGeos.push(createTaperedSplineTube([midPt, twigEnd], 5, 6, rFork * 0.42, rFork * 0.12, 0.02, midPt));
      canopyPads.push({ pos: twigEnd.clone().add(new T.Vector3(0, 0.20 * scale, 0)), sc: (0.96 + rng() * 0.26) * scale, tier: Math.min(1, tierH + 0.10) });

      // Delicate weeping sakura blossom tendril draping gently below outer bough tip (iconic Inazuma look)
      if (b % 2 === 0) {
        dummy.position.set(endPt.x, endPt.y - 0.52 * scale, endPt.z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(0.42 * scale, 0.92 * scale, 0.42 * scale);
        dummy.updateMatrix();
        blossomMatrices.push(dummy.matrix.clone());
        blossomColors.push(cMid.clone().lerp(cDeep, 0.28));
      }
    }

    // 3. Tiered horizontal Inazuma Sakura umbrella clouds (broad & airy, revealing branches underneath!)
    canopyPads.forEach((pad) => {
      const layers = 2;
      for (let k = 0; k < layers; k++) {
        const px = pad.pos.x + (k === 0 ? 0 : (rng() - 0.5) * 0.95 * scale);
        const py = pad.pos.y + (k === 0 ? 0 : 0.26 * scale);
        const pz = pad.pos.z + (k === 0 ? 0 : (rng() - 0.5) * 0.95 * scale);
        const sc = pad.sc * (k === 0 ? 1.0 : 0.82);
        dummy.position.set(px, py, pz);
        dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
        // Wider horizontal umbrella proportion (1.32 wide × 0.72 tall) like real Inazuma sakura!
        dummy.scale.set(sc * 1.32, sc * 0.72, sc * 1.32);
        dummy.updateMatrix();
        blossomMatrices.push(dummy.matrix.clone());

        const hRatio = T.MathUtils.clamp(pad.tier + k * 0.18, 0, 1);
        if (hRatio > 0.52) tmpColor.lerpColors(cMid, cPale, (hRatio - 0.52) / 0.48);
        else tmpColor.lerpColors(cDeep, cMid, hRatio / 0.52);
        blossomColors.push(tmpColor.clone());
      }
    });

    colliders.push({ x, z, r: rBase * 1.35 });
    return true;
  }

  function addEvergreenTree(x, z, scale = 1.0, options = {}) {
    const minWater = options.minWaterDist ?? 1.65;
    const minSpacing = options.minTreeSpacing ?? 3.2;
    if (!passesTreeRules(x, z, minWater, minSpacing)) return false;

    const rad = 0.72 * scale;
    if (!registerPlacement(x, z, rad + 0.35, 'evergreen', options)) return false;
    placedTreeCenters.push({ x, z });

    const y = getGroundHeight(x, z) - 0.06;
    const h = (6.6 + rng() * 1.8) * scale;
    const rBase = 0.30 * scale;
    const trunkPts = [
      new T.Vector3(x, y - 0.14, z),
      new T.Vector3(x + (rng() - 0.5) * 0.24, y + h * 0.46, z + (rng() - 0.5) * 0.24),
      new T.Vector3(x + (rng() - 0.5) * 0.20, y + h * 0.90, z + (rng() - 0.5) * 0.20)
    ];
    barkGeos.push(createTaperedSplineTube(trunkPts, 10, 9, rBase, rBase * 0.16, 0.035, null, 0.48));

    // 6 distinct tiered horizontal Genshin/Korean Pine umbrella pads (revealing warm trunk between tiers!)
    const tiers = 6;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const ty = y + h * (0.28 + frac * 0.64);
      const taper = Math.pow(1 - frac, 0.85);
      const tierRad = (1.55 * taper + 0.22) * scale;
      const pads = Math.max(2, Math.round(3 * taper + 2));
      for (let c = 0; c < pads; c++) {
        const a = (c / pads) * Math.PI * 2 + t * 1.25 + rng() * 0.3;
        const rOff = tierRad * (0.28 + rng() * 0.34);
        dummy.position.set(x + Math.cos(a) * rOff, ty + (rng() - 0.5) * 0.16, z + Math.sin(a) * rOff);
        dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
        const sc = (0.68 + taper * 0.92) * scale;
        dummy.scale.set(sc * 1.28, sc * 0.68, sc * 1.28);
        dummy.updateMatrix();
        evergreenMatrices.push(dummy.matrix.clone());

        if (frac < 0.52) tmpColor.lerpColors(cEverDark, cEverMid, frac / 0.52);
        else tmpColor.lerpColors(cEverMid, cEverTip, (frac - 0.52) / 0.48);
        evergreenColors.push(tmpColor.clone());
      }
    }

    // Cohesive sunlit apex pine crown
    dummy.position.set(x, y + h * 0.95, z);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.set(0.76 * scale, 0.65 * scale, 0.76 * scale);
    dummy.updateMatrix();
    evergreenMatrices.push(dummy.matrix.clone());
    evergreenColors.push(cEverTip.clone());

    colliders.push({ x, z, r: rBase * 1.4 });
    return true;
  }

  // ============================================================================
  // CURATED HERO TREES MATCHING REFERENCE PHOTO FRAMING (ALL PASS canPlace!)
  // ============================================================================
  // Left foreground & mid-left sakura canopies framing the tea house + lush center-back blossom bank
  const heroSakuras = [
    [-15.2, 10.6, 1.24, 1.6, -0.4],
    [-16.2, 3.2, 1.32, 1.8, -0.3],
    [-16.6, -2.0, 1.22, 1.5, -0.2],
    // Center-back continuous billowy cherry blossom ridge framing the distant mountain
    [-7.2, -13.4, 1.22, 0.5, 0.7],
    [-3.4, -14.2, 1.28, 0.2, 0.8],
    [0.4, -14.8, 1.24, 0.0, 0.7],
    [4.2, -14.4, 1.26, -0.3, 0.8],
    [-12.4, -17.6, 1.22, 0.6, 0.5],
    [-5.2, -20.5, 1.28, 0.3, 0.4],
    [5.2, -20.4, 1.26, -0.4, 0.4],
    [12.8, -16.8, 1.22, -0.6, 0.5],
    // Right foreground & mid-right sakura canopies arching over the right bank & jeongja
    [12.6, 9.2, 1.36, -1.9, -0.4],
    [14.6, 0.4, 1.30, -1.8, -0.3],
    [15.8, -8.8, 1.24, -1.3, 0.2],
    [11.2, 14.0, 1.22, -1.6, -0.5],
    // Outer soft enclosure trees
    [-18.8, -10.8, 1.18, 0.8, 0.2],
    [17.6, 1.6, 1.20, -0.8, 0.1],
    [-14.6, 16.4, 1.16, 1.1, -0.6],
    // Moon Island single graceful bonsai sakura safely inland + Moonlight Swan Lake outer shore blossoms
    [41.1, -5.2, 0.72, -0.7, 0.5, { ignoreKeepOutKinds: ['island'], allowBankEdge: true, minPondMargin: 1.1, minWaterDist: 1.3 }],
    [28.5, 16.5, 1.18, -0.3, -0.5, { allowBankEdge: true, minPondMargin: 1.4 }],
    [41.0, 17.2, 1.20, -0.3, -0.5, { allowBankEdge: true, minPondMargin: 1.4 }],
    [52.0, 12.6, 1.22, -0.6, -0.4, { allowBankEdge: true, minPondMargin: 1.4 }],
    [55.4, -5.5, 1.24, -0.7, 0.2, { allowBankEdge: true, minPondMargin: 1.4 }],
    [45.5, -21.5, 1.18, -0.4, 0.6, { allowBankEdge: true, minPondMargin: 1.4 }],
    [28.4, -20.8, 1.14, 0.2, 0.5, { allowBankEdge: true, minPondMargin: 1.4 }]
  ];
  heroSakuras.forEach(([x, z, sc, lx, lz, options]) => addSakuraTree(x, z, sc, lx, lz, options));

  // Korean pines framing the outer garden & distant lake shores (NEVER inside Moon Island or water!)
  const heroEvergreens = [
    [-11.8, -10.4, 1.12],
    [-9.8, -13.6, 1.18],
    [-16.4, -17.8, 1.22],
    [-19.8, 6.2, 1.24],
    [-20.2, -4.4, 1.20],
    [55.2, 4.2, 1.26, { allowBankEdge: true, minPondMargin: 1.6 }],
    [52.4, -16.8, 1.22, { allowBankEdge: true, minPondMargin: 1.6 }],
    [36.5, -22.6, 1.22, { allowBankEdge: true, minPondMargin: 1.6 }],
    [23.2, 15.8, 1.18, { allowBankEdge: true, minPondMargin: 1.6 }],
    [10.8, -10.4, 1.04],
    [15.2, -16.8, 1.22],
    [19.8, -9.2, 1.24],
    [19.6, 5.2, 1.18],
    [-11.4, -23.5, 1.26],
    [11.4, -23.5, 1.26]
  ];
  heroEvergreens.forEach(([x, z, sc, options]) => addEvergreenTree(x, z, sc, options));

  // Additional perimeter sakura & evergreens strictly validated via canPlace()
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    const rad = 21.0 + rng() * 4.5;
    const x = Math.cos(ang) * rad;
    const z = -3.0 + Math.sin(ang) * rad * 1.05;
    // Keep center-north corridor directly below the snow-capped mountain framed by pink sakura rather than dark spires
    if (z < -18 && Math.abs(x) < 7.5) {
      addSakuraTree(x, z, 1.05 + rng() * 0.25, 0, 0.5);
    } else if (i % 3 === 0) {
      addEvergreenTree(x, z, 1.02 + rng() * 0.28);
    } else {
      addSakuraTree(x, z, 0.98 + rng() * 0.28, -Math.cos(ang) * 0.6, -Math.sin(ang) * 0.6);
    }
  }

  // Merge ALL trunks & branches into 1 single draw call
  if (barkGeos.length) {
    const mergedBark = mergeGeometries(barkGeos, false);
    barkGeos.forEach((g) => g.dispose());
    const barkMesh = new T.Mesh(mergedBark, materials.barkMat);
    barkMesh.castShadow = true;
    barkMesh.receiveShadow = true;
    scene.add(barkMesh);
  }

  // 1 InstancedMesh for ALL cherry blossom alpha-card canopies
  const blossomGeo = createBlossomClusterGeometry();
  const blossomInst = new T.InstancedMesh(
    blossomGeo,
    materials.sakuraCardMat || materials.blossomMat,
    Math.max(1, blossomMatrices.length)
  );
  blossomInst.castShadow = true;
  blossomInst.receiveShadow = true;
  blossomMatrices.forEach((m, i) => {
    blossomInst.setMatrixAt(i, m);
    blossomInst.setColorAt(i, blossomColors[i]);
  });
  blossomInst.count = blossomMatrices.length;
  scene.add(blossomInst);

  // 1 InstancedMesh for ALL dark evergreen cypress/pine crowns
  const everGeo = createEvergreenClusterGeometry();
  const everInst = new T.InstancedMesh(
    everGeo,
    materials.evergreenMat || materials.foliage3DMat,
    Math.max(1, evergreenMatrices.length)
  );
  everInst.castShadow = true;
  everInst.receiveShadow = true;
  evergreenMatrices.forEach((m, i) => {
    everInst.setMatrixAt(i, m);
    everInst.setColorAt(i, evergreenColors[i]);
  });
  everInst.count = evergreenMatrices.length;
  scene.add(everInst);

  return { colliders, blossomInst, everInst };
}
