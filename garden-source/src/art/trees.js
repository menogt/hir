import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE, createRng } from './materials.js';
import { getTerrainHeight, pathX, pondDistance } from './terrain.js';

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

  // Softly blend branch collar rings into the parent trunk's outward shading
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

function createBlossomClusterGeometry() {
  // Multi-card curved dome cluster + 3D 5-petal blossom florets with sphericalized normals
  const pieces = [];
  const angles = [
    [0, 0, 0, 0, 0, 0],
    [0.26, Math.PI / 3, 0.18, 0.18, 0.08, -0.12],
    [-0.24, -Math.PI / 3, -0.16, -0.18, 0.06, 0.14],
    [0.42, Math.PI * 0.68, -0.22, 0.08, -0.1, 0.2],
    [-0.38, -Math.PI * 0.72, 0.2, -0.12, 0.12, -0.18],
    [Math.PI * 0.42, 0.25, 0.15, 0, 0.24, 0]
  ];
  for (const [rx, ry, rz, tx, ty, tz] of angles) {
    const p = new T.PlaneGeometry(1.38, 1.28, 3, 3);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / 0.69;
      const py = pos.getY(i) / 0.64;
      const r2 = Math.min(1, (px * px + py * py) * 0.65);
      // Natural dome cupping across each blossom cluster layer
      pos.setZ(i, 0.2 * (1 - r2));
    }
    p.computeVertexNormals();
    p.rotateX(rx);
    p.rotateY(ry);
    p.rotateZ(rz);
    p.translate(tx, ty, tz);
    pieces.push(p);
  }

  // Sculpted 3D sakura rosette accents peeking from outer cluster surfaces
  const lookVec = new T.Vector3();
  for (let r = 0; r < 6; r++) {
    const theta = (r / 6) * Math.PI * 2 + 0.4;
    const phi = 0.45 + (r % 2) * 0.42;
    const dist = 0.56;
    const rosette = new T.CircleGeometry(0.16, 5);
    const rPos = rosette.attributes.position;
    for (let i = 1; i < rPos.count; i++) {
      // Cup outer petal ring forward
      rPos.setZ(i, 0.045);
    }
    rosette.computeVertexNormals();
    lookVec.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
    rosette.lookAt(lookVec);
    rosette.translate(
      Math.sin(phi) * Math.cos(theta) * dist,
      Math.cos(phi) * dist * 0.65,
      Math.sin(phi) * Math.sin(theta) * dist
    );
    pieces.push(rosette);
  }

  const merged = mergeGeometries(pieces, false);
  pieces.forEach((p) => p.dispose());

  // Sphericalized vertex normal pass eliminates flat card intersection seams
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.15, pos.getZ(i));
    if (v.lengthSq() > 1e-5) v.normalize();
    else v.set(0, 1, 0);
    n.fromBufferAttribute(norm, i).lerp(v, 0.82).normalize();
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  return merged;
}

export function buildSakuraTrees(scene, lib) {
  const rng = createRng(512);
  const { materials } = lib;
  const colliders = [];
  const trunkGeos = [];
  const blossomInstances = [];

  function addTree(x, z, scale = 1, leanX = 0, leanZ = 0, hero = false) {
    const baseY = getTerrainHeight(x, z);
    colliders.push({ x, z, r: 0.62 * scale });

    const rBase = (hero ? 0.5 : 0.36) * scale;
    const hTrunk = (hero ? 3.85 : 3.45) * scale;
    const p0 = new T.Vector3(x, baseY - 0.18, z);
    const p1 = new T.Vector3(x + leanX * 0.25, baseY + hTrunk * 0.36, z + leanZ * 0.25);
    const p2 = new T.Vector3(
      x + leanX * 0.72 + (rng() - 0.5) * 0.35 * scale,
      baseY + hTrunk * 0.74,
      z + leanZ * 0.72 + (rng() - 0.5) * 0.3 * scale
    );
    const p3 = new T.Vector3(x + leanX, baseY + hTrunk, z + leanZ);
    const p4 = new T.Vector3(
      x + leanX * 1.15 + (rng() - 0.5) * 0.45 * scale,
      baseY + hTrunk * 1.24,
      z + leanZ * 1.15 + (rng() - 0.5) * 0.45 * scale
    );

    const trunkPts = [p0, p1, p2, p3, p4];
    const trunkCurve = new T.CatmullRomCurve3(trunkPts);
    const mainTrunk = createTaperedSplineTube(trunkPts, 16, hero ? 14 : 10, rBase, rBase * 0.14, 0.055);
    trunkGeos.push(mainTrunk);

    // Flared root buttresses gripping the earth
    const rootCount = hero ? 5 : 4;
    for (let r = 0; r < rootCount; r++) {
      const a = (r / rootCount) * Math.PI * 2 + rng() * 0.5;
      const rLen = (0.78 + rng() * 0.55) * scale;
      const rp0 = new T.Vector3(x + Math.cos(a) * rBase * 0.38, baseY + 0.65 * scale, z + Math.sin(a) * rBase * 0.38);
      const rp1 = new T.Vector3(x + Math.cos(a) * rLen * 0.62, baseY + 0.2 * scale, z + Math.sin(a) * rLen * 0.62);
      const rp2 = new T.Vector3(x + Math.cos(a) * rLen, baseY - 0.16, z + Math.sin(a) * rLen);
      trunkGeos.push(createTaperedSplineTube([rp0, rp1, rp2], 6, 7, rBase * 0.4, rBase * 0.11, 0.035, p0));
    }

    // Smoothly collared sweeping boughs, tangent-continuous forks & tertiary fine twigs
    const boughCount = hero ? 7 : 5;
    for (let i = 0; i < boughCount; i++) {
      const a = (i / boughCount) * Math.PI * 2 + rng() * 0.55;
      const reach = (2.1 + rng() * 1.45) * scale;
      const tAttach = 0.56 + (i / Math.max(1, boughCount - 1)) * 0.34;
      const anchorPt = trunkCurve.getPointAt(tAttach);
      const trunkTan = trunkCurve.getTangentAt(tAttach);
      const parentR = T.MathUtils.lerp(rBase, rBase * 0.14, Math.pow(tAttach, 0.85));

      const collarPt = anchorPt
        .clone()
        .addScaledVector(trunkTan, 0.32 * scale)
        .add(new T.Vector3(Math.cos(a) * parentR * 0.82, 0.12 * scale, Math.sin(a) * parentR * 0.82));
      const midPt = new T.Vector3(
        anchorPt.x + Math.cos(a) * reach * 0.54,
        anchorPt.y + (0.72 + rng() * 0.52) * scale,
        anchorPt.z + Math.sin(a) * reach * 0.54
      );
      const endPt = new T.Vector3(
        anchorPt.x + Math.cos(a) * reach,
        anchorPt.y + (1.08 + rng() * 1.0) * scale,
        anchorPt.z + Math.sin(a) * reach
      );
      const boughPts = [anchorPt, collarPt, midPt, endPt];
      const boughCurve = new T.CatmullRomCurve3(boughPts);
      const bough = createTaperedSplineTube(boughPts, 11, 8, parentR * 0.62, rBase * 0.08, 0.025, anchorPt);
      trunkGeos.push(bough);

      // Two tangent-continuous forked sub-branches + fine tertiary twig per bough
      for (let f = -1; f <= 1; f += 2) {
        const fa = a + f * (0.46 + rng() * 0.24);
        const fReach = (0.95 + rng() * 0.68) * scale;
        const forkT = f < 0 ? 0.52 : 0.68;
        const forkStart = boughCurve.getPointAt(forkT);
        const boughTan = boughCurve.getTangentAt(forkT);
        const forkMid = forkStart
          .clone()
          .addScaledVector(boughTan, 0.26 * scale)
          .add(new T.Vector3(Math.cos(fa) * fReach * 0.35, 0.16 * scale, Math.sin(fa) * fReach * 0.35));
        const forkEnd = new T.Vector3(
          forkStart.x + Math.cos(fa) * fReach,
          forkStart.y + (0.44 + rng() * 0.52) * scale,
          forkStart.z + Math.sin(fa) * fReach
        );
        const forkPts = [forkStart, forkMid, forkEnd];
        const forkCurve = new T.CatmullRomCurve3(forkPts);
        trunkGeos.push(
          createTaperedSplineTube(forkPts, 6, 6, rBase * 0.17, rBase * 0.045, 0.012, forkStart)
        );

        const twigAng = fa + f * (0.42 + rng() * 0.24);
        const twigStart = forkCurve.getPointAt(0.56);
        const forkTan = forkCurve.getTangentAt(0.56);
        const twigMid = twigStart
          .clone()
          .addScaledVector(forkTan, 0.16 * scale)
          .add(new T.Vector3(Math.cos(twigAng) * 0.18 * scale, 0.09 * scale, Math.sin(twigAng) * 0.18 * scale));
        const twigEnd = new T.Vector3(
          twigStart.x + Math.cos(twigAng) * 0.52 * scale,
          twigStart.y + (0.24 + rng() * 0.25) * scale,
          twigStart.z + Math.sin(twigAng) * 0.52 * scale
        );
        trunkGeos.push(
          createTaperedSplineTube([twigStart, twigMid, twigEnd], 4, 5, rBase * 0.075, rBase * 0.02, 0.005, twigStart)
        );

        // Layered blossom clusters on fork tips & along bough
        const clusters = hero ? 7 : 5;
        for (let c = 0; c < clusters; c++) {
          const anchor = c < 3 ? forkEnd : c < 5 ? endPt : twigEnd;
          blossomInstances.push({
            x: anchor.x + (rng() - 0.5) * 1.28 * scale,
            y: anchor.y + (rng() - 0.35) * 0.85 * scale,
            z: anchor.z + (rng() - 0.5) * 1.28 * scale,
            s: (1.02 + rng() * 0.78) * scale,
            tone: rng(),
            rotY: rng() * Math.PI * 2,
            tilt: (rng() - 0.5) * 0.32
          });
        }
      }
    }

    // Crown clusters above trunk top
    for (let c = 0; c < (hero ? 10 : 7); c++) {
      blossomInstances.push({
        x: p3.x + (rng() - 0.5) * 2.2 * scale,
        y: p3.y + (0.7 + rng() * 1.4) * scale,
        z: p3.z + (rng() - 0.5) * 2.2 * scale,
        s: (1.2 + rng() * 0.85) * scale,
        tone: rng(),
        rotY: rng() * Math.PI * 2,
        tilt: (rng() - 0.5) * 0.3
      });
    }
  }

  // Hero framing entry trees (leaning gently inward over the path!)
  addTree(-5.1, 17.8, 1.24, 1.35, -0.3, true);
  addTree(5.4, 16.0, 1.22, -1.15, -0.2, true);

  // Midground path & pavilion trees (carefully keeping pond basin & sightlines clear)
  const treeCoords = [
    [-5.8, 11.2, 1.05, 0.55, 0.1],
    [6.6, 10.4, 1.08, -0.6, -0.2],
    [6.5, 3.8, 1.12, -0.65, 0.1],
    [-4.9, 5.2, 1.02, 0.45, 0.2],
    [6.7, -3.2, 1.15, -0.55, 0.0],
    [-16.8, 3.8, 1.2, 0.8, -0.4],
    [-17.4, -5.2, 1.25, 1.1, 0.2],
    [-12.5, -12.6, 1.18, 0.6, 0.5],
    [6.8, -10.5, 1.12, -0.6, 0.1],
    [-9.2, -19.2, 1.16, 0.8, 0.2],
    [6.6, -18.4, 1.1, -0.55, -0.2],
    [-6.4, -25.8, 1.18, 0.5, 0.2],
    [6.4, -26.2, 1.15, -0.55, 0.1],
    [-4.2, -42.4, 1.35, 0.75, -0.2],
    [4.2, -42.4, 1.32, -0.75, -0.2],
    // Outer depth groves
    [-11.5, 14.5, 1.15, 0.2, 0],
    [11.2, 12.8, 1.2, -0.3, 0],
    [12.0, -1.5, 1.25, -0.4, 0],
    [11.8, -16.0, 1.22, -0.2, 0],
    [-14.5, -26.5, 1.28, 0.3, 0],
    [11.5, -31.5, 1.3, -0.3, 0]
  ];
  for (const [tx, tz, ts, lx, lz] of treeCoords) {
    if (pondDistance(tx, tz) < 6.5) continue;
    if (Math.hypot(tx + 4.2, tz + 14.2) < 3.8) continue;
    addTree(tx, tz, ts, lx, lz, false);
  }

  // Merge all tree trunks into ONE optimized draw call!
  const mergedTrunks = mergeGeometries(trunkGeos, false);
  trunkGeos.forEach((g) => g.dispose());
  const trunkMesh = new T.Mesh(mergedTrunks, materials.barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  scene.add(trunkMesh);

  // Single InstancedMesh for ALL volumetric sakura canopy clusters
  const clusterGeo = createBlossomClusterGeometry();
  const blossomInst = new T.InstancedMesh(clusterGeo, materials.blossomCardMat, blossomInstances.length);
  blossomInst.castShadow = true;
  blossomInst.receiveShadow = false;

  const dummy = new T.Object3D();
  const cDeep = new T.Color('#d07c9c');
  const cMid = new T.Color(PALETTE.blossomMid);
  const cPale = new T.Color(PALETTE.blossomPale);
  const cWarm = new T.Color('#f7dce0');
  const tmp = new T.Color();

  blossomInstances.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.tilt, b.rotY, b.tilt * 0.6);
    dummy.scale.set(b.s, b.s * 0.88, b.s);
    dummy.updateMatrix();
    blossomInst.setMatrixAt(i, dummy.matrix);
    if (b.tone < 0.3) tmp.lerpColors(cDeep, cMid, b.tone / 0.3);
    else if (b.tone < 0.72) tmp.lerpColors(cMid, cPale, (b.tone - 0.3) / 0.42);
    else tmp.lerpColors(cPale, cWarm, (b.tone - 0.72) / 0.28);
    blossomInst.setColorAt(i, tmp);
  });
  scene.add(blossomInst);

  // Distant background silhouette blossom trees firmly rooted into hills
  const bgPositions = [
    [-22, -38, 1.65],
    [-12, -45, 1.75],
    [11, -45, 1.7],
    [22, -40, 1.75],
    [-24, -18, 1.6],
    [22, -14, 1.65],
    [-23, 8, 1.55],
    [21, 6, 1.6]
  ];
  const bgCanopyGeo = createBlossomClusterGeometry();
  const bgCanopy = new T.InstancedMesh(bgCanopyGeo, materials.blossomCardMat, bgPositions.length * 5);
  const bgTrunkGeo = new T.CylinderGeometry(0.14, 0.42, 4.4, 7);
  const bgTrunks = new T.InstancedMesh(bgTrunkGeo, materials.barkMat, bgPositions.length);
  bgPositions.forEach(([bx, bz, bs], idx) => {
    const by = getTerrainHeight(bx, bz);
    dummy.position.set(bx, by + 1.45 * bs, bz);
    dummy.rotation.set(0, rng() * 3, 0);
    dummy.scale.setScalar(bs);
    dummy.updateMatrix();
    bgTrunks.setMatrixAt(idx, dummy.matrix);

    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const rad = k === 0 ? 0 : 0.95 * bs;
      dummy.position.set(
        bx + Math.cos(ang) * rad,
        by + (3.1 + (k % 2) * 0.65) * bs,
        bz + Math.sin(ang) * rad
      );
      dummy.rotation.set(0, k * 1.1, 0);
      dummy.scale.setScalar(bs * 1.95);
      dummy.updateMatrix();
      bgCanopy.setMatrixAt(idx * 5 + k, dummy.matrix);
      bgCanopy.setColorAt(idx * 5 + k, new T.Color('#df9fb8'));
    }
  });
  scene.add(bgTrunks);
  scene.add(bgCanopy);

  return { colliders, blossomInst };
}
