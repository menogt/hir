import * as T from 'three';
import { PALETTE, batchStaticGroup } from './materials.js';
import {
  WATER_LEVEL,
  BRIDGE_CONFIG,
  HERO_SITES,
  getGroundHeight,
  getBridgeDeckHeight,
  registerPlacement
} from '../../layout.js';

/**
 * Authentic Korean Giwa hip roof (Paljak / Ujingak style):
 * Steep cozy charcoal-slate slope descending cleanly over the eaves with a subtle
 * concave catenary curve and gentle upturned corner tips (cheoma) — never inverted!
 */
function createKoreanGiwaRoofGeometry(width, depth, height, overhang = 0.65, ridgeLen = 0.0) {
  const halfW = width * 0.5 + overhang;
  const halfD = depth * 0.5 + overhang;
  const segU = 12;
  const segV = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Build 4 sloped roof planes meeting cleanly along a horizontal ridge beam (length = ridgeLen along X)
  const rHalf = Math.min(halfW * 0.65, ridgeLen * 0.5);

  function addSlope(pTopL, pTopR, pBotL, pBotR, uScale, vScale) {
    const baseIdx = positions.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = ridge top, 1 = outer eave edge
      // Gentle Korean concave catenary sag + slight upward eave kick near v = 1
      const sag = -Math.sin(v * Math.PI) * height * 0.11;
      const eaveKick = Math.pow(v, 3.2) * height * 0.14;

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const topX = T.MathUtils.lerp(pTopL.x, pTopR.x, u);
        const topY = T.MathUtils.lerp(pTopL.y, pTopR.y, u);
        const topZ = T.MathUtils.lerp(pTopL.z, pTopR.z, u);

        const botX = T.MathUtils.lerp(pBotL.x, pBotR.x, u);
        const botY = T.MathUtils.lerp(pBotL.y, pBotR.y, u);
        const botZ = T.MathUtils.lerp(pBotL.z, pBotR.z, u);

        // Corner upturn (cheoma) strongest at corners (u near 0 or 1, v near 1)
        const edgeDist = Math.abs(u - 0.5) * 2.0; // 0 center -> 1 corner
        const cornerLift = Math.pow(edgeDist, 2.2) * Math.pow(v, 2.4) * height * 0.18;

        const px = T.MathUtils.lerp(topX, botX, v);
        const py = T.MathUtils.lerp(topY, botY, v) + sag + eaveKick + cornerLift;
        const pz = T.MathUtils.lerp(topZ, botZ, v);

        positions.push(px, py, pz);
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
  // Tiny 0.004m ridge-tip thickness prevents degenerate zero-area triangles & NaN normals on hip slopes!
  const tRFront = new T.Vector3(rHalf, height, 0.004);
  const tRBack = new T.Vector3(rHalf, height, -0.004);
  const tLFront = new T.Vector3(-rHalf, height, 0.004);
  const tLBack = new T.Vector3(-rHalf, height, -0.004);
  const bFL = new T.Vector3(-halfW, 0, halfD);
  const bFR = new T.Vector3(halfW, 0, halfD);
  const bBL = new T.Vector3(-halfW, 0, -halfD);
  const bBR = new T.Vector3(halfW, 0, -halfD);

  // South slope (+Z), North slope (-Z), East hip (+X), West hip (-X)
  addSlope(tL, tR, bFL, bFR, Math.max(1.5, halfW * 0.7), 1.4);
  addSlope(tR, tL, bBR, bBL, Math.max(1.5, halfW * 0.7), 1.4);
  addSlope(tRFront, tRBack, bFR, bBR, Math.max(1.2, halfD * 0.7), 1.4);
  addSlope(tLBack, tLFront, bBL, bFL, Math.max(1.2, halfD * 0.7), 1.4);

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Guarantee zero NaN normals
  const nAttr = geo.attributes.normal;
  for (let i = 0; i < nAttr.count; i++) {
    if (!Number.isFinite(nAttr.getX(i)) || !Number.isFinite(nAttr.getY(i)) || !Number.isFinite(nAttr.getZ(i))) {
      nAttr.setXYZ(i, 0, 1, 0);
    }
  }
  return geo;
}

/**
 * Slender gently arched weathered grey granite bridge resting on one central stone pier
 * at (0, 0) spanning the pond's narrow central waist (exact match to BRIDGE_CONFIG).
 */
export function buildArchedStoneBridge(scene, lib) {
  const { materials } = lib;
  const g = new T.Group();
  const span = BRIDGE_CONFIG.spanHalfX * 2;
  const deckW = BRIDGE_CONFIG.deckHalfWidth * 2;
  const segs = 28;
  const graniteMat = materials.stoneMat;
  const graniteDarkMat = materials.stoneDarkMat;

  // 1. Smoothly arched curved stone deck slabs following getBridgeDeckHeight(x)
  const slabLen = span / segs + 0.04;
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const x = -BRIDGE_CONFIG.spanHalfX + t * span;
    const y = getBridgeDeckHeight(x);
    const dx = 0.08;
    const slope = Math.atan2(getBridgeDeckHeight(x + dx) - getBridgeDeckHeight(x - dx), dx * 2);

    // Main granite deck slab
    const slab = new T.Mesh(new T.BoxGeometry(slabLen, 0.14, deckW), graniteMat);
    slab.position.set(x, y - 0.07, BRIDGE_CONFIG.z);
    slab.rotation.z = slope;
    slab.castShadow = slab.receiveShadow = true;
    g.add(slab);

    // Slender dark arched structural soffit rib underneath
    const archRib = new T.Mesh(new T.BoxGeometry(slabLen * 1.02, 0.11, deckW * 0.88), graniteDarkMat);
    archRib.position.set(x, y - 0.17, BRIDGE_CONFIG.z);
    archRib.rotation.z = slope;
    archRib.castShadow = true;
    g.add(archRib);

    // Low chamfered granite side curb rails (slender profile matching the photo!)
    for (const side of [-1, 1]) {
      const curb = new T.Mesh(new T.BoxGeometry(slabLen * 1.02, 0.16, 0.11), graniteMat);
      curb.position.set(x, y + 0.06, BRIDGE_CONFIG.z + side * (BRIDGE_CONFIG.deckHalfWidth - 0.055));
      curb.rotation.z = slope;
      curb.castShadow = curb.receiveShadow = true;
      g.add(curb);
    }
  }

  // 2. Single central weathered granite stone pier resting cleanly underneath the arched soffit at (0, 0)
  const crownY = getBridgeDeckHeight(0);
  const pierTopY = crownY - 0.22;
  const pierBotY = WATER_LEVEL - 0.65;
  const pierH = pierTopY - pierBotY;
  const pierMidY = (pierTopY + pierBotY) * 0.5;
  const pierCol = new T.Mesh(new T.BoxGeometry(0.46, pierH, deckW * 0.80), graniteDarkMat);
  pierCol.position.set(0, pierMidY, BRIDGE_CONFIG.z);
  pierCol.castShadow = pierCol.receiveShadow = true;
  g.add(pierCol);

  // Pier granite capital block & submerged footing plinth (seated strictly under arch soffit)
  const pierCap = new T.Mesh(new T.BoxGeometry(0.64, 0.12, deckW * 0.86), graniteDarkMat);
  pierCap.position.set(0, pierTopY - 0.04, BRIDGE_CONFIG.z);
  g.add(pierCap);

  const pierFoot = new T.Mesh(new T.BoxGeometry(0.72, 0.28, deckW * 0.96), graniteDarkMat);
  pierFoot.position.set(0, WATER_LEVEL - 0.42, BRIDGE_CONFIG.z);
  g.add(pierFoot);

  // 3. West & East stone abutment footings anchoring bridge cleanly into both banks
  for (const sx of [-1, 1]) {
    const abut = new T.Mesh(new T.BoxGeometry(0.76, 0.55, deckW + 0.24), graniteDarkMat);
    abut.position.set(sx * BRIDGE_CONFIG.spanHalfX, BRIDGE_CONFIG.endHeight - 0.24, BRIDGE_CONFIG.z);
    abut.receiveShadow = true;
    g.add(abut);
  }

  batchStaticGroup(g);
  scene.add(g);
  return g;
}

/**
 * Left Bank Hero: Traditional Lakeside Korean Tea House (Hanok Dawon).
 * Dark aged timber frame, warm ivory hanji sliding doors, raised wooden maru veranda,
 * weathered granite plinth, and curved overhanging fluted dark-grey giwa roof with muted dancheong trim.
 */
export function buildKoreanTeaHouse(scene, lib) {
  const { materials } = lib;
  const { x, z, rotY } = HERO_SITES.teaHouse;
  const y = getGroundHeight(x, z);

  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const timberDark = materials.woodDarkMat;
  const timberWarm = materials.woodMat;
  const stone = materials.stoneMat;
  const stoneDark = materials.stoneDarkMat;
  const giwa = materials.roofTileMat;
  const hanji = materials.hanjiMat || materials.shojiMat;
  const sage = materials.dancheongSageMat || materials.roofTileMat;
  const vermilion = materials.dancheongVermilionMat || materials.woodMat;

  // 1. Raised weathered Korean granite stylobate (gidan) hugging the lakeside slope
  const plinth = new T.Mesh(new T.BoxGeometry(5.6, 0.68, 4.4), stoneDark);
  plinth.position.y = 0.22;
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);

  const stepTrim = new T.Mesh(new T.BoxGeometry(5.85, 0.14, 4.65), stone);
  stepTrim.position.y = 0.56;
  stepTrim.receiveShadow = true;
  g.add(stepTrim);

  // Front lakeside stone steps descending toward pond edge
  const frontStep = new T.Mesh(new T.BoxGeometry(1.65, 0.24, 0.55), stone);
  frontStep.position.set(2.85, 0.28, 0);
  g.add(frontStep);

  // 2. Raised wooden maru veranda & balustrade rail overlooking the water
  const veranda = new T.Mesh(new T.BoxGeometry(5.4, 0.12, 4.2), timberWarm);
  veranda.position.y = 0.68;
  veranda.receiveShadow = true;
  g.add(veranda);

  // 3. Dark timber structural posts (corner & mid-bay columns)
  const postXs = [-2.35, -0.75, 0.85, 2.35];
  const postZs = [-1.85, 1.85];
  const colGeo = new T.CylinderGeometry(0.105, 0.115, 2.45, 8);
  postXs.forEach((px) => {
    postZs.forEach((pz) => {
      const col = new T.Mesh(colGeo, timberDark);
      col.position.set(px, 1.92, pz);
      col.castShadow = col.receiveShadow = true;
      g.add(col);
    });
  });
  // Side center columns
  for (const sx of [-2.35, 2.35]) {
    const col = new T.Mesh(colGeo, timberDark);
    col.position.set(sx, 1.92, 0);
    col.castShadow = true;
    g.add(col);
  }

  // 4. Warm ivory hanji sliding doors (changhoji) recessed behind the lakeside veranda
  const coreRoomW = 3.85;
  const coreRoomD = 3.1;
  const roomX = -0.35;
  // Warm interior glow wall panels
  const frontHanji = new T.Mesh(new T.BoxGeometry(0.08, 2.05, coreRoomD - 0.12), hanji);
  frontHanji.position.set(roomX + coreRoomW * 0.5, 1.78, 0);
  g.add(frontHanji);

  const southHanji = new T.Mesh(new T.BoxGeometry(coreRoomW - 0.16, 2.05, 0.08), hanji);
  southHanji.position.set(roomX, 1.78, coreRoomD * 0.5);
  g.add(southHanji);

  // Solid dark timber back & north walls (traditional plaster + dark timber)
  const backWall = new T.Mesh(new T.BoxGeometry(0.14, 2.25, coreRoomD + 0.05), timberDark);
  backWall.position.set(roomX - coreRoomW * 0.5, 1.86, 0);
  backWall.castShadow = true;
  g.add(backWall);

  const northWall = new T.Mesh(new T.BoxGeometry(coreRoomW + 0.05, 2.25, 0.14), timberDark);
  northWall.position.set(roomX, 1.86, -coreRoomD * 0.5);
  northWall.castShadow = true;
  g.add(northWall);

  // Sliding door timber stiles & transoms
  for (let d = -1.1; d <= 1.15; d += 0.75) {
    const stile = new T.Mesh(new T.BoxGeometry(0.11, 2.12, 0.07), timberDark);
    stile.position.set(roomX + coreRoomW * 0.5 + 0.02, 1.78, d);
    g.add(stile);
  }
  const topTrack = new T.Mesh(new T.BoxGeometry(0.14, 0.12, coreRoomD + 0.1), timberDark);
  topTrack.position.set(roomX + coreRoomW * 0.5, 2.86, 0);
  g.add(topTrack);

  // 5. Overhead timber tie beams & subtle muted dancheong eaves frieze (sage-jade + vermilion)
  const eavesBeam = new T.Mesh(new T.BoxGeometry(5.15, 0.18, 4.05), timberDark);
  eavesBeam.position.y = 3.08;
  g.add(eavesBeam);

  const dancheongBand = new T.Mesh(new T.BoxGeometry(5.32, 0.11, 4.22), sage);
  dancheongBand.position.y = 3.20;
  g.add(dancheongBand);

  const vermilionTrim = new T.Mesh(new T.BoxGeometry(5.24, 0.06, 4.14), vermilion);
  vermilionTrim.position.y = 3.01;
  g.add(vermilionTrim);

  // 6. Steep cozy overhanging Korean paljak giwa tile roof + solid dark eaves soffit + seated ridge beam (yongmaru)
  const roofBaseY = 3.16;
  const roofH = 2.05;
  const ridgeLen = 2.5;
  const eavesSoffit = new T.Mesh(new T.BoxGeometry(6.85, 0.10, 5.55), timberDark);
  eavesSoffit.position.y = roofBaseY - 0.02;
  eavesSoffit.castShadow = true;
  g.add(eavesSoffit);

  const lowerEaveRoof = new T.Mesh(createKoreanGiwaRoofGeometry(5.5, 4.3, roofH, 0.88, ridgeLen), giwa);
  lowerEaveRoof.position.y = roofBaseY;
  lowerEaveRoof.castShadow = lowerEaveRoof.receiveShadow = true;
  g.add(lowerEaveRoof);

  const upperRidge = new T.Mesh(new T.BoxGeometry(ridgeLen + 0.18, 0.24, 0.28), stoneDark);
  upperRidge.position.y = roofBaseY + roofH + 0.04;
  g.add(upperRidge);

  // Subtle traditional Korean roof end-caps (chimi) seated flush on ridge ends
  for (const sx of [-(ridgeLen * 0.5 + 0.04), ridgeLen * 0.5 + 0.04]) {
    const cap = new T.Mesh(new T.BoxGeometry(0.18, 0.30, 0.30), giwa);
    cap.position.set(sx, roofBaseY + roofH + 0.12, 0);
    g.add(cap);
  }

  // Delicate Christmas eaves decorations: warm fairy-light anchor points & subtle pastel-pearl/champagne-gold baubles
  // (baubles merge into GlobalStaticBatch -> 0 extra draw calls; fairy lights join unified glowPoints -> 0 extra draws!)
  const fairyLights = [];
  const ornamentMats = [
    new T.MeshStandardMaterial({ color: '#f5ead6', roughness: 0.35, metalness: 0.25 }), // warm pearl cream
    new T.MeshStandardMaterial({ color: '#e6c88e', roughness: 0.30, metalness: 0.45 }), // soft champagne gold
    new T.MeshStandardMaterial({ color: '#f1b8cb', roughness: 0.38, metalness: 0.18 })  // pastel sakura blush
  ];
  const baubleGeo = new T.SphereGeometry(0.052, 8, 6);
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toWorld = (lx, ly, lz) => ({
    x: x + lx * cosR + lz * sinR,
    y: y + ly,
    z: z - lx * sinR + lz * cosR
  });

  // East lakeside front eave & south/north veranda eaves
  const frontCount = 7;
  for (let i = 0; i < frontCount; i++) {
    const u = i / (frontCount - 1);
    const lz = -1.95 + u * 3.9;
    const sag = Math.sin(u * Math.PI) * 0.16;
    const ly = 2.94 - sag;
    fairyLights.push({ ...toWorld(2.52, ly, lz), size: 0.34, phase: i * 0.9 });
    if (i % 2 === 1) {
      const b = new T.Mesh(baubleGeo, ornamentMats[i % ornamentMats.length]);
      b.position.set(2.52, ly - 0.08, lz);
      g.add(b);
    }
  }
  for (const sz of [-2.05, 2.05]) {
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      const lx = -2.1 + u * 4.2;
      const sag = Math.sin(u * Math.PI) * 0.14;
      const ly = 2.94 - sag;
      fairyLights.push({ ...toWorld(lx, ly, sz), size: 0.32, phase: i * 1.1 + sz });
      if (i === 1 || i === 3) {
        const b = new T.Mesh(baubleGeo, ornamentMats[(i + 1) % ornamentMats.length]);
        b.position.set(lx, ly - 0.08, sz);
        g.add(b);
      }
    }
  }

  batchStaticGroup(g);
  scene.add(g);

  return {
    group: g,
    collider: { x, z, r: 3.15 },
    fairyLights,
    lights: [
      {
        x: x + Math.cos(rotY) * 1.4,
        y: y + 2.1,
        z: z - Math.sin(rotY) * 1.4,
        color: PALETTE.lanternGlow,
        intensity: 2.5,
        baseIntensity: 2.5,
        distance: 9.0,
        decay: 1.8
      }
    ]
  };
}

/**
 * Right Bank Hero: Open 4-Post Traditional Korean Rest Pavilion (Jeongja) overlooking the pond.
 */
export function buildRightBankJeongja(scene, lib) {
  const { materials } = lib;
  const { x, z, rotY } = HERO_SITES.jeongja;
  const y = getGroundHeight(x, z);

  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const timberDark = materials.woodDarkMat;
  const timberWarm = materials.woodMat;
  const stone = materials.stoneMat;
  const stoneDark = materials.stoneDarkMat;
  const giwa = materials.roofTileMat;
  const sage = materials.dancheongSageMat || materials.roofTileMat;
  const vermilion = materials.dancheongVermilionMat || materials.woodMat;

  // Stepped weathered granite plinth
  const base = new T.Mesh(new T.BoxGeometry(3.8, 0.34, 3.8), stoneDark);
  base.position.y = 0.14;
  base.castShadow = base.receiveShadow = true;
  g.add(base);

  const deck = new T.Mesh(new T.BoxGeometry(3.45, 0.12, 3.45), timberWarm);
  deck.position.y = 0.37;
  deck.receiveShadow = true;
  g.add(deck);

  // Open lakeside wooden resting bench along the east/north edges
  const bench = new T.Mesh(new T.BoxGeometry(0.56, 0.34, 2.35), timberWarm);
  bench.position.set(1.15, 0.58, 0);
  bench.castShadow = true;
  g.add(bench);

  // 4 Open corner timber columns resting on granite foundation stones (juchutdol)
  const colGeo = new T.CylinderGeometry(0.10, 0.115, 2.48, 8);
  const footGeo = new T.CylinderGeometry(0.16, 0.21, 0.18, 8);
  const postOffset = 1.48;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new T.Mesh(footGeo, stone);
      foot.position.set(sx * postOffset, 0.48, sz * postOffset);
      g.add(foot);

      const col = new T.Mesh(colGeo, timberDark);
      col.position.set(sx * postOffset, 1.72, sz * postOffset);
      col.castShadow = col.receiveShadow = true;
      g.add(col);
    }
  }

  // Open timber eaves ring & muted dancheong trim
  for (const sz of [-postOffset, postOffset]) {
    const beam = new T.Mesh(new T.BoxGeometry(postOffset * 2 + 0.35, 0.18, 0.18), timberDark);
    beam.position.set(0, 2.94, sz);
    g.add(beam);
  }
  for (const sx of [-postOffset, postOffset]) {
    const beam = new T.Mesh(new T.BoxGeometry(0.18, 0.18, postOffset * 2 + 0.35), timberDark);
    beam.position.set(sx, 2.94, 0);
    g.add(beam);
  }
  const sageBand = new T.Mesh(new T.BoxGeometry(3.38, 0.1, 3.38), sage);
  sageBand.position.y = 3.07;
  g.add(sageBand);
  const vermBand = new T.Mesh(new T.BoxGeometry(3.26, 0.05, 3.26), vermilion);
  vermBand.position.y = 2.86;
  g.add(vermBand);

  // Steep cozy hipped Korean giwa roof + dark timber soffit + granite lotus finial (jeolbyeongtong)
  const jRoofY = 3.04;
  const jRoofH = 1.48;
  const jSoffit = new T.Mesh(new T.BoxGeometry(4.95, 0.09, 4.95), timberDark);
  jSoffit.position.y = jRoofY - 0.02;
  jSoffit.castShadow = true;
  g.add(jSoffit);

  const roof = new T.Mesh(createKoreanGiwaRoofGeometry(3.55, 3.55, jRoofH, 0.85, 0.12), giwa);
  roof.position.y = jRoofY;
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof);

  const finial = new T.Mesh(new T.OctahedronGeometry(0.16, 1), stoneDark);
  finial.position.y = jRoofY + jRoofH + 0.08;
  g.add(finial);

  // Subtle warm fairy lights & delicate pearl/champagne ornaments beneath Jeongja eaves
  const fairyLights = [];
  const jCos = Math.cos(rotY);
  const jSin = Math.sin(rotY);
  const jWorld = (lx, ly, lz) => ({
    x: x + lx * jCos + lz * jSin,
    y: y + ly,
    z: z - lx * jSin + lz * jCos
  });
  const jOrnaMat = new T.MeshStandardMaterial({ color: '#f3e5c8', roughness: 0.32, metalness: 0.38 });
  const jBaubleGeo = new T.SphereGeometry(0.046, 8, 6);
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 3; k++) {
      const u = (k + 0.5) / 3;
      const span = -1.35 + u * 2.7;
      const sag = Math.sin(u * Math.PI) * 0.12;
      const ly = 2.82 - sag;
      const lx = side === 0 ? -1.62 : side === 1 ? 1.62 : span;
      const lz = side === 2 ? -1.62 : side === 3 ? 1.62 : span;
      fairyLights.push({ ...jWorld(lx, ly, lz), size: 0.32, phase: side * 1.7 + k });
      if (k === 1) {
        const b = new T.Mesh(jBaubleGeo, jOrnaMat);
        b.position.set(lx, ly - 0.08, lz);
        g.add(b);
      }
    }
  }

  batchStaticGroup(g);
  scene.add(g);

  return {
    group: g,
    collider: { x, z, r: 2.35 },
    fairyLights,
    lights: [
      {
        x,
        y: y + 2.55,
        z,
        color: PALETTE.lanternGlow,
        intensity: 1.9,
        baseIntensity: 1.9,
        distance: 8.0,
        decay: 1.8
      }
    ]
  };
}

/**
 * Adds a carved traditional Korean granite stone lantern (Seokdeung) to a shared static group
 * so ALL stone lanterns across the garden merge into just 2-3 draw calls total!
 */
function appendGraniteStoneLantern(parentGroup, lib, x, z, scale = 1.0) {
  const { materials } = lib;
  const y = getGroundHeight(x, z);
  const g = new T.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const stone = materials.stoneMat;
  const stoneDark = materials.stoneDarkMat;
  const hanjiGlow = materials.shojiMat;

  // Octagonal stepped granite base (hadaeseok)
  const base = new T.Mesh(new T.CylinderGeometry(0.32, 0.42, 0.18, 8), stoneDark);
  base.position.y = 0.09;
  base.castShadow = base.receiveShadow = true;
  g.add(base);

  // Carved granite column shaft (ganju)
  const shaft = new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 0.56, 8), stone);
  shaft.position.y = 0.46;
  shaft.castShadow = shaft.receiveShadow = true;
  g.add(shaft);

  // Lotus petal fire platform (jungdaeseok)
  const platform = new T.Mesh(new T.CylinderGeometry(0.34, 0.20, 0.14, 8), stone);
  platform.position.y = 0.80;
  platform.castShadow = true;
  g.add(platform);

  // Glowing warm hanji firebox core (hwasa-seok)
  const firebox = new T.Mesh(new T.CylinderGeometry(0.20, 0.20, 0.34, 6), hanjiGlow);
  firebox.position.y = 1.04;
  g.add(firebox);

  // 4 carved stone firebox mullions
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const mullion = new T.Mesh(new T.BoxGeometry(0.055, 0.36, 0.055), stoneDark);
    mullion.position.set(Math.cos(a) * 0.20, 1.04, Math.sin(a) * 0.20);
    g.add(mullion);
  }

  // Broad pitched hexagonal granite roof cap (okgaeseok) + lotus bud finial (boju)
  const cap = new T.Mesh(createKoreanGiwaRoofGeometry(0.62, 0.62, 0.28, 0.14, 0.0), stoneDark);
  cap.position.y = 1.21;
  cap.castShadow = true;
  g.add(cap);

  const boju = new T.Mesh(new T.SphereGeometry(0.075, 8, 6), stone);
  boju.scale.set(1, 1.35, 1);
  boju.position.y = 1.54;
  g.add(boju);

  parentGroup.add(g);
  return { x, y: y + 1.05 * scale, z };
}

/**
 * Places warm glowing Korean granite stone lanterns at the bridge landings, curving left shore,
 * and foreground entrance — all validated via layout.js registerPlacement() and batched together!
 */
export function placeGardenLanterns(scene, lib) {
  const lanternGroup = new T.Group();
  const primaryLights = [];
  const secondaryLights = [];
  const glowPositions = [];
  let gateLight = null;

  // Curated stone lantern sites matching the reference photo's bank rhythm & bridge landings
  const lanternSpecs = [
    // Foreground entrance lantern (Discovery 01 Lantern Gate)
    { x: -6.35, z: 14.55, scale: 1.08, primary: true, isGate: true, ignoreBridge: false },
    // Left bank curving toward west bridge landing (just like the lanterns in the photo!)
    { x: -5.45, z: 8.95, scale: 1.02, primary: true, ignoreBridge: false },
    { x: -4.95, z: 3.15, scale: 0.96, primary: false, ignoreBridge: true },
    // West & East bridge landing sentinel stone lanterns
    { x: -4.35, z: 1.48, scale: 1.04, primary: true, ignoreBridge: true },
    { x: -4.35, z: -1.48, scale: 0.96, primary: false, ignoreBridge: true },
    { x: 4.45, z: 1.48, scale: 1.04, primary: true, ignoreBridge: true },
    { x: 4.45, z: -1.48, scale: 0.96, primary: false, ignoreBridge: true },
    // Left bank curving past tea house
    { x: -5.55, z: -4.35, scale: 0.94, primary: false, ignoreBridge: false },
    // Right bank & north loop warm accents
    { x: 5.55, z: 8.45, scale: 0.92, primary: false, ignoreBridge: false },
    { x: -4.65, z: -14.25, scale: 0.94, primary: false, ignoreBridge: false },
    { x: 4.65, z: -14.25, scale: 0.94, primary: false, ignoreBridge: false }
  ];

  lanternSpecs.forEach((spec) => {
    const ok = registerPlacement(spec.x, spec.z, 0.48 * spec.scale, 'lantern', {
      allowBankEdge: true,
      minPondMargin: 0.12,
      minPathMargin: 0.14,
      ignoreKeepOutKinds: spec.isGate ? ['discovery'] : spec.ignoreBridge ? ['bridge'] : []
    });
    if (!ok) return;

    const pt = appendGraniteStoneLantern(lanternGroup, lib, spec.x, spec.z, spec.scale);
    glowPositions.push(pt);
    const vLight = {
      x: pt.x,
      y: pt.y,
      z: pt.z,
      color: PALETTE.lanternGlow,
      intensity: spec.primary ? 2.4 : 1.5,
      baseIntensity: spec.primary ? 2.4 : 1.5,
      distance: spec.primary ? 7.8 : 5.8,
      decay: 1.8
    };
    if (spec.isGate) gateLight = vLight;
    if (spec.primary) primaryLights.push(vLight);
    else secondaryLights.push(vLight);
  });

  batchStaticGroup(lanternGroup);
  scene.add(lanternGroup);

  return {
    group: lanternGroup,
    gate: { light: gateLight },
    primaryLights,
    secondaryLights,
    glowPositions
  };
}

// Backwards-compatible wrapper used by main.js
export function buildGardenPavilion(scene, lib) {
  const bridge = buildArchedStoneBridge(scene, lib);
  const teaHouse = buildKoreanTeaHouse(scene, lib);
  const jeongja = buildRightBankJeongja(scene, lib);
  return {
    bridge,
    teaHouse,
    jeongja,
    colliders: [teaHouse.collider, jeongja.collider],
    fairyLights: [...teaHouse.fairyLights, ...jeongja.fairyLights],
    lights: [...teaHouse.lights, ...jeongja.lights]
  };
}
