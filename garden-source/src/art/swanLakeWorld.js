import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_LEVEL, SWAN_LAKE, getGroundHeight } from '../../layout.js';
import { cataclysmUniforms, createRng } from './materials.js';

/**
 * Creative architectural & natural landmarks populating the 10x Expanded Moonlight Swan Lake Archipelago:
 *  1. Joseon Stone Arch Water-Gate Bridge (navigable underneath by Swan Boat!)
 *  2. Starlight Floating Water Pavilion on Starlight Isle (octagonal giwa roof + glowing floor lanterns)
 *  3. Emerald Waterfall Cliff Cove on Waterfall Bluff (animated GLSL cascading waterfall + rising mist!)
 *  4. Crescent Moon Stone Water-Arch rising from the Northern Bay (steer Swan Boat right through!)
 *  5. Whispering Bamboo Grove, Giant Glowing Pastel Lotuses & School of Shimmering Lake Koi!
 */
export function buildSwanLakeArchipelago(scene, lib) {
  const rng = createRng(9024);
  const { materials } = lib;
  const group = new T.Group();
  scene.add(group);

  const occludeMeshes = [];
  const virtualLights = [];
  const pastelElements = [];
  // Small glowing paper lanterns share one mesh: they only ever switch on/off together
  const staticLanterns = [];

  const stoneMat = materials.stoneMat;
  const stoneDarkMat = materials.stoneDarkMat;
  const roofMat = materials.palaceRoofMat || materials.roofTileMat || new T.MeshStandardMaterial({ color: '#39414a', roughness: 0.78 });
  const woodDarkMat = materials.woodDarkMat;
  const brassMat = materials.brassMat;
  const vermilionMat = materials.dancheongVermilionMat || new T.MeshStandardMaterial({ color: '#a83c34', roughness: 0.62 });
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
  // 1. JOSEON STONE ARCH WATER-GATE BRIDGE (boat-navigable underneath!)
  //    Spans x = 73.0 +/- 7.6 at z = -29.5 with a 5.4m tall clear central arch!
  // --------------------------------------------------------------------------
  const wb = SWAN_LAKE.waterBridge;
  const bridgeGroup = new T.Group();
  bridgeGroup.position.set(wb.cx, WATER_LEVEL, wb.cz);
  group.add(bridgeGroup);

  // Two broad carved stone pier bases in the water (wide enough so arch springs 100% flush inside cap!)
  for (const side of [-1, 1]) {
    const px = side * wb.spanHalfX;
    const pier = new T.Mesh(new T.CylinderGeometry(1.72, 1.96, 3.2, 12), stoneDarkMat);
    pier.position.set(px, 0.85, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridgeGroup.add(pier);

    // Broad flat granite cap slab seating both the arch springing and lantern plinth cleanly
    const capPlinth = new T.Mesh(new T.CylinderGeometry(1.88, 1.80, 0.34, 12), stoneMat);
    capPlinth.position.set(px, 2.48, 0);
    capPlinth.receiveShadow = true;
    bridgeGroup.add(capPlinth);

    // Tall vermilion lantern pillar centered squarely on an outer flat corbel pedestal
    const postX = px + side * 0.55;
    const post = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 2.35, 8), vermilionMat);
    post.position.set(postX, 3.78, 0);
    post.castShadow = true;
    bridgeGroup.add(post);

    const cap = new T.Mesh(new T.ConeGeometry(0.46, 0.38, 6), roofMat);
    cap.position.set(postX, 5.12, 0);
    bridgeGroup.add(cap);

    const glow = new T.Mesh(new T.CylinderGeometry(0.20, 0.18, 0.38, 8), warmLanternMat);
    glow.position.set(postX, 4.70, 0);
    bridgeGroup.add(glow);
    staticLanterns.push(glow);
    virtualLights.push({
      x: wb.cx + postX,
      y: WATER_LEVEL + 4.70,
      z: wb.cz,
      color: '#ffcf86',
      intensity: 2.2,
      distance: 15,
      decay: 1.6
    });
  }

  // Sculpted High Arch Stone Deck seating 100% FLUSH inside the pier caps (zero overhang!)
  const archSegs = 16;
  const spanW = (wb.spanHalfX - 0.35) * 2;
  for (let i = 0; i < archSegs; i++) {
    const u0 = i / archSegs;
    const u1 = (i + 1) / archSegs;
    const x0 = (u0 - 0.5) * spanW;
    const x1 = (u1 - 0.5) * spanW;
    const xm = (x0 + x1) * 0.5;
    const y0 = 2.42 + Math.sin(u0 * Math.PI) * 3.25;
    const y1 = 2.42 + Math.sin(u1 * Math.PI) * 3.25;
    const ym = (y0 + y1) * 0.5;
    const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.10;
    const ang = Math.atan2(y1 - y0, x1 - x0);

    const slab = new T.Mesh(new T.BoxGeometry(segLen, 0.48, 2.35), stoneMat);
    slab.position.set(xm, ym, 0);
    slab.rotation.z = ang;
    slab.castShadow = true;
    slab.receiveShadow = true;
    bridgeGroup.add(slab);

    // Side balustrades
    for (const s of [-1, 1]) {
      const rail = new T.Mesh(new T.BoxGeometry(segLen, 0.52, 0.16), stoneDarkMat);
      rail.position.set(xm, ym + 0.45, s * 1.08);
      rail.rotation.z = ang;
      bridgeGroup.add(rail);
    }

    // Hanging warm paper lanterns dangling beneath the central arch!
    if (i === 5 || i === 8 || i === 11) {
      const lMesh = new T.Mesh(new T.SphereGeometry(0.24, 10, 8), warmLanternMat);
      lMesh.scale.set(0.88, 1.2, 0.88);
      lMesh.position.set(xm, ym - 0.68, 0);
      bridgeGroup.add(lMesh);
      staticLanterns.push(lMesh);
    }
  }
  virtualLights.push({
    x: wb.cx,
    y: WATER_LEVEL + 4.8,
    z: wb.cz,
    color: '#ffd9a0',
    intensity: 3.4,
    distance: 18,
    decay: 1.5
  });

  // --------------------------------------------------------------------------
  // 2. STARLIGHT FLOATING WATER PAVILION (Octagonal Korean Pavilion on Starlight Isle)
  // --------------------------------------------------------------------------
  const starIsle = SWAN_LAKE.islands.find((i) => i.id === 'starlight-isle');
  const pavGroup = new T.Group();
  const pavBaseY = getGroundHeight(starIsle.x, starIsle.z);
  pavGroup.position.set(starIsle.x, pavBaseY, starIsle.z);
  group.add(pavGroup);

  // Octagonal carved granite terrace
  const plinth = new T.Mesh(new T.CylinderGeometry(4.65, 5.15, 0.95, 8), stoneMat);
  plinth.position.y = 0.32;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  pavGroup.add(plinth);

  const deck = new T.Mesh(new T.CylinderGeometry(4.35, 4.45, 0.24, 8), woodDarkMat);
  deck.position.y = 0.88;
  deck.receiveShadow = true;
  pavGroup.add(deck);

  // 8 Vermilion columns + delicate octagonal balustrade + glowing floor lanterns
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a) * 3.65;
    const cz = Math.sin(a) * 3.65;
    const col = new T.Mesh(new T.CylinderGeometry(0.16, 0.18, 3.6, 8), vermilionMat);
    col.position.set(cx, 2.75, cz);
    col.castShadow = true;
    pavGroup.add(col);

    if (i % 2 === 0) {
      const lan = new T.Mesh(new T.CylinderGeometry(0.18, 0.16, 0.42, 6), warmLanternMat);
      lan.position.set(Math.cos(a) * 3.15, 4.05, Math.sin(a) * 3.15);
      pavGroup.add(lan);
      staticLanterns.push(lan);
    }
  }

  // Sweeping Double-Tier Octagonal Korean Giwa Roof + Golden Lotus Finial
  const lowerRoof = new T.Mesh(new T.ConeGeometry(6.1, 1.95, 8), roofMat);
  lowerRoof.position.y = 5.35;
  lowerRoof.rotation.y = Math.PI / 8;
  lowerRoof.castShadow = true;
  pavGroup.add(lowerRoof);

  const upperRoof = new T.Mesh(new T.ConeGeometry(3.85, 2.15, 8), roofMat);
  upperRoof.position.y = 6.95;
  upperRoof.rotation.y = Math.PI / 8;
  upperRoof.castShadow = true;
  pavGroup.add(upperRoof);

  const finial = new T.Mesh(new T.OctahedronGeometry(0.38, 1), crescentGoldMat);
  finial.position.y = 8.22;
  pavGroup.add(finial);
  pastelElements.push(finial);

  // Central glowing starlight crystal hearth inside the pavilion
  const hearth = new T.Mesh(new T.OctahedronGeometry(0.55, 1), warmLanternMat);
  hearth.position.y = 1.85;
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
  // 3. EMERALD WATERFALL CLIFF COVE (Craggy Layered Basalt Gorge + Wide Visible GLSL Waterfall + Plunge Mist!)
  // --------------------------------------------------------------------------
  const wfIsle = SWAN_LAKE.islands.find((i) => i.id === 'waterfall-bluff');
  const wfGroup = new T.Group();
  wfGroup.position.set(wfIsle.x, WATER_LEVEL, wfIsle.z);
  // Rotate entire gorge cleanly to face southwest toward Starlight Pavilion & the main Swan Lake approach!
  wfGroup.rotation.y = -0.76;
  group.add(wfGroup);

  // Dramatic craggy dark-slate layered basalt cliff amphitheater rising 8.6m high with a recessed front waterfall chute!
  // (one vertex-coloured mesh: 13 crags in a single draw call)
  const cliffMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
  const cliffRockCol = new T.Color('#465456');
  const cliffDarkCol = new T.Color('#303b3e');
  const mossCapCol = new T.Color('#3f7242');
  const cliffBlocks = [
    // Tall main back cliff wall behind the waterfall
    [0.0, 4.4, -1.6, 5.4, 5.6, 4.2, cliffDarkCol],
    [0.0, 7.6, -2.4, 4.4, 2.8, 3.2, cliffRockCol],
    // Left flanking crag framing the waterfall gorge
    [-4.6, 3.6, 0.8, 3.4, 4.8, 3.8, cliffRockCol],
    [-5.4, 1.8, 3.4, 2.6, 2.6, 2.8, cliffDarkCol],
    [-3.6, 6.2, -0.6, 2.8, 2.6, 2.6, cliffRockCol],
    // Right flanking crag framing the waterfall gorge
    [4.6, 3.8, 0.6, 3.6, 5.0, 3.8, cliffRockCol],
    [5.4, 1.9, 3.2, 2.6, 2.8, 2.8, cliffDarkCol],
    [3.8, 6.4, -0.8, 2.8, 2.8, 2.6, cliffRockCol],
    // Recessed wet rock lip & plunge ledge steps
    [0.0, 6.4, 1.4, 3.0, 1.2, 1.8, cliffDarkCol],
    [0.0, 2.4, 2.4, 3.2, 1.4, 1.6, cliffDarkCol],
    // Lush mossy crown pads atop upper ridges
    [-3.6, 7.6, -0.6, 2.4, 0.85, 2.2, mossCapCol],
    [3.8, 7.8, -0.8, 2.5, 0.90, 2.2, mossCapCol],
    [0.0, 9.0, -2.4, 3.6, 0.95, 2.6, mossCapCol]
  ];
  const cliffPose = new T.Object3D();
  const cliffGeos = cliffBlocks.map(([cx, cy, cz, sx, sy, sz, col], idx) => {
    const g = new T.DodecahedronGeometry(1.0, 1);
    cliffPose.position.set(cx, cy, cz);
    cliffPose.scale.set(sx, sy, sz);
    cliffPose.rotation.set(idx * 0.25, idx * 0.72, idx * 0.18);
    cliffPose.updateMatrix();
    g.applyMatrix4(cliffPose.matrix);
    const cols = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < cols.length; i += 3) col.toArray(cols, i);
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    return g;
  });
  const cliffMesh = new T.Mesh(mergeGeometries(cliffGeos, false), cliffMat);
  cliffGeos.forEach((g) => g.dispose());
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  wfGroup.add(cliffMesh);
  occludeMeshes.push(cliffMesh);

  // Animated GLSL Cascading Waterfall Curtain
  const waterfallMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCataclysm: cataclysmUniforms.uCataclysm
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCataclysm;
      varying vec2 vUv;
      void main() {
        float flow1 = sin(vUv.y * 16.0 + uTime * 5.6 + sin(vUv.x * 8.0) * 1.1) * 0.5 + 0.5;
        float flow2 = cos(vUv.y * 26.0 + uTime * 8.2 - vUv.x * 13.0) * 0.5 + 0.5;
        float streaks = smoothstep(0.25, 0.90, flow1 * 0.62 + flow2 * 0.38);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float plungeFoam = smoothstep(0.24, 0.0, vUv.y);
        float crestFoam = smoothstep(0.86, 1.0, vUv.y);
        vec3 aqua = mix(vec3(0.24, 0.78, 0.86), vec3(0.92, 0.99, 1.0), clamp(streaks * 0.72 + plungeFoam * 0.90 + crestFoam * 0.65, 0.0, 1.0));
        vec3 lava = mix(vec3(0.75, 0.16, 0.04), vec3(1.0, 0.58, 0.16), streaks);
        vec3 col = mix(aqua, lava, uCataclysm);
        float alpha = edgeFade * (0.76 + streaks * 0.22 + plungeFoam * 0.20);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
      }
    `
  });

  // Main wide curved waterfall curtain plunging 7.4m straight down into the open lake water!
  const wfPlane = new T.PlaneGeometry(4.8, 7.6, 14, 18);
  const wfPos = wfPlane.attributes.position;
  for (let i = 0; i < wfPos.count; i++) {
    const py = wfPos.getY(i); // -3.8 .. +3.8
    const u = (py + 3.8) / 7.6; // 0 bottom .. 1 top
    // Smooth natural parabolic plunge outward from the upper gorge lip into the open water
    const archZ = (1 - u * u) * 2.4;
    wfPos.setZ(i, archZ);
  }
  wfPlane.computeVertexNormals();
  wfPlane.translate(0.0, 3.7, 2.35);

  // Secondary shimmering side cascade ribbon for lush multi-tier depth
  const wfSidePlane = new T.PlaneGeometry(2.0, 4.6, 8, 12);
  wfSidePlane.rotateY(0.22);
  wfSidePlane.translate(2.4, 2.25, 3.6);
  const waterfallMesh = new T.Mesh(mergeGeometries([wfPlane, wfSidePlane], false), waterfallMat);
  wfGroup.add(waterfallMesh);

  // Foaming Plunge Ring & Rising Mist Puffs right where the waterfall hits the lake!
  const foamRingMat = new T.MeshBasicMaterial({
    color: '#e8fbff',
    transparent: true,
    opacity: 0.65,
    depthWrite: false
  });
  const plungeRing = new T.Mesh(new T.RingGeometry(1.6, 4.2, 28), foamRingMat);
  plungeRing.rotation.x = -Math.PI / 2;
  plungeRing.position.set(0.2, 0.12, 5.2);
  wfGroup.add(plungeRing);
  pastelElements.push(plungeRing);

  const mistPuffs = [];
  const mistMat = new T.MeshBasicMaterial({
    color: '#effaff',
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  });
  const mistInst = new T.InstancedMesh(new T.SphereGeometry(1.05, 8, 6), mistMat, 10);
  mistInst.frustumCulled = false; // puffs drift every frame; the group is one cheap draw
  wfGroup.add(mistInst);
  pastelElements.push(mistInst);
  for (let i = 0; i < 10; i++) {
    const phase = (i / 10) * Math.PI * 2;
    const baseX = (rng() - 0.5) * 4.6;
    const baseZ = 5.0 + (rng() - 0.5) * 2.2;
    mistPuffs.push({ baseX, baseZ, phase, speed: 0.55 + rng() * 0.35 });
  }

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

  // Bake the 9 paper lanterns into one mesh
  group.updateMatrixWorld(true);
  const lanternGeos = staticLanterns.map((m) => {
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    m.parent.remove(m);
    m.geometry.dispose();
    return g;
  });
  const lanternMesh = new T.Mesh(mergeGeometries(lanternGeos, false), warmLanternMat);
  lanternGeos.forEach((g) => g.dispose());
  group.add(lanternMesh);
  pastelElements.push(lanternMesh);

  // Everything not listed here is plain stone/wood/roof and joins the global static batch in main.js
  const dynamicMeshes = [cliffMesh, waterfallMesh, lanternMesh, plungeRing, finial, hearth, crescentRing];

  function update(dt, t) {
    waterfallMat.uniforms.uTime.value = t;
    const hidePastel = cataclysmUniforms.uCataclysm.value > 0.22;
    for (let i = 0; i < pastelElements.length; i++) {
      pastelElements[i].visible = !hidePastel;
    }

    if (!hidePastel) {
      // Gentle crescent moon crest glow bob & hearth spin
      crescentRing.position.y = 5.15 + Math.sin(t * 1.4) * 0.14;
      hearth.rotation.y = t * 0.65;
      hearth.position.y = 1.85 + Math.sin(t * 1.8) * 0.08;

      // Waterfall plunge foam pulse & rising mist clouds
      const pSc = 1.0 + Math.sin(t * 3.6) * 0.08;
      plungeRing.scale.set(pSc, pSc, 1);
      for (let i = 0; i < mistPuffs.length; i++) {
        const mp = mistPuffs[i];
        const cycle = (t * mp.speed + mp.phase) % 2.4;
        const u = cycle / 2.4;
        dummy.position.set(mp.baseX + Math.sin(t + mp.phase) * 0.35, 0.35 + u * 2.2, mp.baseZ + u * 0.6);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.55 + Math.sin(u * Math.PI) * 0.95);
        dummy.updateMatrix();
        mistInst.setMatrixAt(i, dummy.matrix);
      }
      mistInst.instanceMatrix.needsUpdate = true;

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
