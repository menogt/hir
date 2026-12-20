import * as T from 'three';
import { PALACE_LAYOUT } from '../../layout.js';
import {
  createPalaceRoofGeometry,
  createSignboardTexture,
  addBox,
  addPalaceColumn,
  addBalustradeRun,
  addWallColliders,
  addStoneLantern
} from './palaceShared.js';

/**
 * Zone 4A (West Wing): Gyeonghoeru (경회루) — Grand 2-Story Floating Royal Water Banquet Pavilion
 * Elevated on 24 tall square granite pillars rising from a square lotus lake, reached via 3 stone bridges
 * and a walkable grand timber staircase up to the breezy 2nd-floor open-air balcony deck!
 */
export function buildGyeonghoeruWing(parent, baseY, materials, colliders, lights, dynamicMeshes) {
  const gh = PALACE_LAYOUT.gyeonghoeru;
  const {
    stoneMat,
    stoneDarkMat,
    woodMat,
    woodDarkMat,
    roofTileMat,
    palaceRoofMat,
    shojiMat,
    bakseokMat,
    vermilionPillarMat,
    dancheongBeamMat,
    dancheongVermilionMat,
    brassMat
  } = materials;
  const pRoof = palaceRoofMat || roofTileMat;

  const wg = new T.Group();
  wg.name = 'GyeonghoeruWaterPavilion';

  // East lakeside promenade plaza linking West Haenggak Side Arch (x=-28, z=54) to Gyeonghoeru bridges (x=-31)
  const prom = new T.Mesh(new T.PlaneGeometry(5.5, 42), bakseokMat);
  prom.rotation.x = -Math.PI / 2;
  prom.position.set(-30.2, baseY + 0.025, gh.pondCz);
  prom.receiveShadow = true;
  wg.add(prom);

  // Square Cut-Granite Lotus Lake Embankment Quay Walls
  const px0 = gh.pondCx - gh.pondHalfX;
  const px1 = gh.pondCx + gh.pondHalfX;
  const pz0 = gh.pondCz - gh.pondHalfZ;
  const pz1 = gh.pondCz + gh.pondHalfZ;
  const wallT = 0.95;
  addBox(wg, gh.pondHalfX * 2 + wallT * 2, 1.35, wallT, gh.pondCx, baseY - 0.55, pz0 - wallT * 0.5, stoneDarkMat, true, true);
  addBox(wg, gh.pondHalfX * 2 + wallT * 2, 1.35, wallT, gh.pondCx, baseY - 0.55, pz1 + wallT * 0.5, stoneDarkMat, true, true);
  addBox(wg, wallT, 1.35, gh.pondHalfZ * 2, px0 - wallT * 0.5, baseY - 0.55, gh.pondCz, stoneDarkMat, true, true);
  addBox(wg, wallT, 1.35, gh.pondHalfZ * 2, px1 + wallT * 0.5, baseY - 0.55, gh.pondCz, stoneDarkMat, true, true);

  // 3 Walkable Carved Granite Bridges connecting the East Shore (-31.0) to Gyeonghoeru Island (-40.6)
  gh.bridgeZs.forEach((bz) => {
    const bLen = gh.bridgeX1 - gh.bridgeX0;
    const bMidX = (gh.bridgeX0 + gh.bridgeX1) * 0.5;
    addBox(wg, bLen + 0.6, 0.28, gh.bridgeHalfW * 2, bMidX, baseY + 0.26, bz, stoneMat, true, true);
    // Bridge support stone piers in the lotus lake
    for (const pierX of [gh.bridgeX0 + bLen * 0.33, gh.bridgeX0 + bLen * 0.67]) {
      addBox(wg, 0.55, 1.25, gh.bridgeHalfW * 1.8, pierX, baseY - 0.42, bz, stoneDarkMat, true, true);
    }
    for (const side of [-1, 1]) {
      addBalustradeRun(wg, gh.bridgeX0 + 0.3, bz + side * (gh.bridgeHalfW - 0.14), gh.bridgeX1 - 0.2, bz + side * (gh.bridgeHalfW - 0.14), baseY + 0.38, stoneMat, stoneDarkMat);
    }
  });

  // Lakeside Stone Lanterns welcoming visitors to the 3 bridges
  addStoneLantern(wg, -30.6, baseY, 44.5, materials, colliders, lights);
  addStoneLantern(wg, -30.6, baseY, 61.5, materials, colliders, lights);

  // Pavilion Granite Island Plinth rising from the center of the Lotus Lake
  const hW = gh.hallHalfX * 2; // 14.8m
  const hD = gh.hallHalfZ * 2; // 19.2m
  addBox(wg, hW + 1.2, 1.45, hD + 1.2, gh.hallCx, baseY + gh.floor1Y - 0.725, gh.hallCz, stoneMat, true, true);

  // 24 Monumental Square Granite Pillars (4 along X × 6 along Z — leaving South Staircase lane 100% clear!)
  const f1Y = baseY + gh.floor1Y;
  const f2Y = baseY + gh.floor2Y;
  const pillarH = gh.floor2Y - gh.floor1Y;
  for (let ix = 0; ix < 4; ix++) {
    const px = gh.hallCx - gh.hallHalfX + 0.72 + (ix / 3) * (hW - 1.44);
    for (let iz = 0; iz < 6; iz++) {
      // Keep the grand staircase lane (z = 60.2 +/- 1.05, x = -46.2..-41.4) 100% unobstructed!
      if (iz === 5 && (ix === 1 || ix === 2)) continue;
      const pz = gh.hallCz - gh.hallHalfZ + 0.62 + (iz / 5) * (hD - 1.24);
      addBox(wg, 0.78, 0.26, 0.78, px, f1Y + 0.13, pz, stoneDarkMat, true, true);
      // Terminate 1F granite shafts cleanly at the UNDERSIDE of the 2F wooden slab (f2Y - 0.34) — zero deck Z-fighting!
      const shaftH = Math.max(0.5, pillarH - 0.58);
      addBox(wg, 0.54, shaftH, 0.54, px, f1Y + 0.24 + shaftH * 0.5, pz, stoneMat, true, true);
    }
  }

  // Walkable Grand Royal Timber Staircase (South Bay: climbs cleanly from f1Y at x=-41.4 to f2Y at x=-46.2)
  const steps = 14;
  const stLen = gh.stairX1 - gh.stairX0;
  const stStepW = stLen / steps;
  for (let s = 0; s < steps; s++) {
    const f = (s + 1) / steps;
    const sx = gh.stairX1 - (s + 0.5) * stStepW;
    const sy = T.MathUtils.lerp(f1Y, f2Y, f);
    addBox(wg, stStepW + 0.08, 0.18, gh.stairHalfZ * 1.9, sx, sy - 0.09, gh.stairZ, woodDarkMat, true, true);
  }
  // Staircase crimson handrails (both sides, rising cleanly to the open upper landing)
  const stMidX = (gh.stairX0 + gh.stairX1) * 0.5;
  const stMidY = (f1Y + f2Y) * 0.5 + 0.55;
  const stPitch = Math.atan2(f2Y - f1Y, stLen);
  for (const side of [-1, 1]) {
    const rail = new T.Mesh(new T.BoxGeometry(Math.hypot(stLen, f2Y - f1Y), 0.14, 0.14), vermilionPillarMat);
    rail.position.set(stMidX, stMidY, gh.stairZ + side * (gh.stairHalfZ - 0.06));
    rail.rotation.z = -stPitch;
    wg.add(rail);
  }

  // 2ND-FLOOR OPEN-AIR ROYAL BANQUET HALL DECK (y = f2Y, zero overlap between main deck & west landing apron!)
  const mainDeckD = hD - 3.6;
  const mainDeckCz = gh.hallCz - 1.8;
  addBox(wg, hW + 0.4, 0.34, mainDeckD, gh.hallCx, f2Y - 0.17, mainDeckCz, woodMat, true, true);
  // West landing apron strictly south of mainDeck (zero coplanar Z-fighting!)
  const apronD = 3.6;
  const apronCz = gh.hallCz + gh.hallHalfZ - apronD * 0.5;
  addBox(wg, 9.2, 0.34, apronD, gh.hallCx - gh.hallHalfX + 4.6, f2Y - 0.17, apronCz, woodMat, true, true);

  // Ornate Crimson Wooden Balcony Railings (Gyeran-nangan) — cleanly split around the stairwell opening!
  const railY = f2Y + 0.46;
  // North, West, and East perimeter guardrails (East ends cleanly before the south stairwell!)
  addBox(wg, hW + 0.1, 0.16, 0.18, gh.hallCx, railY + 0.34, gh.hallCz - gh.hallHalfZ + 0.12, dancheongVermilionMat, true, false);
  addBox(wg, 0.18, 0.16, hD + 0.1, gh.hallCx - gh.hallHalfX + 0.12, railY + 0.34, gh.hallCz, dancheongVermilionMat, true, false);
  addBox(wg, 0.18, 0.16, mainDeckD, gh.hallCx + gh.hallHalfX - 0.12, railY + 0.34, mainDeckCz, dancheongVermilionMat, true, false);
  // South guardrail ONLY along the west upper landing (stops BEFORE the stairwell at x = -46.3!)
  addBox(wg, 9.0, 0.16, 0.18, gh.hallCx - gh.hallHalfX + 4.5, railY + 0.34, gh.hallCz + gh.hallHalfZ - 0.12, dancheongVermilionMat, true, false);
  // North safety rail guarding the stairwell edge on 2nd floor
  addBox(wg, 5.4, 0.14, 0.14, gh.stairX0 + 2.7, railY + 0.30, gh.stairZ - gh.stairHalfZ - 0.14, dancheongVermilionMat, true, false);

  // 2nd-Floor Vermilion Colonnade Pillars + Painted Dancheong Ceiling Beams & Solid Ceiling Soffit
  const upperColH = 3.85;
  for (let ix = 0; ix < 4; ix++) {
    const px = gh.hallCx - gh.hallHalfX + 0.72 + (ix / 3) * (hW - 1.44);
    for (let iz = 0; iz < 6; iz++) {
      if (ix > 0 && ix < 3 && iz > 0 && iz < 5) continue;
      if (iz === 5 && (ix === 1 || ix === 2)) continue; // Keep upper stairwell bay open!
      const pz = gh.hallCz - gh.hallHalfZ + 0.62 + (iz / 5) * (hD - 1.24);
      addPalaceColumn(wg, px, f2Y, pz, upperColH, 0.19, vermilionPillarMat, stoneMat);
    }
  }
  addBox(wg, hW + 0.3, 0.72, hD + 0.3, gh.hallCx, f2Y + upperColH - 0.12, gh.hallCz, dancheongBeamMat, true, true);

  // Monumental Sweeping Paljak Giwa Roof crowning Gyeonghoeru (width=hD, depth=hW BEFORE 90-deg Y-rotation so it seats 100% FLUSH!)
  const ghRoof = new T.Mesh(createPalaceRoofGeometry(hD + 0.6, hW + 0.6, 3.35, 1.55, 11.6), pRoof);
  ghRoof.position.set(gh.hallCx, f2Y + upperColH - 0.04, gh.hallCz);
  ghRoof.rotation.y = Math.PI / 2;
  ghRoof.castShadow = true;
  ghRoof.receiveShadow = true;
  wg.add(ghRoof);
  addBox(wg, 0.46, 0.46, 11.8, gh.hallCx, f2Y + upperColH + 3.32, gh.hallCz, stoneDarkMat, true, false);

  // Golden Signboard facing East toward the Palace Courtyard
  const ghSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('慶會樓', 'GYEONGHOERU PAVILION'),
    roughness: 0.42,
    metalness: 0.26
  });
  const ghSign = new T.Mesh(new T.PlaneGeometry(2.6, 1.25), ghSignMat);
  ghSign.position.set(gh.hallCx + gh.hallHalfX + 0.14, f2Y + upperColH - 1.12, gh.hallCz);
  ghSign.rotation.y = Math.PI / 2;
  wg.add(ghSign);
  dynamicMeshes.push(ghSign);

  // Royal Banquet Hall Furnishings: Hwamunseok woven rush mat + Soban tea table + celadon vessels + silk cushions (cleanly stacked heights, zero Z-fighting!)
  addBox(wg, 6.2, 0.04, 8.4, gh.hallCx + 1.8, f2Y + 0.04, gh.hallCz - 0.6, materials.palacePlasterMat, false, true);
  addBox(wg, 5.8, 0.04, 8.0, gh.hallCx + 1.8, f2Y + 0.085, gh.hallCz - 0.6, dancheongVermilionMat, false, true);
  const tableX = gh.hallCx + 4.35;
  addBox(wg, 1.15, 0.36, 2.8, tableX, f2Y + 0.20, gh.hallCz - 0.4, woodDarkMat, true, true);
  // Brass kettle & celadon tea bowls atop the banquet table
  const pot = new T.Mesh(new T.SphereGeometry(0.18, 10, 8), brassMat);
  pot.position.set(tableX, f2Y + 0.52, gh.hallCz - 0.4);
  wg.add(pot);
  for (const bz of [-0.95, 0.15]) {
    const bowl = new T.Mesh(new T.CylinderGeometry(0.10, 0.07, 0.10, 10), stoneMat);
    bowl.position.set(tableX - 0.15, f2Y + 0.43, gh.hallCz + bz);
    wg.add(bowl);
  }
  for (const cz of [gh.hallCz - 2.2, gh.hallCz + 1.4]) {
    const cush = new T.Mesh(new T.BoxGeometry(0.95, 0.14, 0.95), brassMat);
    cush.position.set(gh.hallCx + 3.1, f2Y + 0.10, cz);
    wg.add(cush);
  }
  // 4 Warm Hanging Banquet Lanterns illuminating the 2nd Floor
  for (const lx of [gh.hallCx - 2.6, gh.hallCx + 2.8]) {
    for (const lz of [gh.hallCz - 4.8, gh.hallCz + 4.8]) {
      const lCore = new T.Mesh(new T.CylinderGeometry(0.22, 0.18, 0.48, 8), shojiMat);
      lCore.position.set(lx, f2Y + upperColH - 0.95, lz);
      wg.add(lCore);
      addBox(wg, 0.04, 0.55, 0.04, lx, f2Y + upperColH - 0.45, lz, woodDarkMat, false, false);
      lights.push({ x: lx, y: f2Y + upperColH - 0.95, z: lz, color: '#ffcf86', intensity: 1.15, distance: 13, decay: 1.8 });
    }
  }

  parent.add(wg);
  return wg;
}

/**
 * Zone 4B (East Wing): Donggung (동궁 — Crown Prince's Residence, Jaseondang Study)
 * & Amisan (아미산) 3-Tier Stepped Granite Flower Terraces with 4 National-Treasure Hexagonal Terracotta Chimneys!
 */
export function buildDonggungWing(parent, baseY, materials, colliders, lights, dynamicMeshes) {
  const dg = PALACE_LAYOUT.donggung;
  const {
    stoneMat,
    stoneDarkMat,
    woodMat,
    woodDarkMat,
    roofTileMat,
    palaceRoofMat,
    palaceHanjiMat,
    shojiMat,
    bakseokMat,
    vermilionPillarMat,
    dancheongBeamMat,
    kkotdamMat,
    brassMat
  } = materials;
  const pRoof = palaceRoofMat || roofTileMat;

  const eg = new T.Group();
  eg.name = 'DonggungResidenceAndAmisan';

  // Paved Royal Residence Courtyard connecting East Haenggak Arch (x=28, z=54) -> Jaseondang -> Woljimun (x=44, z=26.2)
  const dgPlaza = new T.Mesh(new T.PlaneGeometry(34, 52), bakseokMat);
  dgPlaza.rotation.x = -Math.PI / 2;
  dgPlaza.position.set(46.5, baseY + 0.022, 52.0);
  dgPlaza.receiveShadow = true;
  eg.add(dgPlaza);

  // Flagstone garden walkway leading north from Donggung straight through Woljimun gate toward Moonlight Swan Lake!
  addBox(eg, 2.8, 0.08, 22.0, PALACE_LAYOUT.huwonGate.eastGateX, baseY + 0.04, 34.0, stoneMat, false, true);

  // 1. VISITABLE CROWN PRINCE STUDY HALL (Jaseondang · 資善堂) at (46.5, 54.5)
  const hx = dg.hallX;
  const hz = dg.hallZ;
  const hW = dg.hallHalfX * 2; // 12.4m
  const hD = dg.hallHalfZ * 2; // 8.0m
  const fY = dg.hallFloorY;    // 0.72m
  const colH = 3.45;
  const studyG = new T.Group();
  studyG.position.set(hx, baseY, hz);

  // Raised cut-granite plinth + front granite staircase + warm Daecheongmaru wooden veranda
  addBox(studyG, hW + 0.6, fY, hD + 0.6, 0, fY * 0.5, 0, stoneMat, true, true);
  addBox(studyG, hW + 0.2, 0.08, hD + 0.2, 0, fY + 0.02, 0, woodMat, false, true);
  for (let s = 0; s < 4; s++) {
    const sh = fY * ((s + 1) / 4);
    addBox(studyG, 3.8, sh, 0.36, 0, sh * 0.5, dg.hallHalfZ + 1.35 - s * 0.34, stoneDarkMat, true, true);
  }

  // Vermilion timber columns + glowing Hanji lattice walls (wide open south entrance)
  [-5.8, -2.2, 2.2, 5.8].forEach((px) => {
    addPalaceColumn(studyG, px, fY, dg.hallHalfZ - 0.35, colH, 0.17, vermilionPillarMat, stoneMat);
    addPalaceColumn(studyG, px, fY, -dg.hallHalfZ + 0.35, colH, 0.17, vermilionPillarMat, stoneMat);
    colliders.push({ x: hx + px, z: hz + dg.hallHalfZ - 0.35, r: 0.30 });
    colliders.push({ x: hx + px, z: hz - dg.hallHalfZ + 0.35, r: 0.30 });
  });
  addBox(studyG, 0.22, colH - 0.4, hD - 0.8, -5.8, fY + (colH - 0.4) * 0.5, 0, palaceHanjiMat, true, true);
  addBox(studyG, 0.22, colH - 0.4, hD - 0.8, 5.8, fY + (colH - 0.4) * 0.5, 0, palaceHanjiMat, true, true);
  addBox(studyG, hW - 0.8, colH - 0.4, 0.22, 0, fY + (colH - 0.4) * 0.5, -dg.hallHalfZ + 0.35, palaceHanjiMat, true, true);
  for (const side of [-1, 1]) {
    addBox(studyG, 3.4, colH - 0.4, 0.22, side * 4.0, fY + (colH - 0.4) * 0.5, dg.hallHalfZ - 0.35, palaceHanjiMat, true, true);
    addWallColliders(colliders, hx + side * 2.4, hz + dg.hallHalfZ - 0.35, hx + side * 5.8, hz + dg.hallHalfZ - 0.35, 0.36);
  }
  addWallColliders(colliders, hx - 5.8, hz - dg.hallHalfZ + 0.35, hx + 5.8, hz - dg.hallHalfZ + 0.35, 0.36);
  addWallColliders(colliders, hx - 5.8, hz - dg.hallHalfZ + 0.35, hx - 5.8, hz + dg.hallHalfZ - 0.35, 0.36);
  addWallColliders(colliders, hx + 5.8, hz - dg.hallHalfZ + 0.35, hx + 5.8, hz + dg.hallHalfZ - 0.35, 0.36);

  // Dancheong frieze + solid interior ceiling + sweeping charcoal Paljak Giwa roof + Royal Study Signboard
  addBox(studyG, hW - 0.1, 0.24, hD - 0.1, 0, fY + colH - 0.24, 0, dancheongBeamMat, false, true);
  addBox(studyG, hW + 0.25, 0.56, hD + 0.25, 0, fY + colH - 0.08, 0, dancheongBeamMat, true, true);
  const stRoof = new T.Mesh(createPalaceRoofGeometry(hW + 0.6, hD + 0.6, 2.75, 1.45, 7.6), pRoof);
  stRoof.position.set(0, fY + colH - 0.04, 0);
  stRoof.castShadow = true;
  stRoof.receiveShadow = true;
  studyG.add(stRoof);
  addBox(studyG, 7.8, 0.36, 0.36, 0, fY + colH + 2.74, 0, stoneDarkMat, true, false);

  const dgSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('資善堂', 'DONGGUNG STUDY'),
    roughness: 0.44,
    metalness: 0.24
  });
  const dgSign = new T.Mesh(new T.PlaneGeometry(2.1, 1.0), dgSignMat);
  dgSign.position.set(0, fY + colH - 0.92, dg.hallHalfZ - 0.16);
  studyG.add(dgSign);
  dynamicMeshes.push(dgSign);

  // Cozy Interior Calligraphy Desk + Glowing Paper Lamp + 2 Silk Study Cushions
  addBox(studyG, 2.6, 0.42, 1.15, 0, fY + 0.21, 0.45, woodDarkMat, true, true);
  const lamp = new T.Mesh(new T.BoxGeometry(0.28, 0.38, 0.28), shojiMat);
  lamp.position.set(0, fY + 0.62, 0.45);
  studyG.add(lamp);
  for (const sx of [-1.15, 1.15]) {
    const cush = new T.Mesh(new T.CylinderGeometry(0.46, 0.50, 0.14, 14), brassMat);
    cush.position.set(sx, fY + 0.08, -0.60);
    studyG.add(cush);
  }
  lights.push({ x: hx, y: baseY + fY + 2.2, z: hz, color: '#ffd99a', intensity: 1.25, distance: 12, decay: 1.8 });
  eg.add(studyG);

  // 2. AMISAN (아미산) 3-TIER STEPPED GRANITE FLOWER TERRACES & 4 HEXAGONAL TERRACOTTA CHIMNEYS (Gulttuk)!
  const amG = new T.Group();
  amG.position.set(dg.amisanX, baseY, dg.amisanZ);
  const tierSpecs = [
    { w: 18.6, d: 7.4, h: 0.52, z: 0.8 },
    { w: 16.4, d: 5.2, h: 0.52, z: 0.0 },
    { w: 14.2, d: 3.1, h: 0.52, z: -0.8 }
  ];
  const pineFoliageMat = new T.MeshStandardMaterial({ color: '#3b6a42', roughness: 0.90, flatShading: true });
  const azaleaLeafMat = new T.MeshStandardMaterial({ color: '#4d7e44', roughness: 0.90, flatShading: true });
  const azaleaBloomMat = new T.MeshStandardMaterial({ color: '#e88ca8', roughness: 0.88, flatShading: true });
  const goesokRockMat = new T.MeshStandardMaterial({ color: '#7a7772', roughness: 0.92, flatShading: true });
  let curY = 0;
  tierSpecs.forEach((t, ti) => {
    addBox(amG, t.w, t.h, t.d, 0, curY + t.h * 0.5, t.z, stoneMat, true, true);
    // Lush terraced garden soil strip
    addBox(amG, t.w - 0.5, 0.08, t.d - 0.5, 0, curY + t.h + 0.02, t.z, materials.groundMat, false, true);
    // Authentic Korean terraced flora: faceted Goesok ornamental stones, multi-lobe azalea shrubs & dwarf bonsai pines!
    const count = 7;
    for (let f = 0; f < count; f++) {
      const fx = -t.w * 0.40 + (f / (count - 1)) * (t.w * 0.80);
      const fz = t.z + t.d * 0.32;
      const topY = curY + t.h + 0.04;
      const kind = (f + ti) % 3;
      if (kind === 0) {
        // Sculpted jagged Korean Goesok garden rock
        const rock = new T.Mesh(new T.DodecahedronGeometry(0.42 + (f % 2) * 0.14, 0), goesokRockMat);
        rock.scale.set(0.85, 1.35, 0.78);
        rock.rotation.set(0.2 * f, 0.7 * f, 0.15);
        rock.position.set(fx, topY + 0.36, fz);
        rock.castShadow = true;
        amG.add(rock);
      } else if (kind === 1) {
        // Dwarf Korean Bonsai Pine with gnarled trunk & layered faceted foliage pads
        const trunk = new T.Mesh(new T.CylinderGeometry(0.06, 0.11, 0.85, 6), woodDarkMat);
        trunk.position.set(fx, topY + 0.40, fz);
        trunk.rotation.z = (f % 2 === 0 ? 1 : -1) * 0.16;
        trunk.castShadow = true;
        amG.add(trunk);
        for (const [ox, oy, oz, sc] of [[0, 0.88, 0, 0.52], [-0.28, 0.72, 0.12, 0.36], [0.26, 0.76, -0.10, 0.38]]) {
          const pad = new T.Mesh(new T.IcosahedronGeometry(sc, 0), pineFoliageMat);
          pad.scale.set(1.35, 0.52, 1.2);
          pad.position.set(fx + ox, topY + oy, fz + oz);
          pad.castShadow = true;
          amG.add(pad);
        }
      } else {
        // Multi-lobe faceted Korean Azalea shrub cluster with subtle blossom accents
        for (const [ox, oy, oz, sc] of [[0, 0.24, 0, 0.44], [-0.26, 0.18, 0.14, 0.32], [0.24, 0.20, -0.10, 0.34]]) {
          const lobe = new T.Mesh(new T.IcosahedronGeometry(sc, 0), azaleaLeafMat);
          lobe.scale.set(1.15, 0.76, 1.1);
          lobe.position.set(fx + ox, topY + oy, fz + oz);
          amG.add(lobe);
        }
        for (const [bx, by, bz] of [[-0.14, 0.42, 0.12], [0.16, 0.40, -0.06], [0.02, 0.48, 0.04]]) {
          const fl = new T.Mesh(new T.OctahedronGeometry(0.11, 0), azaleaBloomMat);
          fl.position.set(fx + bx, topY + by, fz + bz);
          amG.add(fl);
        }
      }
    }
    curY += t.h;
  });

  // 4 National-Treasure-Inspired Hexagonal Terracotta Palace Chimneys (Amisan Gulttuk) atop the top tier!
  const chimneyXs = [-5.1, -1.7, 1.7, 5.1];
  chimneyXs.forEach((cx) => {
    const ch = new T.Group();
    ch.position.set(cx, curY, -0.85);
    // Cut-granite hexagonal base plinth
    const base = new T.Mesh(new T.CylinderGeometry(0.68, 0.76, 0.55, 6), stoneDarkMat);
    base.position.y = 0.275;
    base.castShadow = true;
    ch.add(base);
    // Ornate hexagonal terracotta Kkotdam chimney shaft
    const shaft = new T.Mesh(new T.CylinderGeometry(0.56, 0.58, 2.75, 6), kkotdamMat);
    shaft.position.y = 0.55 + 1.375;
    shaft.castShadow = true;
    ch.add(shaft);
    // Miniature curved Giwa chimney roof + 4 smoke flues
    const cap = new T.Mesh(new T.ConeGeometry(0.92, 0.62, 6), pRoof);
    cap.position.y = 3.58;
    cap.castShadow = true;
    ch.add(cap);
    const flue = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 0.45, 6), stoneDarkMat);
    flue.position.y = 3.98;
    ch.add(flue);
    amG.add(ch);
  });
  addWallColliders(colliders, dg.amisanX - 9.2, dg.amisanZ - 2.6, dg.amisanX + 9.2, dg.amisanZ + 3.6, 1.4);
  eg.add(amG);

  // Courtyard Lanterns lighting Donggung Residence & Amisan Garden
  addStoneLantern(eg, 41.2, baseY, 61.5, materials, colliders, lights);
  addStoneLantern(eg, 51.8, baseY, 61.5, materials, colliders, lights);
  addStoneLantern(eg, 38.0, baseY, 47.0, materials, colliders, lights);
  addStoneLantern(eg, 55.0, baseY, 47.0, materials, colliders, lights);

  parent.add(eg);
  return eg;
}
