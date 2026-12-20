import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE, createRng } from './materials.js';
import { getGroundHeight, registerPlacement } from '../../layout.js';

function createTaperedSplineTube(points, tubularSegs, radialSegs, rStart, rEnd, gnarl = 0.03, collarOrigin = null) {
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
    const baseR = T.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const flute = 1 + Math.sin(theta * 5 + t * 4.0) * gnarl * (1 - t * 0.6);
      const r = baseR * flute;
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
 * Crossed cupped alpha-card sakura blossom cluster geometry with sphericalized normals
 * (eliminates flat card seam artifacts and catches soft overcast spring light naturally).
 */
function createBlossomClusterGeometry() {
  const pieces = [];
  const angles = [
    [0, 0, 0, 0, 0, 0],
    [0.24, Math.PI / 3, 0.16, 0.16, 0.08, -0.10],
    [-0.22, -Math.PI / 3, -0.14, -0.16, 0.06, 0.12],
    [0.38, Math.PI * 0.68, -0.18, 0.08, -0.08, 0.16],
    [-0.36, -Math.PI * 0.72, 0.18, -0.10, 0.10, -0.16],
    [Math.PI * 0.42, 0.25, 0.12, 0, 0.22, 0]
  ];
  for (const [rx, ry, rz, tx, ty, tz] of angles) {
    const p = new T.PlaneGeometry(1.42, 1.32, 2, 2);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / 0.71;
      const py = pos.getY(i) / 0.66;
      const r2 = Math.min(1, (px * px + py * py) * 0.65);
      pos.setZ(i, 0.18 * (1 - r2));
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

  // Sphericalized normal pass for airy painterly sakura clouds
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.16, pos.getZ(i));
    if (v.lengthSq() > 1e-5) v.normalize();
    else v.set(0, 1, 0);
    n.fromBufferAttribute(norm, i).lerp(v, 0.84).normalize();
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  return merged;
}

/**
 * Multi-tiered dark evergreen cypress/pine crown cluster geometry (alpha-card crossed planes).
 */
function createEvergreenClusterGeometry() {
  const pieces = [];
  for (let i = 0; i < 4; i++) {
    const p = new T.PlaneGeometry(1.55, 1.45, 2, 2);
    p.rotateY((i / 4) * Math.PI);
    p.rotateX((i % 2 === 0 ? 1 : -1) * 0.18);
    pieces.push(p);
  }
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

/**
 * Leafy blossom clump: a solid core plus outward-tilted petal shingles, all flat-shaded.
 * Vertex colours carry only light/shadow value; each instance supplies its pink tint.
 */
function createBlossomClumpGeometry(rng) {
  const parts = [];
  const lobes = [{ x: 0, y: 0, z: 0, r: 0.62 }];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng() * 0.5;
    lobes.push({ x: Math.cos(a) * 0.42, y: -0.08 + rng() * 0.22, z: Math.sin(a) * 0.42, r: 0.36 + rng() * 0.12 });
  }
  const v = new T.Vector3();
  const c = new T.Vector3();
  const n = new T.Vector3();
  const e1 = new T.Vector3();
  const e2 = new T.Vector3();
  const valueAt = (y, ny, jitter) => {
    const t = T.MathUtils.clamp((y + 0.55) / 1.2 * 0.55 + (ny * 0.5 + 0.5) * 0.45 + jitter, 0, 1);
    return 0.8 + t * 0.32;
  };
  lobes.forEach((L, li) => {
    for (const shell of [false, true]) {
      const g = new T.IcosahedronGeometry(L.r * (shell ? 1 : 0.84), 1).toNonIndexed();
      const pos = g.attributes.position;
      const seed = li * 2.3;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        v.multiplyScalar(1 + Math.sin(v.x * 7 + seed) * Math.cos(v.z * 6 - seed) * 0.08);
        v.y *= 0.82;
        pos.setXYZ(i, v.x + L.x, v.y + L.y, v.z + L.z);
      }
      if (shell) {
        for (let f = 0; f < pos.count; f += 3) {
          v.fromBufferAttribute(pos, f);
          e1.fromBufferAttribute(pos, f + 1).sub(v);
          e2.fromBufferAttribute(pos, f + 2).sub(v);
          n.crossVectors(e1, e2).normalize();
          c.set(0, 0, 0);
          for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, f + k));
          c.multiplyScalar(1 / 3);
          const grow = 1.3 + rng() * 0.25;
          const lift = 0.025 + rng() * 0.04;
          for (let k = 0; k < 3; k++) {
            v.fromBufferAttribute(pos, f + k).sub(c).multiplyScalar(grow).add(c).addScaledVector(n, lift + (k === 0 ? 0.04 : 0));
            pos.setXYZ(f + k, v.x, v.y, v.z);
          }
        }
      }
      g.computeVertexNormals();
      const nrm = g.attributes.normal;
      const cols = new Float32Array(pos.count * 3);
      for (let f = 0; f < pos.count; f += 3) {
        const jitter = shell ? (rng() - 0.5) * 0.2 : -0.2;
        const cy = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
        let val = valueAt(cy, nrm.getY(f), jitter);
        // occasional deeper-pink petal for painted variety
        const deep = shell && rng() < 0.12;
        for (let k = 0; k < 3; k++) {
          cols.set(deep ? [val * 0.92, val * 0.7, val * 0.8] : [val, val, val], (f + k) * 3);
        }
      }
      g.setAttribute('color', new T.BufferAttribute(cols, 3));
      parts.push(g);
    }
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
  const clumpMatrices = [];
  const clumpColors = [];
  const evergreenMatrices = [];
  const evergreenColors = [];
  const colliders = [];

  const dummy = new T.Object3D();
  const cPale = new T.Color('#FCE0E7');
  const cMid = new T.Color('#F1B3C8');
  const cDeep = new T.Color('#C97E9E');
  const cEverDark = new T.Color('#1d4a36');
  const cEverMid = new T.Color('#3a7a46');
  const cEverTip = new T.Color('#74ad55');
  const tmpColor = new T.Color();

  function addSakuraTree(x, z, scale = 1.0, leanX = 0, leanZ = 0, options = {}) {
    const trunkRadius = 0.56 * scale;
    if (!registerPlacement(x, z, trunkRadius + 0.45, 'tree', options)) return false;

    const y = getGroundHeight(x, z) - 0.05;
    const h = (3.45 + rng() * 1.15) * scale;
    const rBase = 0.38 * scale;
    const rTop = 0.16 * scale;

    // 1. Chunky gnarled Albion stylized trunk with bold natural arch toward the pond
    const p0 = new T.Vector3(x, y, z);
    const p1 = new T.Vector3(x + leanX * 0.28 + (rng() - 0.5) * 0.22, y + h * 0.36, z + leanZ * 0.28 + (rng() - 0.5) * 0.22);
    const p2 = new T.Vector3(x + leanX * 0.68 + (rng() - 0.5) * 0.3, y + h * 0.72, z + leanZ * 0.68 + (rng() - 0.5) * 0.3);
    const p3 = new T.Vector3(x + leanX * 1.0, y + h, z + leanZ * 1.0);
    barkGeos.push(createTaperedSplineTube([p0, p1, p2, p3], 10, 8, rBase, rTop, 0.07));

    // Bold flared Albion root buttresses gripping the earth
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + rng() * 0.55;
      const rootPts = [
        new T.Vector3(x + Math.cos(ra) * rBase * 0.32, y + 0.50 * scale, z + Math.sin(ra) * rBase * 0.32),
        new T.Vector3(x + Math.cos(ra) * rBase * 1.48, y + 0.12 * scale, z + Math.sin(ra) * rBase * 1.48),
        new T.Vector3(x + Math.cos(ra) * rBase * 2.25, y - 0.08, z + Math.sin(ra) * rBase * 2.25)
      ];
      barkGeos.push(createTaperedSplineTube(rootPts, 4, 5, rBase * 0.48, rBase * 0.14, 0.03, p0));
    }

    // 2. Primary spreading boughs & secondary twigs
    const branchCount = 4 + Math.floor(rng() * 2);
    const crownTips = [p3.clone()];
    for (let b = 0; b < branchCount; b++) {
      const ang = (b / branchCount) * Math.PI * 2 + rng() * 0.55;
      const bLen = (2.15 + rng() * 1.35) * scale;
      const bRise = (1.15 + rng() * 1.05) * scale;
      const startPt = b % 2 === 0 ? p2.clone().lerp(p3, 0.45) : p3.clone();
      const midPt = startPt.clone().add(
        new T.Vector3(Math.cos(ang) * bLen * 0.52 + leanX * 0.2, bRise * 0.62, Math.sin(ang) * bLen * 0.52 + leanZ * 0.2)
      );
      const endPt = startPt.clone().add(
        new T.Vector3(Math.cos(ang) * bLen + leanX * 0.35, bRise, Math.sin(ang) * bLen + leanZ * 0.35)
      );
      barkGeos.push(createTaperedSplineTube([startPt, midPt, endPt], 6, 6, rTop * 0.92, rTop * 0.24, 0.04, startPt));
      crownTips.push(endPt, midPt.clone().add(new T.Vector3(0, 0.45 * scale, 0)));

      // Sub-twig fork
      const twigAng = ang + (b % 2 === 0 ? 0.55 : -0.55);
      const twigEnd = midPt.clone().add(
        new T.Vector3(Math.cos(twigAng) * bLen * 0.55, bRise * 0.52, Math.sin(twigAng) * bLen * 0.55)
      );
      barkGeos.push(createTaperedSplineTube([midPt, twigEnd], 4, 5, rTop * 0.48, rTop * 0.14, 0.02, midPt));
      crownTips.push(twigEnd);
    }

    // 3. Lush airy sakura blossom-cluster alpha cards crowning each bough tip (first puff centered directly on tip!)
    crownTips.forEach((tip, tIdx) => {
      // Solid leafy clump at the heart of each crown cluster (cards wrap around it for the fluffy edge)
      {
        const csc = (0.78 + rng() * 0.26) * scale;
        dummy.position.set(tip.x, tip.y + 0.22 * scale, tip.z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(csc * 1.25, csc, csc * 1.25);
        dummy.updateMatrix();
        clumpMatrices.push(dummy.matrix.clone());
        const hR = T.MathUtils.clamp((tip.y - (y + h * 0.8)) / (2.8 * scale), 0, 1);
        clumpColors.push(new T.Color().lerpColors(cMid, cPale, 0.15 + hR * 0.6));
      }
      const puffs = tIdx === 0 ? 5 : 4;
      for (let k = 0; k < puffs; k++) {
        const spread = k === 0 ? 0.18 : 1.55;
        const px = tip.x + (rng() - 0.5) * spread * scale;
        const py = tip.y + (k === 0 ? 0.12 : (rng() - 0.28) * 1.0) * scale;
        const pz = tip.z + (rng() - 0.5) * spread * scale;
        const sc = (1.12 + rng() * 0.72) * scale;
        dummy.position.set(px, py, pz);
        dummy.rotation.set((rng() - 0.5) * 0.42, rng() * Math.PI * 2, (rng() - 0.5) * 0.42);
        dummy.scale.set(sc * 1.22, sc * 0.92, sc * 1.22);
        dummy.updateMatrix();
        blossomMatrices.push(dummy.matrix.clone());

        // Sun-lit pale pink crowns transitioning to richer sakura pink, with delicate snow-kissed upper tips
        const hRatio = T.MathUtils.clamp((py - (y + h * 0.8)) / (2.8 * scale), 0, 1);
        if (hRatio > 0.5) tmpColor.lerpColors(cMid, cPale, (hRatio - 0.5) / 0.5);
        else tmpColor.lerpColors(cDeep, cMid, hRatio / 0.5);
        if (hRatio > 0.74 && rng() < 0.34) {
          tmpColor.lerp(new T.Color('#f7f9fc'), 0.48); // subtle snow-dusted cherry branch tips
        }
        blossomColors.push(tmpColor.clone());
      }
    });

    colliders.push({ x, z, r: rBase * 1.35 });
    return true;
  }

  function addEvergreenTree(x, z, scale = 1.0, options = {}) {
    const rad = 0.72 * scale;
    if (!registerPlacement(x, z, rad + 0.35, 'evergreen', options)) return false;

    const y = getGroundHeight(x, z) - 0.06;
    const h = (6.8 + rng() * 2.1) * scale;
    const rBase = 0.30 * scale;
    const trunkPts = [
      new T.Vector3(x, y, z),
      new T.Vector3(x + (rng() - 0.5) * 0.12, y + h * 0.48, z + (rng() - 0.5) * 0.12),
      new T.Vector3(x + (rng() - 0.5) * 0.14, y + h * 0.90, z + (rng() - 0.5) * 0.14)
    ];
    barkGeos.push(createTaperedSplineTube(trunkPts, 6, 6, rBase, rBase * 0.16, 0.04));

    // Cohesive, overlapping Albion stylized conifer bough skirts (zero disconnected floating top dots!)
    const tiers = 8;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const ty = y + h * (0.18 + frac * 0.72);
      const taper = Math.pow(1 - frac, 0.95);
      const tierRad = (1.68 * taper + 0.14) * scale;
      const cards = Math.max(3, Math.round(5 * taper + 2));
      for (let c = 0; c < cards; c++) {
        const a = (c / cards) * Math.PI * 2 + t * 1.15 + rng() * 0.32;
        const rOff = tierRad * (0.20 + rng() * 0.32);
        dummy.position.set(x + Math.cos(a) * rOff, ty + (rng() - 0.5) * 0.20, z + Math.sin(a) * rOff);
        dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
        const sc = (0.62 + taper * 1.18) * scale;
        dummy.scale.set(sc * 1.24, sc * 0.94, sc * 1.24);
        dummy.updateMatrix();
        evergreenMatrices.push(dummy.matrix.clone());

        if (frac < 0.55) tmpColor.lerpColors(cEverDark, cEverMid, frac / 0.55);
        else tmpColor.lerpColors(cEverMid, cEverTip, (frac - 0.55) / 0.45);
        if (frac > 0.65 && rng() < 0.25) {
          tmpColor.lerp(new T.Color('#dce8f0'), 0.14); // subtle winter frost on upper pine boughs
        }
        evergreenColors.push(tmpColor.clone());
      }
    }

    // Solid cohesive apex crown tuft seated directly atop the upper boughs
    for (let k = 0; k < 2; k++) {
      const ay = y + h * (0.91 + k * 0.065);
      const sc = (0.86 - k * 0.26) * scale;
      dummy.position.set(x, ay, z);
      dummy.rotation.set(0, k * 1.2 + rng(), 0);
      dummy.scale.set(sc * 0.96, sc * 1.12, sc * 0.96);
      dummy.updateMatrix();
      evergreenMatrices.push(dummy.matrix.clone());
      tmpColor.copy(cEverTip).lerp(new T.Color('#dce8f0'), k === 1 ? 0.26 : 0.14);
      evergreenColors.push(tmpColor.clone());
    }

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
    // Moon Island cherry blossom & Expanded North-West Blossom Promenade + 10x Swan Lake Archipelago trees!
    [41.6, -6.25, 0.88, 0.2, 0.1, { ignoreKeepOutKinds: ['island'], allowBankEdge: true, minPondMargin: 0.25 }],
    [28.5, 16.0, 1.18, -0.3, -0.5, { allowBankEdge: true, minPondMargin: 0.55 }],
    // Dedicated hero cherry blossom trees arching directly over The Red Panda Corner (-32.8, -33.8)!
    [-36.5, -37.5, 1.38, 2.4, 2.2, { allowBankEdge: true, minPondMargin: 0.5 }],
    [-29.8, -38.0, 1.24, -1.6, 1.9, { allowBankEdge: true, minPondMargin: 0.5 }],
    // Framing sakura trees along the expanded North-West Blossom Promenade
    [-25.2, -31.8, 1.24, 0.5, 0.4],
    [-19.8, -42.5, 1.28, 0.3, 0.8],
    [-7.4, -43.0, 1.26, -0.2, 0.7],
    [5.8, -42.6, 1.30, -0.4, 0.7],
    [16.8, -38.4, 1.24, -0.6, 0.5],
    [-38.8, -27.2, 1.22, 0.8, 0.2],
    [-39.2, -16.2, 1.18, 0.7, -0.2],
    // Swan Lake Archipelago Islands — Blossom Islet, Wishing Rock, Waterfall Bluff shoulders & distant shoreline!
    [66.2, -8.8, 1.28, 0.8, -0.6, { allowBankEdge: true, minPondMargin: 0.35 }],
    [71.0, -13.2, 1.16, -0.7, 0.5, { allowBankEdge: true, minPondMargin: 0.35 }],
    [68.4, -5.8, 1.02, 0.2, 0.9, { allowBankEdge: true, minPondMargin: 0.35 }],
    [56.8, -51.4, 1.15, 0.6, 0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [131.5, -55.8, 1.15, -0.6, 0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [124.2, -58.2, 1.08, 0.4, 0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [25.2, -36.5, 1.18, 0.5, 0.3, { allowBankEdge: true, minPondMargin: 0.55 }],
    [94.0, 19.2, 1.24, -0.4, -0.6, { allowBankEdge: true, minPondMargin: 0.55 }],
    [138.0, -18.0, 1.26, -0.7, 0.2, { allowBankEdge: true, minPondMargin: 0.55 }],
    [102.0, -76.0, 1.22, -0.3, 0.7, { allowBankEdge: true, minPondMargin: 0.55 }]
  ];
  heroSakuras.forEach(([x, z, sc, lx, lz, options]) => addSakuraTree(x, z, sc, lx, lz, options));

  // Dark evergreen cypress & Korean pines tucked behind the tea house and outer sides (leaving mountain vista open!)
  const heroEvergreens = [
    [-11.8, -10.4, 1.12],
    [-9.8, -12.8, 1.18],
    [-16.4, -17.8, 1.22],
    [-19.8, 6.2, 1.24],
    [-20.2, -4.4, 1.20],
    [41.45, -0.45, 0.90, { ignoreKeepOutKinds: ['island'], allowBankEdge: true, minPondMargin: 0.25 }],
    [23.2, 15.2, 1.18, { allowBankEdge: true, minPondMargin: 0.55 }],
    // Expanded North-West Garden & 10x Swan Lake Archipelago evergreens (safely on dry land!)
    [-41.5, -34.5, 1.28],
    [-28.2, -43.8, 1.26],
    [-14.5, -45.2, 1.24],
    [12.5, -43.5, 1.24],
    [23.8, -31.0, 1.22],
    [60.2, -53.8, 1.06, { allowBankEdge: true, minPondMargin: 0.35 }],
    [132.0, -51.8, 1.18, { allowBankEdge: true, minPondMargin: 0.35 }],
    [127.8, -58.4, 1.16, { allowBankEdge: true, minPondMargin: 0.35 }],
    [10.8, -10.2, 1.04],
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

  // 1 InstancedMesh for ALL solid sakura canopy clumps
  if (materials.blossomClumpMat && clumpMatrices.length) {
    const clumpInst = new T.InstancedMesh(createBlossomClumpGeometry(rng), materials.blossomClumpMat, clumpMatrices.length);
    clumpInst.castShadow = true;
    clumpInst.receiveShadow = true;
    clumpMatrices.forEach((m, i) => {
      clumpInst.setMatrixAt(i, m);
      clumpInst.setColorAt(i, clumpColors[i]);
    });
    scene.add(clumpInst);
  }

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
