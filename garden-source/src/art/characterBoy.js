import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  MAT,
  fluffify,
  createHairLockGeo,
  applyCharacterSurfaceShader,
  buildCharacterFaceTexture
} from './characterGirl.js';
import { buildKoreanPrinceAvatar } from './hanbokGirlAvatar.js';

/**
 * Player-two companion: an original cozy winter-garden boy in a padded duffle jacket with a
 * fur-lined hood, knit scarf & mittens, trousers and leather boots. Same rig, skinning,
 * surface zones and 2-draw-call budget as the girl avatar, and the exact same public interface.
 */
export const BOY_WARDROBE_OUTFITS = [
  {
    id: 'royal-prince',
    name: 'Royal Sapphire Gonryongpo',
    swatch: '#3a4f9a',
    robeTint: null,
    coatTop: '#45598a',
    coatBot: '#2f3e64',
    coatShadow: '#26324f',
    furTop: '#f3eadb',
    furBot: '#d8cbb4',
    scarfTop: '#e9b85c',
    scarfBot: '#c9923c',
    trouserTop: '#323244',
    trouserBot: '#242434',
    bootTop: '#3e3552',
    bootBot: '#2a2238',
    toggle: '#e2cfa8'
  },
  {
    id: 'crimson-king',
    name: 'Imperial Crimson Robe',
    swatch: '#b83c48',
    robeTint: '#b83c48',
    coatTop: '#b83c48',
    coatBot: '#8c2834',
    coatShadow: '#681c26',
    furTop: '#f6f1e6',
    furBot: '#ddd3c1',
    scarfTop: '#f3ece0',
    scarfBot: '#d6cbb7',
    trouserTop: '#47465a',
    trouserBot: '#333244',
    bootTop: '#6e4a34',
    bootBot: '#46301f',
    toggle: '#e8d7b3'
  },
  {
    id: 'jade-scholar',
    name: 'Emerald Jade Robe',
    swatch: '#3e8c78',
    robeTint: '#3e8c78',
    coatTop: '#3e8c78',
    coatBot: '#2b6858',
    coatShadow: '#1f4e42',
    furTop: '#fffaf1',
    furBot: '#e6dccb',
    scarfTop: '#a9c3e0',
    scarfBot: '#7f9ec2',
    trouserTop: '#525a72',
    trouserBot: '#3c4257',
    bootTop: '#7a5038',
    bootBot: '#4e3121',
    toggle: '#8a6448'
  },
  {
    id: 'midnight-violet',
    name: 'Starlight Indigo Robe',
    swatch: '#6352ad',
    robeTint: '#6352ad',
    coatTop: '#7d5d8a',
    coatBot: '#594063',
    coatShadow: '#4a3453',
    furTop: '#f8eee4',
    furBot: '#e0d0c2',
    scarfTop: '#f5cda9',
    scarfBot: '#dcaa82',
    trouserTop: '#3f3a4e',
    trouserBot: '#2c2838',
    bootTop: '#5e3d2c',
    bootBot: '#3b251a',
    toggle: '#ead8b6'
  }
];

const BOY_WARDROBE_KEY = 'hir_garden_wardrobe_prince_v1';

export function loadSavedBoyWardrobe() {
  try {
    const raw = localStorage.getItem(BOY_WARDROBE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { outfitId: BOY_WARDROBE_OUTFITS[0].id, headbandId: null };
}

export function buildDetailedBoyAvatar(scene) {
  return buildKoreanPrinceAvatar(scene, BOY_WARDROBE_OUTFITS, loadSavedBoyWardrobe);
}

function buildProceduralBoyAvatarLegacy(scene) {
  const player = new T.Group();
  scene.add(player);

  // ============================================================================
  // 1. SAME 11-BONE RIG AS THE GIRL (feet at y = 0)
  // ============================================================================
  const rootBone = new T.Bone();
  const pelvisBone = new T.Bone();
  pelvisBone.position.set(0, 0.72, 0);
  rootBone.add(pelvisBone);
  const torsoBone = new T.Bone();
  torsoBone.position.set(0, 0.22, 0);
  pelvisBone.add(torsoBone);
  const headBone = new T.Bone();
  headBone.position.set(0, 0.26, 0);
  torsoBone.add(headBone);
  const hairBackBone = new T.Bone(); // drives the hood bounce on the boy
  hairBackBone.position.set(0, 0.16, -0.12);
  torsoBone.add(hairBackBone);
  const scarfTailBone = new T.Bone();
  scarfTailBone.position.set(0, 0.19, 0.1);
  torsoBone.add(scarfTailBone);
  const leftLegBone = new T.Bone();
  leftLegBone.position.set(0.092, -0.02, 0);
  pelvisBone.add(leftLegBone);
  const rightLegBone = new T.Bone();
  rightLegBone.position.set(-0.092, -0.02, 0);
  pelvisBone.add(rightLegBone);
  const leftArmBone = new T.Bone();
  leftArmBone.position.set(0.18, 0.19, 0);
  torsoBone.add(leftArmBone);
  const rightArmBone = new T.Bone();
  rightArmBone.position.set(-0.18, 0.19, 0);
  torsoBone.add(rightArmBone);
  const hemBone = new T.Bone(); // jacket hem flutter (the girl's skirt bone)
  hemBone.position.set(0, -0.02, 0);
  pelvisBone.add(hemBone);

  const bones = [
    rootBone, // 0
    pelvisBone, // 1
    torsoBone, // 2
    headBone, // 3
    hairBackBone, // 4 (hood)
    scarfTailBone, // 5
    leftLegBone, // 6
    rightLegBone, // 7
    leftArmBone, // 8
    rightArmBone, // 9
    hemBone // 10
  ];

  // ============================================================================
  // 2. PART BUILDER (vertex colour + AO gradient + skin weights + surface zone)
  // ============================================================================
  const parts = [];
  const partColorSlots = [];
  let vertexCursor = 0;
  const tmpCol = new T.Color();
  const cTopTmp = new T.Color();
  const cBotTmp = new T.Color();

  function addPart(rawGeo, { color, colorTop = null, colorBot = null, bone = 2, weightFn = null, aoStrength = 0.16, slot = null, mat = MAT.fabric }) {
    const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
    rawGeo.dispose();
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const count = pos.count;
    const colors = new Float32Array(count * 3);
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    const tYArr = slot ? new Float32Array(count) : null;
    const shadeArr = slot ? new Float32Array(count) : null;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      const py = pos.getY(i);
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const spanY = Math.max(0.001, maxY - minY);
    cBotTmp.set(colorBot || color);
    cTopTmp.set(colorTop || color);
    for (let i = 0; i < count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ny = norm.getY(i);
      const tY = T.MathUtils.clamp((py - minY) / spanY, 0, 1);
      if (colorTop || colorBot) tmpCol.lerpColors(cBotTmp, cTopTmp, tY);
      else tmpCol.set(color);
      const lightShade = 1.0 - aoStrength * (1.0 - (ny * 0.5 + 0.5)) * 0.85 + ny * 0.06;
      colors[i * 3] = T.MathUtils.clamp(tmpCol.r * lightShade, 0, 1);
      colors[i * 3 + 1] = T.MathUtils.clamp(tmpCol.g * lightShade, 0, 1);
      colors[i * 3 + 2] = T.MathUtils.clamp(tmpCol.b * lightShade, 0, 1);
      if (slot) {
        tYArr[i] = tY;
        shadeArr[i] = lightShade;
      }
      if (weightFn) {
        const w = weightFn(px, py, pz);
        skinIndices[i * 4] = w.b0;
        skinIndices[i * 4 + 1] = w.b1 ?? 0;
        skinWeights[i * 4] = w.w0;
        skinWeights[i * 4 + 1] = w.w1 ?? 0;
      } else {
        skinIndices[i * 4] = bone;
        skinWeights[i * 4] = 1.0;
      }
    }
    if (slot) partColorSlots.push({ start: vertexCursor, count, slot, tYArr, shadeArr });
    vertexCursor += count;
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.setAttribute('aMat', new T.BufferAttribute(new Float32Array(count).fill(mat), 1));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndices, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(skinWeights, 4));
    parts.push(g);
  }

  const O = BOY_WARDROBE_OUTFITS[0];
  const COL = {
    sole: '#22150f',
    skinTop: '#f6d4bd',
    skinBot: '#e2b498',
    hairTop: '#5a3b2e',
    hairMid: '#3e2922',
    hairBot: '#2a1a17'
  };

  // ============================================================================
  // 3. LEGS: TROUSERS + LEATHER BOOTS
  // ============================================================================
  // Seat / hip block bridging both trouser legs under the jacket hem
  const seat = new T.CylinderGeometry(0.148, 0.135, 0.14, 24, 2);
  seat.scale(1, 1, 0.8);
  seat.translate(0, 0.7, 0);
  addPart(seat, { colorTop: O.trouserTop, colorBot: O.trouserBot, bone: 1, slot: 'trousers' });

  for (const side of [1, -1]) {
    const legBone = side > 0 ? 6 : 7;
    const lx = side * 0.092;
    const legGeo = new T.CylinderGeometry(0.066, 0.054, 0.46, 20, 4);
    // soft knee crease bulge + slight trouser break above the boot
    {
      const lp = legGeo.attributes.position;
      for (let i = 0; i < lp.count; i++) {
        const y = lp.getY(i);
        const k = 1 + Math.exp(-Math.pow((y + 0.02) / 0.05, 2)) * 0.05 + Math.exp(-Math.pow((y + 0.2) / 0.035, 2)) * 0.07;
        lp.setX(i, lp.getX(i) * k);
        lp.setZ(i, lp.getZ(i) * k);
      }
      legGeo.computeVertexNormals();
    }
    legGeo.translate(lx, 0.5, 0);
    addPart(legGeo, {
      colorTop: O.trouserTop,
      colorBot: O.trouserBot,
      slot: 'trousers',
      weightFn: (_, py) => {
        const hip = T.MathUtils.smoothstep(py, 0.62, 0.72);
        return { b0: legBone, w0: 1 - hip * 0.45, b1: 1, w1: hip * 0.45 };
      }
    });

    const bootShaft = new T.CylinderGeometry(0.062, 0.054, 0.22, 20, 3);
    bootShaft.translate(lx, 0.16, 0.004);
    addPart(bootShaft, { colorTop: O.bootTop, colorBot: O.bootBot, bone: legBone, slot: 'boot', mat: MAT.leather });

    // folded leather boot collar
    const bootCollar = new T.TorusGeometry(0.06, 0.014, 8, 28);
    bootCollar.rotateX(Math.PI / 2);
    bootCollar.translate(lx, 0.268, 0.004);
    addPart(bootCollar, { colorTop: O.bootTop, colorBot: O.bootBot, bone: legBone, slot: 'boot', mat: MAT.leather });

    const toeBox = new T.SphereGeometry(0.058, 18, 12);
    toeBox.scale(0.98, 0.72, 1.62);
    toeBox.translate(lx, 0.058, 0.056);
    addPart(toeBox, { colorTop: O.bootTop, colorBot: O.bootBot, bone: legBone, slot: 'boot', mat: MAT.leather });

    const soleGeo = new T.BoxGeometry(0.106, 0.034, 0.2, 2, 1, 2);
    soleGeo.translate(lx, 0.017, 0.036);
    addPart(soleGeo, { color: COL.sole, bone: legBone, mat: MAT.leather });

    // laces criss-crossing the boot front
    for (let k = 0; k < 3; k++) {
      const lace = new T.CapsuleGeometry(0.005, 0.03, 3, 8);
      lace.rotateZ(Math.PI / 2 + (k % 2 ? 0.25 : -0.25));
      lace.translate(lx, 0.11 + k * 0.045, 0.058);
      addPart(lace, { color: '#e8dcc6', bone: legBone, aoStrength: 0.05, mat: MAT.knit });
    }
  }

  // ============================================================================
  // 4. PADDED DUFFLE JACKET
  // ============================================================================
  const coatProfile = [
    new T.Vector2(0.222, 0.64), // hem
    new T.Vector2(0.21, 0.72),
    new T.Vector2(0.182, 0.88), // relaxed waist
    new T.Vector2(0.192, 1.02), // chest
    new T.Vector2(0.184, 1.13), // shoulders
    new T.Vector2(0.09, 1.19) // collar
  ];
  const coatGeo = new T.LatheGeometry(coatProfile, 40);
  {
    const cp = coatGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const y = cp.getY(i);
      const z = cp.getZ(i);
      // padded puffer channels: gentle horizontal pillowing between quilt lines
      const quilt = 1 + Math.pow(Math.abs(Math.sin((y - 0.64) * 34)), 0.6) * 0.022;
      cp.setXYZ(i, x * 1.06 * quilt, y, z * 0.86 * quilt);
    }
    coatGeo.computeVertexNormals();
  }
  addPart(coatGeo, {
    colorTop: O.coatTop,
    colorBot: O.coatBot,
    slot: 'coat',
    weightFn: (_, py) => {
      if (py >= 0.9) {
        const up = T.MathUtils.smoothstep(py, 0.9, 1.02);
        return { b0: 2, w0: up, b1: 1, w1: 1 - up };
      }
      const hem = T.MathUtils.smoothstep(py, 0.64, 0.84);
      return { b0: 10, w0: 1 - hem, b1: 1, w1: hem };
    }
  });

  // quilt seam lines (thin darker rings sitting in the puffer channels)
  const quiltYs = [0.732, 0.825, 0.917, 1.01, 1.1];
  quiltYs.forEach((qy) => {
    const r = qy < 0.8 ? 0.214 : qy < 0.9 ? 0.198 : qy < 1.05 ? 0.2 : 0.192;
    const ring = new T.TorusGeometry(r, 0.0045, 5, 56);
    ring.rotateX(Math.PI / 2);
    ring.scale(1.06, 1, 0.86);
    ring.translate(0, qy, 0);
    addPart(ring, {
      color: O.coatShadow,
      slot: 'coatShadow',
      aoStrength: 0.04,
      weightFn: (_, py) => (py >= 0.9 ? { b0: 2, w0: 1 } : { b0: 1, w0: 1 })
    });
  });

  // front zip/toggle placket
  const placket = new T.CapsuleGeometry(0.022, 0.46, 4, 12);
  placket.scale(1.1, 1, 0.42);
  placket.rotateX(-0.06);
  placket.translate(0, 0.9, 0.176);
  addPart(placket, {
    colorTop: O.coatShadow,
    colorBot: O.coatShadow,
    slot: 'coatShadow',
    weightFn: (_, py) => (py >= 0.9 ? { b0: 2, w0: 1 } : { b0: 1, w0: 1 })
  });

  // horn toggles + rope loops
  [0.8, 0.93, 1.06].forEach((ty, k) => {
    const tz = ty > 1.0 ? 0.184 : ty > 0.9 ? 0.172 : 0.19;
    const tog = new T.CapsuleGeometry(0.0085, 0.038, 4, 10);
    tog.rotateZ(Math.PI / 2 + 0.12);
    tog.translate(0.012, ty, tz + 0.012);
    addPart(tog, { color: O.toggle, slot: 'toggle', aoStrength: 0.05, mat: MAT.satin, bone: ty >= 0.9 ? 2 : 1 });
    for (const side of [-1, 1]) {
      const loop = new T.TorusGeometry(0.012, 0.0032, 5, 10);
      loop.scale(1.4, 0.7, 1);
      loop.translate(side * 0.034, ty, tz + 0.004);
      addPart(loop, { color: '#3a2a22', aoStrength: 0.03, mat: MAT.knit, bone: ty >= 0.9 ? 2 : 1 });
    }
    void k;
  });

  // flap pockets
  for (const side of [-1, 1]) {
    const flap = new T.CapsuleGeometry(0.014, 0.07, 4, 10);
    flap.rotateZ(Math.PI / 2);
    flap.scale(1, 1, 0.55);
    flap.rotateY(side * 0.5);
    flap.translate(side * 0.152, 0.76, 0.15);
    addPart(flap, { colorTop: O.coatShadow, colorBot: O.coatShadow, bone: 10, slot: 'coatShadow' });
  }

  // fur-trimmed jacket hem? → no, a ribbed knit hem band keeps it boyish
  const hemBand = new T.TorusGeometry(0.218, 0.016, 8, 64);
  hemBand.rotateX(Math.PI / 2);
  hemBand.scale(1.06, 1, 0.86);
  hemBand.translate(0, 0.648, 0);
  addPart(hemBand, { colorTop: O.coatShadow, colorBot: O.coatShadow, bone: 10, slot: 'coatShadow', mat: MAT.knit });

  // Hood lying flat down the upper back + its fur-lined rim rolled around the back of the neck
  const hood = new T.SphereGeometry(0.13, 28, 18);
  {
    const hp = hood.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i);
      const y = hp.getY(i);
      const z = hp.getZ(i);
      // flat panel, slightly pointed at the bottom like a folded hood tip
      const tip = y < 0 ? 1 - Math.min(1, -y / 0.13) * 0.35 : 1;
      hp.setXYZ(i, x * 1.0 * tip, y * 0.92, z * 0.3);
    }
    hood.computeVertexNormals();
  }
  hood.rotateX(0.12);
  hood.translate(0, 1.04, -0.172);
  addPart(hood, {
    colorTop: O.coatTop,
    colorBot: O.coatBot,
    slot: 'coat',
    weightFn: (_, py) => {
      const f = T.MathUtils.smoothstep(1.12 - py, 0.0, 0.14);
      return { b0: 4, w0: f * 0.6, b1: 2, w1: 1 - f * 0.6 };
    }
  });
  // hood seam down the middle
  const hoodSeam = new T.CapsuleGeometry(0.004, 0.2, 3, 6);
  hoodSeam.rotateX(0.12);
  hoodSeam.translate(0, 1.05, -0.212);
  addPart(hoodSeam, { color: O.coatShadow, slot: 'coatShadow', aoStrength: 0.02, weightFn: () => ({ b0: 4, w0: 0.4, b1: 2, w1: 0.6 }) });
  const hoodFur = fluffify(new T.TorusGeometry(0.148, 0.024, 10, 48, Math.PI * 1.25), 0.01, 150);
  hoodFur.rotateX(Math.PI / 2);
  hoodFur.rotateY(Math.PI * 0.375 + Math.PI); // centre the open arc on the back
  hoodFur.scale(1.02, 1, 0.92);
  hoodFur.translate(0, 1.145, -0.012);
  addPart(hoodFur, {
    colorTop: O.furTop,
    colorBot: O.furBot,
    slot: 'fur',
    mat: MAT.fur,
    weightFn: () => ({ b0: 4, w0: 0.25, b1: 2, w1: 0.75 })
  });

  // ============================================================================
  // 5. KNIT SCARF (front tail on scarfTailBone)
  // ============================================================================
  const scarfWrap1 = new T.TorusGeometry(0.122, 0.044, 14, 40);
  scarfWrap1.rotateX(Math.PI / 2);
  scarfWrap1.scale(1.08, 0.92, 0.98);
  scarfWrap1.translate(0, 1.17, 0.008);
  addPart(scarfWrap1, { colorTop: O.scarfTop, colorBot: O.scarfBot, bone: 2, slot: 'scarf', mat: MAT.knit });
  const scarfWrap2 = new T.TorusGeometry(0.108, 0.036, 14, 40);
  scarfWrap2.rotateX(Math.PI / 2 - 0.06);
  scarfWrap2.scale(1.04, 0.9, 0.96);
  scarfWrap2.translate(0, 1.205, 0.01);
  addPart(scarfWrap2, { colorTop: O.scarfTop, colorBot: O.scarfBot, bone: 2, slot: 'scarf', mat: MAT.knit });
  const scarfKnot = new T.SphereGeometry(0.04, 16, 12);
  scarfKnot.scale(1.1, 0.9, 0.95);
  scarfKnot.translate(-0.06, 1.155, 0.14);
  addPart(scarfKnot, { colorTop: O.scarfTop, colorBot: O.scarfBot, bone: 2, slot: 'scarf', mat: MAT.knit });
  // two hanging front ends of different lengths
  [
    [-0.064, 0.98, 0.0],
    [-0.03, 1.03, 0.012]
  ].forEach(([sx, endY, dz]) => {
    const end = createHairLockGeo(
      [
        new T.Vector3(sx, 1.15, 0.152 + dz),
        new T.Vector3(sx - 0.008, (1.15 + endY) / 2, 0.19 + dz),
        new T.Vector3(sx - 0.012, endY, 0.196 + dz)
      ],
      0.03,
      0.034,
      0.24,
      10,
      12
    );
    addPart(end, {
      colorTop: O.scarfTop,
      colorBot: O.scarfBot,
      slot: 'scarf',
      mat: MAT.knit,
      weightFn: (_, py) => {
        const sway = T.MathUtils.smoothstep(1.14 - py, 0.0, 0.14);
        return { b0: 5, w0: sway * 0.8, b1: 2, w1: 1 - sway * 0.8 };
      }
    });
    for (let k = 0; k < 4; k++) {
      const tassel = new T.CylinderGeometry(0.0042, 0.002, 0.036, 5);
      tassel.translate(sx - 0.012 + (k - 1.5) * 0.013, endY - 0.022, 0.197 + dz);
      addPart(tassel, {
        colorTop: O.scarfTop,
        colorBot: O.scarfBot,
        slot: 'scarf',
        mat: MAT.knit,
        aoStrength: 0.05,
        weightFn: () => ({ b0: 5, w0: 0.8, b1: 2, w1: 0.2 })
      });
    }
  });

  // ============================================================================
  // 6. ARMS: PADDED SLEEVES, RIBBED CUFFS, KNIT MITTENS
  // ============================================================================
  for (const side of [1, -1]) {
    const armBone = side > 0 ? 8 : 9;
    const sx = side * 0.184;
    const armTilt = side * 0.13;

    const shoulder = new T.SphereGeometry(0.062, 18, 12);
    shoulder.translate(sx, 1.12, 0);
    addPart(shoulder, { colorTop: O.coatTop, colorBot: O.coatBot, bone: armBone, slot: 'coat' });

    const sleeve = new T.CylinderGeometry(0.052, 0.06, 0.34, 18, 6);
    {
      const sp = sleeve.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        const y = sp.getY(i);
        const k = 1 + Math.pow(Math.abs(Math.sin((y + 0.17) * 28)), 0.6) * 0.035;
        sp.setX(i, sp.getX(i) * k);
        sp.setZ(i, sp.getZ(i) * k);
      }
      sleeve.computeVertexNormals();
    }
    sleeve.rotateZ(armTilt);
    sleeve.translate(sx + side * 0.028, 0.95, 0.008);
    addPart(sleeve, { colorTop: O.coatTop, colorBot: O.coatBot, bone: armBone, slot: 'coat' });

    const cuff = new T.CylinderGeometry(0.05, 0.048, 0.04, 18, 1);
    cuff.rotateZ(armTilt);
    cuff.translate(sx + side * 0.05, 0.78, 0.012);
    addPart(cuff, { colorTop: O.coatShadow, colorBot: O.coatShadow, bone: armBone, slot: 'coatShadow', mat: MAT.knit });

    const hand = new T.SphereGeometry(0.039, 16, 12);
    hand.scale(0.88, 1.22, 0.8);
    hand.translate(sx + side * 0.058, 0.728, 0.018);
    addPart(hand, { colorTop: O.scarfTop, colorBot: O.scarfBot, bone: armBone, slot: 'scarf', mat: MAT.knit });
    const thumb = new T.SphereGeometry(0.016, 10, 8);
    thumb.scale(0.8, 1.35, 0.8);
    thumb.translate(sx + side * 0.037, 0.736, 0.038);
    addPart(thumb, { colorTop: O.scarfTop, colorBot: O.scarfBot, bone: armBone, slot: 'scarf', mat: MAT.knit });
  }

  // ============================================================================
  // 7. NECK, EARS, SHORT TOUSLED HAIR
  // ============================================================================
  const neck = new T.CylinderGeometry(0.05, 0.056, 0.13, 18);
  neck.translate(0, 1.225, 0);
  addPart(neck, { colorTop: COL.skinTop, colorBot: COL.skinBot, bone: 3, mat: MAT.skin });

  for (const side of [-1, 1]) {
    const ear = new T.SphereGeometry(0.029, 10, 8);
    ear.scale(0.55, 1.12, 0.85);
    ear.translate(side * 0.137, 1.34, -0.005);
    addPart(ear, { colorTop: COL.skinTop, colorBot: COL.skinBot, bone: 3, mat: MAT.skin });
  }

  const hairOpts = { colorTop: COL.hairTop, colorBot: COL.hairMid, bone: 3, mat: MAT.hair };

  // crown cap & back of skull (short — ends at the nape)
  const hairCap = new T.SphereGeometry(0.149, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  hairCap.scale(1.03, 1.02, 1.06);
  hairCap.rotateX(-0.32);
  hairCap.translate(0, 1.37, -0.012);
  addPart(hairCap, hairOpts);
  const hairBack = new T.SphereGeometry(0.142, 28, 18);
  hairBack.scale(1.04, 0.98, 0.94);
  hairBack.translate(0, 1.345, -0.04);
  addPart(hairBack, { colorTop: COL.hairMid, colorBot: COL.hairBot, bone: 3, mat: MAT.hair });

  // fringe: shorter pointed locks, all swept slightly toward his right
  const fringe = [
    [-0.1, -0.072, 1.37, 0.12, 0.026],
    [-0.07, -0.04, 1.392, 0.138, 0.028],
    [-0.04, -0.008, 1.402, 0.148, 0.03],
    [-0.01, 0.024, 1.398, 0.152, 0.03],
    [0.02, 0.056, 1.394, 0.15, 0.029],
    [0.05, 0.088, 1.384, 0.142, 0.028],
    [0.08, 0.116, 1.372, 0.128, 0.026],
    [0.105, 0.138, 1.35, 0.11, 0.022],
    [-0.025, 0.0, 1.41, 0.155, 0.02]
  ];
  fringe.forEach(([x0, x1, y1, zp, rs]) => {
    const lock = createHairLockGeo(
      [new T.Vector3(x0 * 0.6, 1.49, 0.05), new T.Vector3((x0 + x1) * 0.5, 1.45, zp), new T.Vector3(x1, y1, zp - 0.01)],
      rs,
      0.0015,
      0.38,
      10,
      8
    );
    addPart(lock, hairOpts);
  });

  // tousled crown locks: follow the skull from the whorl outward, tips flicking up/out
  const crownC = new T.Vector3(0, 1.372, -0.022);
  const onSkull = (az, polar, r) =>
    new T.Vector3(
      crownC.x + Math.sin(polar) * Math.cos(az) * r,
      crownC.y + Math.cos(polar) * r,
      crownC.z - Math.sin(polar) * Math.sin(az) * r
    );
  const spikeCount = 14;
  for (let i = 0; i < spikeCount; i++) {
    const az = -0.25 + (i / (spikeCount - 1)) * (Math.PI + 0.5); // sides + back
    const len = 1.05 + (i % 3) * 0.12;
    const lock = createHairLockGeo(
      [onSkull(az, 0.12, 0.158), onSkull(az, 0.6, 0.162), onSkull(az, len, 0.168), onSkull(az, len + 0.18, 0.19)],
      0.04,
      0.002,
      0.42,
      12,
      8
    );
    addPart(lock, hairOpts);
  }
  // short nape locks & sideburns
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    const x = u * 0.11;
    const z = -0.11 - Math.cos(u * 1.2) * 0.04;
    const lock = createHairLockGeo(
      [new T.Vector3(x, 1.33, z), new T.Vector3(x * 1.04, 1.285, z - 0.012), new T.Vector3(x * 1.06, 1.25 + (i % 2) * 0.012, z - 0.008)],
      0.026,
      0.0015,
      0.45,
      8,
      6
    );
    addPart(lock, { colorTop: COL.hairTop, colorBot: COL.hairMid, bone: 3, mat: MAT.hair });
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const z0 = 0.02 + k * 0.035;
      const burn = createHairLockGeo(
        [new T.Vector3(side * 0.128, 1.44, z0), new T.Vector3(side * 0.142, 1.39, z0 + 0.01), new T.Vector3(side * 0.14, 1.345 - k * 0.01, z0 + 0.012)],
        0.022,
        0.0015,
        0.45,
        8,
        6
      );
      addPart(burn, hairOpts);
    }
  }

  // ============================================================================
  // 8. ONE SKINNED MESH + ONE PAINTED FACE MESH
  // ============================================================================
  const mergedBodyGeo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const bodyMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.04 });
  applyCharacterSurfaceShader(bodyMat);

  const skinnedMesh = new T.SkinnedMesh(mergedBodyGeo, bodyMat);
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;
  skinnedMesh.add(rootBone);
  const skeleton = new T.Skeleton(bones);
  rootBone.updateMatrixWorld(true);
  skinnedMesh.bind(skeleton);
  skinnedMesh.scale.setScalar(1.05); // a touch taller than the girl; feet stay at y = 0
  player.add(skinnedMesh);

  const headGeo = new T.SphereGeometry(0.135, 28, 22);
  {
    const hp = headGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      let x = hp.getX(i);
      let y = hp.getY(i);
      let z = hp.getZ(i);
      if (y < -0.02) {
        const chinT = T.MathUtils.clamp((-0.02 - y) / 0.12, 0, 1);
        x *= 1.0 - chinT * 0.22; // slightly squarer jaw than the girl
        z *= 1.0 - chinT * 0.1;
        if (z > 0.03) y -= chinT * 0.014;
      }
      hp.setXYZ(i, x * 0.98, y * 1.05, z * 0.98);
    }
    headGeo.computeVertexNormals();
  }
  const faceTex = buildCharacterFaceTexture('boy');
  const faceMat = new T.MeshStandardMaterial({
    map: faceTex,
    emissiveMap: faceTex,
    emissive: new T.Color('#ffffff'),
    emissiveIntensity: 0.12,
    roughness: 0.64,
    metalness: 0.0
  });
  const faceMesh = new T.Mesh(headGeo, faceMat);
  faceMesh.position.set(0, 0.148, 0.002);
  faceMesh.castShadow = true;
  faceMesh.receiveShadow = true;
  headBone.add(faceMesh);

  // ============================================================================
  // 9. ANIMATION (same feel as the girl, a slightly longer, steadier stride)
  // ============================================================================
  let walkPhase = 0;
  let smoothSpeed = 0;
  function updateAvatar(dt, time, speed, reducedMotion = false) {
    const targetNorm = T.MathUtils.clamp(speed / 3.4, 0, 1);
    smoothSpeed = T.MathUtils.lerp(smoothSpeed, targetNorm, 1 - Math.exp(-dt * 10));
    if (reducedMotion) {
      pelvisBone.position.y = 0.72;
      for (const b of [torsoBone, headBone, leftLegBone, rightLegBone, leftArmBone, rightArmBone, hairBackBone, scarfTailBone, hemBone]) {
        b.rotation.set(0, 0, 0);
      }
      return;
    }
    walkPhase += dt * (2.5 + smoothSpeed * 7.4);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const doubleStep = Math.abs(Math.sin(walkPhase));
    const idleBreath = Math.sin(time * 2.0) * 0.008;
    pelvisBone.position.y = 0.72 + doubleStep * 0.03 * smoothSpeed + idleBreath * (1 - smoothSpeed);
    pelvisBone.rotation.z = s * 0.03 * smoothSpeed;
    pelvisBone.rotation.y = s * 0.07 * smoothSpeed;
    const legAmp = 0.6 * smoothSpeed;
    leftLegBone.rotation.x = s * legAmp;
    rightLegBone.rotation.x = -s * legAmp;
    const armAmp = 0.46 * smoothSpeed;
    leftArmBone.rotation.x = -s * armAmp + Math.sin(time * 1.5) * 0.03 * (1 - smoothSpeed);
    rightArmBone.rotation.x = s * armAmp - Math.sin(time * 1.5) * 0.03 * (1 - smoothSpeed);
    leftArmBone.rotation.z = 0.05 + smoothSpeed * 0.05;
    rightArmBone.rotation.z = -0.05 - smoothSpeed * 0.05;
    torsoBone.rotation.x = 0.07 * smoothSpeed + Math.sin(time * 2.0) * 0.016 * (1 - smoothSpeed);
    torsoBone.rotation.y = -s * 0.085 * smoothSpeed;
    headBone.rotation.x = -0.04 * smoothSpeed + Math.sin(time * 1.3) * 0.028 * (1 - smoothSpeed);
    headBone.rotation.y = Math.sin(time * 0.7 + 1.3) * 0.12 * (1 - smoothSpeed);
    headBone.rotation.z = Math.cos(time * 0.85) * 0.03 * (1 - smoothSpeed);
    const breeze = Math.sin(time * 2.1) * 0.04 + Math.cos(time * 1.3) * 0.022;
    hairBackBone.rotation.x = 0.03 + doubleStep * 0.06 * smoothSpeed;
    hairBackBone.rotation.z = breeze * 0.4;
    scarfTailBone.rotation.x = -0.05 - smoothSpeed * 0.22 - doubleStep * 0.08 * smoothSpeed - Math.abs(breeze) * 0.3;
    scarfTailBone.rotation.z = breeze * 1.2 - s * 0.08 * smoothSpeed;
    hemBone.rotation.x = -0.01 + smoothSpeed * 0.04 + c * 0.03 * smoothSpeed;
    hemBone.rotation.z = -s * 0.03 * smoothSpeed;
  }

  // ============================================================================
  // 10. WARDROBE (own outfits & storage key; headbandId ignored)
  // ============================================================================
  let currentWardrobe = loadSavedBoyWardrobe();
  function applyWardrobe(outfitId = currentWardrobe.outfitId, headbandId = null, persist = true) {
    const outfit = BOY_WARDROBE_OUTFITS.find((o) => o.id === outfitId) || BOY_WARDROBE_OUTFITS[0];
    currentWardrobe = { outfitId: outfit.id, headbandId: headbandId ?? null };
    if (persist) {
      try {
        localStorage.setItem(BOY_WARDROBE_KEY, JSON.stringify(currentWardrobe));
      } catch {}
    }
    const colorAttr = mergedBodyGeo.attributes.color;
    const slotPalettes = {
      coat: [outfit.coatBot, outfit.coatTop],
      coatShadow: [outfit.coatShadow, outfit.coatShadow],
      fur: [outfit.furBot, outfit.furTop],
      scarf: [outfit.scarfBot, outfit.scarfTop],
      trousers: [outfit.trouserBot, outfit.trouserTop],
      boot: [outfit.bootBot, outfit.bootTop],
      toggle: [outfit.toggle, outfit.toggle]
    };
    for (let si = 0; si < partColorSlots.length; si++) {
      const seg = partColorSlots[si];
      const pal = slotPalettes[seg.slot];
      if (!pal) continue;
      cBotTmp.set(pal[0]);
      cTopTmp.set(pal[1]);
      for (let i = 0; i < seg.count; i++) {
        tmpCol.lerpColors(cBotTmp, cTopTmp, seg.tYArr[i]);
        const sh = seg.shadeArr[i];
        colorAttr.setXYZ(
          seg.start + i,
          T.MathUtils.clamp(tmpCol.r * sh, 0, 1),
          T.MathUtils.clamp(tmpCol.g * sh, 0, 1),
          T.MathUtils.clamp(tmpCol.b * sh, 0, 1)
        );
      }
    }
    colorAttr.needsUpdate = true;
    return currentWardrobe;
  }
  applyWardrobe(currentWardrobe.outfitId, currentWardrobe.headbandId, false);

  return {
    player,
    body: skinnedMesh,
    wings: [],
    aura: null,
    starRing: null,
    updateAvatar,
    applyWardrobe,
    getWardrobe: () => ({ ...currentWardrobe })
  };
}
