import * as T from 'three';
import { PALACE_LAYOUT } from '../../layout.js';

/**
 * Curved Korean Paljak / Ujingak Giwa Roof geometry with concave catenary sag
 * and graceful upturned corner eaves (cheoma), plus ridge beam & hip ribs.
 */
function createPalaceRoofGeometry(width, depth, height, overhang = 0.95, ridgeLen = 0.0) {
  const halfW = width * 0.5 + overhang;
  const halfD = depth * 0.5 + overhang;
  const segU = 12;
  const segV = 8;
  const positions = [];
  const uvs = [];
  const indices = [];
  const rHalf = Math.min(halfW * 0.72, ridgeLen * 0.5);

  function addSlope(pTopL, pTopR, pBotL, pBotR, uScale, vScale) {
    const baseIdx = positions.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const sag = -Math.sin(v * Math.PI) * height * 0.12;
      const eaveKick = Math.pow(v, 3.0) * height * 0.16;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const topX = T.MathUtils.lerp(pTopL.x, pTopR.x, u);
        const topY = T.MathUtils.lerp(pTopL.y, pTopR.y, u);
        const topZ = T.MathUtils.lerp(pTopL.z, pTopR.z, u);
        const botX = T.MathUtils.lerp(pBotL.x, pBotR.x, u);
        const botY = T.MathUtils.lerp(pBotL.y, pBotR.y, u);
        const botZ = T.MathUtils.lerp(pBotL.z, pBotR.z, u);
        const edgeDist = Math.abs(u - 0.5) * 2.0;
        const cornerLift = Math.pow(edgeDist, 2.2) * Math.pow(v, 2.3) * height * 0.22;

        positions.push(
          T.MathUtils.lerp(topX, botX, v),
          T.MathUtils.lerp(topY, botY, v) + sag + eaveKick + cornerLift,
          T.MathUtils.lerp(topZ, botZ, v)
        );
        uvs.push(u * uScale, v * vScale);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseIdx + iv * stride + iu;
        const b = baseIdx + (iv + 1) * stride + iu;
        const c = baseIdx + (iv + 1) * stride + (iu + 1);
        const d = baseIdx + iv * stride + (iu + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const tL = new T.Vector3(-rHalf, height, 0);
  const tR = new T.Vector3(rHalf, height, 0);
  const tRF = new T.Vector3(rHalf, height, 0.005);
  const tRB = new T.Vector3(rHalf, height, -0.005);
  const tLF = new T.Vector3(-rHalf, height, 0.005);
  const tLB = new T.Vector3(-rHalf, height, -0.005);
  const bFL = new T.Vector3(-halfW, 0, halfD);
  const bFR = new T.Vector3(halfW, 0, halfD);
  const bBL = new T.Vector3(-halfW, 0, -halfD);
  const bBR = new T.Vector3(halfW, 0, -halfD);

  addSlope(tL, tR, bFL, bFR, Math.max(2.0, halfW * 0.55), 1.5);
  addSlope(tR, tL, bBR, bBL, Math.max(2.0, halfW * 0.55), 1.5);
  addSlope(tRF, tRB, bFR, bBR, Math.max(1.4, halfD * 0.55), 1.5);
  addSlope(tLB, tLF, bBL, bFL, Math.max(1.4, halfD * 0.55), 1.5);

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a signboard texture (Korean Hanja + English royal plaque) with gilded frame.
 */
function createSignboardTexture(titleKr, titleEn) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1b22';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#d9b45a';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = '#9c3228';
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, 460, 204);

  ctx.fillStyle = '#f4d98c';
  ctx.textAlign = 'center';
  ctx.font = '700 84px Georgia, "Noto Serif KR", serif';
  ctx.fillText(titleKr, 256, 136);
  ctx.fillStyle = '#e5dcc8';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(titleEn, 256, 198);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Helper: adds a box mesh cleanly into a parent group.
 */
function addBox(parent, w, h, d, x, y, z, mat, cast = true, recv = true) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

/**
 * Helper: adds a tapered circular vermilion column seated on a granite pillar stone (juchutdol).
 */
function addPalaceColumn(parent, x, baseY, z, height, radius, pillarMat, stoneMat, colliders = null) {
  // Carved square granite foundation stone (juchutdol)
  addBox(parent, radius * 2.9, 0.24, radius * 2.9, x, baseY + 0.12, z, stoneMat, true, true);
  // Entasis-tapered circular vermilion column
  const col = new T.Mesh(new T.CylinderGeometry(radius * 0.88, radius, height - 0.22, 12), pillarMat);
  col.position.set(x, baseY + 0.22 + (height - 0.22) * 0.5, z);
  col.castShadow = true;
  col.receiveShadow = true;
  parent.add(col);
  if (colliders) colliders.push({ x, z, r: radius * 1.4 });
  return col;
}

/**
 * Helper: adds a sculpted granite balustrade (Nangan) run with vertical posts and carved finials.
 */
function addBalustradeRun(parent, x0, z0, x1, z1, baseY, stoneMat, stoneDarkMat) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.3) return;
  const ang = Math.atan2(dx, dz);
  const g = new T.Group();
  g.position.set((x0 + x1) * 0.5, baseY, (z0 + z1) * 0.5);
  g.rotation.y = ang;

  // Lower stone sill + upper rail + middle decorative stone slat
  addBox(g, 0.26, 0.16, len, 0, 0.08, 0, stoneDarkMat, true, true);
  addBox(g, 0.24, 0.14, len, 0, 0.72, 0, stoneMat, true, true);
  addBox(g, 0.14, 0.12, len, 0, 0.40, 0, stoneMat, false, true);

  const posts = Math.max(2, Math.round(len / 2.2) + 1);
  for (let i = 0; i < posts; i++) {
    const pz = -len * 0.5 + (i / (posts - 1)) * len;
    addBox(g, 0.30, 0.88, 0.30, 0, 0.44, pz, stoneMat, true, true);
    // Carved lotus-bud stone finial atop each post
    const finial = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), stoneMat);
    finial.scale.set(1, 1.25, 1);
    finial.position.set(0, 0.96, pz);
    g.add(finial);
  }
  parent.add(g);
}

/**
 * Helper: registers solid wall colliders evenly along a segment so player cannot clip through walls.
 */
function addWallColliders(colliders, x0, z0, x1, z1, radius = 0.55) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(1, Math.ceil(len / (radius * 1.45)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    colliders.push({
      x: T.MathUtils.lerp(x0, x1, t),
      z: T.MathUtils.lerp(z0, z1, t),
      r: radius
    });
  }
}

/**
 * Builds the complete Joseon Dynasty Korean Royal Palace Complex (Gyeongbokgung Oejon + Kkotdam transition
 * into the existing Huwon Secret Garden).
 *
 * Returns { group, colliders, lights, signMeshes } for seamless integration with globalBatchStaticScene.
 */
export function buildKoreanPalace(scene, lib) {
  const { materials, textures } = lib;
  const group = new T.Group();
  group.name = 'KoreanRoyalPalace';
  const colliders = [];
  const lights = [];
  const dynamicMeshes = [];

  const baseY = 0.06;
  const {
    stoneMat,
    stoneDarkMat,
    woodMat,
    woodDarkMat,
    roofTileMat,
    palaceHanjiMat,
    shojiMat,
    bakseokMat,
    vermilionPillarMat,
    dancheongBeamMat,
    kkotdamMat,
    palacePlasterMat,
    irworobongdoMat,
    palaceBronzeMat,
    brassMat,
    dancheongVermilionMat,
    dancheongSageMat
  } = materials;

  // ============================================================================
  // 1. JOJEONG ROYAL COURTYARD (Bakseok Flagstones, Raised Eodo Royal Walkway,
  //    Pumgyeseok Rank Stones & Bronze Deumeu Cauldrons)
  // ============================================================================
  const c = PALACE_LAYOUT.courtyard;
  const courtW = c.maxX - c.minX + 3.6;
  const courtD = c.maxZ - c.minZ + 4.4;
  const courtFloor = new T.Mesh(new T.PlaneGeometry(courtW, courtD), bakseokMat);
  courtFloor.rotation.x = -Math.PI / 2;
  courtFloor.position.set(0, baseY + 0.02, (c.minZ + c.maxZ) * 0.5 + 0.8);
  courtFloor.receiveShadow = true;
  group.add(courtFloor);

  // Raised Triple-Lane Royal Walkway (Eodo) running straight from Main Gate (z=68) to Woldae Stairs (z=47.2)
  const eodoLen = 22.8;
  const eodoCenterZ = 57.6;
  // Center king's lane (slightly higher) + flanking side lanes + beveled granite curbs
  addBox(group, 2.3, 0.14, eodoLen, 0, baseY + 0.07, eodoCenterZ, stoneMat, false, true);
  addBox(group, 1.35, 0.10, eodoLen, -1.85, baseY + 0.05, eodoCenterZ, stoneDarkMat, false, true);
  addBox(group, 1.35, 0.10, eodoLen, 1.85, baseY + 0.05, eodoCenterZ, stoneDarkMat, false, true);

  // North Royal Walkway continuing from North Woldae stairs (z=28.6) through Huwonmun gate (z=26.2)
  addBox(group, 2.6, 0.10, 6.2, 0, baseY + 0.05, 26.8, stoneMat, false, true);

  // 6 Pairs of Carved Granite Pumgyeseok (Rank Stones) lining both sides of the Eodo Royal Walkway
  for (let i = 0; i < 6; i++) {
    const rz = 49.0 + i * 2.75;
    for (const side of [-1, 1]) {
      const rx = side * 3.45;
      addBox(group, 0.56, 0.22, 0.42, rx, baseY + 0.11, rz, stoneDarkMat, true, true);
      addBox(group, 0.34, 0.62, 0.22, rx, baseY + 0.52, rz, stoneMat, true, true);
      colliders.push({ x: rx, z: rz, r: 0.32 });
    }
  }

  // 4 Ornate Bronze Deumeu (Palace Fire-Guard Water Cauldrons) on carved granite pedestals
  const deumeuSpots = [
    [-12.6, 46.2],
    [12.6, 46.2],
    [-12.6, 30.2],
    [12.6, 30.2]
  ];
  deumeuSpots.forEach(([dx, dz]) => {
    addBox(group, 1.15, 0.42, 1.15, dx, baseY + 0.21, dz, stoneDarkMat, true, true);
    const bowl = new T.Mesh(new T.SphereGeometry(0.56, 14, 10, 0, Math.PI * 2, 0.35, Math.PI * 0.65), palaceBronzeMat);
    bowl.position.set(dx, baseY + 0.86, dz);
    bowl.castShadow = true;
    group.add(bowl);
    const rim = new T.Mesh(new T.TorusGeometry(0.50, 0.06, 8, 16), palaceBronzeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(dx, baseY + 1.16, dz);
    group.add(rim);
    colliders.push({ x: dx, z: dz, r: 0.72 });
  });

  // ============================================================================
  // 2. MODULAR GYEONGBOKGUNG HAENGGAK (행각) COVERED ROYAL CORRIDORS
  //    Wraps West, East & South flanking wings with walkable wooden galleries,
  //    vermilion pillars, Dancheong crossbeams, Hanji lattice windows & Giwa roofs!
  // ============================================================================
  const hg = PALACE_LAYOUT.haenggak;

  /**
   * Builds one authentic Gyeongbokgung Haenggak corridor bay oriented along local Z (bayLen wide),
   * facing inward toward local +X (open colonnade on +X, plaster + changsal lattice back wall on -X).
   */
  function addHaenggakBay(cx, cz, bayLen, rotY, hasLantern = false) {
    const bay = new T.Group();
    bay.position.set(cx, baseY, cz);
    bay.rotation.y = rotY;

    const halfW = hg.corridorHalfW; // 1.65m (total depth 3.3m)
    const deckH = hg.deckY;         // 0.34m
    const wallH = 3.15;

    // 1. Cut-granite foundation plinth (gidan) + courtyard step stone
    addBox(bay, halfW * 2 + 0.2, deckH, bayLen + 0.04, 0, deckH * 0.5, 0, stoneDarkMat, true, true);
    addBox(bay, 0.55, deckH * 0.5, bayLen + 0.02, halfW + 0.25, deckH * 0.25, 0, stoneMat, false, true);
    // Warm timber gallery deck floor
    addBox(bay, halfW * 2 - 0.16, 0.08, bayLen + 0.02, 0.04, deckH + 0.02, 0, woodMat, false, true);

    // 2. Outer back wall (ivory lime plaster + granite wainscot) & glowing Hanji lattice window panel
    addBox(bay, 0.28, wallH, bayLen + 0.02, -halfW + 0.16, deckH + wallH * 0.5, 0, palacePlasterMat, true, true);
    // Framed Korean changsal window recessed into courtyard-facing interior wall
    addBox(bay, 0.12, 1.38, bayLen * 0.54, -halfW + 0.32, deckH + 1.62, 0, palaceHanjiMat, false, false);
    addBox(bay, 0.18, 0.12, bayLen * 0.58, -halfW + 0.32, deckH + 2.34, 0, woodDarkMat, false, false);
    addBox(bay, 0.18, 0.12, bayLen * 0.58, -halfW + 0.32, deckH + 0.90, 0, woodDarkMat, false, false);

    // 3. Vermilion timber columns along front open colonnade & back wall frame
    for (const sz of [-bayLen * 0.48, bayLen * 0.48]) {
      addPalaceColumn(bay, halfW - 0.22, deckH, sz, wallH, 0.145, vermilionPillarMat, stoneMat);
      addBox(bay, 0.22, wallH, 0.22, -halfW + 0.22, deckH + wallH * 0.5, sz, vermilionPillarMat, true, true);
      // Transverse Dancheong ceiling tie-beam connecting front pillar to back wall
      addBox(bay, halfW * 2.0, 0.26, 0.24, 0, deckH + wallH - 0.14, sz, dancheongBeamMat, true, false);
    }

    // 4. Longitudinal Dancheong lintel beam & bracket cornice along open colonnade
    addBox(bay, 0.34, 0.38, bayLen + 0.06, halfW - 0.22, deckH + wallH - 0.14, 0, dancheongBeamMat, true, true);
    addBox(bay, 0.44, 0.18, bayLen + 0.06, halfW - 0.16, deckH + wallH + 0.12, 0, dancheongSageMat, true, false);

    // 5. Sweeping pitched Korean Giwa corridor roof (two angled eaves + top ridge cap)
    const roofW = halfW * 2 + 1.55;
    const roofSlopeW = roofW * 0.56;
    const roofY = deckH + wallH + 0.62;
    for (const side of [-1, 1]) {
      const slope = new T.Mesh(new T.BoxGeometry(roofSlopeW, 0.14, bayLen + 0.12), roofTileMat);
      slope.position.set(side * (roofSlopeW * 0.45), roofY - 0.14, 0);
      slope.rotation.z = -side * 0.36;
      slope.castShadow = true;
      slope.receiveShadow = true;
      bay.add(slope);
    }
    // Roof crest ridge beam (yongmaru)
    addBox(bay, 0.36, 0.28, bayLen + 0.14, 0, roofY + 0.38, 0, stoneDarkMat, true, false);

    // 6. Optional warm hanging royal corridor lantern (Cheongsachorong-style)
    if (hasLantern) {
      const lx = halfW - 0.22;
      const ly = deckH + wallH - 0.72;
      addBox(bay, 0.04, 0.38, 0.04, lx, ly + 0.36, 0, woodDarkMat, false, false);
      const lCore = new T.Mesh(new T.CylinderGeometry(0.16, 0.14, 0.38, 8), shojiMat);
      lCore.position.set(lx, ly, 0);
      bay.add(lCore);
      addBox(bay, 0.36, 0.06, 0.36, lx, ly + 0.20, 0, woodDarkMat, false, false);
      addBox(bay, 0.32, 0.06, 0.32, lx, ly - 0.20, 0, woodDarkMat, false, false);

      const worldPos = new T.Vector3(lx, baseY + ly, 0).applyAxisAngle(new T.Vector3(0, 1, 0), rotY).add(new T.Vector3(cx, 0, cz));
      lights.push({ x: worldPos.x, y: worldPos.y, z: worldPos.z, color: '#ffcf86', intensity: 1.1, distance: 9.5, decay: 1.8 });
    }

    group.add(bay);
  }

  // West Haenggak Gallery (10 bays running z = 26.8..66.2, open face toward East +X)
  const sideBays = 10;
  const sideSpan = hg.zEnd - hg.zStart;
  const sideBayLen = sideSpan / sideBays;
  for (let i = 0; i < sideBays; i++) {
    const bz = hg.zStart + (i + 0.5) * sideBayLen;
    addHaenggakBay(hg.westX, bz, sideBayLen, 0, i % 2 === 1);
    addHaenggakBay(hg.eastX, bz, sideBayLen, Math.PI, i % 2 === 1);
  }
  // Outer back-wall colliders for West & East Haenggak (leaving the gallery deck 100% walkable!)
  addWallColliders(colliders, hg.westX - hg.corridorHalfW + 0.2, hg.zStart, hg.westX - hg.corridorHalfW + 0.2, hg.zEnd, 0.45);
  addWallColliders(colliders, hg.eastX + hg.corridorHalfW - 0.2, hg.zStart, hg.eastX + hg.corridorHalfW - 0.2, hg.zEnd, 0.45);

  // South Flanking Haenggak Wings (connecting Gungmun Main Gate to SW & SE Corner Pavilions)
  const wingBays = 4;
  const wingSpan = hg.eastX - hg.corridorHalfW - hg.southGapHalfX; // ~13.75m per side
  const wingBayLen = wingSpan / wingBays;
  for (let i = 0; i < wingBays; i++) {
    const offset = hg.southGapHalfX + (i + 0.5) * wingBayLen;
    // Open face toward North (-Z) => rotY = +Math.PI/2 rotates local +X to (0, 0, -1)!
    addHaenggakBay(-offset, hg.southZ, wingBayLen, Math.PI * 0.5, i % 2 === 0);
    addHaenggakBay(offset, hg.southZ, wingBayLen, Math.PI * 0.5, i % 2 === 0);
  }
  addWallColliders(colliders, -hg.eastX, hg.southZ + hg.corridorHalfW - 0.2, -hg.southGapHalfX, hg.southZ + hg.corridorHalfW - 0.2, 0.45);
  addWallColliders(colliders, hg.southGapHalfX, hg.southZ + hg.corridorHalfW - 0.2, hg.eastX, hg.southZ + hg.corridorHalfW - 0.2, 0.45);

  // 4 Corner Watch Pavilions (Gakru) anchoring the four corners of the Haenggak enclosure
  const corners = [
    [hg.westX, hg.southZ],
    [hg.eastX, hg.southZ],
    [hg.westX, hg.zStart],
    [hg.eastX, hg.zStart]
  ];
  corners.forEach(([cx, cz]) => {
    const cg = new T.Group();
    cg.position.set(cx, baseY, cz);
    addBox(cg, 4.2, hg.deckY, 4.2, 0, hg.deckY * 0.5, 0, stoneDarkMat, true, true);
    for (const sx of [-1.6, 1.6]) {
      for (const sz of [-1.6, 1.6]) {
        addPalaceColumn(cg, sx, hg.deckY, sz, 3.65, 0.16, vermilionPillarMat, stoneMat);
      }
    }
    addBox(cg, 3.6, 0.42, 3.6, 0, hg.deckY + 3.55, 0, dancheongBeamMat, true, true);
    const roof = new T.Mesh(createPalaceRoofGeometry(4.0, 4.0, 2.05, 1.05, 1.1), roofTileMat);
    roof.position.set(0, hg.deckY + 3.72, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    cg.add(roof);
    addBox(cg, 1.45, 0.24, 0.28, 0, hg.deckY + 5.75, 0, stoneDarkMat, true, false);
    group.add(cg);
  });

  // ============================================================================
  // 3. GUNGMUN GRAND TRIPLE-ARCHED MAIN PALACE GATE (Heungnyemun / Gwanghwamun Style)
  // ============================================================================
  const mg = PALACE_LAYOUT.mainGate;
  const gateG = new T.Group();
  gateG.position.set(mg.x, baseY, mg.z);

  const gBaseH = 3.55;
  const gDepth = mg.halfZ * 2; // 5.2m
  // 4 Solid Granite Piers separating the 3 walkable arched gateways (Hongyemun)
  const piers = [
    { x: -5.95, w: 1.75 },
    { x: -2.35, w: 1.55 },
    { x: 2.35, w: 1.55 },
    { x: 5.95, w: 1.75 }
  ];
  piers.forEach(({ x, w }) => {
    addBox(gateG, w, gBaseH, gDepth, x, gBaseH * 0.5, 0, stoneMat, true, true);
    addWallColliders(colliders, mg.x + x - w * 0.35, mg.z - gDepth * 0.38, mg.x + x - w * 0.35, mg.z + gDepth * 0.38, 0.55);
    addWallColliders(colliders, mg.x + x + w * 0.35, mg.z - gDepth * 0.38, mg.x + x + w * 0.35, mg.z + gDepth * 0.38, 0.55);
  });
  // Stone lintel crown bridging over all 3 arched gateways + decorative granite arch rings
  addBox(gateG, 13.8, 0.92, gDepth + 0.16, 0, gBaseH + 0.42, 0, stoneDarkMat, true, true);
  // Carved granite arch accents framing each of the 3 walkable portals
  const archSpecs = [
    { x: 0, r: 1.55, y: 2.05 },
    { x: -4.12, r: 1.02, y: 2.45 },
    { x: 4.12, r: 1.02, y: 2.45 }
  ];
  archSpecs.forEach(({ x, r, y }) => {
    for (const sz of [-gDepth * 0.5 + 0.12, gDepth * 0.5 - 0.12]) {
      const arch = new T.Mesh(new T.TorusGeometry(r, 0.22, 8, 18, Math.PI), stoneMat);
      arch.position.set(x, y, sz);
      gateG.add(arch);
    }
    // Folded-open crimson palace timber gates inside the portal cheeks
    for (const side of [-1, 1]) {
      addBox(gateG, 0.16, 2.75, 1.35, x + side * (r - 0.10), 1.38, -0.5, dancheongVermilionMat, true, true);
    }
  });

  // Elevated 2nd-Story Wooden Gatehouse Pavilion (Munru) atop the granite base
  const munruY = gBaseH + 0.88;
  addBox(gateG, 14.0, 0.24, gDepth + 0.4, 0, munruY, 0, stoneMat, true, true);
  // Decorative red wooden gallery railings around the 2nd-story terrace
  addBox(gateG, 13.6, 0.65, 0.16, 0, munruY + 0.42, gDepth * 0.5 + 0.08, vermilionPillarMat, true, false);
  addBox(gateG, 13.6, 0.65, 0.16, 0, munruY + 0.42, -gDepth * 0.5 - 0.08, vermilionPillarMat, true, false);

  const munruH = 3.15;
  for (let i = -3; i <= 3; i++) {
    const px = i * 1.95;
    addPalaceColumn(gateG, px, munruY + 0.12, gDepth * 0.36, munruH, 0.17, vermilionPillarMat, stoneMat);
    addPalaceColumn(gateG, px, munruY + 0.12, -gDepth * 0.36, munruH, 0.17, vermilionPillarMat, stoneMat);
  }
  // Glowing Hanji screen core inside the upper gatehouse + Dancheong frieze
  addBox(gateG, 10.8, munruH - 0.6, gDepth * 0.44, 0, munruY + munruH * 0.46, 0, palaceHanjiMat, false, false);
  addBox(gateG, 12.6, 0.52, gDepth * 0.78, 0, munruY + munruH - 0.10, 0, dancheongBeamMat, true, true);

  // Double-Tiered Sweeping Korean Paljak Giwa Roof atop the Main Gatehouse
  const gRoofLower = new T.Mesh(createPalaceRoofGeometry(13.0, gDepth + 0.4, 1.65, 1.35, 9.2), roofTileMat);
  gRoofLower.position.set(0, munruY + munruH - 0.05, 0);
  gRoofLower.castShadow = true;
  gRoofLower.receiveShadow = true;
  gateG.add(gRoofLower);

  addBox(gateG, 9.6, 1.18, gDepth * 0.52, 0, munruY + munruH + 1.35, 0, dancheongBeamMat, true, false);
  const gRoofUpper = new T.Mesh(createPalaceRoofGeometry(10.0, gDepth * 0.62, 2.15, 1.25, 7.2), roofTileMat);
  gRoofUpper.position.set(0, munruY + munruH + 1.56, 0);
  gRoofUpper.castShadow = true;
  gRoofUpper.receiveShadow = true;
  gateG.add(gRoofUpper);
  addBox(gateG, 7.6, 0.34, 0.36, 0, munruY + munruH + 3.72, 0, stoneDarkMat, true, false);

  // Royal Golden Signboards on both North (courtyard-facing) & South (approach-facing) eaves
  const gateSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('光化門', 'ROYAL PALACE GATE'),
    roughness: 0.45,
    metalness: 0.25
  });
  for (const side of [-1, 1]) {
    const sign = new T.Mesh(new T.PlaneGeometry(2.4, 1.2), gateSignMat);
    sign.position.set(0, munruY + munruH - 0.22, side * (gDepth * 0.44 + 0.12));
    if (side < 0) sign.rotation.y = Math.PI;
    gateG.add(sign);
    dynamicMeshes.push(sign);
  }
  lights.push({ x: mg.x, y: baseY + 3.0, z: mg.z - 2.6, color: '#ffcf86', intensity: 1.2, distance: 11.5, decay: 1.8 });
  lights.push({ x: mg.x, y: baseY + 3.0, z: mg.z + 2.6, color: '#ffcf86', intensity: 1.2, distance: 11.5, decay: 1.8 });
  group.add(gateG);

  // ============================================================================
  // 4. JEONGJEON GRAND ROYAL THRONE HALL ON TWO-TIER GRANITE WOLDAE TERRACE
  //    (Inspired by Gyeongbokgung Geunjeongjeon — Visitable Interior + Dais!)
  // ============================================================================
  const wd = PALACE_LAYOUT.woldae;
  const hall = PALACE_LAYOUT.throneHall;
  const hallG = new T.Group();
  hallG.position.set(wd.x, baseY, wd.z);

  // 4A. Lower Granite Woldae Platform (22.4m × 14.8m, height 0.68m)
  addBox(hallG, wd.lowerHalfX * 2, wd.lowerY, wd.lowerHalfZ * 2, 0, wd.lowerY * 0.5, 0, stoneMat, true, true);
  // 4B. Upper Granite Woldae Platform (17.6m × 10.8m, height 1.36m)
  addBox(hallG, wd.upperHalfX * 2, wd.upperY - wd.lowerY, wd.upperHalfZ * 2, 0, wd.lowerY + (wd.upperY - wd.lowerY) * 0.5, 0, stoneMat, true, true);

  // Carved Granite Staircases + Central Phoenix & Cloud Royal Ramp (Dapdo) on BOTH South (+Z) & North (-Z)
  for (const dir of [-1, 1]) {
    // Lower flight steps (from courtyard z = ±9.6 up to lower Woldae z = ±7.4)
    const lowerSteps = 5;
    for (let s = 0; s < lowerSteps; s++) {
      const f = (s + 1) / lowerSteps;
      const sh = wd.lowerY * f;
      const sz = dir * (wd.lowerHalfZ + 2.15 * (1 - f) + 0.22);
      addBox(hallG, wd.stairHalfW * 2, sh, 0.50, 0, sh * 0.5, sz, stoneDarkMat, true, true);
    }
    // Upper flight steps (from lower Woldae z = ±7.4 up to upper Woldae z = ±5.4)
    const upperSteps = 5;
    for (let s = 0; s < upperSteps; s++) {
      const f = (s + 1) / upperSteps;
      const sh = wd.lowerY + (wd.upperY - wd.lowerY) * f;
      const sz = dir * (wd.upperHalfZ + (wd.lowerHalfZ - wd.upperHalfZ) * (1 - f) + 0.20);
      addBox(hallG, wd.stairHalfW * 2, sh - wd.lowerY, 0.48, 0, wd.lowerY + (sh - wd.lowerY) * 0.5, sz, stoneDarkMat, true, true);
    }
    // Central Sloped Carved Phoenix & Cloud Royal Ramp (Dapdo) splitting the stairs
    const dapdoLen = (wd.lowerHalfZ + 2.1) - wd.upperHalfZ;
    const dapdoMidZ = dir * (wd.upperHalfZ + dapdoLen * 0.5);
    const dapdo = new T.Mesh(new T.BoxGeometry(1.55, 0.22, dapdoLen + 0.3), stoneMat);
    dapdo.position.set(0, wd.upperY * 0.52, dapdoMidZ);
    dapdo.rotation.x = dir * Math.atan2(wd.upperY, dapdoLen);
    dapdo.castShadow = true;
    dapdo.receiveShadow = true;
    hallG.add(dapdo);

    // Ornate carved stone stair cheek walls (Soematdol)
    for (const side of [-1, 1]) {
      const cheek = new T.Mesh(new T.BoxGeometry(0.36, 0.52, dapdoLen + 0.4), stoneMat);
      cheek.position.set(side * (wd.stairHalfW + 0.16), wd.upperY * 0.56, dapdoMidZ);
      cheek.rotation.x = dir * Math.atan2(wd.upperY, dapdoLen);
      cheek.castShadow = true;
      hallG.add(cheek);
    }
  }

  // Carved Stone Balustrades (Nangan) ringing BOTH Woldae tiers (with clean openings at South & North stairs!)
  const lX = wd.lowerHalfX - 0.22;
  const lZ = wd.lowerHalfZ - 0.22;
  const uX = wd.upperHalfX - 0.22;
  const uZ = wd.upperHalfZ - 0.22;
  const gap = wd.stairHalfW + 0.35;
  for (const [bx, bz, by] of [
    [lX, lZ, wd.lowerY],
    [uX, uZ, wd.upperY]
  ]) {
    addBalustradeRun(hallG, -bx, bz, -gap, bz, by, stoneMat, stoneDarkMat);
    addBalustradeRun(hallG, gap, bz, bx, bz, by, stoneMat, stoneDarkMat);
    addBalustradeRun(hallG, -bx, -bz, -gap, -bz, by, stoneMat, stoneDarkMat);
    addBalustradeRun(hallG, gap, -bz, bx, -bz, by, stoneMat, stoneDarkMat);
    addBalustradeRun(hallG, -bx, -bz, -bx, bz, by, stoneMat, stoneDarkMat);
    addBalustradeRun(hallG, bx, -bz, bx, bz, by, stoneMat, stoneDarkMat);
  }
  // Colliders along outer Woldae balustrade edges so players use the grand central stairs cleanly
  addWallColliders(colliders, wd.x - lX, wd.z + lZ, wd.x - gap - 0.2, wd.z + lZ, 0.42);
  addWallColliders(colliders, wd.x + gap + 0.2, wd.z + lZ, wd.x + lX, wd.z + lZ, 0.42);
  addWallColliders(colliders, wd.x - lX, wd.z - lZ, wd.x - gap - 0.2, wd.z - lZ, 0.42);
  addWallColliders(colliders, wd.x + gap + 0.2, wd.z - lZ, wd.x + lX, wd.z - lZ, 0.42);
  addWallColliders(colliders, wd.x - lX, wd.z - lZ, wd.x - lX, wd.z + lZ, 0.42);
  addWallColliders(colliders, wd.x + lX, wd.z - lZ, wd.x + lX, wd.z + lZ, 0.42);

  // 4C. Jeongjeon Grand Royal Hall Structure (Visitable Interior + Double-Tiered Roof!)
  const hY = hall.floorY; // 1.48m above baseY
  const hW = hall.halfX * 2; // 13.6m
  const hD = hall.halfZ * 2; // 8.2m
  const hColH = 4.25;
  const hOffZ = hall.z - wd.z;

  // Polished dark-timber interior hall floor seated cleanly atop upper Woldae
  addBox(hallG, hW + 0.4, hY - wd.upperY + 0.04, hD + 0.4, 0, wd.upperY + (hY - wd.upperY) * 0.5, hOffZ, woodMat, false, true);

  // Outer Perimeter Vermilion Pillars (6 along X, 4 along Z)
  const colXs = [-6.4, -3.85, -1.95, 1.95, 3.85, 6.4];
  const colZs = [-3.75, -1.25, 1.25, 3.75];
  colXs.forEach((px) => {
    addPalaceColumn(hallG, px, hY, hOffZ + 3.75, hColH, 0.22, vermilionPillarMat, stoneMat, null);
    addPalaceColumn(hallG, px, hY, hOffZ - 3.75, hColH, 0.22, vermilionPillarMat, stoneMat, null);
    colliders.push({ x: wd.x + px, z: wd.z + hOffZ + 3.75, r: 0.34 });
    colliders.push({ x: wd.x + px, z: wd.z + hOffZ - 3.75, r: 0.34 });
  });
  for (const pz of [-1.25, 1.25]) {
    for (const px of [-6.4, 6.4]) {
      addPalaceColumn(hallG, px, hY, hOffZ + pz, hColH, 0.22, vermilionPillarMat, stoneMat, null);
      colliders.push({ x: wd.x + px, z: wd.z + hOffZ + pz, r: 0.34 });
    }
  }

  // Glowing Hanji Lattice Side & Flanking Front/Back Walls (leaving wide 3.9m open South & North portals!)
  addBox(hallG, 0.24, hColH - 0.4, hD - 0.6, -6.4, hY + (hColH - 0.4) * 0.5, hOffZ, palaceHanjiMat, true, true);
  addBox(hallG, 0.24, hColH - 0.4, hD - 0.6, 6.4, hY + (hColH - 0.4) * 0.5, hOffZ, palaceHanjiMat, true, true);
  for (const side of [-1, 1]) {
    // South & North flanking walls outside the 3.9m central doorway
    addBox(hallG, 4.35, hColH - 0.4, 0.24, side * 4.22, hY + (hColH - 0.4) * 0.5, hOffZ + 3.75, palaceHanjiMat, true, true);
    addBox(hallG, 4.35, hColH - 0.4, 0.24, side * 4.22, hY + (hColH - 0.4) * 0.5, hOffZ - 3.75, palaceHanjiMat, true, true);
    addWallColliders(colliders, wd.x + side * 2.15, wd.z + hOffZ + 3.75, wd.x + side * 6.4, wd.z + hOffZ + 3.75, 0.38);
    addWallColliders(colliders, wd.x + side * 2.15, wd.z + hOffZ - 3.75, wd.x + side * 6.4, wd.z + hOffZ - 3.75, 0.38);
  }
  addWallColliders(colliders, wd.x - 6.4, wd.z + hOffZ - 3.75, wd.x - 6.4, wd.z + hOffZ + 3.75, 0.38);
  addWallColliders(colliders, wd.x + 6.4, wd.z + hOffZ - 3.75, wd.x + 6.4, wd.z + hOffZ + 3.75, 0.38);

  // Rich Dancheong Upper Frieze & Coffered Interior Ceiling
  addBox(hallG, hW + 0.3, 0.68, hD + 0.3, 0, hY + hColH - 0.12, hOffZ, dancheongBeamMat, true, true);

  // Double-Tiered Sweeping Korean Paljak Giwa Roofs (Jungcheung — seamlessly seated with zero sky gap!)
  const hallRoofLower = new T.Mesh(createPalaceRoofGeometry(hW + 0.6, hD + 0.6, 2.05, 1.55, 8.8), roofTileMat);
  hallRoofLower.position.set(0, hY + hColH + 0.08, hOffZ);
  hallRoofLower.castShadow = true;
  hallRoofLower.receiveShadow = true;
  hallG.add(hallRoofLower);

  // Upper Clerestory Story (Dancheong & Hanji clerestory panels — taller to seat cleanly into upper eaves!)
  const upperStoryY = hY + hColH + 1.68;
  addBox(hallG, hW * 0.72, 1.95, hD * 0.66, 0, upperStoryY + 0.72, hOffZ, dancheongBeamMat, true, false);
  addBox(hallG, hW * 0.68, 0.95, hD * 0.68, 0, upperStoryY + 0.66, hOffZ, palaceHanjiMat, false, false);

  const hallRoofUpper = new T.Mesh(createPalaceRoofGeometry(hW * 0.76, hD * 0.70, 2.85, 1.55, 6.8), roofTileMat);
  hallRoofUpper.position.set(0, upperStoryY + 1.15, hOffZ);
  hallRoofUpper.castShadow = true;
  hallRoofUpper.receiveShadow = true;
  hallG.add(hallRoofUpper);
  // Sculpted Royal Ridge Beam (Yongmaru) + twin golden Chimi dragon-tail ridge finials
  addBox(hallG, 7.2, 0.42, 0.42, 0, upperStoryY + 4.02, hOffZ, stoneDarkMat, true, false);
  for (const sx of [-3.65, 3.65]) {
    addBox(hallG, 0.36, 0.78, 0.34, sx, upperStoryY + 4.32, hOffZ, brassMat, true, false);
  }

  // Royal Golden Signboard above South Throne Hall Entrance
  const hallSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('勤政殿', 'JEONGJEON HALL'),
    roughness: 0.42,
    metalness: 0.28
  });
  const hallSign = new T.Mesh(new T.PlaneGeometry(2.8, 1.4), hallSignMat);
  hallSign.position.set(0, upperStoryY + 0.62, hOffZ + hD * 0.36 + 0.25);
  hallG.add(hallSign);
  dynamicMeshes.push(hallSign);

  // 4D. ROYAL INTERIOR: Elevated Crimson Dais + Two Silk Cushions + Iconic Irworobongdo Folding Screen!
  const daisZ = hOffZ - 0.95;
  addBox(hallG, 4.4, 0.34, 2.2, 0, hY + 0.17, daisZ, dancheongVermilionMat, true, true);
  addBox(hallG, 4.6, 0.08, 2.4, 0, hY + 0.04, daisZ, woodDarkMat, false, true);
  // Two royal silk cushions matching cozySeats ('throne-left', 'throne-right')
  for (const sx of [-0.85, 0.85]) {
    const cush = new T.Mesh(new T.CylinderGeometry(0.46, 0.50, 0.14, 14), brassMat);
    cush.position.set(sx, hY + 0.40, daisZ + 0.10);
    hallG.add(cush);
  }
  // Ornate wooden frame & glowing Sun, Moon & Five Peaks (Irworobongdo) Folding Screen behind the Dais!
  const screenZ = daisZ - 0.88;
  addBox(hallG, 4.75, 2.55, 0.14, 0, hY + 1.56, screenZ, woodDarkMat, true, true);
  const screenArt = new T.Mesh(new T.PlaneGeometry(4.55, 2.32), irworobongdoMat);
  screenArt.position.set(0, hY + 1.56, screenZ + 0.09);
  hallG.add(screenArt);
  dynamicMeshes.push(screenArt);

  // Warm Interior Palace Floor Lanterns flanking the Royal Dais
  for (const sx of [-2.85, 2.85]) {
    addBox(hallG, 0.26, 0.95, 0.26, sx, hY + 0.48, daisZ + 0.55, woodDarkMat, true, true);
    const lBox = new T.Mesh(new T.BoxGeometry(0.36, 0.48, 0.36), shojiMat);
    lBox.position.set(sx, hY + 1.18, daisZ + 0.55);
    hallG.add(lBox);
    lights.push({ x: wd.x + sx, y: baseY + hY + 1.35, z: wd.z + daisZ + 0.55, color: '#ffd492', intensity: 1.3, distance: 11, decay: 1.8 });
  }
  lights.push({ x: wd.x, y: baseY + hY + 2.8, z: wd.z + hOffZ + 0.8, color: '#ffdfa4', intensity: 1.4, distance: 13, decay: 1.8 });
  group.add(hallG);

  // ============================================================================
  // 5. KKOTDAM (꽃담) ROYAL FLOWER WALLS & HUWONMUN ARCHED SECRET GARDEN GATE
  //    Separates the Formal Royal Court (z > 26.2) from the Secret Garden (z < 26.2)!
  // ============================================================================
  const hgGate = PALACE_LAYOUT.huwonGate;
  const wallZ = hgGate.z;
  const wallH = 2.55;
  const wallSegments = [
    [-22.2, -3.2],
    [3.2, 22.2]
  ];
  wallSegments.forEach(([x0, x1]) => {
    const len = x1 - x0;
    const midX = (x0 + x1) * 0.5;
    addBox(group, len, wallH, 0.52, midX, baseY + wallH * 0.5, wallZ, kkotdamMat, true, true);
    // Curved Giwa coping roof capping the Kkotdam Flower Wall
    for (const side of [-1, 1]) {
      const cap = new T.Mesh(new T.BoxGeometry(len + 0.2, 0.12, 0.62), roofTileMat);
      cap.position.set(midX, baseY + wallH + 0.16, wallZ + side * 0.24);
      cap.rotation.x = side * 0.35;
      cap.castShadow = true;
      group.add(cap);
    }
    addBox(group, len + 0.22, 0.18, 0.24, midX, baseY + wallH + 0.34, wallZ, stoneDarkMat, true, false);
    addWallColliders(colliders, x0, wallZ, x1, wallZ, 0.45);
  });

  // Huwonmun — Graceful Arched Secret Garden Portal at (0, 26.2)
  const hwG = new T.Group();
  hwG.position.set(hgGate.x, baseY, wallZ);
  for (const side of [-1, 1]) {
    addBox(hwG, 1.15, 3.25, 1.35, side * 2.58, 1.62, 0, stoneMat, true, true);
    addPalaceColumn(hwG, side * 2.02, 0, 0.42, 3.35, 0.16, vermilionPillarMat, stoneMat);
    addPalaceColumn(hwG, side * 2.02, 0, -0.42, 3.35, 0.16, vermilionPillarMat, stoneMat);
    colliders.push({ x: hgGate.x + side * 2.58, z: wallZ, r: 0.72 });
  }
  addBox(hwG, 6.4, 0.58, 1.48, 0, 3.55, 0, dancheongBeamMat, true, true);
  const hwRoof = new T.Mesh(createPalaceRoofGeometry(6.2, 2.2, 1.55, 0.95, 4.2), roofTileMat);
  hwRoof.position.set(0, 3.82, 0);
  hwRoof.castShadow = true;
  hwRoof.receiveShadow = true;
  hwG.add(hwRoof);
  addBox(hwG, 4.5, 0.24, 0.28, 0, 5.38, 0, stoneDarkMat, true, false);

  const hwSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('後苑門', 'SECRET GARDEN'),
    roughness: 0.45,
    metalness: 0.22
  });
  for (const side of [-1, 1]) {
    const sign = new T.Mesh(new T.PlaneGeometry(1.9, 0.95), hwSignMat);
    sign.position.set(0, 3.16, side * 0.80);
    if (side < 0) sign.rotation.y = Math.PI;
    hwG.add(sign);
    dynamicMeshes.push(sign);
  }
  lights.push({ x: hgGate.x, y: baseY + 2.95, z: wallZ, color: '#ffd492', intensity: 1.15, distance: 10.5, decay: 1.8 });
  group.add(hwG);

  // ============================================================================
  // 6. OUTER GUNGJANG (궁장) PALACE PERIMETER WALLS FRAMING THE SECRET GARDEN
  //    Low graceful plaster-and-giwa enclosure along the distant west & north rim
  // ============================================================================
  const gungjangRuns = [
    [-27.5, 25.8, -27.5, -26.5],
    [-27.5, -26.5, 26.5, -26.5]
  ];
  gungjangRuns.forEach(([x0, z0, x1, z1]) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const wg = new T.Group();
    wg.position.set((x0 + x1) * 0.5, baseY + 0.55, (z0 + z1) * 0.5);
    wg.rotation.y = ang;
    addBox(wg, 0.48, 2.25, len, 0, 1.12, 0, palacePlasterMat, true, true);
    for (const side of [-1, 1]) {
      const cap = new T.Mesh(new T.BoxGeometry(0.58, 0.12, len + 0.2), roofTileMat);
      cap.position.set(side * 0.22, 2.36, 0);
      cap.rotation.z = -side * 0.36;
      wg.add(cap);
    }
    group.add(wg);
  });

  // ============================================================================
  // 7. COURTYARD STONE LANTERNS (Seokdeung) FLANKING THE EODO & WOLDAE STAIRS
  // ============================================================================
  const lanternCoords = [
    [-4.6, 47.4],
    [4.6, 47.4],
    [-4.6, 63.4],
    [4.6, 63.4],
    [-4.6, 28.4],
    [4.6, 28.4]
  ];
  lanternCoords.forEach(([lx, lz]) => {
    addBox(group, 0.84, 0.22, 0.84, lx, baseY + 0.11, lz, stoneDarkMat, true, true);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.16, 0.20, 1.35, 8), stoneMat);
    shaft.position.set(lx, baseY + 0.88, lz);
    shaft.castShadow = true;
    group.add(shaft);
    addBox(group, 0.62, 0.14, 0.62, lx, baseY + 1.62, lz, stoneMat, true, true);
    const core = new T.Mesh(new T.BoxGeometry(0.38, 0.42, 0.38), shojiMat);
    core.position.set(lx, baseY + 1.90, lz);
    group.add(core);
    const cap = new T.Mesh(new T.ConeGeometry(0.56, 0.36, 4), stoneDarkMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(lx, baseY + 2.28, lz);
    cap.castShadow = true;
    group.add(cap);
    colliders.push({ x: lx, z: lz, r: 0.48 });
    lights.push({ x: lx, y: baseY + 1.95, z: lz, color: '#ffd592', intensity: 1.1, distance: 9.5, decay: 1.8 });
  });

  scene.add(group);
  return { group, colliders, lights, dynamicMeshes };
}
