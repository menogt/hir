import * as T from 'three';
import { PALACE_LAYOUT } from '../../layout.js';
import {
  createPalaceRoofGeometry,
  createSignboardTexture,
  addBox,
  addPalaceColumn,
  addBalustradeRun,
  addWallColliders,
  addStoneLantern,
  addStoneGuardianBeast,
  addHaenggakBay,
  addCeremonialRoyalGate
} from './palaceShared.js';
import { buildGyeonghoeruWing, buildDonggungWing } from './palaceWings.js';

/**
 * Builds the Full-Scale 5-Zone Historical Joseon Dynasty Royal Palace Complex:
 *  - Zone 1: Gwanghwamun Fortress Gate, 5.5m Gungseong Battlement Walls, Twin Sipjagak Watchtowers & Haetae Lions
 *  - Zone 2: Heungnyemun Gate, Outer Haenggak Galleries, Geumcheon Canal, Yeongjegyo Bridge & Ceremonial Drum
 *  - Zone 3: Geunjeongmun Gate, 56m×52m Jojeong Courtyard, Double Haenggak & Monumental Geunjeongjeon Throne Hall
 *  - Zone 4A (West Wing): Gyeonghoeru 2-Story Floating Royal Water Banquet Pavilion
 *  - Zone 4B (East Wing): Donggung Crown Prince Residence & Amisan Terraced Flower Chimneys
 *  - Transition: Kkotdam Terracotta Flower Walls with 3 Gates into the restored Huwon Secret Garden & Swan Lake
 */
export function buildKoreanPalace(scene, lib) {
  const { materials } = lib;
  const group = new T.Group();
  group.name = 'GrandKoreanRoyalPalace';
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
    palaceRoofMat,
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
    dancheongVermilionMat
  } = materials;
  const pRoof = palaceRoofMat || roofTileMat;

  // ============================================================================
  // 1. COURTYARD PAVING (Split cleanly around Geumcheon Royal Canal z in [92.7, 99.3]!)
  // ============================================================================
  // Inner Jojeong Grand Courtyard Bakseok paving (z: 26.2..78.0)
  const innerCourtyard = new T.Mesh(new T.PlaneGeometry(62, 51.8), bakseokMat);
  innerCourtyard.rotation.x = -Math.PI / 2;
  innerCourtyard.position.set(0, baseY + 0.02, 52.1);
  innerCourtyard.receiveShadow = true;
  group.add(innerCourtyard);

  // North Forecourt paving between Geunjeongmun (78.0) & Geumcheon Canal north bank (92.7)
  const northForecourt = new T.Mesh(new T.PlaneGeometry(130, 14.7), bakseokMat);
  northForecourt.rotation.x = -Math.PI / 2;
  northForecourt.position.set(0, baseY + 0.018, 85.35);
  northForecourt.receiveShadow = true;
  group.add(northForecourt);

  // South Forecourt paving between Geumcheon Canal south bank (99.3) & Gwanghwamun wall (126.5)
  const southForecourt = new T.Mesh(new T.PlaneGeometry(130, 27.2), bakseokMat);
  southForecourt.rotation.x = -Math.PI / 2;
  southForecourt.position.set(0, baseY + 0.018, 112.9);
  southForecourt.receiveShadow = true;
  group.add(southForecourt);

  // Gwanghwamun Outer Ceremonial Plaza south of the fortress wall (z: 126.2..140.8)
  const outerPlaza = new T.Mesh(new T.PlaneGeometry(68, 14.6), bakseokMat);
  outerPlaza.rotation.x = -Math.PI / 2;
  outerPlaza.position.set(0, baseY + 0.02, 133.5);
  outerPlaza.receiveShadow = true;
  group.add(outerPlaza);

  // Recessed submerged granite canal bed beneath Geumcheon stream water
  const canalBed = new T.Mesh(new T.PlaneGeometry(128, 7.6), stoneDarkMat);
  canalBed.rotation.x = -Math.PI / 2;
  canalBed.position.set(0, -0.52, PALACE_LAYOUT.geumcheon.z);
  canalBed.receiveShadow = true;
  group.add(canalBed);

  // Raised Triple-Lane Royal Walkway (Eodo) segments along the entire Grand North-South Axis!
  function addEodoSpan(z0, z1) {
    const len = z1 - z0;
    const midZ = (z0 + z1) * 0.5;
    addBox(group, 2.8, 0.14, len, 0, baseY + 0.07, midZ, stoneMat, false, true);
    addBox(group, 1.55, 0.10, len, -2.25, baseY + 0.05, midZ, stoneDarkMat, false, true);
    addBox(group, 1.55, 0.10, len, 2.25, baseY + 0.05, midZ, stoneDarkMat, false, true);
  }
  addEodoSpan(114.5, 140.0); // Outer Avenue -> Gwanghwamun -> Heungnyemun
  addEodoSpan(100.6, 109.5); // Heungnyemun -> Yeongjegyo South approach
  addEodoSpan(80.5, 91.4);   // Yeongjegyo North -> Geunjeongmun
  addEodoSpan(52.8, 75.5);   // Geunjeongmun -> Monumental Geunjeongjeon Woldae stairs
  addEodoSpan(24.8, 30.8);   // North Woldae -> Huwonmun Secret Garden Gate

  // ============================================================================
  // 2. ZONE 1 — GWANGHWAMUN FORTRESS GATE, GUNGSEONG WALLS, WATCHTOWERS & HAETAE
  // ============================================================================
  const ft = PALACE_LAYOUT.fortress;
  const gungH = 5.4;

  // Monumental Gwanghwamun Fortress Gate at (0, 126.0) — 22m wide × 7.2m deep × 15m tall!
  const gGate = new T.Group();
  gGate.position.set(0, baseY, ft.wallZ);
  const gBaseH = 5.4;
  const gDepth = ft.gateHalfZ * 2; // 7.2m
  const gPiers = [
    { x: -9.45, w: 3.1 },
    { x: -3.75, w: 2.3 },
    { x: 3.75, w: 2.3 },
    { x: 9.45, w: 3.1 }
  ];
  gPiers.forEach(({ x, w }) => {
    addBox(gGate, w, gBaseH, gDepth, x, gBaseH * 0.5, 0, stoneMat, true, true);
    addWallColliders(colliders, x - w * 0.38, ft.wallZ - gDepth * 0.42, x - w * 0.38, ft.wallZ + gDepth * 0.42, 0.65);
    addWallColliders(colliders, x + w * 0.38, ft.wallZ - gDepth * 0.42, x + w * 0.38, ft.wallZ + gDepth * 0.42, 0.65);
  });
  addBox(gGate, 22.4, 1.15, gDepth + 0.25, 0, gBaseH + 0.55, 0, stoneDarkMat, true, true);

  // 3 Soaring Vaulted Stone Arches (Hongyemun) with Solid Granite Spandrels & Studded Crimson Fortress Doors
  [
    { x: 0, r: 2.25, y: 2.65, span: 5.2 },
    { x: -6.4, r: 1.50, y: 2.95, span: 3.1 },
    { x: 6.4, r: 1.50, y: 2.95, span: 3.1 }
  ].forEach(({ x, r, y, span }) => {
    // Solid granite upper masonry spandrel lintel sealing the arch crown solidly up to the fortress deck (zero sky gap!)
    const crownY = y + r * 0.72;
    const spandrelH = gBaseH - crownY + 0.12;
    addBox(gGate, span + 0.5, spandrelH, gDepth, x, crownY + spandrelH * 0.5 - 0.06, 0, stoneMat, true, true);
    // Flanking curved-shoulder spandrel haunches filling the corners between arch curve and piers
    for (const side of [-1, 1]) {
      addBox(gGate, r * 0.42, r * 0.74, gDepth - 0.04, x + side * (r * 0.84), y + r * 0.36, 0, stoneMat, true, true);
    }
    // Carved projecting stone voussoir arch rings on both South & North facades
    for (const sz of [-gDepth * 0.5 + 0.10, gDepth * 0.5 - 0.10]) {
      const arch = new T.Mesh(new T.TorusGeometry(r, 0.28, 8, 22, Math.PI), stoneDarkMat);
      arch.position.set(x, y, sz);
      gGate.add(arch);
    }
    // Detailed open crimson fortress doors with dark timber frames, iron crossbars & brass studs (Jing)
    for (const side of [-1, 1]) {
      const dx = x + side * (r - 0.14);
      addBox(gGate, 0.18, y + 0.85, 1.95, dx, (y + 0.85) * 0.5, -0.65, dancheongVermilionMat, true, true);
      // Dark timber frame rails & horizontal iron bands
      for (const ry of [0.35, 1.45, 2.55, y + 0.72]) {
        addBox(gGate, 0.24, 0.12, 2.02, dx, ry, -0.65, woodDarkMat, false, true);
      }
      // Rows of golden brass fortress door studs
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        for (let cIdx = 0; cIdx < 3; cIdx++) {
          const stud = new T.Mesh(new T.SphereGeometry(0.055, 6, 5), brassMat);
          stud.position.set(dx - side * 0.10, 0.9 + rIdx * 0.82, -1.25 + cIdx * 0.60);
          gGate.add(stud);
        }
      }
    }
  });

  // Elevated 2-Story Wooden Munru Gatehouse atop Gwanghwamun
  const munY = gBaseH + 1.12;
  const munH = 3.85;
  addBox(gGate, 22.8, 0.28, gDepth + 0.5, 0, munY, 0, stoneMat, true, true);
  // Battlement parapet railings around Munru deck
  addBox(gGate, 22.2, 0.82, 0.22, 0, munY + 0.52, gDepth * 0.5 + 0.08, stoneDarkMat, true, false);
  addBox(gGate, 22.2, 0.82, 0.22, 0, munY + 0.52, -gDepth * 0.5 - 0.08, stoneDarkMat, true, false);
  for (let i = -4; i <= 4; i++) {
    const px = i * 2.35;
    addPalaceColumn(gGate, px, munY + 0.14, gDepth * 0.34, munH, 0.22, vermilionPillarMat, stoneMat);
    addPalaceColumn(gGate, px, munY + 0.14, -gDepth * 0.34, munH, 0.22, vermilionPillarMat, stoneMat);
  }
  addBox(gGate, 18.2, munH - 0.7, gDepth * 0.42, 0, munY + munH * 0.48, 0, palaceHanjiMat, false, false);
  addBox(gGate, 20.6, 0.68, gDepth * 0.78, 0, munY + munH - 0.10, 0, dancheongBeamMat, true, true);

  const gwRoofLow = new T.Mesh(createPalaceRoofGeometry(21.2, gDepth + 0.5, 2.05, 1.65, 15.2), pRoof);
  gwRoofLow.position.set(0, munY + munH - 0.04, 0);
  gwRoofLow.castShadow = true;
  gwRoofLow.receiveShadow = true;
  gGate.add(gwRoofLow);

  addBox(gGate, 15.8, 1.45, gDepth * 0.54, 0, munY + munH + 1.68, 0, dancheongBeamMat, true, false);
  addBox(gGate, 15.2, 0.85, gDepth * 0.56, 0, munY + munH + 1.62, 0, palaceHanjiMat, false, false);

  const gwRoofHigh = new T.Mesh(createPalaceRoofGeometry(16.4, gDepth * 0.64, 2.85, 1.65, 11.4), pRoof);
  gwRoofHigh.position.set(0, munY + munH + 1.96, 0);
  gwRoofHigh.castShadow = true;
  gwRoofHigh.receiveShadow = true;
  gGate.add(gwRoofHigh);
  addBox(gGate, 11.8, 0.44, 0.44, 0, munY + munH + 4.90, 0, stoneDarkMat, true, false);
  for (const sx of [-5.95, 5.95]) addBox(gGate, 0.40, 0.85, 0.36, sx, munY + munH + 5.22, 0, brassMat, true, false);

  const gwSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('光化門', 'GWANGHWAMUN GATE'),
    roughness: 0.42,
    metalness: 0.28
  });
  for (const side of [-1, 1]) {
    const sign = new T.Mesh(new T.PlaneGeometry(3.4, 1.7), gwSignMat);
    sign.position.set(0, munY + munH + 1.56, side * (gDepth * 0.32 + 0.25));
    if (side < 0) sign.rotation.y = Math.PI;
    gGate.add(sign);
    dynamicMeshes.push(sign);
  }
  lights.push({ x: 0, y: baseY + 4.2, z: ft.wallZ + 4.2, color: '#ffcf86', intensity: 1.25, distance: 14, decay: 1.8 });
  lights.push({ x: 0, y: baseY + 4.2, z: ft.wallZ - 4.2, color: '#ffcf86', intensity: 1.25, distance: 14, decay: 1.8 });
  group.add(gGate);

  // Gungseong 5.4m Battered Granite Fortress Rampart Walls with Crenellated Yeojang Battlements!
  function addFortressWallRun(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const wg = new T.Group();
    wg.position.set((x0 + x1) * 0.5, baseY, (z0 + z1) * 0.5);
    wg.rotation.y = ang;

    // Main cut-granite rampart body
    addBox(wg, 2.2, gungH, len, 0, gungH * 0.5, 0, stoneMat, true, true);
    // Stone cornice ledge + crenellated brick Yeojang merlons along the top
    addBox(wg, 2.45, 0.28, len + 0.1, 0, gungH + 0.12, 0, stoneDarkMat, true, true);
    const merlons = Math.max(2, Math.floor(len / 3.4));
    for (let m = 0; m < merlons; m++) {
      const mz = -len * 0.5 + (m + 0.5) * (len / merlons);
      addBox(wg, 0.58, 0.85, 2.45, 0.82, gungH + 0.65, mz, stoneDarkMat, true, true);
    }
    group.add(wg);
    addWallColliders(colliders, x0, z0, x1, z1, 1.15);
  }
  // South Fortress Wall flanking Gwanghwamun + Outer West & East Fortress Enclosure Walls
  addFortressWallRun(ft.westX, ft.wallZ, -ft.gateHalfX, ft.wallZ);
  addFortressWallRun(ft.gateHalfX, ft.wallZ, ft.eastX, ft.wallZ);
  addFortressWallRun(ft.westX, ft.wallZ, ft.westX, 26.2);
  addFortressWallRun(ft.eastX, ft.wallZ, ft.eastX, 26.2);

  // Twin Towering 2-Story Fortress Corner Watchtowers (Seosipjagak & Dongsipjagak)
  [ft.westX, ft.eastX].forEach((wx) => {
    const tw = new T.Group();
    tw.position.set(wx, baseY, ft.wallZ);
    // Tall battered granite fortress bastion
    addBox(tw, 8.8, gungH + 1.2, 8.8, 0, (gungH + 1.2) * 0.5, 0, stoneMat, true, true);
    addBox(tw, 9.2, 0.36, 9.2, 0, gungH + 1.32, 0, stoneDarkMat, true, true);
    const tY = gungH + 1.5;
    // Lower Watchtower Story
    for (const sx of [-3.2, 0, 3.2]) {
      for (const sz of [-3.2, 0, 3.2]) {
        if (sx === 0 && sz === 0) continue;
        addPalaceColumn(tw, sx, tY, sz, 3.4, 0.18, vermilionPillarMat, stoneMat);
      }
    }
    addBox(tw, 5.8, 2.8, 5.8, 0, tY + 1.5, 0, palaceHanjiMat, false, false);
    addBox(tw, 7.2, 0.52, 7.2, 0, tY + 3.3, 0, dancheongBeamMat, true, true);
    const rLow = new T.Mesh(createPalaceRoofGeometry(7.6, 7.6, 1.65, 1.35, 2.2), pRoof);
    rLow.position.set(0, tY + 3.40, 0);
    rLow.castShadow = true;
    tw.add(rLow);
    // Upper Watchtower Story
    addBox(tw, 4.8, 1.65, 4.8, 0, tY + 5.1, 0, dancheongBeamMat, true, false);
    const rHigh = new T.Mesh(createPalaceRoofGeometry(5.2, 5.2, 2.35, 1.25, 1.4), pRoof);
    rHigh.position.set(0, tY + 5.60, 0);
    rHigh.castShadow = true;
    tw.add(rHigh);
    group.add(tw);
  });

  // Twin Sculpted Stone Haetae Mythical Guardian Lions framing the Grand Outer Plaza!
  addStoneGuardianBeast(group, -ft.haetaeX, baseY, ft.haetaeZ, 0.25, 1.15, materials, colliders);
  addStoneGuardianBeast(group, ft.haetaeX, baseY, ft.haetaeZ, -0.25, 1.15, materials, colliders);
  addStoneLantern(group, -5.6, baseY, 131.5, materials, colliders, lights);
  addStoneLantern(group, 5.6, baseY, 131.5, materials, colliders, lights);
  addStoneLantern(group, -5.6, baseY, 138.8, materials, colliders, lights);
  addStoneLantern(group, 5.6, baseY, 138.8, materials, colliders, lights);

  // ============================================================================
  // 3. ZONE 2 — HEUNGNYEMUN GATE, GEUMCHEON CANAL, YEONGJEGYO BRIDGE & DRUM
  // ============================================================================
  const hn = PALACE_LAYOUT.heungnyemun;
  addCeremonialRoyalGate(
    group,
    { x: hn.x, z: hn.z, baseY, halfX: hn.halfX, halfZ: hn.halfZ, titleKr: '興禮門', titleEn: 'HEUNGNYEMUN GATE', doubleRoof: true },
    materials,
    colliders,
    lights,
    dynamicMeshes
  );

  // Heungnyemun flanking granite corridor walls joining outer Haenggak
  for (const side of [-1, 1]) {
    const x0 = side > 0 ? hn.halfX : -PALACE_LAYOUT.haenggak.eastX;
    const x1 = side > 0 ? PALACE_LAYOUT.haenggak.eastX : -hn.halfX;
    const span = x1 - x0;
    const bays = 5;
    const bLen = span / bays;
    for (let i = 0; i < bays; i++) {
      addHaenggakBay(group, x0 + (i + 0.5) * bLen, baseY, hn.z, bLen, 1.75, 0.36, Math.PI * 0.5, materials, lights, i % 2 === 1);
    }
    addWallColliders(colliders, x0, hn.z + 1.55, x1, hn.z + 1.55, 0.48);
  }

  // Geumcheon (Forbidden Stream) Cut-Granite Canal Embankments running West <-> East at z = 96.0
  const gc = PALACE_LAYOUT.geumcheon;
  for (const side of [-1, 1]) {
    const bankZ = gc.z + side * (gc.halfW + 0.42);
    // West & East canal stone quay walls leaving clean span for Yeongjegyo bridge
    addBox(group, 59.0, 1.25, 0.85, -33.5, baseY - 0.52, bankZ, stoneDarkMat, true, true);
    addBox(group, 59.0, 1.25, 0.85, 33.5, baseY - 0.52, bankZ, stoneDarkMat, true, true);
    addBalustradeRun(group, -26.2, bankZ, -gc.bridgeHalfX - 0.4, bankZ, baseY, stoneMat, stoneDarkMat);
    addBalustradeRun(group, gc.bridgeHalfX + 0.4, bankZ, 26.2, bankZ, baseY, stoneMat, stoneDarkMat);
  }

  // Yeongjegyo (영제교) Grand 3-Lane Arched Carved Stone Royal Bridge spanning Geumcheon Canal!
  const brSegs = 18;
  const brSpan = gc.bridgeHalfZ * 2;
  const brW = gc.bridgeHalfX * 2;
  const segL = brSpan / brSegs + 0.06;
  for (let i = 0; i < brSegs; i++) {
    const u = (i + 0.5) / brSegs;
    const bz = gc.z - gc.bridgeHalfZ + u * brSpan;
    const by = 0.08 + Math.pow(Math.sin(u * Math.PI), 1.15) * gc.bridgeArchRise;
    const slope = Math.cos(u * Math.PI) * 0.24;
    const slab = new T.Mesh(new T.BoxGeometry(brW, 0.26, segL), stoneMat);
    slab.position.set(0, by - 0.13, bz);
    slab.rotation.x = slope;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    // Carved stone lotus balustrade curbs along both flanks of Yeongjegyo
    for (const side of [-1, 1]) {
      const curb = new T.Mesh(new T.BoxGeometry(0.32, 0.78, segL), stoneMat);
      curb.position.set(side * (gc.bridgeHalfX - 0.16), by + 0.32, bz);
      curb.rotation.x = slope;
      curb.castShadow = true;
      group.add(curb);
      if (i % 3 === 1) {
        const cap = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), stoneDarkMat);
        cap.position.set(side * (gc.bridgeHalfX - 0.16), by + 0.80, bz);
        group.add(cap);
      }
    }
  }
  // Twin stone arch piers rising from the canal bed beneath Yeongjegyo
  for (const sx of [-2.4, 0, 2.4]) {
    addBox(group, 0.72, 1.4, 2.2, sx, baseY - 0.35, gc.z, stoneDarkMat, true, true);
  }
  // 4 Sculpted Cheonrok (Water-Guardian Stone Beasts) peering down into Geumcheon Canal!
  addStoneGuardianBeast(group, -gc.bridgeHalfX - 1.45, baseY - 0.35, gc.z - gc.halfW - 0.9, Math.PI * 0.18, 0.62, materials, colliders);
  addStoneGuardianBeast(group, gc.bridgeHalfX + 1.45, baseY - 0.35, gc.z - gc.halfW - 0.9, -Math.PI * 0.18, 0.62, materials, colliders);
  addStoneGuardianBeast(group, -gc.bridgeHalfX - 1.45, baseY - 0.35, gc.z + gc.halfW + 0.9, Math.PI * 0.82, 0.62, materials, colliders);
  addStoneGuardianBeast(group, gc.bridgeHalfX + 1.45, baseY - 0.35, gc.z + gc.halfW + 0.9, -Math.PI * 0.82, 0.62, materials, colliders);

  // Interactive Royal Ceremonial Drum (Sinmungo) Pavilion in the Outer Forecourt
  const dr = PALACE_LAYOUT.royalDrum;
  const drG = new T.Group();
  drG.position.set(dr.x, baseY, dr.z);
  addBox(drG, 2.6, 0.38, 2.6, 0, 0.19, 0, stoneDarkMat, true, true);
  for (const sx of [-1.0, 1.0]) {
    for (const sz of [-1.0, 1.0]) {
      addPalaceColumn(drG, sx, 0.38, sz, 2.65, 0.11, vermilionPillarMat, stoneMat);
    }
  }
  // Giant ceremonial lacquered wooden drum suspended in center
  const drumBody = new T.Mesh(new T.CylinderGeometry(0.64, 0.64, 0.88, 16), dancheongVermilionMat);
  drumBody.rotation.z = Math.PI / 2;
  drumBody.position.set(0, 1.48, 0);
  drumBody.castShadow = true;
  drG.add(drumBody);
  const drumHead = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 0.92, 16), palacePlasterMat);
  drumHead.rotation.z = Math.PI / 2;
  drumHead.position.set(0, 1.48, 0);
  drG.add(drumHead);
  const drRoof = new T.Mesh(createPalaceRoofGeometry(2.6, 2.6, 1.15, 0.72, 0.6), pRoof);
  drRoof.position.set(0, 2.96, 0);
  drRoof.castShadow = true;
  drG.add(drRoof);
  colliders.push({ x: dr.x, z: dr.z, r: 1.45 });
  lights.push({ x: dr.x, y: baseY + 2.4, z: dr.z, color: '#ffcf86', intensity: 1.0, distance: 9, decay: 1.8 });
  group.add(drG);

  // ============================================================================
  // 4. ZONE 3 — GEUNJEONGMUN GATE, 56m×52m JOJEONG COURTYARD, DOUBLE HAENGGAK
  //    & MONUMENTAL GEUNJEONGJEON THRONE HALL WITH DATJIP DRAGON CANOPY
  // ============================================================================
  const gm = PALACE_LAYOUT.geunjeongmun;
  addCeremonialRoyalGate(
    group,
    { x: gm.x, z: gm.z, baseY, halfX: gm.halfX, halfZ: gm.halfZ, titleKr: '勤政門', titleEn: 'GEUNJEONGMUN GATE', doubleRoof: true },
    materials,
    colliders,
    lights,
    dynamicMeshes
  );

  // Haenggak Covered Royal Corridors enclosing BOTH Zone 3 (Inner Jojeong) & Zone 2 (Outer Forecourt)
  const hg = PALACE_LAYOUT.haenggak;
  // Inner West & East Haenggak (z = 26.8..77.5) with OPEN Side Courtyard Archways at z = 54.0 into Gyeonghoeru & Donggung!
  const innerSegs = [
    [hg.zStart, hg.sideArchZ - hg.sideArchHalfZ],
    [hg.sideArchZ + hg.sideArchHalfZ, hg.zEnd]
  ];
  innerSegs.forEach(([z0, z1]) => {
    const bays = Math.max(3, Math.round((z1 - z0) / hg.bayLen));
    const bLen = (z1 - z0) / bays;
    for (let i = 0; i < bays; i++) {
      const bz = z0 + (i + 0.5) * bLen;
      addHaenggakBay(group, hg.westX, baseY, bz, bLen, hg.corridorHalfW, hg.deckY, 0, materials, lights, i % 2 === 1);
      addHaenggakBay(group, hg.eastX, baseY, bz, bLen, hg.corridorHalfW, hg.deckY, Math.PI, materials, lights, i % 2 === 1);
    }
    addWallColliders(colliders, hg.westX - hg.corridorHalfW + 0.2, z0, hg.westX - hg.corridorHalfW + 0.2, z1, 0.48);
    addWallColliders(colliders, hg.eastX + hg.corridorHalfW - 0.2, z0, hg.eastX + hg.corridorHalfW - 0.2, z1, 0.48);
  });

  // Roofed Side Archway Portals connecting Jojeong Courtyard directly to West Gyeonghoeru & East Donggung!
  [
    [hg.westX, '慶會門', 'GYEONGHOERU'],
    [hg.eastX, '東宮門', 'DONGGUNG']
  ].forEach(([ax, tKr, tEn]) => {
    const ag = new T.Group();
    ag.position.set(ax, baseY, hg.sideArchZ);
    for (const sz of [-hg.sideArchHalfZ + 0.2, hg.sideArchHalfZ - 0.2]) {
      addPalaceColumn(ag, -1.45, 0, sz, 3.8, 0.18, vermilionPillarMat, stoneMat);
      addPalaceColumn(ag, 1.45, 0, sz, 3.8, 0.18, vermilionPillarMat, stoneMat);
    }
    addBox(ag, 3.8, 0.55, hg.sideArchHalfZ * 2 + 0.4, 0, 3.85, 0, dancheongBeamMat, true, true);
    const aRoof = new T.Mesh(createPalaceRoofGeometry(4.4, hg.sideArchHalfZ * 2 + 1.0, 1.75, 0.95, 2.2), pRoof);
    aRoof.position.set(0, 3.96, 0);
    aRoof.castShadow = true;
    ag.add(aRoof);
    const sMat = new T.MeshStandardMaterial({ map: createSignboardTexture(tKr, tEn), roughness: 0.45 });
    const sign = new T.Mesh(new T.PlaneGeometry(1.9, 0.95), sMat);
    sign.position.set(ax < 0 ? 1.98 : -1.98, 3.72, 0);
    sign.rotation.y = ax < 0 ? Math.PI / 2 : -Math.PI / 2;
    ag.add(sign);
    dynamicMeshes.push(sign);
    group.add(ag);
  });

  // Outer Forecourt West & East Haenggak Galleries (z = 78.5..111.5, bridged gracefully over Geumcheon canal)
  const outerSegs = [
    [hg.outerZStart, gc.z - gc.halfW - 0.8],
    [gc.z + gc.halfW + 0.8, hg.outerZEnd]
  ];
  outerSegs.forEach(([z0, z1]) => {
    const bays = Math.max(2, Math.round((z1 - z0) / hg.bayLen));
    const bLen = (z1 - z0) / bays;
    for (let i = 0; i < bays; i++) {
      const bz = z0 + (i + 0.5) * bLen;
      addHaenggakBay(group, hg.westX, baseY, bz, bLen, hg.corridorHalfW, hg.deckY, 0, materials, lights, i % 2 === 0);
      addHaenggakBay(group, hg.eastX, baseY, bz, bLen, hg.corridorHalfW, hg.deckY, Math.PI, materials, lights, i % 2 === 0);
    }
    addWallColliders(colliders, hg.westX - hg.corridorHalfW + 0.2, z0, hg.westX - hg.corridorHalfW + 0.2, z1, 0.48);
    addWallColliders(colliders, hg.eastX + hg.corridorHalfW - 0.2, z0, hg.eastX + hg.corridorHalfW - 0.2, z1, 0.48);
  });

  // Inner South Haenggak Wings flanking Geunjeongmun (z = 78.0)
  for (const side of [-1, 1]) {
    const x0 = side > 0 ? gm.halfX : -hg.eastX + hg.corridorHalfW;
    const x1 = side > 0 ? hg.eastX - hg.corridorHalfW : -gm.halfX;
    const bays = 5;
    const bLen = (x1 - x0) / bays;
    for (let i = 0; i < bays; i++) {
      addHaenggakBay(group, x0 + (i + 0.5) * bLen, baseY, gm.z, bLen, hg.corridorHalfW, hg.deckY, Math.PI * 0.5, materials, lights, i % 2 === 1);
    }
    addWallColliders(colliders, x0, gm.z + hg.corridorHalfW - 0.2, x1, gm.z + hg.corridorHalfW - 0.2, 0.48);
  }

  // 10 Pairs of Carved Granite Pumgyeseok (Rank Stones) lining the Grand Jojeong Eodo Walkway
  for (let i = 0; i < 10; i++) {
    const rz = 54.4 + i * 2.15;
    for (const side of [-1, 1]) {
      const rx = side * 4.25;
      addBox(group, 0.58, 0.24, 0.44, rx, baseY + 0.12, rz, stoneDarkMat, true, true);
      addBox(group, 0.36, 0.66, 0.24, rx, baseY + 0.56, rz, stoneMat, true, true);
      colliders.push({ x: rx, z: rz, r: 0.34 });
    }
  }

  // 4 Bronze Deumeu Fire-Guard Cauldrons + 4 Royal Courtyard Stone Lanterns
  [
    [-16.8, 52.5],
    [16.8, 52.5],
    [-16.8, 31.8],
    [16.8, 31.8]
  ].forEach(([dx, dz]) => {
    addBox(group, 1.32, 0.46, 1.32, dx, baseY + 0.23, dz, stoneDarkMat, true, true);
    const bowl = new T.Mesh(new T.SphereGeometry(0.64, 14, 10, 0, Math.PI * 2, 0.35, Math.PI * 0.65), palaceBronzeMat);
    bowl.position.set(dx, baseY + 0.96, dz);
    bowl.castShadow = true;
    group.add(bowl);
    const rim = new T.Mesh(new T.TorusGeometry(0.56, 0.07, 8, 16), palaceBronzeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(dx, baseY + 1.30, dz);
    group.add(rim);
    colliders.push({ x: dx, z: dz, r: 0.80 });
  });
  [
    [-5.8, 53.5],
    [5.8, 53.5],
    [-5.8, 72.5],
    [5.8, 72.5],
    [-5.8, 29.8],
    [5.8, 29.8]
  ].forEach(([lx, lz]) => addStoneLantern(group, lx, baseY, lz, materials, colliders, lights));

  // MONUMENTAL GEUNJEONGJEON THRONE HALL ON MASSIVE TWO-TIER GRANITE WOLDAE TERRACE
  const wd = PALACE_LAYOUT.woldae;
  const hall = PALACE_LAYOUT.throneHall;
  const hallG = new T.Group();
  hallG.position.set(wd.x, baseY, wd.z);

  addBox(hallG, wd.lowerHalfX * 2, wd.lowerY, wd.lowerHalfZ * 2, 0, wd.lowerY * 0.5, 0, stoneMat, true, true);
  addBox(hallG, wd.upperHalfX * 2, wd.upperY - wd.lowerY, wd.upperHalfZ * 2, 0, wd.lowerY + (wd.upperY - wd.lowerY) * 0.5, 0, stoneMat, true, true);

  for (const dir of [-1, 1]) {
    for (let s = 0; s < 5; s++) {
      const f = (s + 1) / 5;
      const sh = wd.lowerY * f;
      const sz = dir * (wd.lowerHalfZ + 2.15 * (1 - f) + 0.22);
      addBox(hallG, wd.stairHalfW * 2, sh, 0.50, 0, sh * 0.5, sz, stoneDarkMat, true, true);
    }
    for (let s = 0; s < 5; s++) {
      const f = (s + 1) / 5;
      const sh = wd.lowerY + (wd.upperY - wd.lowerY) * f;
      const sz = dir * (wd.upperHalfZ + (wd.lowerHalfZ - wd.upperHalfZ) * (1 - f) + 0.20);
      addBox(hallG, wd.stairHalfW * 2, sh - wd.lowerY, 0.48, 0, wd.lowerY + (sh - wd.lowerY) * 0.5, sz, stoneDarkMat, true, true);
    }
    const dapdoLen = wd.lowerHalfZ + 2.1 - wd.upperHalfZ;
    const dapdoMidZ = dir * (wd.upperHalfZ + dapdoLen * 0.5);
    const dapdo = new T.Mesh(new T.BoxGeometry(1.85, 0.24, dapdoLen + 0.3), stoneMat);
    dapdo.position.set(0, wd.upperY * 0.52, dapdoMidZ);
    dapdo.rotation.x = dir * Math.atan2(wd.upperY, dapdoLen);
    dapdo.castShadow = true;
    dapdo.receiveShadow = true;
    hallG.add(dapdo);
    for (const side of [-1, 1]) {
      const cheek = new T.Mesh(new T.BoxGeometry(0.42, 0.56, dapdoLen + 0.4), stoneMat);
      cheek.position.set(side * (wd.stairHalfW + 0.18), wd.upperY * 0.56, dapdoMidZ);
      cheek.rotation.x = dir * Math.atan2(wd.upperY, dapdoLen);
      cheek.castShadow = true;
      hallG.add(cheek);
    }
  }

  const lX = wd.lowerHalfX - 0.24;
  const lZ = wd.lowerHalfZ - 0.24;
  const uX = wd.upperHalfX - 0.24;
  const uZ = wd.upperHalfZ - 0.24;
  const gap = wd.stairHalfW + 0.38;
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
  addWallColliders(colliders, wd.x - lX, wd.z + lZ, wd.x - gap - 0.2, wd.z + lZ, 0.45);
  addWallColliders(colliders, wd.x + gap + 0.2, wd.z + lZ, wd.x + lX, wd.z + lZ, 0.45);
  addWallColliders(colliders, wd.x - lX, wd.z - lZ, wd.x - gap - 0.2, wd.z - lZ, 0.45);
  addWallColliders(colliders, wd.x + gap + 0.2, wd.z - lZ, wd.x + lX, wd.z - lZ, 0.45);
  addWallColliders(colliders, wd.x - lX, wd.z - lZ, wd.x - lX, wd.z + lZ, 0.45);
  addWallColliders(colliders, wd.x + lX, wd.z - lZ, wd.x + lX, wd.z + lZ, 0.45);

  // Sculpted Dark-Bronze Ceremonial Incense Tripods (Hyangno) on the Upper Woldae Terrace
  for (const sx of [-7.4, 7.4]) {
    addBox(hallG, 1.08, 0.38, 1.08, sx, wd.upperY + 0.19, 5.8, stoneDarkMat, true, true);
    // 3 curved bronze tripod legs
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leg = new T.Mesh(new T.CylinderGeometry(0.08, 0.10, 0.56, 7), palaceBronzeMat);
      leg.position.set(sx + Math.cos(a) * 0.28, wd.upperY + 0.64, 5.8 + Math.sin(a) * 0.28);
      hallG.add(leg);
    }
    // Rounded bronze cauldron belly + stepped rim + pierced bronze dome lid + subtle finial
    const bowl = new T.Mesh(new T.SphereGeometry(0.46, 14, 10), palaceBronzeMat);
    bowl.scale.set(1.0, 0.78, 1.0);
    bowl.position.set(sx, wd.upperY + 1.05, 5.8);
    bowl.castShadow = true;
    hallG.add(bowl);
    const rim = new T.Mesh(new T.TorusGeometry(0.42, 0.06, 8, 16), palaceBronzeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(sx, wd.upperY + 1.28, 5.8);
    hallG.add(rim);
    const dome = new T.Mesh(new T.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), palaceBronzeMat);
    dome.position.set(sx, wd.upperY + 1.30, 5.8);
    hallG.add(dome);
    const finial = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), brassMat);
    finial.position.set(sx, wd.upperY + 1.72, 5.8);
    hallG.add(finial);
    for (const side of [-1, 1]) {
      const ear = new T.Mesh(new T.TorusGeometry(0.11, 0.03, 6, 12), palaceBronzeMat);
      ear.position.set(sx + side * 0.48, wd.upperY + 1.24, 5.8);
      hallG.add(ear);
    }
  }

  // Monumental Geunjeongjeon Double-Eaved Hall Structure (18.8m × 10.8m)
  const hY = hall.floorY;
  const hW = hall.halfX * 2;
  const hD = hall.halfZ * 2;
  const hColH = 5.15;
  const hOffZ = hall.z - wd.z;

  addBox(hallG, hW + 0.5, hY - wd.upperY + 0.04, hD + 0.5, 0, wd.upperY + (hY - wd.upperY) * 0.5, hOffZ, woodMat, false, true);

  const colXs = [-8.8, -5.8, -2.55, 2.55, 5.8, 8.8];
  colXs.forEach((px) => {
    addPalaceColumn(hallG, px, hY, hOffZ + 4.95, hColH, 0.26, vermilionPillarMat, stoneMat);
    addPalaceColumn(hallG, px, hY, hOffZ - 4.95, hColH, 0.26, vermilionPillarMat, stoneMat);
    colliders.push({ x: wd.x + px, z: wd.z + hOffZ + 4.95, r: 0.38 });
    colliders.push({ x: wd.x + px, z: wd.z + hOffZ - 4.95, r: 0.38 });
  });
  for (const pz of [-1.65, 1.65]) {
    for (const px of [-8.8, 8.8]) {
      addPalaceColumn(hallG, px, hY, hOffZ + pz, hColH, 0.26, vermilionPillarMat, stoneMat);
      colliders.push({ x: wd.x + px, z: wd.z + hOffZ + pz, r: 0.38 });
    }
  }

  // Glowing Hanji Lattice Side & Flanking Front/Back Walls (wide 5.1m open South & North ceremonial portals!)
  addBox(hallG, 0.28, hColH - 0.5, hD - 0.8, -8.8, hY + (hColH - 0.5) * 0.5, hOffZ, palaceHanjiMat, true, true);
  addBox(hallG, 0.28, hColH - 0.5, hD - 0.8, 8.8, hY + (hColH - 0.5) * 0.5, hOffZ, palaceHanjiMat, true, true);
  for (const side of [-1, 1]) {
    addBox(hallG, 6.1, hColH - 0.5, 0.28, side * 5.75, hY + (hColH - 0.5) * 0.5, hOffZ + 4.95, palaceHanjiMat, true, true);
    addBox(hallG, 6.1, hColH - 0.5, 0.28, side * 5.75, hY + (hColH - 0.5) * 0.5, hOffZ - 4.95, palaceHanjiMat, true, true);
    addWallColliders(colliders, wd.x + side * 2.75, wd.z + hOffZ + 4.95, wd.x + side * 8.8, wd.z + hOffZ + 4.95, 0.42);
    addWallColliders(colliders, wd.x + side * 2.75, wd.z + hOffZ - 4.95, wd.x + side * 8.8, wd.z + hOffZ - 4.95, 0.42);
  }
  addWallColliders(colliders, wd.x - 8.8, wd.z + hOffZ - 4.95, wd.x - 8.8, wd.z + hOffZ + 4.95, 0.42);
  addWallColliders(colliders, wd.x + 8.8, wd.z + hOffZ - 4.95, wd.x + 8.8, wd.z + hOffZ + 4.95, 0.42);

  // Solid upper transom walls over South & North portals + full coffered interior ceiling (seals ZERO sky leaks!)
  addBox(hallG, 5.6, hColH - 3.15, 0.28, 0, hY + 3.15 + (hColH - 3.15) * 0.5, hOffZ - 4.95, palaceHanjiMat, true, true);
  addBox(hallG, 5.6, hColH - 3.65, 0.28, 0, hY + 3.65 + (hColH - 3.65) * 0.5, hOffZ + 4.95, palaceHanjiMat, true, true);
  addBox(hallG, hW - 0.1, 0.32, hD - 0.1, 0, hY + hColH - 0.36, hOffZ, dancheongBeamMat, false, true);

  addBox(hallG, hW + 0.4, 0.82, hD + 0.4, 0, hY + hColH - 0.10, hOffZ, dancheongBeamMat, true, true);

  // Monumental Double-Tiered Sweeping Korean Paljak Giwa Roofs (seamlessly seated!)
  const hallRoofLow = new T.Mesh(createPalaceRoofGeometry(hW + 0.8, hD + 0.8, 2.55, 1.95, 12.2), pRoof);
  hallRoofLow.position.set(0, hY + hColH - 0.04, hOffZ);
  hallRoofLow.castShadow = true;
  hallRoofLow.receiveShadow = true;
  hallG.add(hallRoofLow);

  const upperStoryY = hY + hColH + 2.10;
  addBox(hallG, hW * 0.72, 2.35, hD * 0.66, 0, upperStoryY + 0.88, hOffZ, dancheongBeamMat, true, false);
  addBox(hallG, hW * 0.68, 1.15, hD * 0.68, 0, upperStoryY + 0.80, hOffZ, palaceHanjiMat, false, false);

  const hallRoofHigh = new T.Mesh(createPalaceRoofGeometry(hW * 0.78, hD * 0.72, 3.65, 1.95, 9.6), pRoof);
  hallRoofHigh.position.set(0, upperStoryY + 1.40, hOffZ);
  hallRoofHigh.castShadow = true;
  hallRoofHigh.receiveShadow = true;
  hallG.add(hallRoofHigh);
  addBox(hallG, 10.0, 0.50, 0.50, 0, upperStoryY + 5.06, hOffZ, stoneDarkMat, true, false);
  for (const sx of [-5.05, 5.05]) addBox(hallG, 0.44, 0.96, 0.40, sx, upperStoryY + 5.42, hOffZ, brassMat, true, false);

  const hallSignMat = new T.MeshStandardMaterial({
    map: createSignboardTexture('勤政殿', 'GEUNJEONGJEON HALL'),
    roughness: 0.42,
    metalness: 0.28
  });
  const hallSign = new T.Mesh(new T.PlaneGeometry(3.4, 1.7), hallSignMat);
  hallSign.position.set(0, upperStoryY + 0.78, hOffZ + hD * 0.36 + 0.26);
  hallG.add(hallSign);
  dynamicMeshes.push(hallSign);

  // ROYAL INTERIOR: Stepped Crimson Dais + Ornate Joseon Royal Throne (Eojwa) + 7m Irworobongdo Screen + Datjip Canopy!
  const daisZ = hOffZ - 1.15;
  addBox(hallG, 6.4, 0.38, 2.9, 0, hY + 0.19, daisZ, dancheongVermilionMat, true, true);
  addBox(hallG, 6.7, 0.10, 3.2, 0, hY + 0.05, daisZ, woodDarkMat, false, true);
  // Front imperial access steps up onto the Royal Dais
  addBox(hallG, 2.4, 0.19, 0.55, 0, hY + 0.095, daisZ + 1.65, woodDarkMat, true, true);

  // Carved Crimson-and-Gold Joseon Royal Imperial Throne (Eojwa — wide enough for both players side by side!)
  const throneZ = daisZ - 0.08;
  addBox(hallG, 3.55, 0.34, 1.32, 0, hY + 0.55, throneZ, dancheongVermilionMat, true, true);
  addBox(hallG, 3.68, 0.08, 1.44, 0, hY + 0.72, throneZ, brassMat, true, false);
  // Towering carved vermilion & gold dragon backrest behind the throne seat
  addBox(hallG, 3.45, 1.42, 0.22, 0, hY + 1.42, throneZ - 0.56, dancheongVermilionMat, true, true);
  addBox(hallG, 3.62, 0.16, 0.28, 0, hY + 2.15, throneZ - 0.56, brassMat, true, false);
  addBox(hallG, 0.92, 0.32, 0.26, 0, hY + 2.34, throneZ - 0.56, brassMat, true, false);
  // Carved curved dragon armrests flanking both sides of the Royal Throne
  for (const side of [-1, 1]) {
    addBox(hallG, 0.24, 0.78, 1.28, side * 1.68, hY + 1.10, throneZ - 0.02, dancheongVermilionMat, true, true);
    addBox(hallG, 0.30, 0.12, 1.36, side * 1.68, hY + 1.50, throneZ, brassMat, true, false);
    const finial = new T.Mesh(new T.SphereGeometry(0.13, 8, 6), brassMat);
    finial.position.set(side * 1.68, hY + 1.54, throneZ + 0.64);
    hallG.add(finial);
  }
  // Twin plush embroidered golden-silk seat cushions on the Royal Throne (aligned with cozySeats at x = +/-0.92!)
  for (const sx of [-0.92, 0.92]) {
    const cush = new T.Mesh(new T.BoxGeometry(1.12, 0.16, 0.96), brassMat);
    cush.position.set(sx, hY + 0.80, throneZ + 0.06);
    hallG.add(cush);
  }
  // Matching gilded Royal Footstool in front of the Throne
  addBox(hallG, 2.2, 0.16, 0.44, 0, hY + 0.46, throneZ + 0.92, woodDarkMat, true, true);
  addBox(hallG, 2.0, 0.06, 0.34, 0, hY + 0.56, throneZ + 0.92, brassMat, false, false);

  // Solid colliders around the Royal Imperial Throne, dragon armrests, footstool & Irworobongdo screen
  // so players can NEVER walk through or clip into the Throne!
  const throneWorldZ = wd.z + throneZ;
  for (const cx of [-1.52, -0.78, 0.0, 0.78, 1.52]) {
    colliders.push({ x: wd.x + cx, z: throneWorldZ, r: 0.68 });
  }
  for (const side of [-1, 1]) {
    colliders.push({ x: wd.x + side * 1.66, z: throneWorldZ + 0.46, r: 0.36 });
  }
  for (const fx of [-0.76, 0.0, 0.76]) {
    colliders.push({ x: wd.x + fx, z: throneWorldZ + 0.92, r: 0.34 });
  }
  addWallColliders(colliders, wd.x - 3.3, wd.z + daisZ - 1.14, wd.x + 3.3, wd.z + daisZ - 1.14, 0.32);

  // Ornate Datjip (Golden Dragon Baldachin Canopy) framed cleanly inside the interior view above the Throne!
  for (const sx of [-2.85, 2.85]) {
    for (const sz of [daisZ - 1.15, daisZ + 1.15]) {
      const p = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 3.05, 8), brassMat);
      p.position.set(sx, hY + 1.90, sz);
      hallG.add(p);
    }
  }
  addBox(hallG, 6.1, 0.28, 2.75, 0, hY + 3.42, daisZ, dancheongBeamMat, false, false);
  addBox(hallG, 6.4, 0.14, 3.05, 0, hY + 3.60, daisZ, brassMat, false, false);
  addBox(hallG, 5.2, 0.22, 2.15, 0, hY + 3.78, daisZ, dancheongVermilionMat, false, false);
  addBox(hallG, 5.5, 0.10, 2.35, 0, hY + 3.92, daisZ, brassMat, false, false);

  const screenZ = daisZ - 1.14;
  addBox(hallG, 6.85, 3.25, 0.16, 0, hY + 1.98, screenZ, woodDarkMat, true, true);
  const screenArt = new T.Mesh(new T.PlaneGeometry(6.6, 3.0), irworobongdoMat);
  screenArt.position.set(0, hY + 1.98, screenZ + 0.10);
  hallG.add(screenArt);
  dynamicMeshes.push(screenArt);

  for (const sx of [-3.95, 3.95]) {
    addBox(hallG, 0.30, 1.08, 0.30, sx, hY + 0.54, daisZ + 0.72, woodDarkMat, true, true);
    const lBox = new T.Mesh(new T.BoxGeometry(0.42, 0.54, 0.42), shojiMat);
    lBox.position.set(sx, hY + 1.32, daisZ + 0.72);
    hallG.add(lBox);
    lights.push({ x: wd.x + sx, y: baseY + hY + 1.5, z: wd.z + daisZ + 0.72, color: '#ffd492', intensity: 1.35, distance: 12, decay: 1.8 });
  }
  lights.push({ x: wd.x, y: baseY + hY + 3.4, z: wd.z + hOffZ + 1.0, color: '#ffdfa4', intensity: 1.45, distance: 15, decay: 1.8 });
  group.add(hallG);

  // ============================================================================
  // 5. KKOTDAM TERRACOTTA FLOWER WALLS & 3 GARDEN GATES (Huwonmun, Woljimun, Bonghyeonmun)
  // ============================================================================
  const hwGate = PALACE_LAYOUT.huwonGate;
  const wallZ = hwGate.z;
  const wallH = 2.65;
  const kkotSegments = [
    [-64.5, hwGate.westGateX - 2.6],
    [hwGate.westGateX + 2.6, -3.5],
    [3.5, hwGate.eastGateX - 2.6],
    [hwGate.eastGateX + 2.6, 64.5]
  ];
  kkotSegments.forEach(([x0, x1]) => {
    const len = x1 - x0;
    const midX = (x0 + x1) * 0.5;
    addBox(group, len, wallH, 0.56, midX, baseY + wallH * 0.5, wallZ, kkotdamMat, true, true);
    for (const side of [-1, 1]) {
      const cap = new T.Mesh(new T.BoxGeometry(len + 0.2, 0.12, 0.66), pRoof);
      cap.position.set(midX, baseY + wallH + 0.16, wallZ + side * 0.26);
      cap.rotation.x = side * 0.35;
      cap.castShadow = true;
      group.add(cap);
    }
    addBox(group, len + 0.22, 0.18, 0.26, midX, baseY + wallH + 0.34, wallZ, stoneDarkMat, true, false);
    addWallColliders(colliders, x0, wallZ, x1, wallZ, 0.48);
  });

  // 3 Arched Garden Portals through the Kkotdam Wall
  [
    { x: hwGate.x, halfW: 3.3, tKr: '後苑門', tEn: 'SECRET GARDEN' },
    { x: hwGate.eastGateX, halfW: 2.5, tKr: '月池門', tEn: 'SWAN LAKE GATE' },
    { x: hwGate.westGateX, halfW: 2.5, tKr: '鳳凰門', tEn: 'WEST GARDEN' }
  ].forEach(({ x, halfW, tKr, tEn }) => {
    const g = new T.Group();
    g.position.set(x, baseY, wallZ);
    for (const side of [-1, 1]) {
      addBox(g, 1.15, 3.35, 1.38, side * (halfW - 0.55), 1.68, 0, stoneMat, true, true);
      addPalaceColumn(g, side * (halfW - 1.15), 0, 0.42, 3.45, 0.16, vermilionPillarMat, stoneMat);
      addPalaceColumn(g, side * (halfW - 1.15), 0, -0.42, 3.45, 0.16, vermilionPillarMat, stoneMat);
      colliders.push({ x: x + side * (halfW - 0.55), z: wallZ, r: 0.72 });
    }
    addBox(g, halfW * 2 + 0.2, 0.60, 1.50, 0, 3.60, 0, dancheongBeamMat, true, true);
    const roof = new T.Mesh(createPalaceRoofGeometry(halfW * 2, 2.3, 1.65, 0.98, halfW * 1.35), pRoof);
    roof.position.set(0, 3.80, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);
    addBox(g, halfW * 1.45, 0.24, 0.28, 0, 5.55, 0, stoneDarkMat, true, false);
    const sMat = new T.MeshStandardMaterial({ map: createSignboardTexture(tKr, tEn), roughness: 0.45 });
    for (const side of [-1, 1]) {
      const sign = new T.Mesh(new T.PlaneGeometry(1.9, 0.95), sMat);
      sign.position.set(0, 3.22, side * 0.82);
      if (side < 0) sign.rotation.y = Math.PI;
      g.add(sign);
      dynamicMeshes.push(sign);
    }
    lights.push({ x, y: baseY + 3.0, z: wallZ, color: '#ffd492', intensity: 1.15, distance: 10.5, decay: 1.8 });
    group.add(g);
  });

  // Outer Gungjang Secret Garden Perimeter Walls (enclosing the Expanded North-West Blossom Promenade cleanly, grounded into terrain!)
  [
    [-46.0, 25.8, -46.0, -48.5],
    [-46.0, -48.5, 24.5, -48.5]
  ].forEach(([x0, z0, x1, z1]) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const wg = new T.Group();
    wg.position.set((x0 + x1) * 0.5, baseY - 0.35, (z0 + z1) * 0.5);
    wg.rotation.y = ang;
    // Deep granite foundation skirt extending below rolling terrain so wall never floats
    addBox(wg, 0.72, 1.15, len + 0.2, 0, 0.55, 0, stoneDarkMat, true, true);
    addBox(wg, 0.50, 2.35, len, 0, 2.05, 0, palacePlasterMat, true, true);
    for (const side of [-1, 1]) {
      const cap = new T.Mesh(new T.BoxGeometry(0.62, 0.14, len + 0.2), pRoof);
      cap.position.set(side * 0.22, 3.34, 0);
      cap.rotation.z = -side * 0.36;
      wg.add(cap);
    }
    group.add(wg);
  });

  // ============================================================================
  // 6. FLANKING ROYAL WINGS — ZONE 4A (GYEONGHOERU) & ZONE 4B (DONGGUNG + AMISAN)
  // ============================================================================
  buildGyeonghoeruWing(group, baseY, materials, colliders, lights, dynamicMeshes);
  buildDonggungWing(group, baseY, materials, colliders, lights, dynamicMeshes);

  scene.add(group);
  return {
    group,
    colliders,
    lights,
    dynamicMeshes,
    drumPos: new T.Vector3(dr.x, baseY + 1.48, dr.z)
  };
}
