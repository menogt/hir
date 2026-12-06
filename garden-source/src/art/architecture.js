import * as T from 'three';
import { PALETTE, batchStaticGroup } from './materials.js';
import {
  WATER_LEVEL,
  BRIDGE_CONFIG,
  HERO_SITES,
  buildingLocalToWorld,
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
 * Albion-style battered/flared tapered prism geometry (wider at base than top)
 * for grounded cut-stone plinths, piers, and stylized timber pedestals.
 */
function createTaperedPrismGeometry(wTop, dTop, wBot, dBot, height) {
  const geo = new T.BoxGeometry(1, height, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const isTop = y > 0;
    pos.setX(i, x * (isTop ? wTop : wBot));
    pos.setZ(i, z * (isTop ? dTop : dBot));
  }
  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

/**
 * Slender gently arched weathered grey granite bridge resting on one central battered stone pier
 * at (0, 0) spanning the pond's narrow central waist (exact match to BRIDGE_CONFIG),
 * upgraded with chunky Albion-style carved arch voussoirs and 4 landing corner bollards.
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
    const slab = new T.Mesh(new T.BoxGeometry(slabLen, 0.16, deckW), graniteMat);
    slab.position.set(x, y - 0.08, BRIDGE_CONFIG.z);
    slab.rotation.z = slope;
    slab.castShadow = slab.receiveShadow = true;
    g.add(slab);

    // Chunky dark arched structural soffit rib underneath
    const archRib = new T.Mesh(new T.BoxGeometry(slabLen * 1.03, 0.14, deckW * 0.90), graniteDarkMat);
    archRib.position.set(x, y - 0.19, BRIDGE_CONFIG.z);
    archRib.rotation.z = slope;
    archRib.castShadow = true;
    g.add(archRib);

    // Low chamfered granite side curb rails + chunky stylized cut-stone voussoir blocks along flanks
    for (const side of [-1, 1]) {
      const curb = new T.Mesh(new T.BoxGeometry(slabLen * 1.02, 0.19, 0.14), graniteMat);
      curb.position.set(x, y + 0.075, BRIDGE_CONFIG.z + side * (BRIDGE_CONFIG.deckHalfWidth - 0.065));
      curb.rotation.z = slope;
      curb.castShadow = curb.receiveShadow = true;
      g.add(curb);

      // Alternating chunky keystone/voussoir ashlar blocks giving crisp Albion masonry silhouette
      if (i % 2 === 0 && i > 0 && i < segs - 1) {
        const isKeystone = i === Math.floor(segs / 2);
        const voussoir = new T.Mesh(
          new T.BoxGeometry(slabLen * (isKeystone ? 1.25 : 0.92), isKeystone ? 0.34 : 0.25, 0.09),
          isKeystone ? graniteMat : graniteDarkMat
        );
        voussoir.position.set(
          x,
          y - (isKeystone ? 0.09 : 0.11),
          BRIDGE_CONFIG.z + side * (BRIDGE_CONFIG.deckHalfWidth + 0.025)
        );
        voussoir.rotation.z = slope;
        voussoir.castShadow = true;
        g.add(voussoir);
      }
    }
  }

  // 2. Single central battered weathered granite stone pier resting cleanly underneath the arched soffit at (0, 0)
  const crownY = getBridgeDeckHeight(0);
  const pierTopY = crownY - 0.25;
  const pierBotY = WATER_LEVEL - 0.68;
  const pierH = pierTopY - pierBotY;
  const pierMidY = (pierTopY + pierBotY) * 0.5;
  const pierCol = new T.Mesh(
    createTaperedPrismGeometry(0.52, deckW * 0.80, 0.80, deckW * 1.0, pierH),
    graniteDarkMat
  );
  pierCol.position.set(0, pierMidY, BRIDGE_CONFIG.z);
  pierCol.castShadow = pierCol.receiveShadow = true;
  g.add(pierCol);

  // Chunky beveled pier granite capital collar & submerged footing plinth (seated strictly under arch soffit)
  const pierCap = new T.Mesh(
    createTaperedPrismGeometry(0.76, deckW * 0.94, 0.58, deckW * 0.84, 0.15),
    graniteMat
  );
  pierCap.position.set(0, pierTopY - 0.05, BRIDGE_CONFIG.z);
  g.add(pierCap);

  const pierFoot = new T.Mesh(
    createTaperedPrismGeometry(0.86, deckW * 1.04, 1.02, deckW * 1.16, 0.30),
    graniteDarkMat
  );
  pierFoot.position.set(0, WATER_LEVEL - 0.40, BRIDGE_CONFIG.z);
  g.add(pierFoot);

  // 3. West & East battered stone abutment footings + 4 chunky carved granite landing corner bollards
  for (const sx of [-1, 1]) {
    const abut = new T.Mesh(
      createTaperedPrismGeometry(0.82, deckW + 0.30, 1.04, deckW + 0.52, 0.58),
      graniteDarkMat
    );
    abut.position.set(sx * BRIDGE_CONFIG.spanHalfX, BRIDGE_CONFIG.endHeight - 0.26, BRIDGE_CONFIG.z);
    abut.receiveShadow = true;
    g.add(abut);

    const bollardX = sx * (BRIDGE_CONFIG.spanHalfX - 0.16);
    const bollardY = getBridgeDeckHeight(bollardX);
    for (const side of [-1, 1]) {
      const bz = BRIDGE_CONFIG.z + side * (BRIDGE_CONFIG.deckHalfWidth + 0.02);
      const bBase = new T.Mesh(createTaperedPrismGeometry(0.28, 0.28, 0.36, 0.36, 0.14), graniteDarkMat);
      bBase.position.set(bollardX, bollardY + 0.05, bz);
      g.add(bBase);

      const bShaft = new T.Mesh(createTaperedPrismGeometry(0.20, 0.20, 0.26, 0.26, 0.44), graniteMat);
      bShaft.position.set(bollardX, bollardY + 0.32, bz);
      bShaft.castShadow = bShaft.receiveShadow = true;
      g.add(bShaft);

      const bCap = new T.Mesh(createTaperedPrismGeometry(0.24, 0.24, 0.30, 0.30, 0.10), graniteDarkMat);
      bCap.position.set(bollardX, bollardY + 0.58, bz);
      bCap.castShadow = true;
      g.add(bCap);

      const bTip = new T.Mesh(new T.ConeGeometry(0.14, 0.10, 4), graniteMat);
      bTip.rotation.y = Math.PI / 4;
      bTip.position.set(bollardX, bollardY + 0.67, bz);
      g.add(bTip);
    }
  }

  batchStaticGroup(g);
  scene.add(g);
  return g;
}

/**
 * Left Bank Hero: Traditional Lakeside Korean Tea House (Hanok Dawon).
 * Upgraded with Albion Online chunky stylized silhouettes: battered flared stone stylobate
 * with corner quoins, thicker tapered timber columns with 45° diagonal knee-braces,
 * protruding eaves rafter tails, bold yongmaru ridge beam, and hanging wooden sign.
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

  // 1. Battered flared cut-stone stylobate (gidan) hugging the lakeside slope + chunky corner quoins
  const plinth = new T.Mesh(createTaperedPrismGeometry(5.68, 4.48, 6.26, 5.06, 0.72), stoneDark);
  plinth.position.y = 0.20;
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);

  const stepTrim = new T.Mesh(createTaperedPrismGeometry(5.86, 4.66, 6.02, 4.82, 0.16), stone);
  stepTrim.position.y = 0.58;
  stepTrim.receiveShadow = true;
  g.add(stepTrim);

  // Carved cut-stone corner quoins framing all 4 corners of the plinth
  for (const qx of [-2.82, 2.82]) {
    for (const qz of [-2.22, 2.22]) {
      const quoin = new T.Mesh(createTaperedPrismGeometry(0.46, 0.46, 0.58, 0.58, 0.62), stone);
      quoin.position.set(qx, 0.26, qz);
      quoin.castShadow = quoin.receiveShadow = true;
      g.add(quoin);
    }
  }

  // Two-tier carved wide lakeside granite steps leading smoothly onto the open Tea House doorway
  const frontStepTop = new T.Mesh(new T.BoxGeometry(0.68, 0.28, 2.24), stone);
  frontStepTop.position.set(2.86, 0.44, 0);
  frontStepTop.castShadow = frontStepTop.receiveShadow = true;
  g.add(frontStepTop);
  const frontStepBot = new T.Mesh(new T.BoxGeometry(0.64, 0.24, 2.42), stoneDark);
  frontStepBot.position.set(3.30, 0.18, 0);
  frontStepBot.receiveShadow = true;
  g.add(frontStepBot);

  // 2. Chunky raised wooden maru veranda + perimeter sill beams
  const veranda = new T.Mesh(new T.BoxGeometry(5.52, 0.15, 4.32), timberWarm);
  veranda.position.y = 0.71;
  veranda.receiveShadow = true;
  g.add(veranda);

  // Low traditional wooden veranda edge rail along south & north porch flanks
  for (const sz of [-1.96, 1.96]) {
    const rail = new T.Mesh(new T.BoxGeometry(4.85, 0.08, 0.10), timberDark);
    rail.position.set(0, 1.18, sz);
    g.add(rail);
  }

  // 3. Chunky dark timber structural posts on beveled granite juchutdol pads + 45° diagonal knee-braces
  const postXs = [-2.35, -0.75, 0.85, 2.35];
  const postZs = [-1.85, 1.85];
  const colGeo = new T.CylinderGeometry(0.125, 0.145, 2.42, 8);
  const padGeo = new T.CylinderGeometry(0.18, 0.23, 0.14, 8);
  const braceGeo = new T.BoxGeometry(0.11, 0.56, 0.11);

  postXs.forEach((px, idx) => {
    postZs.forEach((pz) => {
      const fPad = new T.Mesh(padGeo, stone);
      fPad.position.set(px, 0.83, pz);
      g.add(fPad);

      const col = new T.Mesh(colGeo, timberDark);
      col.position.set(px, 1.96, pz);
      col.castShadow = col.receiveShadow = true;
      g.add(col);

      // Angled 45° Albion knee-braces along X under the front/back eaves beam
      if (idx === 0 || idx === postXs.length - 1) {
        const dirX = idx === 0 ? 1 : -1;
        const braceX = new T.Mesh(braceGeo, timberDark);
        braceX.position.set(px + dirX * 0.24, 2.80, pz);
        braceX.rotation.z = -dirX * 0.78;
        g.add(braceX);

        const dirZ = pz < 0 ? 1 : -1;
        const braceZ = new T.Mesh(braceGeo, timberDark);
        braceZ.position.set(px, 2.80, pz + dirZ * 0.24);
        braceZ.rotation.x = dirZ * 0.78;
        g.add(braceZ);
      }
    });
  });

  // Back center column only (front center kept wide open as the visitable entrance!)
  {
    const col = new T.Mesh(colGeo, timberDark);
    col.position.set(-2.35, 1.96, 0);
    col.castShadow = true;
    g.add(col);

    for (const dirZ of [-1, 1]) {
      const brace = new T.Mesh(braceGeo, timberDark);
      brace.position.set(-2.35, 2.80, dirZ * 0.24);
      brace.rotation.x = dirZ * 0.78;
      g.add(brace);
    }
  }

  // Asymmetric hanging wooden Tea House signboard suspended on the SE corner post (facing bridge/visitors!)
  const signArm = new T.Mesh(new T.BoxGeometry(0.10, 0.10, 0.88), timberDark);
  signArm.position.set(2.35, 2.58, 2.24);
  g.add(signArm);
  const signBracket = new T.Mesh(new T.BoxGeometry(0.08, 0.42, 0.08), timberDark);
  signBracket.position.set(2.35, 2.40, 2.02);
  signBracket.rotation.x = -0.78;
  g.add(signBracket);
  const signFrame = new T.Mesh(new T.BoxGeometry(0.07, 0.44, 0.56), timberDark);
  signFrame.position.set(2.35, 2.26, 2.36);
  signFrame.castShadow = true;
  g.add(signFrame);
  const signPlaque = new T.Mesh(new T.BoxGeometry(0.085, 0.34, 0.46), timberWarm);
  signPlaque.position.set(2.35, 2.26, 2.36);
  g.add(signPlaque);

  // 4. Visitable Tea Room walls with wide slid-open front hanji doorway (lz in [-0.96, +0.96])
  const coreRoomW = 3.85;
  const coreRoomD = 3.1;
  const roomX = -0.35;
  const doorX = roomX + coreRoomW * 0.5;
  for (const sgn of [-1, 1]) {
    const leaf = new T.Mesh(new T.BoxGeometry(0.08, 2.05, 0.86), hanji);
    leaf.position.set(doorX, 1.80, sgn * 1.38);
    g.add(leaf);
    const jamb = new T.Mesh(new T.BoxGeometry(0.14, 2.16, 0.11), timberDark);
    jamb.position.set(doorX + 0.02, 1.82, sgn * 0.96);
    g.add(jamb);
  }
  const doorLintel = new T.Mesh(new T.BoxGeometry(0.16, 0.14, 2.04), timberDark);
  doorLintel.position.set(doorX, 2.74, 0);
  g.add(doorLintel);

  const southHanji = new T.Mesh(new T.BoxGeometry(coreRoomW - 0.16, 2.05, 0.08), hanji);
  southHanji.position.set(roomX, 1.80, coreRoomD * 0.5);
  g.add(southHanji);

  // Solid dark timber back & north walls
  const backWall = new T.Mesh(new T.BoxGeometry(0.16, 2.25, coreRoomD + 0.05), timberDark);
  backWall.position.set(roomX - coreRoomW * 0.5, 1.88, 0);
  backWall.castShadow = true;
  g.add(backWall);

  const northWall = new T.Mesh(new T.BoxGeometry(coreRoomW + 0.05, 2.25, 0.16), timberDark);
  northWall.position.set(roomX, 1.88, -coreRoomD * 0.5);
  northWall.castShadow = true;
  g.add(northWall);

  const topTrack = new T.Mesh(new T.BoxGeometry(0.16, 0.14, coreRoomD + 0.14), timberDark);
  topTrack.position.set(doorX, 2.88, 0);
  g.add(topTrack);

  // 4b. Cozy Tea House Interior: Woven Mat, Low Korean Soban Tea Table, Tea Set, 2 Silk Cushions & Floor Lamp
  const matMat = new T.MeshStandardMaterial({ color: '#c8b288', roughness: 0.92, metalness: 0.02 });
  const celadonMat = new T.MeshStandardMaterial({ color: '#7fa898', roughness: 0.28, metalness: 0.12 });
  const porcelainMat = new T.MeshStandardMaterial({ color: '#f7f1e6', roughness: 0.3, metalness: 0.05 });
  const teaLiquidMat = new T.MeshStandardMaterial({ color: '#8f5e36', roughness: 0.22, metalness: 0.08 });
  const cushionRoseMat = new T.MeshStandardMaterial({ color: '#c97c98', roughness: 0.82, metalness: 0.04 });
  const cushionBlueMat = new T.MeshStandardMaterial({ color: '#5c78b8', roughness: 0.82, metalness: 0.04 });

  const floorRug = new T.Mesh(new T.BoxGeometry(2.78, 0.026, 2.52), matMat);
  floorRug.position.set(-0.22, 0.798, 0);
  floorRug.receiveShadow = true;
  g.add(floorRug);

  // Low Soban wooden tea table
  const tableTop = new T.Mesh(new T.BoxGeometry(0.96, 0.055, 0.66), timberDark);
  tableTop.position.set(-0.25, 1.15, 0);
  tableTop.castShadow = tableTop.receiveShadow = true;
  g.add(tableTop);
  for (const lx of [-0.62, 0.12]) {
    for (const lz of [-0.24, 0.24]) {
      const leg = new T.Mesh(new T.BoxGeometry(0.065, 0.34, 0.065), timberDark);
      leg.position.set(lx, 0.96, lz);
      g.add(leg);
    }
  }
  const teapotBody = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), celadonMat);
  teapotBody.scale.set(1.1, 0.86, 1.1);
  teapotBody.position.set(-0.26, 1.25, 0);
  g.add(teapotBody);
  const teapotLid = new T.Mesh(new T.SphereGeometry(0.032, 8, 6), celadonMat);
  teapotLid.position.set(-0.26, 1.35, 0);
  g.add(teapotLid);
  for (const cz of [-0.19, 0.19]) {
    const cup = new T.Mesh(new T.CylinderGeometry(0.046, 0.034, 0.064, 10), porcelainMat);
    cup.position.set(-0.24, 1.21, cz);
    g.add(cup);
    const tea = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.01, 10), teaLiquidMat);
    tea.position.set(-0.24, 1.236, cz);
    g.add(tea);
  }

  // Two plush silk floor cushions (bangseok) facing the table
  const cushN = new T.Mesh(new T.BoxGeometry(0.62, 0.09, 0.58), cushionRoseMat);
  cushN.position.set(-0.25, 0.84, -0.92);
  cushN.receiveShadow = true;
  g.add(cushN);
  const cushS = new T.Mesh(new T.BoxGeometry(0.62, 0.09, 0.58), cushionBlueMat);
  cushS.position.set(-0.25, 0.84, 0.92);
  cushS.receiveShadow = true;
  g.add(cushS);

  // Corner warm glowing hanji floor lamp & back calligraphy scroll
  const lampFrame = new T.Mesh(new T.BoxGeometry(0.26, 0.68, 0.26), timberDark);
  lampFrame.position.set(-1.55, 1.13, -1.16);
  g.add(lampFrame);
  const lampShade = new T.Mesh(new T.BoxGeometry(0.22, 0.58, 0.22), hanji);
  lampShade.position.set(-1.55, 1.15, -1.16);
  g.add(lampShade);
  const scrollFrame = new T.Mesh(new T.BoxGeometry(0.04, 0.92, 0.64), timberWarm);
  scrollFrame.position.set(roomX - coreRoomW * 0.5 + 0.11, 2.04, 0);
  g.add(scrollFrame);
  const scrollPaper = new T.Mesh(new T.BoxGeometry(0.05, 0.78, 0.50), porcelainMat);
  scrollPaper.position.set(roomX - coreRoomW * 0.5 + 0.115, 2.04, 0);
  g.add(scrollPaper);

  // 5. Chunky overhead timber tie beams, exposed protruding rafter tails & subtle muted dancheong eaves frieze
  const eavesBeam = new T.Mesh(new T.BoxGeometry(5.26, 0.22, 4.16), timberDark);
  eavesBeam.position.y = 3.08;
  g.add(eavesBeam);

  const dancheongBand = new T.Mesh(new T.BoxGeometry(5.40, 0.12, 4.30), sage);
  dancheongBand.position.y = 3.21;
  g.add(dancheongBand);

  const vermilionTrim = new T.Mesh(new T.BoxGeometry(5.32, 0.07, 4.22), vermilion);
  vermilionTrim.position.y = 3.00;
  g.add(vermilionTrim);

  // Protruding stylized timber rafter tails beneath the overhanging eaves (reads crisply from eye level!)
  const rafterLongGeo = new T.BoxGeometry(0.95, 0.11, 0.12);
  for (let rz = -2.35; rz <= 2.36; rz += 0.58) {
    for (const sx of [-1, 1]) {
      const r = new T.Mesh(rafterLongGeo, timberWarm);
      r.position.set(sx * 2.95, 3.12, rz);
      r.rotation.z = -sx * 0.16;
      g.add(r);
    }
  }
  const rafterSideGeo = new T.BoxGeometry(0.12, 0.11, 0.95);
  for (let rx = -2.5; rx <= 2.51; rx += 0.62) {
    for (const sz of [-1, 1]) {
      const r = new T.Mesh(rafterSideGeo, timberWarm);
      r.position.set(rx, 3.12, sz * 2.36);
      r.rotation.x = sz * 0.16;
      g.add(r);
    }
  }

  // 6. Steep cozy overhanging Korean paljak giwa tile roof + solid dark eaves soffit + bold yongmaru ridge beam
  const roofBaseY = 3.18;
  const roofH = 2.12;
  const ridgeLen = 2.56;
  const eavesSoffit = new T.Mesh(new T.BoxGeometry(6.95, 0.12, 5.65), timberDark);
  eavesSoffit.position.y = roofBaseY - 0.02;
  eavesSoffit.castShadow = true;
  g.add(eavesSoffit);

  const lowerEaveRoof = new T.Mesh(createKoreanGiwaRoofGeometry(5.55, 4.35, roofH, 0.92, ridgeLen), giwa);
  lowerEaveRoof.position.y = roofBaseY;
  lowerEaveRoof.castShadow = lowerEaveRoof.receiveShadow = true;
  g.add(lowerEaveRoof);

  const upperRidge = new T.Mesh(createTaperedPrismGeometry(ridgeLen + 0.28, 0.34, ridgeLen + 0.16, 0.28, 0.30), stoneDark);
  upperRidge.position.y = roofBaseY + roofH + 0.06;
  g.add(upperRidge);

  // Chunky flared Korean roof end-caps (chimi) seated flush on ridge ends
  for (const sx of [-(ridgeLen * 0.5 + 0.08), ridgeLen * 0.5 + 0.08]) {
    const cap = new T.Mesh(createTaperedPrismGeometry(0.28, 0.36, 0.20, 0.30, 0.40), giwa);
    cap.position.set(sx, roofBaseY + roofH + 0.16, 0);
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

  const thColliders = [];
  const addThCol = (lx, lz, r) => {
    const w = buildingLocalToWorld(lx, lz, HERO_SITES.teaHouse);
    thColliders.push({ x: w.x, z: w.z, r });
  };
  for (const lz of [-1.45, -0.5, 0.5, 1.45]) addThCol(-2.15, lz, 0.36);
  for (const lx of [-1.45, -0.45, 0.55, 1.45]) {
    addThCol(lx, -1.68, 0.34);
    addThCol(lx, 1.68, 0.34);
  }
  addThCol(1.65, -1.42, 0.32);
  addThCol(1.65, 1.42, 0.32);
  addThCol(-0.25, 0, 0.36); // Low interior Soban tea table

  return {
    group: g,
    colliders: thColliders,
    fairyLights,
    lights: [
      {
        x: x + cosR * 1.4,
        y: y + 2.1,
        z: z - sinR * 1.4,
        color: PALETTE.lanternGlow,
        intensity: 2.5,
        baseIntensity: 2.5,
        distance: 9.0,
        decay: 1.8
      },
      {
        x: x + cosR * -0.4,
        y: y + 2.45,
        z: z - sinR * -0.4,
        color: '#ffe2ad',
        intensity: 1.05,
        baseIntensity: 1.05,
        distance: 5.8,
        decay: 1.8
      }
    ]
  };
}

/**
 * Right Bank Hero: Open 4-Post Traditional Korean Rest Pavilion (Jeongja) overlooking the pond.
 * Upgraded with battered granite stylobate, bold corner stone pedestals, chunky tapered columns
 * with 45° diagonal timber knee-braces, exposed rafter tails, and carved wooden bench.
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

  // Battered flared weathered granite plinth + beveled stone cap
  const base = new T.Mesh(createTaperedPrismGeometry(3.92, 3.92, 4.44, 4.44, 0.42), stoneDark);
  base.position.y = 0.14;
  base.castShadow = base.receiveShadow = true;
  g.add(base);

  const baseCap = new T.Mesh(createTaperedPrismGeometry(3.84, 3.84, 3.98, 3.98, 0.10), stone);
  baseCap.position.y = 0.36;
  baseCap.receiveShadow = true;
  g.add(baseCap);

  const deck = new T.Mesh(new T.BoxGeometry(3.52, 0.14, 3.52), timberWarm);
  deck.position.y = 0.45;
  deck.receiveShadow = true;
  g.add(deck);

  // Approach granite steps (west lakeside + south front trail) so Jeongja Pavilion is effortlessly walkable!
  const stepWestTop = new T.Mesh(new T.BoxGeometry(0.46, 0.22, 1.86), stone);
  stepWestTop.position.set(-2.02, 0.30, 0);
  stepWestTop.receiveShadow = true;
  g.add(stepWestTop);
  const stepWestBot = new T.Mesh(new T.BoxGeometry(0.42, 0.18, 1.96), stoneDark);
  stepWestBot.position.set(-2.36, 0.12, 0);
  stepWestBot.receiveShadow = true;
  g.add(stepWestBot);

  const stepSouthTop = new T.Mesh(new T.BoxGeometry(1.86, 0.22, 0.46), stone);
  stepSouthTop.position.set(0, 0.30, 2.02);
  stepSouthTop.receiveShadow = true;
  g.add(stepSouthTop);
  const stepSouthBot = new T.Mesh(new T.BoxGeometry(1.96, 0.18, 0.42), stoneDark);
  stepSouthBot.position.set(0, 0.12, 2.36);
  stepSouthBot.receiveShadow = true;
  g.add(stepSouthBot);

  // Low Pavilion Tea Table with 2 warm porcelain cups facing the pond
  const jjTableTop = new T.Mesh(new T.BoxGeometry(0.54, 0.055, 1.06), timberDark);
  jjTableTop.position.set(0.32, 0.88, 0);
  jjTableTop.castShadow = jjTableTop.receiveShadow = true;
  g.add(jjTableTop);
  for (const lx of [0.12, 0.52]) {
    for (const lz of [-0.42, 0.42]) {
      const tLeg = new T.Mesh(new T.BoxGeometry(0.06, 0.34, 0.06), timberDark);
      tLeg.position.set(lx, 0.70, lz);
      g.add(tLeg);
    }
  }
  const jjCupMat = new T.MeshStandardMaterial({ color: '#f7f1e6', roughness: 0.32, metalness: 0.05 });
  for (const cz of [-0.26, 0.26]) {
    const cup = new T.Mesh(new T.CylinderGeometry(0.045, 0.034, 0.062, 10), jjCupMat);
    cup.position.set(0.32, 0.94, cz);
    g.add(cup);
  }

  // Chunky lakeside wooden resting bench with carved armrests & dark timber legs
  const benchSeat = new T.Mesh(new T.BoxGeometry(0.62, 0.10, 2.42), timberWarm);
  benchSeat.position.set(1.12, 0.82, 0);
  benchSeat.castShadow = benchSeat.receiveShadow = true;
  g.add(benchSeat);
  for (const bz of [-0.92, 0.92]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.52, 0.34, 0.16), timberDark);
    leg.position.set(1.12, 0.62, bz);
    leg.castShadow = true;
    g.add(leg);
    const arm = new T.Mesh(new T.BoxGeometry(0.58, 0.14, 0.12), timberDark);
    arm.position.set(1.12, 0.94, bz * 1.22);
    g.add(arm);
  }

  // 4 Chunky tapered corner timber columns on beveled granite foundation stones (juchutdol) + 8 diagonal knee-braces
  const colGeo = new T.CylinderGeometry(0.122, 0.148, 2.46, 8);
  const footGeo = new T.CylinderGeometry(0.20, 0.27, 0.20, 8);
  const braceGeo = new T.BoxGeometry(0.11, 0.60, 0.11);
  const postOffset = 1.48;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new T.Mesh(footGeo, stone);
      foot.position.set(sx * postOffset, 0.56, sz * postOffset);
      foot.castShadow = true;
      g.add(foot);

      const col = new T.Mesh(colGeo, timberDark);
      col.position.set(sx * postOffset, 1.78, sz * postOffset);
      col.castShadow = col.receiveShadow = true;
      g.add(col);

      // Pair of crisp 45° Albion knee-braces supporting overhead eaves beams
      const bX = new T.Mesh(braceGeo, timberDark);
      bX.position.set(sx * (postOffset - 0.26), 2.70, sz * postOffset);
      bX.rotation.z = sx * 0.78;
      g.add(bX);

      const bZ = new T.Mesh(braceGeo, timberDark);
      bZ.position.set(sx * postOffset, 2.70, sz * (postOffset - 0.26));
      bZ.rotation.x = -sz * 0.78;
      g.add(bZ);
    }
  }

  // Chunky timber eaves ring, exposed protruding rafter tails & muted dancheong trim
  for (const sz of [-postOffset, postOffset]) {
    const beam = new T.Mesh(new T.BoxGeometry(postOffset * 2 + 0.52, 0.22, 0.22), timberDark);
    beam.position.set(0, 2.98, sz);
    g.add(beam);
  }
  for (const sx of [-postOffset, postOffset]) {
    const beam = new T.Mesh(new T.BoxGeometry(0.22, 0.22, postOffset * 2 + 0.52), timberDark);
    beam.position.set(sx, 2.98, 0);
    g.add(beam);
  }
  // Exposed protruding rafter tails around all 4 sides of the Jeongja eaves
  const jRafterX = new T.BoxGeometry(0.88, 0.10, 0.11);
  const jRafterZ = new T.BoxGeometry(0.11, 0.10, 0.88);
  for (let u = -1.65; u <= 1.66; u += 0.55) {
    for (const s of [-1, 1]) {
      const rx = new T.Mesh(jRafterX, timberWarm);
      rx.position.set(s * 2.02, 3.04, u);
      rx.rotation.z = -s * 0.16;
      g.add(rx);

      const rz = new T.Mesh(jRafterZ, timberWarm);
      rz.position.set(u, 3.04, s * 2.02);
      rz.rotation.x = s * 0.16;
      g.add(rz);
    }
  }

  const sageBand = new T.Mesh(new T.BoxGeometry(3.46, 0.11, 3.46), sage);
  sageBand.position.y = 3.12;
  g.add(sageBand);
  const vermBand = new T.Mesh(new T.BoxGeometry(3.34, 0.06, 3.34), vermilion);
  vermBand.position.y = 2.90;
  g.add(vermBand);

  // Steep cozy hipped Korean giwa roof + dark timber soffit + stepped granite lotus finial (jeolbyeongtong)
  const jRoofY = 3.08;
  const jRoofH = 1.56;
  const jSoffit = new T.Mesh(new T.BoxGeometry(5.04, 0.11, 5.04), timberDark);
  jSoffit.position.y = jRoofY - 0.02;
  jSoffit.castShadow = true;
  g.add(jSoffit);

  const roof = new T.Mesh(createKoreanGiwaRoofGeometry(3.62, 3.62, jRoofH, 0.88, 0.14), giwa);
  roof.position.y = jRoofY;
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof);

  const finialBase = new T.Mesh(new T.CylinderGeometry(0.24, 0.30, 0.14, 8), stoneDark);
  finialBase.position.y = jRoofY + jRoofH + 0.04;
  g.add(finialBase);
  const finial = new T.Mesh(new T.OctahedronGeometry(0.18, 1), stone);
  finial.scale.set(1, 1.3, 1);
  finial.position.y = jRoofY + jRoofH + 0.22;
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
      const ly = 2.86 - sag;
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

  const jjColliders = [];
  const addJjCol = (lx, lz, r) => {
    const w = buildingLocalToWorld(lx, lz, HERO_SITES.jeongja);
    jjColliders.push({ x: w.x, z: w.z, r });
  };
  for (const sx of [-1.48, 1.48]) {
    for (const sz of [-1.48, 1.48]) addJjCol(sx, sz, 0.24);
  }
  addJjCol(0.32, 0, 0.26);

  return {
    group: g,
    colliders: jjColliders,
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
 * Adds a chunky carved traditional Korean granite stone lantern (Seokdeung) to a shared static group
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

  // Chunky flared octagonal stepped granite base (hadaeseok)
  const base = new T.Mesh(new T.CylinderGeometry(0.34, 0.46, 0.22, 8), stoneDark);
  base.position.y = 0.10;
  base.castShadow = base.receiveShadow = true;
  g.add(base);

  // Faceted hexagonal granite column shaft (ganju) for crisp Albion light planes
  const shaft = new T.Mesh(new T.CylinderGeometry(0.135, 0.175, 0.56, 6), stone);
  shaft.position.y = 0.48;
  shaft.castShadow = shaft.receiveShadow = true;
  g.add(shaft);

  // Broad chamfered lotus petal fire platform (jungdaeseok)
  const platform = new T.Mesh(new T.CylinderGeometry(0.38, 0.23, 0.16, 8), stone);
  platform.position.y = 0.82;
  platform.castShadow = true;
  g.add(platform);

  // Glowing warm hanji firebox core (hwasa-seok)
  const firebox = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.36, 6), hanjiGlow);
  firebox.position.y = 1.07;
  g.add(firebox);

  // 4 bold carved stone firebox mullions
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const mullion = new T.Mesh(new T.BoxGeometry(0.072, 0.38, 0.072), stoneDark);
    mullion.position.set(Math.cos(a) * 0.215, 1.07, Math.sin(a) * 0.215);
    g.add(mullion);
  }

  // Broad pitched granite roof cap (okgaeseok) + lotus bud finial (boju)
  const cap = new T.Mesh(createKoreanGiwaRoofGeometry(0.68, 0.68, 0.32, 0.16, 0.0), stoneDark);
  cap.position.y = 1.25;
  cap.castShadow = true;
  g.add(cap);

  const boju = new T.Mesh(new T.OctahedronGeometry(0.09, 1), stone);
  boju.scale.set(1, 1.38, 1);
  boju.position.y = 1.62;
  g.add(boju);

  parentGroup.add(g);
  return { x, y: y + 1.08 * scale, z };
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
    colliders: [...teaHouse.colliders, ...jeongja.colliders],
    fairyLights: [...teaHouse.fairyLights, ...jeongja.fairyLights],
    lights: [...teaHouse.lights, ...jeongja.lights]
  };
}
