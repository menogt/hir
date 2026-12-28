import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_LEVEL, SWAN_LAKE, WATERFALL_TURN, getGroundHeight } from '../../layout.js';
import { cataclysmUniforms, createRng } from './materials.js';
import { createKit, shardMesh, turned } from './props/kit.js';
import { buildLakeBridge } from './lake/bridge.js';
import { buildLakePavilion } from './lake/pavilion.js';
import { createCliff, createWaterfall } from './lake/waterfall.js';
import { plantCliff } from './lake/cliffPlants.js';

/**
 * Buildings and life on the wide lake, reached by Swan Boat:
 *  1. Stone bridge (the boat sails under it)
 *  2. Lake pavilion on Starlight Isle
 *  3. Waterfall cliff on the far island
 *  4. Crescent stone arch at the northern bay (the boat sails through)
 *  5. Bamboo grove, giant glowing lotuses and lake koi
 */
export function buildSwanLakeArchipelago(scene, lib) {
  const rng = createRng(9024);
  const { materials } = lib;
  const group = new T.Group();
  scene.add(group);

  const occludeMeshes = [];
  const virtualLights = [];
  const pastelElements = [];

  const stoneMat = materials.stoneMat;
  const stoneDarkMat = materials.stoneDarkMat;
  const warmLanternMat = new T.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#ffbe66',
    emissiveIntensity: 1.45,
    roughness: 0.25
  });
  const crescentGoldMat = new T.MeshStandardMaterial({
    color: '#fff0c0',
    emissive: '#ffd275',
    emissiveIntensity: 1.5,
    roughness: 0.24,
    metalness: 0.35
  });

  // --------------------------------------------------------------------------
  // 1. STONE BRIDGE: the Swan Boat sails under its arch
  // --------------------------------------------------------------------------
  const lampGlass = []; // glowing paper and glass in world space
  const buildings = [];
  const finish = (kit, matrix) => buildings.push(...kit.buildShards(group, matrix, lib.props));
  const lightUp = (list, matrix) => list.forEach((g) => lampGlass.push(g.applyMatrix4(matrix)));

  const wb = SWAN_LAKE.waterBridge;
  {
    const matrix = new T.Matrix4().makeTranslation(wb.cx, WATER_LEVEL, wb.cz);
    const kit = createKit(createRng(731));
    const glow = [];
    const lamps = buildLakeBridge({ kit, glow, rng: createRng(732), half: wb.spanHalfX });
    finish(kit, matrix);
    lightUp(glow, matrix);
    const colors = ['#ffcf86', '#ffcf86', '#ffd9a0'];
    lamps.forEach(([x, y, z, intensity, distance, decay], i) => virtualLights.push({ x: wb.cx + x, y: WATER_LEVEL + y, z: wb.cz + z, color: colors[i], intensity, distance, decay }));
  }

  // --------------------------------------------------------------------------
  // 2. LAKE PAVILION on Starlight Isle, its open side toward the bridge
  // --------------------------------------------------------------------------
  const starIsle = SWAN_LAKE.islands.find((i) => i.id === 'starlight-isle');
  const pavGroup = new T.Group();
  const pavBaseY = getGroundHeight(starIsle.x, starIsle.z);
  pavGroup.position.set(starIsle.x, pavBaseY, starIsle.z);
  pavGroup.rotation.y = -2.1;
  pavGroup.updateMatrix();
  group.add(pavGroup);
  {
    const kit = createKit(createRng(741));
    const glow = [];
    const tiles = [];
    const beams = [];
    buildLakePavilion({ kit, glow, tiles, beams, rng: createRng(742) });
    finish(kit, pavGroup.matrix);
    for (const [list, material] of [[tiles, materials.roofTileMat], [beams, materials.dancheongBeamMat]]) {
      const mesh = shardMesh(list, pavGroup.matrix, material);
      group.add(mesh);
      buildings.push(mesh);
    }
    lightUp(glow, pavGroup.matrix);
  }

  const finial = new T.Mesh(turned([[0.2, -0.16], [0.3, -0.04], [0.32, 0.06], [0.2, 0.2], [0.09, 0.28], [0.17, 0.36], [0.17, 0.46], [0.06, 0.58], [0.03, 0.72], [0, 0.86]], 14, { steps: 2 }), crescentGoldMat);
  finial.position.y = 8.6;
  pavGroup.add(finial);
  pastelElements.push(finial);

  // Floating light above the lotus stand in the middle
  const hearth = new T.Mesh(new T.OctahedronGeometry(0.4, 1), warmLanternMat);
  hearth.position.y = 2.0;
  pavGroup.add(hearth);
  pastelElements.push(hearth);

  virtualLights.push({
    x: starIsle.x,
    y: pavBaseY + 3.2,
    z: starIsle.z,
    color: '#ffda9e',
    intensity: 4.0,
    distance: 22,
    decay: 1.5
  });

  // --------------------------------------------------------------------------
  // 3. WATERFALL CLIFF on the far island, facing the pavilion and the open lake
  // --------------------------------------------------------------------------
  const wfIsle = SWAN_LAKE.islands.find((i) => i.id === 'waterfall-bluff');
  const wfGroup = new T.Group();
  wfGroup.position.set(wfIsle.x, WATER_LEVEL, wfIsle.z);
  wfGroup.rotation.y = WATERFALL_TURN;
  group.add(wfGroup);
  const cliff = createCliff(createRng(751));
  const cliffMesh = new T.Mesh(cliff.geometry, materials.boulderMat);
  cliffMesh.castShadow = cliffMesh.receiveShadow = true;
  cliffMesh.layers.set(1);
  const falls = createWaterfall();
  wfGroup.add(cliffMesh, falls.mesh, falls.mist);
  occludeMeshes.push(cliffMesh);
  pastelElements.push(falls.mist);
  const planted = plantCliff(wfGroup, cliff.shape, lib, createRng(752));

  // --------------------------------------------------------------------------
  // 4. CRESCENT MOON STONE WATER-ARCH (Northern Bay Entrance — Steer Swan Boat right through!)
  // --------------------------------------------------------------------------
  const ma = SWAN_LAKE.moonArch;
  const archGroup = new T.Group();
  archGroup.position.set(ma.cx, WATER_LEVEL, ma.cz);
  archGroup.rotation.y = 0.42;
  group.add(archGroup);

  const moonTorus = new T.Mesh(new T.TorusGeometry(ma.spanHalfX, 0.86, 10, 28, Math.PI), stoneMat);
  moonTorus.position.y = 0.65;
  moonTorus.castShadow = true;
  moonTorus.receiveShadow = true;
  archGroup.add(moonTorus);

  // Two carved stone water-footings
  for (const s of [-1, 1]) {
    const foot = new T.Mesh(new T.CylinderGeometry(1.15, 1.48, 2.2, 10), stoneDarkMat);
    foot.position.set(s * ma.spanHalfX, 0.35, 0);
    foot.castShadow = true;
    archGroup.add(foot);
  }

  // Glowing Golden Crescent Crest hovering cleanly inside the top of the stone arch!
  const crescentRing = new T.Mesh(new T.TorusGeometry(1.12, 0.16, 10, 24, Math.PI * 1.45), crescentGoldMat);
  crescentRing.position.set(0, 5.15, 0);
  crescentRing.rotation.z = Math.PI * 0.72;
  archGroup.add(crescentRing);
  pastelElements.push(crescentRing);

  virtualLights.push({
    x: ma.cx,
    y: WATER_LEVEL + 5.2,
    z: ma.cz,
    color: '#ffe0a2',
    intensity: 3.2,
    distance: 18,
    decay: 1.5
  });

  // --------------------------------------------------------------------------
  // 5. WHISPERING BAMBOO GROVE (Koi Sandbar) + GIANT GLOWING PASTEL LOTUSES + LAKE KOI
  // --------------------------------------------------------------------------
  const koiSandbar = SWAN_LAKE.islands.find((i) => i.id === 'koi-sandbar');
  const bambooMat = new T.MeshStandardMaterial({ color: '#4d924b', roughness: 0.58 });
  const bambooLeafMat = new T.MeshStandardMaterial({ color: '#78ba64', roughness: 0.72 });
  lib.applyStylizedShader(bambooMat, { winter: { frost: [0.42, 0.56, 0.5, 0.5] } });
  lib.applyStylizedShader(bambooLeafMat, { winter: { frost: [0.46, 0.6, 0.55, 0.55], minY: 0.2 } });
  const stalkGeo = new T.CylinderGeometry(0.08, 0.11, 5.6, 6);
  const stalkCount = 22;
  const bambooInst = new T.InstancedMesh(stalkGeo, bambooMat, stalkCount);
  const bLeafGeo = new T.ConeGeometry(0.75, 1.4, 6);
  const bambooLeafInst = new T.InstancedMesh(bLeafGeo, bambooLeafMat, stalkCount);
  const dummy = new T.Object3D();
  for (let i = 0; i < stalkCount; i++) {
    const a = (i / stalkCount) * Math.PI * 2 + rng() * 0.4;
    const r = 0.6 + rng() * 3.1;
    const bx = koiSandbar.x + Math.cos(a) * r;
    const bz = koiSandbar.z + Math.sin(a) * r;
    const by = getGroundHeight(bx, bz);
    const scY = 0.72 + rng() * 0.55;
    dummy.position.set(bx, by + 2.6 * scY, bz);
    dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI, (rng() - 0.5) * 0.12);
    dummy.scale.set(1, scY, 1);
    dummy.updateMatrix();
    bambooInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx, by + 5.1 * scY, bz);
    dummy.scale.set(0.9 + rng() * 0.5, 0.8 + rng() * 0.4, 0.9 + rng() * 0.5);
    dummy.updateMatrix();
    bambooLeafInst.setMatrixAt(i, dummy.matrix);
  }
  bambooInst.castShadow = true;
  group.add(bambooInst, bambooLeafInst);

  // 6 Giant Glowing Pastel Lotus Blossoms floating across scenic coves
  const giantLotusSpots = [
    [77.5, 11.2, 1.15],
    [91.0, 9.8, 1.05],
    [89.5, -26.5, 1.25],
    [108.5, -24.0, 1.10],
    [48.5, -45.5, 1.18],
    [110.0, -56.5, 1.12]
  ];
  const gPadMat = new T.MeshStandardMaterial({ color: '#2f7347', roughness: 0.82 });
  const gPetalMat = new T.MeshStandardMaterial({
    color: '#ffc4dd',
    emissive: '#f78cb8',
    emissiveIntensity: 0.58,
    roughness: 0.32
  });
  const giantLotuses = [];
  giantLotusSpots.forEach(([lx, lz, sc]) => {
    giantLotuses.push({ x: lx, z: lz, sc, baseY: WATER_LEVEL + 0.04, phase: lx * 0.2 + lz * 0.1 });
  });
  const petalGeos = [];
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.58, 0.36, Math.sin(a) * 0.58);
    dummy.rotation.set(Math.sin(a) * 0.72, 0, -Math.cos(a) * 0.72);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    petalGeos.push(new T.ConeGeometry(0.32, 0.82, 5).applyMatrix4(dummy.matrix));
  }
  const lotusCoreGeo = new T.SphereGeometry(0.32, 10, 8);
  lotusCoreGeo.translate(0, 0.42, 0);
  const lotusInsts = [
    [new T.CylinderGeometry(1.35, 1.42, 0.06, 14), gPadMat],
    [mergeGeometries(petalGeos, false), gPetalMat],
    [lotusCoreGeo, warmLanternMat]
  ].map(([geo, mat]) => {
    const inst = new T.InstancedMesh(geo, mat, giantLotuses.length);
    inst.frustumCulled = false;
    inst.layers.set(1);
    group.add(inst);
    pastelElements.push(inst);
    return inst;
  });
  petalGeos.forEach((g) => g.dispose());

  // School of 18 Shimmering Lake Koi swimming gently around the Koi Lagoon & Starlight Channel (1 InstancedMesh!)
  const koiCount = 18;
  const koiGeo = new T.SphereGeometry(0.24, 8, 6);
  koiGeo.scale(0.55, 0.45, 2.4);
  const koiMat = new T.MeshStandardMaterial({
    color: '#ff9052',
    emissive: '#ff6e30',
    emissiveIntensity: 0.32,
    roughness: 0.25
  });
  const lakeKoiInst = new T.InstancedMesh(koiGeo, koiMat, koiCount);
  const koiPalette = ['#ff8547', '#fff4e6', '#ffcb52', '#f7634d', '#ffdce8'];
  const lakeKoi = [];
  const cTmp = new T.Color();
  for (let i = 0; i < koiCount; i++) {
    const cluster = i < 10 ? [84.0, 2.0, 8.5] : [86.0, -20.0, 10.0];
    lakeKoi.push({
      cx: cluster[0] + (rng() - 0.5) * 8.0,
      cz: cluster[1] + (rng() - 0.5) * 6.0,
      radX: 3.4 + rng() * 4.2,
      radZ: 2.6 + rng() * 3.6,
      speed: (0.28 + rng() * 0.22) * (i % 2 === 0 ? 1 : -1),
      phase: rng() * Math.PI * 2,
      sc: 0.85 + rng() * 0.55
    });
    cTmp.set(koiPalette[i % koiPalette.length]);
    lakeKoiInst.setColorAt(i, cTmp);
  }
  if (lakeKoiInst.instanceColor) lakeKoiInst.instanceColor.needsUpdate = true;
  lakeKoiInst.layers.set(1);
  group.add(lakeKoiInst);
  pastelElements.push(lakeKoiInst);

  // All lamps share one mesh: they only ever switch on and off together
  const lampParts = lampGlass.map((g) => (g.index ? g.toNonIndexed() : g));
  const lanternMesh = new T.Mesh(mergeGeometries(lampParts, false), warmLanternMat);
  lampParts.forEach((g) => g.dispose());
  group.add(lanternMesh);
  pastelElements.push(lanternMesh);

  // Everything not listed here is plain stone and joins the global static batch in main.js
  const dynamicMeshes = [...buildings, cliffMesh, falls.mesh, falls.mist, ...planted, lanternMesh, finial, hearth, crescentRing];

  // Water has no lighting of its own: it takes the strength and tint of the sky and the sun
  const lights = [];
  const lit = new T.Color();
  const shade = new T.Color();
  function lightWater() {
    if (!lights.length) scene.children.forEach((o) => (o.isHemisphereLight || (o.isDirectionalLight && o.castShadow)) && lights.push(o));
    lit.setScalar(0.1);
    for (const l of lights) lit.add(shade.copy(l.color).multiplyScalar(l.intensity * (l.isHemisphereLight ? 0.45 : 0.17)));
    falls.uniforms.uLight.value.copy(lit);
  }
  function update(dt, t) {
    falls.uniforms.uTime.value = t;
    lightWater();
    const hidePastel = cataclysmUniforms.uCataclysm.value > 0.22;
    for (let i = 0; i < pastelElements.length; i++) {
      pastelElements[i].visible = !hidePastel;
    }

    if (!hidePastel) {
      // Gentle crescent moon crest glow bob & hearth spin
      crescentRing.position.y = 5.15 + Math.sin(t * 1.4) * 0.14;
      hearth.rotation.y = t * 0.65;
      hearth.position.y = 2.0 + Math.sin(t * 1.8) * 0.08;

      // Giant lotuses softly bobbing
      for (let i = 0; i < giantLotuses.length; i++) {
        const gl = giantLotuses[i];
        dummy.position.set(gl.x, gl.baseY + Math.sin(t * 1.3 + gl.phase) * 0.032, gl.z);
        dummy.rotation.set(0, t * 0.08 + gl.phase, 0);
        dummy.scale.setScalar(gl.sc);
        dummy.updateMatrix();
        for (let k = 0; k < lotusInsts.length; k++) lotusInsts[k].setMatrixAt(i, dummy.matrix);
      }
      for (let k = 0; k < lotusInsts.length; k++) lotusInsts[k].instanceMatrix.needsUpdate = true;

      // Swimming school of Lake Koi
      for (let i = 0; i < lakeKoi.length; i++) {
        const k = lakeKoi[i];
        const a = t * k.speed + k.phase;
        const kx = k.cx + Math.cos(a) * k.radX;
        const kz = k.cz + Math.sin(a) * k.radZ;
        const vx = -Math.sin(a) * k.radX * k.speed;
        const vz = Math.cos(a) * k.radZ * k.speed;
        dummy.position.set(kx, WATER_LEVEL - 0.24, kz);
        dummy.rotation.set(0, Math.atan2(vx, vz) + Math.sin(t * 7.5 + i) * 0.11, 0);
        dummy.scale.set(k.sc, k.sc * 0.62, k.sc);
        dummy.updateMatrix();
        lakeKoiInst.setMatrixAt(i, dummy.matrix);
      }
      lakeKoiInst.instanceMatrix.needsUpdate = true;
    }
  }

  return { group, occludeMeshes, dynamicMeshes, virtualLights, update };
}
