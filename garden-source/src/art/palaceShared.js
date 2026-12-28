import * as T from 'three';
import { GIWA_COLUMNS, GIWA_ROWS } from './roof.js';

const TILE = 0.42; // spacing of the painted tile columns and rows on palace roofs

/**
 * Curved Korean Paljak / Ujingak Giwa Roof geometry with concave catenary sag
 * and graceful upturned corner eaves (cheoma).
 */
export function createPalaceRoofGeometry(width, depth, height, overhang = 0.95, ridgeLen = 0.0) {
  const halfW = width * 0.5 + overhang;
  const halfD = depth * 0.5 + overhang;
  const segU = 12;
  const segV = 8;
  const positions = [];
  const uvs = [];
  const indices = [];
  const rHalf = Math.min(halfW * 0.74, ridgeLen * 0.5);

  const eaveLift = (edge) => Math.pow(edge, 2.8) * height * 0.24;
  function addSlope(pTopL, pTopR, pBotL, pBotR, alongZ) {
    const baseIdx = positions.length / 3;
    const slopeLen = Math.hypot(alongZ ? halfW - rHalf : halfD, height);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      // Graceful concave Korean Giwa roof curve anchored cleanly at eave (y = -0.18) with subtle corner upturn
      const sag = -Math.sin(v * Math.PI) * height * 0.10;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const topX = T.MathUtils.lerp(pTopL.x, pTopR.x, u);
        const topY = T.MathUtils.lerp(pTopL.y, pTopR.y, u);
        const topZ = T.MathUtils.lerp(pTopL.z, pTopR.z, u);
        const botX = T.MathUtils.lerp(pBotL.x, pBotR.x, u);
        const botY = T.MathUtils.lerp(pBotL.y, pBotR.y, u);
        const botZ = T.MathUtils.lerp(pBotL.z, pBotR.z, u);
        const edgeDist = Math.abs(u - 0.5) * 2.0;
        const cornerLift = eaveLift(edgeDist) * Math.pow(v, 2.6);
        const px = T.MathUtils.lerp(topX, botX, v);
        const pz = T.MathUtils.lerp(topZ, botZ, v);

        positions.push(px, T.MathUtils.lerp(topY, botY, v) + sag + cornerLift, pz);
        // Measured in metres, so tile columns run straight down the slope at one size on every roof
        uvs.push((alongZ ? pz : px) / (TILE * GIWA_COLUMNS), (v * slopeLen) / (TILE * GIWA_ROWS));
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

  const eaveY = -0.18;
  const tL = new T.Vector3(-rHalf, height, 0);
  const tR = new T.Vector3(rHalf, height, 0);
  const tRF = new T.Vector3(rHalf, height, 0.005);
  const tRB = new T.Vector3(rHalf, height, -0.005);
  const tLF = new T.Vector3(-rHalf, height, 0.005);
  const tLB = new T.Vector3(-rHalf, height, -0.005);
  const bFL = new T.Vector3(-halfW, eaveY, halfD);
  const bFR = new T.Vector3(halfW, eaveY, halfD);
  const bBL = new T.Vector3(-halfW, eaveY, -halfD);
  const bBR = new T.Vector3(halfW, eaveY, -halfD);

  addSlope(tL, tR, bFL, bFR, false);
  addSlope(tR, tL, bBR, bBL, false);
  addSlope(tRF, tRB, bFR, bBR, true);
  addSlope(tLB, tLF, bBL, bFL, true);

  // Solid underside eave soffit closure so the roof reads as a substantial timber-backed Korean Giwa structure
  const soffitIdx = positions.length / 3;
  const sW = halfW - 0.14;
  const sD = halfD - 0.14;
  const sY = eaveY + 0.04;
  // A fan from the centre whose rim follows the lifted corners
  positions.push(0, sY, 0);
  uvs.push(0.02, 0.02);
  const rim = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]].flatMap(([x0, z0, x1, z1]) =>
    Array.from({ length: segU }, (_, i) => [T.MathUtils.lerp(x0, x1, i / segU), T.MathUtils.lerp(z0, z1, i / segU), Math.abs((i / segU) * 2 - 1)])
  );
  rim.forEach(([rx, rz, edge], i) => {
    positions.push(rx * sW, sY + eaveLift(edge) * 0.92, rz * sD);
    uvs.push(0.02, 0.02);
    indices.push(soffitIdx, soffitIdx + 1 + ((i + 1) % rim.length), soffitIdx + 1 + i);
  });

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.eave = { halfW, halfD, width, depth, y: eaveY, lift: height * 0.24, pow: 3, flare: 0.14, ridgeHalf: rHalf, height }; // for the Winter lights and palaceRoofs.js
  return geo;
}

export function createSignboardTexture(titleKr, titleEn) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181820';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#e0bc62';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = '#9c3228';
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, 460, 204);

  ctx.fillStyle = '#f8dfa0';
  ctx.textAlign = 'center';
  ctx.font = '700 84px Georgia, "Noto Serif KR", serif';
  ctx.fillText(titleKr, 256, 136);
  ctx.fillStyle = '#ebe2ce';
  ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(titleEn, 256, 198);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function addBox(parent, w, h, d, x, y, z, mat, cast = true, recv = true) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

export function addPalaceColumn(parent, x, baseY, z, height, radius, pillarMat, stoneMat) {
  addBox(parent, radius * 2.9, 0.26, radius * 2.9, x, baseY + 0.13, z, stoneMat, true, true);
  const col = new T.Mesh(new T.CylinderGeometry(radius * 0.88, radius, height - 0.24, 12), pillarMat);
  col.position.set(x, baseY + 0.24 + (height - 0.24) * 0.5, z);
  col.castShadow = true;
  col.receiveShadow = true;
  parent.add(col);
  return col;
}

export function addBalustradeRun(parent, x0, z0, x1, z1, baseY, stoneMat, stoneDarkMat) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.3) return;
  const ang = Math.atan2(dx, dz);
  const g = new T.Group();
  g.position.set((x0 + x1) * 0.5, baseY, (z0 + z1) * 0.5);
  g.rotation.y = ang;

  addBox(g, 0.28, 0.16, len, 0, 0.08, 0, stoneDarkMat, true, true);
  addBox(g, 0.26, 0.14, len, 0, 0.74, 0, stoneMat, true, true);
  addBox(g, 0.14, 0.12, len, 0, 0.42, 0, stoneMat, false, true);

  const posts = Math.max(2, Math.round(len / 2.3) + 1);
  for (let i = 0; i < posts; i++) {
    const pz = -len * 0.5 + (i / (posts - 1)) * len;
    addBox(g, 0.32, 0.90, 0.32, 0, 0.45, pz, stoneMat, true, true);
    const finial = new T.Mesh(new T.SphereGeometry(0.15, 8, 6), stoneMat);
    finial.scale.set(1, 1.25, 1);
    finial.position.set(0, 0.98, pz);
    g.add(finial);
  }
  parent.add(g);
}

export function addWallColliders(colliders, x0, z0, x1, z1, radius = 0.55) {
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

export function addStoneLantern(parent, x, baseY, z, materials, colliders, lights) {
  const { stoneMat, stoneDarkMat, shojiMat } = materials;
  addBox(parent, 0.88, 0.24, 0.88, x, baseY + 0.12, z, stoneDarkMat, true, true);
  const shaft = new T.Mesh(new T.CylinderGeometry(0.17, 0.21, 1.42, 8), stoneMat);
  shaft.position.set(x, baseY + 0.92, z);
  shaft.castShadow = true;
  parent.add(shaft);
  addBox(parent, 0.66, 0.14, 0.66, x, baseY + 1.68, z, stoneMat, true, true);
  const core = new T.Mesh(new T.BoxGeometry(0.40, 0.44, 0.40), shojiMat);
  core.position.set(x, baseY + 1.98, z);
  parent.add(core);
  const cap = new T.Mesh(new T.ConeGeometry(0.60, 0.38, 4), stoneDarkMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.set(x, baseY + 2.38, z);
  cap.castShadow = true;
  parent.add(cap);
  if (colliders) colliders.push({ x, z, r: 0.50 });
  if (lights) lights.push({ x, y: baseY + 2.02, z, color: '#ffd592', intensity: 1.05, distance: 10.0, decay: 1.8 });
}

/**
 * Sculpted Stylized Korean Stone Guardian Beast (Haetae lion at Gwanghwamun / Cheonrok at Yeongjegyo)
 */
export function addStoneGuardianBeast(parent, x, baseY, z, rotY, scale, materials, colliders) {
  const { stoneMat, stoneDarkMat } = materials;
  const g = new T.Group();
  g.position.set(x, baseY, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  // Two-tier carved granite pedestal
  addBox(g, 1.95, 0.42, 2.35, 0, 0.21, 0, stoneDarkMat, true, true);
  addBox(g, 1.55, 0.88, 1.95, 0, 0.86, 0, stoneMat, true, true);
  addBox(g, 1.72, 0.16, 2.12, 0, 1.36, 0, stoneDarkMat, true, true);

  // Seated mythical lion body, muscular chest, mane, proud head, and curled tail
  const body = new T.Mesh(new T.SphereGeometry(0.56, 12, 10), stoneMat);
  body.scale.set(0.95, 1.05, 1.35);
  body.position.set(0, 1.96, -0.08);
  body.castShadow = true;
  g.add(body);

  const chest = new T.Mesh(new T.SphereGeometry(0.48, 12, 10), stoneMat);
  chest.position.set(0, 2.28, 0.30);
  chest.castShadow = true;
  g.add(chest);

  const head = new T.Mesh(new T.SphereGeometry(0.40, 12, 10), stoneMat);
  head.scale.set(1.02, 0.96, 1.12);
  head.position.set(0, 2.74, 0.44);
  head.castShadow = true;
  g.add(head);

  // Curly carved mane crown & snout
  const snout = new T.Mesh(new T.BoxGeometry(0.36, 0.24, 0.30), stoneMat);
  snout.position.set(0, 2.66, 0.78);
  g.add(snout);
  for (let i = -2; i <= 2; i++) {
    const curl = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), stoneDarkMat);
    curl.position.set(i * 0.18, 2.96 - Math.abs(i) * 0.06, 0.26);
    g.add(curl);
  }
  // Sturdy forelegs & hind haunches
  for (const sx of [-0.30, 0.30]) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 0.85, 8), stoneMat);
    leg.position.set(sx, 1.84, 0.44);
    leg.castShadow = true;
    g.add(leg);
    const haunch = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), stoneMat);
    haunch.position.set(sx * 1.15, 1.72, -0.45);
    g.add(haunch);
  }
  const tail = new T.Mesh(new T.TorusGeometry(0.24, 0.08, 6, 12, Math.PI * 1.3), stoneDarkMat);
  tail.rotation.y = Math.PI / 2;
  tail.position.set(0, 1.98, -0.78);
  g.add(tail);

  parent.add(g);
  if (colliders) colliders.push({ x, z, r: 1.15 * scale });
  return g;
}

/**
 * Modular Gyeongbokgung Haenggak (행각) Covered Corridor Bay.
 * Oriented along local Z (length = bayLen), open colonnade facing local +X.
 */
export function addHaenggakBay(parent, cx, baseY, cz, bayLen, halfW, deckH, rotY, materials, lights, hasLantern = false) {
  const {
    stoneMat,
    stoneDarkMat,
    woodMat,
    woodDarkMat,
    palaceRoofMat,
    roofTileMat,
    palaceHanjiMat,
    shojiMat,
    vermilionPillarMat,
    dancheongBeamMat,
    dancheongSageMat,
    palacePlasterMat
  } = materials;
  const pRoof = palaceRoofMat || roofTileMat;

  const bay = new T.Group();
  bay.position.set(cx, baseY, cz);
  bay.rotation.y = rotY;
  const wallH = 3.25;

  // Granite plinth + step + warm timber gallery deck
  addBox(bay, halfW * 2 + 0.24, deckH, bayLen + 0.04, 0, deckH * 0.5, 0, stoneDarkMat, true, true);
  addBox(bay, 0.58, deckH * 0.5, bayLen + 0.02, halfW + 0.28, deckH * 0.25, 0, stoneMat, false, true);
  addBox(bay, halfW * 2 - 0.16, 0.08, bayLen + 0.02, 0.04, deckH + 0.02, 0, woodMat, false, true);

  // Back plaster wall + glowing changsal lattice window
  addBox(bay, 0.30, wallH, bayLen + 0.02, -halfW + 0.16, deckH + wallH * 0.5, 0, palacePlasterMat, true, true);
  addBox(bay, 0.12, 1.42, bayLen * 0.54, -halfW + 0.33, deckH + 1.66, 0, palaceHanjiMat, false, false);
  addBox(bay, 0.18, 0.12, bayLen * 0.58, -halfW + 0.33, deckH + 2.40, 0, woodDarkMat, false, false);
  addBox(bay, 0.18, 0.12, bayLen * 0.58, -halfW + 0.33, deckH + 0.92, 0, woodDarkMat, false, false);

  // Vermilion front colonnade & back timber frame + transverse Dancheong tie-beam
  for (const sz of [-bayLen * 0.48, bayLen * 0.48]) {
    addPalaceColumn(bay, halfW - 0.24, deckH, sz, wallH, 0.15, vermilionPillarMat, stoneMat);
    addBox(bay, 0.24, wallH, 0.24, -halfW + 0.24, deckH + wallH * 0.5, sz, vermilionPillarMat, true, true);
    addBox(bay, halfW * 2.0, 0.28, 0.24, 0, deckH + wallH - 0.14, sz, dancheongBeamMat, true, false);
  }

  // Longitudinal Dancheong lintel & cornice
  addBox(bay, 0.36, 0.40, bayLen + 0.06, halfW - 0.24, deckH + wallH - 0.14, 0, dancheongBeamMat, true, true);
  addBox(bay, 0.46, 0.18, bayLen + 0.06, halfW - 0.18, deckH + wallH + 0.14, 0, dancheongSageMat, true, false);

  // Pitched curved Giwa corridor roof + ridge beam
  const roofW = halfW * 2 + 1.65;
  const roofSlopeW = roofW * 0.56;
  const roofY = deckH + wallH + 0.64;
  for (const side of [-1, 1]) {
    const slope = new T.Mesh(new T.BoxGeometry(roofSlopeW, 0.14, bayLen + 0.14), pRoof);
    slope.position.set(side * (roofSlopeW * 0.45), roofY - 0.14, 0);
    slope.rotation.z = -side * 0.36;
    slope.castShadow = true;
    slope.receiveShadow = true;
    slope.userData.tileSlab = { side, along: 'z', w: roofSlopeW, t: 0.14, len: bayLen, rafters: true }; // see palaceRoofs.js
    bay.add(slope);
  }
  const ridge = addBox(bay, 0.38, 0.28, bayLen + 0.16, 0, roofY + 0.40, 0, stoneDarkMat, true, false);
  ridge.userData.tileRidge = { along: 'z', w: 0.38, h: 0.28, len: bayLen };

  if (hasLantern) {
    const lx = halfW - 0.24;
    const ly = deckH + wallH - 0.74;
    addBox(bay, 0.04, 0.40, 0.04, lx, ly + 0.38, 0, woodDarkMat, false, false);
    const lCore = new T.Mesh(new T.CylinderGeometry(0.16, 0.14, 0.38, 8), shojiMat);
    lCore.position.set(lx, ly, 0);
    bay.add(lCore);
    addBox(bay, 0.36, 0.06, 0.36, lx, ly + 0.20, 0, woodDarkMat, false, false);
    addBox(bay, 0.32, 0.06, 0.32, lx, ly - 0.20, 0, woodDarkMat, false, false);

    if (lights) {
      const worldPos = new T.Vector3(lx, baseY + ly, 0)
        .applyAxisAngle(new T.Vector3(0, 1, 0), rotY)
        .add(new T.Vector3(cx, 0, cz));
      lights.push({ x: worldPos.x, y: worldPos.y, z: worldPos.z, color: '#ffcf86', intensity: 1.0, distance: 9.5, decay: 1.8 });
    }
  }

  parent.add(bay);
  return bay;
}

/**
 * Reusable Royal Ceremonial Triple-Portal Gatehouse (used for Heungnyemun & Geunjeongmun).
 */
export function addCeremonialRoyalGate(parent, { x, z, baseY, halfX, halfZ, titleKr, titleEn, doubleRoof = true }, materials, colliders, lights, dynamicMeshes) {
  const {
    stoneMat,
    stoneDarkMat,
    palaceRoofMat,
    roofTileMat,
    palaceHanjiMat,
    vermilionPillarMat,
    dancheongBeamMat,
    dancheongVermilionMat
  } = materials;
  const pRoof = palaceRoofMat || roofTileMat;

  const g = new T.Group();
  g.position.set(x, baseY, z);
  const w = halfX * 2;
  const d = halfZ * 2;

  // Granite raised threshold piers flanking 3 wide walkable ceremonial portals
  const pierXs = [-halfX + 0.85, -2.55, 2.55, halfX - 0.85];
  const colH = 3.85;
  pierXs.forEach((px, idx) => {
    const pw = idx === 0 || idx === 3 ? 1.55 : 1.15;
    addBox(g, pw, 0.65, d, px, 0.325, 0, stoneDarkMat, true, true);
    addPalaceColumn(g, px, 0.65, d * 0.36, colH, 0.20, vermilionPillarMat, stoneMat);
    addPalaceColumn(g, px, 0.65, -d * 0.36, colH, 0.20, vermilionPillarMat, stoneMat);
    addBox(g, pw * 0.88, colH - 0.4, 0.26, px, 0.65 + (colH - 0.4) * 0.5, 0, dancheongVermilionMat, true, true);
    addWallColliders(colliders, x + px, z - d * 0.38, x + px, z + d * 0.38, pw * 0.48);
  });

  // Dancheong upper lintel + carved wooden roof brackets
  const topY = 0.65 + colH;
  addBox(g, w + 0.4, 0.68, d * 0.92, 0, topY - 0.14, 0, dancheongBeamMat, true, true);

  if (doubleRoof) {
    const lowerR = new T.Mesh(createPalaceRoofGeometry(w + 0.4, d + 0.3, 1.55, 1.35, w * 0.68), pRoof);
    lowerR.position.set(0, topY + 0.08, 0);
    lowerR.castShadow = true;
    lowerR.receiveShadow = true;
    g.add(lowerR);

    addBox(g, w * 0.72, 1.25, d * 0.58, 0, topY + 1.48, 0, dancheongBeamMat, true, false);
    addBox(g, w * 0.68, 0.72, d * 0.60, 0, topY + 1.42, 0, palaceHanjiMat, false, false);

    const upperR = new T.Mesh(createPalaceRoofGeometry(w * 0.76, d * 0.66, 2.25, 1.25, w * 0.52), pRoof);
    upperR.position.set(0, topY + 1.78, 0);
    upperR.castShadow = true;
    upperR.receiveShadow = true;
    g.add(upperR);
    addBox(g, w * 0.56, 0.34, 0.36, 0, topY + 4.05, 0, stoneDarkMat, true, false);
  } else {
    const roof = new T.Mesh(createPalaceRoofGeometry(w + 0.4, d + 0.4, 2.25, 1.35, w * 0.66), pRoof);
    roof.position.set(0, topY + 0.10, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);
    addBox(g, w * 0.68, 0.32, 0.34, 0, topY + 2.38, 0, stoneDarkMat, true, false);
  }

  // Golden Royal Signboards on South & North facades
  const signMat = new T.MeshStandardMaterial({
    map: createSignboardTexture(titleKr, titleEn),
    roughness: 0.42,
    metalness: 0.26
  });
  for (const side of [-1, 1]) {
    const sign = new T.Mesh(new T.PlaneGeometry(2.5, 1.25), signMat);
    sign.position.set(0, doubleRoof ? topY + 1.38 : topY - 0.16, side * (doubleRoof ? d * 0.34 + 0.22 : d * 0.48 + 0.14));
    if (side < 0) sign.rotation.y = Math.PI;
    g.add(sign);
    dynamicMeshes.push(sign);
  }

  lights.push({ x, y: baseY + 3.4, z: z + 2.2, color: '#ffcf86', intensity: 1.15, distance: 12, decay: 1.8 });
  lights.push({ x, y: baseY + 3.4, z: z - 2.2, color: '#ffcf86', intensity: 1.15, distance: 12, decay: 1.8 });
  parent.add(g);
  return g;
}
