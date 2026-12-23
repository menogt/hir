import * as T from 'three';
import { PALETTE, batchStaticGroup } from './materials.js';
import { createTiledRoof, createPaintedBeamGeometry } from './roof.js';
import {
  WATER_LEVEL,
  BRIDGE_CONFIG,
  SWAN_LAKE,
  HERO_SITES,
  buildingLocalToWorld,
  getGroundHeight,
  getBridgeDeckHeight,
  registerPlacement
} from '../../layout.js';

// The granite texture is 5 courses of blocks per repeat, tiled this many times per uv unit
const STONE_REPEAT = [1.5, 1.5];
const COURSE = 0.25; // height of one course of masonry, in metres
// One whole block of the texture, for pieces carved from a single stone
const BLOCK = { u0: 137 / 512, u1: 247 / 512, v0: 1 - 300 / 512, v1: 1 - 212 / 512 };

/** Lays masonry courses of a constant size on a box of w x h x d (before any tapering). */
function layStoneUV(geo, w, h, d, shift = 0) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = i >> 2; // BoxGeometry order: +x -x +y -y +z -z
    const flat = face === 2 || face === 3;
    let across = face < 2 ? d : w;
    let up = flat ? d : h;
    let [a, b] = [uv.getX(i), uv.getY(i)];
    if (flat && across < up) {
      [across, up] = [up, across];
      [a, b] = [b, a];
    }
    const rows = Math.max(1, Math.round(up / (flat ? COURSE * 1.8 : COURSE)));
    const single = rows === 1 && across <= 0.62;
    const u = single ? T.MathUtils.lerp(BLOCK.u0, BLOCK.u1, a) : shift + (a * across) / 1.7;
    const v = single ? T.MathUtils.lerp(BLOCK.v0, BLOCK.v1, b) : (b * rows) / 5;
    uv.setXY(i, u / STONE_REPEAT[0], v / STONE_REPEAT[1]);
  }
  return geo;
}

const stoneBox = (w, h, d, shift) => layStoneUV(new T.BoxGeometry(w, h, d), w, h, d, shift);

/** Texture coordinates for a round or faceted piece carved from one stone. */
function carveStoneUV(geo) {
  const uv = geo.attributes.uv;
  let [mu, mv] = [1, 1];
  for (let i = 0; i < uv.count; i++) [mu, mv] = [Math.max(mu, uv.getX(i)), Math.max(mv, uv.getY(i))];
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      T.MathUtils.lerp(BLOCK.u0, BLOCK.u1, uv.getX(i) / mu) / STONE_REPEAT[0],
      T.MathUtils.lerp(BLOCK.v0, BLOCK.v1, uv.getY(i) / mv) / STONE_REPEAT[1]
    );
  }
  return geo;
}

/**
 * Small smooth stone roof cap for the garden lanterns (the buildings use createTiledRoof).
 */
function createStoneRoofCapGeometry(width, depth, height, overhang = 0.65, ridgeLen = 0.0) {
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

/** Adds a tiled roof (tiles, boarded underside, rafters with painted ends, gables) to a building. */
function addTiledRoof(group, y, options, { giwa, timberDark, timberWarm, sage, vermilion }) {
  const roof = createTiledRoof(options);
  // Eave outline in the building's own space, for the Winter lights and icicles
  group.userData.eave = { halfW: options.width / 2, halfD: options.depth / 2, y: y + 0.06, lift: options.lift, pow: 3, flare: options.flare };
  const add = (geometry, material, cast) => {
    if (!geometry) return;
    const m = new T.Mesh(geometry, material);
    m.position.y = y;
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
  };
  add(roof.tiles, giwa, true);
  add(roof.soffit, timberDark, false);
  add(roof.rafters, timberWarm, false);
  add(roof.rafterEnds, sage, false);
  add(roof.gables, vermilion, false);
}

/** Pair of painted bracket arms (ikgong) stepping out from a post head toward the eave. */
function addEaveBracket(group, x, y, z, dirX, dirZ, sage, vermilion) {
  for (const [len, h, drop, mat] of [[0.66, 0.13, 0, sage], [0.46, 0.11, 0.13, vermilion], [0.3, 0.1, 0.24, sage]]) {
    const arm = new T.Mesh(new T.BoxGeometry(dirX ? len : 0.15, h, dirZ ? len : 0.15), mat);
    arm.position.set(x + dirX * len * 0.5, y - drop, z + dirZ * len * 0.5);
    group.add(arm);
  }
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
  layStoneUV(geo, wBot, height, dBot);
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
    const slab = new T.Mesh(stoneBox(slabLen, 0.16, deckW, i * 0.37), graniteMat);
    slab.position.set(x, y - 0.08, BRIDGE_CONFIG.z);
    slab.rotation.z = slope;
    slab.castShadow = slab.receiveShadow = true;
    g.add(slab);

    // Chunky dark arched structural soffit rib underneath
    const archRib = new T.Mesh(stoneBox(slabLen * 1.03, 0.14, deckW * 0.90, i * 0.37), graniteDarkMat);
    archRib.position.set(x, y - 0.19, BRIDGE_CONFIG.z);
    archRib.rotation.z = slope;
    archRib.castShadow = true;
    g.add(archRib);

    // Low chamfered granite side curb rails + chunky stylized cut-stone voussoir blocks along flanks
    for (const side of [-1, 1]) {
      const curb = new T.Mesh(stoneBox(slabLen * 1.02, 0.19, 0.14), graniteMat);
      curb.position.set(x, y + 0.075, BRIDGE_CONFIG.z + side * (BRIDGE_CONFIG.deckHalfWidth - 0.065));
      curb.rotation.z = slope;
      curb.castShadow = curb.receiveShadow = true;
      g.add(curb);

      // Alternating chunky keystone/voussoir ashlar blocks giving crisp Albion masonry silhouette
      if (i % 2 === 0 && i > 0 && i < segs - 1) {
        const isKeystone = i === Math.floor(segs / 2);
        const voussoir = new T.Mesh(
          stoneBox(slabLen * (isKeystone ? 1.25 : 0.92), isKeystone ? 0.34 : 0.25, 0.09),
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

      const bTip = new T.Mesh(carveStoneUV(new T.ConeGeometry(0.14, 0.10, 4)), graniteMat);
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
  const plinth = new T.Mesh(createTaperedPrismGeometry(7.0, 5.7, 7.6, 6.3, 0.72), stoneDark);
  plinth.position.y = 0.20;
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);

  const stepTrim = new T.Mesh(createTaperedPrismGeometry(7.2, 5.9, 7.36, 6.06, 0.16), stone);
  stepTrim.position.y = 0.58;
  stepTrim.receiveShadow = true;
  g.add(stepTrim);

  // Carved cut-stone corner quoins framing all 4 corners of the plinth
  for (const qx of [-3.52, 3.52]) {
    for (const qz of [-2.82, 2.82]) {
      const quoin = new T.Mesh(createTaperedPrismGeometry(0.48, 0.48, 0.60, 0.60, 0.62), stone);
      quoin.position.set(qx, 0.26, qz);
      quoin.castShadow = quoin.receiveShadow = true;
      g.add(quoin);
    }
  }

  // Two-tier carved wide lakeside granite steps leading smoothly onto the open Tea House doorway
  const frontStepTop = new T.Mesh(stoneBox(0.72, 0.28, 2.52), stone);
  frontStepTop.position.set(3.55, 0.44, 0);
  frontStepTop.castShadow = frontStepTop.receiveShadow = true;
  g.add(frontStepTop);
  const frontStepBot = new T.Mesh(stoneBox(0.68, 0.24, 2.70, 0.2), stoneDark);
  frontStepBot.position.set(4.02, 0.18, 0);
  frontStepBot.receiveShadow = true;
  g.add(frontStepBot);

  // 2. Chunky raised wooden maru veranda + perimeter sill beams
  const veranda = new T.Mesh(new T.BoxGeometry(6.82, 0.15, 5.56), timberWarm);
  veranda.position.y = 0.71;
  veranda.receiveShadow = true;
  g.add(veranda);

  // Low traditional wooden veranda edge rail along south & north porch flanks
  for (const sz of [-2.58, 2.58]) {
    const rail = new T.Mesh(new T.BoxGeometry(6.1, 0.08, 0.10), timberDark);
    rail.position.set(0, 1.18, sz);
    g.add(rail);
  }

  // 3. Chunky dark timber structural posts on beveled granite juchutdol pads + 45° diagonal knee-braces
  const postXs = [-3.05, -1.05, 0.95, 2.95];
  const postZs = [-2.45, 2.45];
  const colGeo = new T.CylinderGeometry(0.135, 0.155, 2.86, 8);
  const padGeo = carveStoneUV(new T.CylinderGeometry(0.19, 0.24, 0.14, 8));
  const braceGeo = new T.BoxGeometry(0.11, 0.60, 0.11);

  postXs.forEach((px, idx) => {
    postZs.forEach((pz) => {
      const fPad = new T.Mesh(padGeo, stone);
      fPad.position.set(px, 0.83, pz);
      g.add(fPad);

      const col = new T.Mesh(colGeo, timberDark);
      col.position.set(px, 2.18, pz);
      col.castShadow = col.receiveShadow = true;
      g.add(col);

      // Angled 45° Albion knee-braces along X under the front/back eaves beam
      if (idx === 0 || idx === postXs.length - 1) {
        const dirX = idx === 0 ? 1 : -1;
        const braceX = new T.Mesh(braceGeo, timberDark);
        braceX.position.set(px + dirX * 0.26, 3.22, pz);
        braceX.rotation.z = -dirX * 0.78;
        g.add(braceX);

        const dirZ = pz < 0 ? 1 : -1;
        const braceZ = new T.Mesh(braceGeo, timberDark);
        braceZ.position.set(px, 3.22, pz + dirZ * 0.26);
        braceZ.rotation.x = dirZ * 0.78;
        g.add(braceZ);
      }
    });
  });

  // Back center column only (front center kept wide open as the visitable entrance!)
  {
    const col = new T.Mesh(colGeo, timberDark);
    col.position.set(-3.05, 2.18, 0);
    col.castShadow = true;
    g.add(col);

    for (const dirZ of [-1, 1]) {
      const brace = new T.Mesh(braceGeo, timberDark);
      brace.position.set(-3.05, 3.22, dirZ * 0.26);
      brace.rotation.x = dirZ * 0.78;
      g.add(brace);
    }
  }

  // Asymmetric hanging wooden Tea House signboard suspended on the SE corner post (facing bridge/visitors!)
  const signArm = new T.Mesh(new T.BoxGeometry(0.10, 0.10, 0.88), timberDark);
  signArm.position.set(2.95, 2.86, 2.84);
  g.add(signArm);
  const signBracket = new T.Mesh(new T.BoxGeometry(0.08, 0.42, 0.08), timberDark);
  signBracket.position.set(2.95, 2.68, 2.62);
  signBracket.rotation.x = -0.78;
  g.add(signBracket);
  const signFrame = new T.Mesh(new T.BoxGeometry(0.07, 0.44, 0.56), timberDark);
  signFrame.position.set(2.95, 2.54, 2.96);
  signFrame.castShadow = true;
  g.add(signFrame);
  const signPlaque = new T.Mesh(new T.BoxGeometry(0.085, 0.34, 0.46), timberWarm);
  signPlaque.position.set(2.95, 2.54, 2.96);
  g.add(signPlaque);

  // 4. Visitable Tea Room walls with wide slid-open front hanji doorway (lz in [-1.06, +1.06])
  const coreRoomW = 5.20;
  const coreRoomD = 4.40;
  const roomX = -0.30;
  const doorX = roomX + coreRoomW * 0.5;
  for (const sgn of [-1, 1]) {
    const leaf = new T.Mesh(new T.BoxGeometry(0.08, 2.48, 1.12), hanji);
    leaf.position.set(doorX, 2.02, sgn * 1.62);
    g.add(leaf);
    const jamb = new T.Mesh(new T.BoxGeometry(0.14, 2.58, 0.11), timberDark);
    jamb.position.set(doorX + 0.02, 2.04, sgn * 1.06);
    g.add(jamb);
  }
  const doorLintel = new T.Mesh(new T.BoxGeometry(0.16, 0.14, 2.24), timberDark);
  doorLintel.position.set(doorX, 3.16, 0);
  g.add(doorLintel);

  const southHanji = new T.Mesh(new T.BoxGeometry(coreRoomW - 0.16, 2.48, 0.08), hanji);
  southHanji.position.set(roomX, 2.02, coreRoomD * 0.5);
  g.add(southHanji);

  // Solid dark timber back & north walls + warm timber ceiling coffer
  const backWall = new T.Mesh(new T.BoxGeometry(0.16, 2.70, coreRoomD + 0.05), timberDark);
  backWall.position.set(roomX - coreRoomW * 0.5, 2.10, 0);
  backWall.castShadow = true;
  g.add(backWall);

  const northWall = new T.Mesh(new T.BoxGeometry(coreRoomW + 0.05, 2.70, 0.16), timberDark);
  northWall.position.set(roomX, 2.10, -coreRoomD * 0.5);
  northWall.castShadow = true;
  g.add(northWall);

  const interiorCeiling = new T.Mesh(new T.BoxGeometry(coreRoomW, 0.08, coreRoomD), timberWarm);
  interiorCeiling.position.set(roomX, 3.44, 0);
  g.add(interiorCeiling);

  const topTrack = new T.Mesh(new T.BoxGeometry(0.16, 0.14, coreRoomD + 0.14), timberDark);
  topTrack.position.set(doorX, 3.30, 0);
  g.add(topTrack);

  // 4b. Spacious Tea House Interior: Woven Mat, Large Soban Tea Table, Tea Set + Yakgwa Sweets, 2 Silk Cushions, Tea Shelf & Lamps
  const matMat = new T.MeshStandardMaterial({ color: '#c8b288', roughness: 0.92, metalness: 0.02 });
  const celadonMat = new T.MeshStandardMaterial({ color: '#7fa898', roughness: 0.28, metalness: 0.12 });
  const porcelainMat = new T.MeshStandardMaterial({ color: '#f7f1e6', roughness: 0.3, metalness: 0.05 });
  const teaLiquidMat = new T.MeshStandardMaterial({ color: '#8f5e36', roughness: 0.22, metalness: 0.08 });
  const yakgwaMat = new T.MeshStandardMaterial({ color: '#d4903c', roughness: 0.55, metalness: 0.08 });
  const cushionRoseMat = new T.MeshStandardMaterial({ color: '#c97c98', roughness: 0.82, metalness: 0.04 });
  const cushionBlueMat = new T.MeshStandardMaterial({ color: '#5c78b8', roughness: 0.82, metalness: 0.04 });

  const floorRug = new T.Mesh(new T.BoxGeometry(4.20, 0.026, 3.50), matMat);
  floorRug.position.set(-0.30, 0.798, 0);
  floorRug.receiveShadow = true;
  g.add(floorRug);

  // Larger low Soban wooden tea table
  const tableTop = new T.Mesh(new T.BoxGeometry(1.22, 0.06, 0.82), timberDark);
  tableTop.position.set(-0.30, 1.15, 0);
  tableTop.castShadow = tableTop.receiveShadow = true;
  g.add(tableTop);
  for (const lx of [-0.80, 0.20]) {
    for (const lz of [-0.31, 0.31]) {
      const leg = new T.Mesh(new T.BoxGeometry(0.075, 0.34, 0.075), timberDark);
      leg.position.set(lx, 0.96, lz);
      g.add(leg);
    }
  }
  const teapotBody = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), celadonMat);
  teapotBody.scale.set(1.1, 0.86, 1.1);
  teapotBody.position.set(-0.42, 1.25, -0.06);
  g.add(teapotBody);
  const teapotLid = new T.Mesh(new T.SphereGeometry(0.036, 8, 6), celadonMat);
  teapotLid.position.set(-0.42, 1.35, -0.06);
  g.add(teapotLid);
  for (const cz of [-0.22, 0.22]) {
    const cup = new T.Mesh(new T.CylinderGeometry(0.05, 0.036, 0.068, 10), porcelainMat);
    cup.position.set(-0.22, 1.215, cz);
    g.add(cup);
    const tea = new T.Mesh(new T.CylinderGeometry(0.042, 0.042, 0.01, 10), teaLiquidMat);
    tea.position.set(-0.22, 1.242, cz);
    g.add(tea);
  }
  // Lacquered sweets plate with honey yakgwa
  const sweetTray = new T.Mesh(new T.CylinderGeometry(0.15, 0.13, 0.025, 12), timberDark);
  sweetTray.position.set(-0.04, 1.195, 0.02);
  g.add(sweetTray);
  for (const [ox, oz] of [[-0.04, -0.04], [0.04, -0.03], [-0.03, 0.04], [0.04, 0.04]]) {
    const yakgwa = new T.Mesh(new T.CylinderGeometry(0.032, 0.036, 0.024, 6), yakgwaMat);
    yakgwa.position.set(-0.04 + ox, 1.218, 0.02 + oz);
    g.add(yakgwa);
  }

  // Two plush silk floor cushions (bangseok) facing the table with wide elbow room
  const cushN = new T.Mesh(new T.BoxGeometry(0.68, 0.09, 0.64), cushionRoseMat);
  cushN.position.set(-0.30, 0.84, -1.12);
  cushN.receiveShadow = true;
  g.add(cushN);
  const cushS = new T.Mesh(new T.BoxGeometry(0.68, 0.09, 0.64), cushionBlueMat);
  cushS.position.set(-0.30, 0.84, 1.12);
  cushS.receiveShadow = true;
  g.add(cushS);

  // Corner tea shelf/chest + twin warm glowing hanji floor lamps + back calligraphy scroll
  const teaCabinet = new T.Mesh(new T.BoxGeometry(0.56, 0.78, 0.72), timberDark);
  teaCabinet.position.set(-2.42, 1.18, 1.62);
  teaCabinet.castShadow = teaCabinet.receiveShadow = true;
  g.add(teaCabinet);
  const teaJar = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.22, 10), celadonMat);
  teaJar.position.set(-2.42, 1.68, 1.62);
  g.add(teaJar);

  for (const lx of [-2.45, 1.65]) {
    const lampBase = new T.Mesh(new T.BoxGeometry(0.30, 0.06, 0.30), timberDark);
    lampBase.position.set(lx, 0.83, -1.72);
    g.add(lampBase);
    const lampShade = new T.Mesh(new T.BoxGeometry(0.24, 0.58, 0.24), hanji);
    lampShade.position.set(lx, 1.15, -1.72);
    g.add(lampShade);
    const lampCap = new T.Mesh(new T.BoxGeometry(0.30, 0.06, 0.30), timberDark);
    lampCap.position.set(lx, 1.47, -1.72);
    g.add(lampCap);
  }
  const scrollFrame = new T.Mesh(new T.BoxGeometry(0.04, 1.04, 0.74), timberWarm);
  scrollFrame.position.set(roomX - coreRoomW * 0.5 + 0.11, 2.22, 0);
  g.add(scrollFrame);
  const scrollPaper = new T.Mesh(new T.BoxGeometry(0.05, 0.88, 0.58), porcelainMat);
  scrollPaper.position.set(roomX - coreRoomW * 0.5 + 0.115, 2.22, 0);
  g.add(scrollPaper);

  // 5. Overhead tie beams, painted dancheong lintels between the posts and bracket arms under the eaves
  const eavesBeam = new T.Mesh(new T.BoxGeometry(6.56, 0.22, 5.42), timberDark);
  eavesBeam.position.y = 3.52;
  g.add(eavesBeam);

  const dancheongBand = new T.Mesh(new T.BoxGeometry(6.70, 0.12, 5.56), sage);
  dancheongBand.position.y = 3.65;
  g.add(dancheongBand);

  const vermilionTrim = new T.Mesh(new T.BoxGeometry(6.62, 0.07, 5.48), vermilion);
  vermilionTrim.position.y = 3.44;
  g.add(vermilionTrim);

  const painted = materials.dancheongBeamMat;
  for (const pz of postZs) {
    for (let i = 0; i < postXs.length - 1; i++) {
      const beam = new T.Mesh(createPaintedBeamGeometry(postXs[i + 1] - postXs[i] - 0.22, 0.32, 0.2), painted);
      beam.position.set((postXs[i] + postXs[i + 1]) * 0.5, 3.25, pz);
      g.add(beam);
    }
    postXs.forEach((px) => addEaveBracket(g, px, 3.5, pz, 0, Math.sign(pz), sage, vermilion));
  }
  // Entrance side is one wide opening; the back has a middle post
  for (const [px, cz, len] of [[2.95, 0, 4.68], [-3.05, -1.225, 2.23], [-3.05, 1.225, 2.23]]) {
    const beam = new T.Mesh(createPaintedBeamGeometry(len, 0.32, 0.2, len > 3 ? 2 : 1), painted);
    beam.rotation.y = Math.PI / 2;
    beam.position.set(px, 3.25, cz);
    g.add(beam);
  }
  for (const pz of postZs) {
    addEaveBracket(g, 2.95, 3.5, pz, 1, 0, sage, vermilion);
    addEaveBracket(g, -3.05, 3.5, pz, -1, 0, sage, vermilion);
  }
  addEaveBracket(g, -3.05, 3.5, 0, -1, 0, sage, vermilion);

  // 6. Gabled-and-hipped (paljak) giwa roof with upswept corners
  const roofBaseY = 3.62;
  const roofH = 2.35;
  const ridgeLen = 4.5;
  addTiledRoof(
    g,
    roofBaseY,
    { width: 8.7, depth: 7.4, height: roofH - 0.06, ridgeLen, gableV: 0.46, lift: 0.55, flare: 0.18, inner: { w: 3.3, d: 2.74, y: 0.12 } },
    { giwa, timberDark, timberWarm, sage, vermilion }
  );

  // Flared end tiles (chwidu) finishing the main ridge
  for (const sx of [-1, 1]) {
    const cap = new T.Mesh(createTaperedPrismGeometry(0.22, 0.34, 0.30, 0.28, 0.56), giwa);
    cap.position.set(sx * (ridgeLen * 0.5 + 0.06), roofBaseY + roofH + 0.4, 0);
    cap.rotation.z = -sx * 0.16;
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
    const lz = -2.55 + u * 5.1;
    const sag = Math.sin(u * Math.PI) * 0.16;
    const ly = 3.38 - sag;
    fairyLights.push({ ...toWorld(3.16, ly, lz), size: 0.34, phase: i * 0.9 });
    if (i % 2 === 1) {
      const b = new T.Mesh(baubleGeo, ornamentMats[i % ornamentMats.length]);
      b.position.set(3.16, ly - 0.08, lz);
      g.add(b);
    }
  }
  for (const sz of [-2.68, 2.68]) {
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      const lx = -2.8 + u * 5.6;
      const sag = Math.sin(u * Math.PI) * 0.14;
      const ly = 3.38 - sag;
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
  for (const lz of [-1.95, -0.95, 0, 0.95, 1.95]) addThCol(-2.85, lz, 0.36);
  for (const lx of [-2.15, -1.05, 0.05, 1.15, 2.05]) {
    addThCol(lx, -2.22, 0.34);
    addThCol(lx, 2.22, 0.34);
  }
  addThCol(2.25, -1.62, 0.34);
  addThCol(2.25, 1.62, 0.34);
  addThCol(-0.30, 0, 0.78); // Low interior Soban tea table (prevents character clipping through tabletop)
  addThCol(-2.42, 1.62, 0.36); // Corner tea cabinet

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
  const stepWestTop = new T.Mesh(stoneBox(0.46, 0.22, 1.86), stone);
  stepWestTop.position.set(-2.02, 0.30, 0);
  stepWestTop.receiveShadow = true;
  g.add(stepWestTop);
  const stepWestBot = new T.Mesh(stoneBox(0.42, 0.18, 1.96, 0.2), stoneDark);
  stepWestBot.position.set(-2.36, 0.12, 0);
  stepWestBot.receiveShadow = true;
  g.add(stepWestBot);

  const stepSouthTop = new T.Mesh(stoneBox(1.86, 0.22, 0.46), stone);
  stepSouthTop.position.set(0, 0.30, 2.02);
  stepSouthTop.receiveShadow = true;
  g.add(stepSouthTop);
  const stepSouthBot = new T.Mesh(stoneBox(1.96, 0.18, 0.42, 0.2), stoneDark);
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
  const footGeo = carveStoneUV(new T.CylinderGeometry(0.20, 0.27, 0.20, 8));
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

  // Timber eaves ring, painted dancheong lintels between the posts and bracket arms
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
  for (const s of [-1, 1]) {
    for (const turned of [false, true]) {
      const beam = new T.Mesh(createPaintedBeamGeometry(postOffset * 2 - 0.24, 0.27, 0.18), materials.dancheongBeamMat);
      if (turned) beam.rotation.y = Math.PI / 2;
      beam.position.set(turned ? s * postOffset : 0, 2.75, turned ? 0 : s * postOffset);
      g.add(beam);
    }
    for (const t of [-1, 1]) {
      addEaveBracket(g, s * postOffset, 2.98, t * postOffset, s, 0, sage, vermilion);
      addEaveBracket(g, s * postOffset, 2.98, t * postOffset, 0, t, sage, vermilion);
    }
  }

  const sageBand = new T.Mesh(new T.BoxGeometry(3.46, 0.11, 3.46), sage);
  sageBand.position.y = 3.12;
  g.add(sageBand);
  const vermBand = new T.Mesh(new T.BoxGeometry(3.34, 0.06, 3.34), vermilion);
  vermBand.position.y = 2.90;
  g.add(vermBand);

  // Hipped giwa roof with upswept corners + stepped granite lotus finial (jeolbyeongtong)
  const jRoofY = 3.08;
  const jRoofH = 1.56;
  addTiledRoof(
    g,
    jRoofY,
    { width: 5.3, depth: 5.3, height: jRoofH - 0.06, ridgeLen: 0.12, lift: 0.36, flare: 0.15, pitch: 0.26, rowLen: 0.3, inner: { w: 1.72, d: 1.72, y: 0.12 }, rafterStep: 0.38 },
    { giwa, timberDark, timberWarm, sage, vermilion }
  );

  const finialBase = new T.Mesh(carveStoneUV(new T.CylinderGeometry(0.24, 0.30, 0.14, 8)), stoneDark);
  finialBase.position.y = jRoofY + jRoofH + 0.04;
  g.add(finialBase);
  const finial = new T.Mesh(carveStoneUV(new T.OctahedronGeometry(0.18, 1)), stone);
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
  const base = new T.Mesh(carveStoneUV(new T.CylinderGeometry(0.34, 0.46, 0.22, 8)), stoneDark);
  base.position.y = 0.10;
  base.castShadow = base.receiveShadow = true;
  g.add(base);

  // Faceted hexagonal granite column shaft (ganju) for crisp Albion light planes
  const shaft = new T.Mesh(carveStoneUV(new T.CylinderGeometry(0.135, 0.175, 0.56, 6)), stone);
  shaft.position.y = 0.48;
  shaft.castShadow = shaft.receiveShadow = true;
  g.add(shaft);

  // Broad chamfered lotus petal fire platform (jungdaeseok)
  const platform = new T.Mesh(carveStoneUV(new T.CylinderGeometry(0.38, 0.23, 0.16, 8)), stone);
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
    const mullion = new T.Mesh(stoneBox(0.072, 0.38, 0.072), stoneDark);
    mullion.position.set(Math.cos(a) * 0.215, 1.07, Math.sin(a) * 0.215);
    g.add(mullion);
  }

  // Broad pitched granite roof cap (okgaeseok) + lotus bud finial (boju)
  const cap = new T.Mesh(carveStoneUV(createStoneRoofCapGeometry(0.68, 0.68, 0.32, 0.16, 0.0)), stoneDark);
  cap.position.y = 1.25;
  cap.castShadow = true;
  g.add(cap);

  const boju = new T.Mesh(carveStoneUV(new T.OctahedronGeometry(0.09, 1)), stone);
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
  const sites = [];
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

    sites.push(spec);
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
    sites,
    gate: { light: gateLight },
    primaryLights,
    secondaryLights,
    glowPositions
  };
}

/**
 * East Lake Hero: Traditional Korean Wooden Boathouse Pier (Seonchakjang) leading onto Moonlight Swan Lake.
 */
export function buildSwanBoatPier(scene, lib) {
  const { materials } = lib;
  const g = new T.Group();
  const timberDark = materials.darkTimberMat || materials.woodMat;
  const timberWarm = materials.timberMat || materials.woodMat;
  const stone = materials.stoneMat;
  const ropeMat = materials.ropeMat || timberWarm;
  const hanji = materials.hanjiMat || materials.shojiMat;

  const { pierX0, pierX1, pierZ, pierHalfW, pierY } = SWAN_LAKE;
  const len = pierX1 - pierX0;
  const midX = (pierX0 + pierX1) * 0.5;
  const deckW = pierHalfW * 2;

  // Stone bank abutment anchoring pier smoothly to eastern gravel path
  const abutment = new T.Mesh(createTaperedPrismGeometry(1.1, deckW + 0.35, 1.35, deckW + 0.6, 0.55), stone);
  abutment.position.set(pierX0 + 0.25, pierY - 0.32, pierZ);
  abutment.castShadow = abutment.receiveShadow = true;
  g.add(abutment);

  // Heavy timber deck + stringer beams + chamfered planked lip
  const deck = new T.Mesh(new T.BoxGeometry(len + 0.25, 0.14, deckW), timberWarm);
  deck.position.set(midX, pierY - 0.07, pierZ);
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);

  for (const pz of [pierZ - pierHalfW + 0.16, pierZ + pierHalfW - 0.16]) {
    const stringer = new T.Mesh(new T.BoxGeometry(len + 0.2, 0.18, 0.14), timberDark);
    stringer.position.set(midX, pierY - 0.20, pz);
    g.add(stringer);
  }

  // Timber lake pilings driven deep into Moonlight Swan Lake bed
  const pileXs = [pierX0 + 0.8, pierX0 + 2.35, pierX0 + 3.9, pierX1 - 0.25];
  const pileGeo = new T.CylinderGeometry(0.11, 0.13, 1.45, 8);
  pileXs.forEach((px, idx) => {
    for (const sgn of [-1, 1]) {
      const pz = pierZ + sgn * (pierHalfW - 0.12);
      const pile = new T.Mesh(pileGeo, timberDark);
      pile.position.set(px, pierY - 0.25, pz);
      pile.castShadow = pile.receiveShadow = true;
      g.add(pile);

      // Raised handrail post
      const railPost = new T.Mesh(new T.BoxGeometry(0.11, 0.62, 0.11), timberDark);
      railPost.position.set(px, pierY + 0.31, pz);
      g.add(railPost);
      const cap = new T.Mesh(new T.BoxGeometry(0.15, 0.07, 0.15), timberWarm);
      cap.position.set(px, pierY + 0.64, pz);
      g.add(cap);

      // East end twin lantern posts
      if (idx === pileXs.length - 1) {
        const lPost = new T.Mesh(new T.BoxGeometry(0.09, 1.35, 0.09), timberDark);
        lPost.position.set(px, pierY + 0.96, pz);
        g.add(lPost);
        const lArm = new T.Mesh(new T.BoxGeometry(0.42, 0.07, 0.07), timberDark);
        lArm.position.set(px + 0.18, pierY + 1.56, pz);
        g.add(lArm);
        const lanternBox = new T.Mesh(new T.BoxGeometry(0.24, 0.34, 0.24), timberDark);
        lanternBox.position.set(px + 0.34, pierY + 1.34, pz);
        g.add(lanternBox);
        const lanternCore = new T.Mesh(new T.BoxGeometry(0.18, 0.26, 0.18), hanji);
        lanternCore.position.set(px + 0.34, pierY + 1.34, pz);
        g.add(lanternCore);
      }
    }
  });

  // Low horizontal wooden rails along north & south pier edges
  for (const sgn of [-1, 1]) {
    const pz = pierZ + sgn * (pierHalfW - 0.12);
    const topRail = new T.Mesh(new T.BoxGeometry(len - 0.7, 0.07, 0.09), timberWarm);
    topRail.position.set(midX + 0.25, pierY + 0.56, pz);
    g.add(topRail);
  }

  // Mooring bollard + coiled hemp rope on south-east corner
  const bollard = new T.Mesh(new T.CylinderGeometry(0.10, 0.12, 0.42, 8), timberDark);
  bollard.position.set(pierX1 - 0.45, pierY + 0.20, pierZ + pierHalfW - 0.34);
  g.add(bollard);
  const ropeCoil = new T.Mesh(new T.TorusGeometry(0.13, 0.036, 6, 12), ropeMat);
  ropeCoil.rotation.x = Math.PI / 2;
  ropeCoil.position.set(pierX1 - 0.45, pierY + 0.06, pierZ + pierHalfW - 0.34);
  g.add(ropeCoil);

  batchStaticGroup(g);
  scene.add(g);

  // Handrail edge colliders only (walkway center & east end open to board Swan Boat!)
  const pierColliders = [];
  for (let lx = pierX0 + 0.9; lx <= pierX1 - 0.2; lx += 1.1) {
    pierColliders.push({ x: lx, z: pierZ - pierHalfW + 0.05, r: 0.22 });
    pierColliders.push({ x: lx, z: pierZ + pierHalfW - 0.05, r: 0.22 });
  }

  return {
    group: g,
    colliders: pierColliders,
    fairyLights: [
      { x: pierX1 + 0.09, y: pierY + 1.34, z: pierZ - pierHalfW + 0.12, size: 0.58, phase: 0.4 },
      { x: pierX1 + 0.09, y: pierY + 1.34, z: pierZ + pierHalfW - 0.12, size: 0.58, phase: 1.9 }
    ],
    lights: [
      {
        x: pierX1 + 0.25,
        y: pierY + 1.65,
        z: pierZ,
        color: PALETTE.lanternGlow,
        intensity: 2.4,
        baseIntensity: 2.4,
        distance: 10.5,
        decay: 1.8
      }
    ]
  };
}

/**
 * Southwest Meadow Hero: Octagonal raised timber Hot Air Balloon Launch Pad with glowing corner lanterns.
 */
export function buildBalloonLaunchPad(scene, lib) {
  const { materials } = lib;
  const g = new T.Group();
  const timberDark = materials.darkTimberMat || materials.woodMat;
  const timberWarm = materials.timberMat || materials.woodMat;
  const stone = materials.stoneMat;
  const ropeMat = materials.ropeMat || timberWarm;
  const hanji = materials.hanjiMat || materials.shojiMat;
  const goldTrimMat = new T.MeshStandardMaterial({ color: '#e6be6c', roughness: 0.35, metalness: 0.45 });

  const bp = HERO_SITES.balloonPad;
  const baseY = getGroundHeight(bp.x, bp.z);

  const stoneBase = new T.Mesh(new T.CylinderGeometry(3.32, 3.62, 0.28, 8), stone);
  stoneBase.position.set(bp.x, baseY + 0.04, bp.z);
  stoneBase.castShadow = stoneBase.receiveShadow = true;
  g.add(stoneBase);

  const woodDeck = new T.Mesh(new T.CylinderGeometry(3.12, 3.18, 0.14, 8), timberWarm);
  woodDeck.position.set(bp.x, baseY + 0.17, bp.z);
  woodDeck.castShadow = woodDeck.receiveShadow = true;
  g.add(woodDeck);

  // Subtle brass compass ring inlaid on center launch pad
  const brassRing = new T.Mesh(new T.RingGeometry(1.48, 1.66, 24), goldTrimMat);
  brassRing.rotation.x = -Math.PI / 2;
  brassRing.position.set(bp.x, baseY + 0.244, bp.z);
  g.add(brassRing);

  // East granite boarding step connecting smoothly from balloonSpur path
  const eastStep = new T.Mesh(stoneBox(0.82, 0.22, 1.95), stone);
  eastStep.position.set(bp.x + 3.35, baseY + 0.10, bp.z);
  eastStep.castShadow = eastStep.receiveShadow = true;
  g.add(eastStep);

  // 4 corner wooden lantern posts + mooring rope bollards
  const padColliders = [];
  const fairyLights = [];
  const lights = [];
  const postAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  postAngles.forEach((ang, idx) => {
    const px = bp.x + Math.cos(ang) * 2.84;
    const pz = bp.z + Math.sin(ang) * 2.84;
    const post = new T.Mesh(new T.BoxGeometry(0.11, 1.48, 0.11), timberDark);
    post.position.set(px, baseY + 0.96, pz);
    post.castShadow = true;
    g.add(post);

    const armX = px - Math.cos(ang) * 0.18;
    const armZ = pz - Math.sin(ang) * 0.18;
    const arm = new T.Mesh(new T.BoxGeometry(0.28, 0.07, 0.07), timberDark);
    arm.position.set(armX, baseY + 1.65, armZ);
    arm.rotation.y = -ang;
    g.add(arm);

    const lBox = new T.Mesh(new T.BoxGeometry(0.22, 0.30, 0.22), timberDark);
    lBox.position.set(armX, baseY + 1.44, armZ);
    g.add(lBox);
    const lCore = new T.Mesh(new T.BoxGeometry(0.16, 0.22, 0.16), hanji);
    lCore.position.set(armX, baseY + 1.44, armZ);
    g.add(lCore);

    const ropeCoil = new T.Mesh(new T.TorusGeometry(0.12, 0.032, 6, 12), ropeMat);
    ropeCoil.rotation.x = Math.PI / 2;
    ropeCoil.position.set(px, baseY + 0.26, pz);
    g.add(ropeCoil);

    padColliders.push({ x: px, z: pz, r: 0.24 });
    fairyLights.push({ x: armX, y: baseY + 1.44, z: armZ, size: 0.56, phase: idx * 0.9 + 0.3 });
  });

  lights.push({
    x: bp.x,
    y: baseY + 1.85,
    z: bp.z,
    color: PALETTE.lanternGlow,
    intensity: 2.3,
    baseIntensity: 2.3,
    distance: 11.0,
    decay: 1.75
  });

  batchStaticGroup(g);
  scene.add(g);

  return { group: g, colliders: padColliders, fairyLights, lights };
}

// Backwards-compatible wrapper used by main.js
export function buildGardenPavilion(scene, lib) {
  const bridge = buildArchedStoneBridge(scene, lib);
  const teaHouse = buildKoreanTeaHouse(scene, lib);
  const jeongja = buildRightBankJeongja(scene, lib);
  const swanPier = buildSwanBoatPier(scene, lib);
  const balloonPad = buildBalloonLaunchPad(scene, lib);
  return {
    bridge,
    teaHouse,
    jeongja,
    swanPier,
    balloonPad,
    colliders: [...teaHouse.colliders, ...jeongja.colliders, ...swanPier.colliders, ...balloonPad.colliders],
    fairyLights: [...teaHouse.fairyLights, ...jeongja.fairyLights, ...swanPier.fairyLights, ...balloonPad.fairyLights],
    lights: [...teaHouse.lights, ...jeongja.lights, ...swanPier.lights, ...balloonPad.lights]
  };
}
