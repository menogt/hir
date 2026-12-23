// ============================================================================
// FLOWER CROWNS — wildflower patches grow around the garden. Walk through one to pick it;
// five flowers weave a crown. You can't wear your own: stand beside your friend and press E
// to place it on their head. Crowns keep the colours of the flowers that were picked.
// ============================================================================
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cataclysmUniforms } from '../art/materials.js';

const NEEDED = 5;
const RESPAWN = 75;
const COLORS = ['#ff8fb8', '#ffd45e', '#ffffff', '#b58cff', '#ff7a6b', '#8fd3ff'];
const PATCH_ANCHORS = [
  [-10.5, 15.0], [-14.5, 3.5], [-19.5, -12.5], [-7.5, -21.5], [3.5, -23.0], [13.5, -15.5],
  [18.5, -7.5], [11.5, 7.0], [5.5, 18.5], [-2.5, 17.5], [22.5, 14.5], [-23.0, 4.5]
];

export function createFlowerCrowns({ scene, fx, net, player, getPartner, getPartnerName, getAvatarApi, findFree, getWalkable, progress, toast, chime }) {
  const stemMat = new T.MeshStandardMaterial({ color: '#4f9a54', roughness: 0.9 });
  const petalMats = COLORS.map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: 0.12 }));
  const centreMat = new T.MeshStandardMaterial({ color: '#ffcf4a', roughness: 0.6 });
  const stemGeo = new T.CylinderGeometry(0.012, 0.016, 0.34, 5);
  stemGeo.translate(0, 0.17, 0);
  const petalGeo = new T.SphereGeometry(0.05, 7, 5);
  petalGeo.scale(1, 0.45, 0.7);
  const centreGeo = new T.SphereGeometry(0.032, 7, 5);

  function buildBlossom(colorIdx, scale = 1) {
    const g = new T.Group();
    for (let i = 0; i < 5; i++) {
      const p = new T.Mesh(petalGeo, petalMats[colorIdx]);
      const a = (i / 5) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05);
      p.rotation.y = -a;
      g.add(p);
    }
    g.add(new T.Mesh(centreGeo, centreMat));
    g.scale.setScalar(scale);
    return g;
  }

  // ---------------------------------------------------------------- patches
  // Every patch is the same four flowers turned to a new angle, so all 12 draw as 3 instanced
  // meshes (stems, petals, centres). `group` is an empty holder: position, sway and visibility.
  const patchRoot = new T.Group();
  scene.add(patchRoot);
  const patchGeos = { stem: [], petal: [], centre: [] };
  {
    const proto = new T.Group();
    for (let k = 0; k < 4; k++) {
      const a = k * 1.9;
      const r = k === 0 ? 0 : 0.2 + (k % 2) * 0.08;
      const stem = new T.Mesh(stemGeo, stemMat);
      stem.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      stem.rotation.z = Math.cos(a) * 0.12;
      stem.scale.y = 0.85 + (k % 3) * 0.15;
      proto.add(stem);
      const b = buildBlossom(0, 1.15);
      b.position.set(stem.position.x, 0.34 * stem.scale.y, stem.position.z);
      b.rotation.x = 0.25;
      proto.add(b);
    }
    proto.updateMatrixWorld(true);
    proto.traverse((o) => {
      if (!o.isMesh) return;
      const kind = o.material === stemMat ? 'stem' : o.material === centreMat ? 'centre' : 'petal';
      patchGeos[kind].push(o.geometry.clone().applyMatrix4(o.matrixWorld));
    });
  }
  const patchPetalMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.12 });
  patchPetalMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor;'
    );
  };
  const patchInsts = [['stem', stemMat], ['petal', patchPetalMat], ['centre', centreMat]].map(([kind, mat]) => {
    const inst = new T.InstancedMesh(mergeGeometries(patchGeos[kind], false), mat, PATCH_ANCHORS.length);
    patchGeos[kind].forEach((g) => g.dispose());
    inst.frustumCulled = false;
    inst.layers.set(1);
    patchRoot.add(inst);
    return inst;
  });
  const patchHidden = new T.Matrix4().makeScale(0, 0, 0);
  const patchTurn = new T.Matrix4();
  const patchMatrix = new T.Matrix4();
  function syncPatches() {
    for (let i = 0; i < patches.length; i++) {
      const g = patches[i].group;
      if (g.visible) {
        g.updateMatrix();
        patchMatrix.multiplyMatrices(g.matrix, patchTurn.makeRotationY(-i));
      }
      for (const inst of patchInsts) inst.setMatrixAt(i, g.visible ? patchMatrix : patchHidden);
    }
    for (const inst of patchInsts) inst.instanceMatrix.needsUpdate = true;
  }

  const patches = PATCH_ANCHORS.map(([ax, az], i) => {
    const spot = findFree(ax, az, 0.5);
    const colorIdx = i % COLORS.length;
    const g = new T.Group();
    g.position.set(spot.x, getWalkable(spot.x, spot.z), spot.z);
    patchInsts[1].setColorAt(i, new T.Color(COLORS[colorIdx]));
    return { id: i, x: spot.x, z: spot.z, colorIdx, group: g, timer: 0 };
  });

  // ---------------------------------------------------------------- crowns
  const ringGeo = new T.TorusGeometry(0.165, 0.022, 6, 18);
  ringGeo.rotateX(Math.PI / 2);
  function buildCrown() {
    const g = new T.Group();
    g.add(new T.Mesh(ringGeo, stemMat));
    const blossoms = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const holder = new T.Group();
      holder.position.set(Math.cos(a) * 0.165, 0.02, Math.sin(a) * 0.165);
      holder.rotation.y = -a;
      g.add(holder);
      blossoms.push(holder);
    }
    g.visible = false;
    g.traverse((o) => o.layers.set(1));
    scene.add(g);
    return { group: g, blossoms, on: false };
  }
  function dressCrown(crown, colorList) {
    crown.blossoms.forEach((h, i) => {
      h.clear();
      const b = buildBlossom(colorList[i % colorList.length] % COLORS.length, 0.95);
      b.rotation.z = -0.5;
      b.traverse((o) => o.layers.set(1));
      h.add(b);
    });
    crown.on = true;
  }
  const crownOnMe = buildCrown();
  const crownOnThem = buildCrown();

  const carried = []; // colour indices of picked flowers
  const headPos = new T.Vector3();
  const headQuat = new T.Quaternion();
  const up = new T.Vector3();

  function seat(crown, avatar) {
    crown.group.visible = crown.on && !!avatar?.getHeadWorld;
    if (!crown.group.visible) return;
    avatar.getHeadWorld(headPos, headQuat);
    up.set(0, 1, 0).applyQuaternion(headQuat);
    const { y, scale } = avatar.crownSeat || { y: 0.3, scale: 1 };
    crown.group.position.copy(headPos).addScaledVector(up, y);
    crown.group.scale.setScalar(scale);
    crown.group.quaternion.copy(headQuat);
  }

  const partnerNear = () => {
    const p = getPartner();
    return p && Math.hypot(p.position.x - player.position.x, p.position.z - player.position.z) < 2.3 && Math.abs(p.position.y - player.position.y) < 1.2;
  };

  function prompt() {
    if (cataclysmUniforms.uCataclysm.value > 0.15) return null;
    if (carried.length >= NEEDED && partnerNear()) return `🌸 Place your flower crown on ${getPartnerName()}`;
    return null;
  }
  function interact() {
    if (cataclysmUniforms.uCataclysm.value > 0.15) return false;
    if (carried.length < NEEDED || !partnerNear()) return false;
    const colors = carried.splice(0, NEEDED);
    dressCrown(crownOnThem, colors);
    net.sendEvent('crown', { c: colors });
    const p = getPartner();
    fx.burst(p.position.x, p.position.y + 1.7, p.position.z, { count: 36, colors: colors.map((c) => COLORS[c]), speed: 1.6, up: 1.8, life: 1.1, size: 0.16 });
    chime?.([659.25, 783.99, 987.77, 1318.5]);
    toast?.(`🌸 You crowned ${getPartnerName()} with flowers`, 3000);
    progress.addXp(15, 'Flower crown');
    return true;
  }
  function handleNetEvent(type, p) {
    if (type !== 'crown') return false;
    const colors = Array.isArray(p.c) ? p.c.slice(0, NEEDED).map((n) => Math.abs(n | 0) % COLORS.length) : [0];
    dressCrown(crownOnMe, colors);
    fx.burst(player.position.x, player.position.y + 1.7, player.position.z, { count: 36, colors: colors.map((c) => COLORS[c]), speed: 1.6, up: 1.8, life: 1.1, size: 0.16 });
    getAvatarApi()?.setExpression?.('happy', 4);
    chime?.([659.25, 783.99, 987.77, 1318.5]);
    toast?.(`🌸 ${getPartnerName()} placed a flower crown on your head!`, 4200);
    progress.addXp(15, 'Flower crown');
    return true;
  }

  function update(dt, t) {
    if (cataclysmUniforms.uCataclysm.value > 0.15) {
      patchRoot.visible = false;
      crownOnMe.group.visible = false;
      crownOnThem.group.visible = false;
      return;
    }
    patchRoot.visible = true;
    const px = player.position.x;
    const pz = player.position.z;
    const py = player.position.y;
    for (let i = 0; i < patches.length; i++) {
      const f = patches[i];
      if (f.timer > 0) {
        f.timer -= dt;
        if (f.timer <= 0) f.group.visible = true;
        continue;
      }
      f.group.visible = true;
      f.group.rotation.y = Math.sin(t * 0.9 + i) * 0.08;
      if (Math.abs(px - f.x) < 0.9 && Math.abs(pz - f.z) < 0.9 && Math.abs(py - f.group.position.y) < 1 && carried.length < NEEDED) {
        f.group.visible = false;
        f.timer = RESPAWN;
        carried.push(f.colorIdx);
        fx.burst(f.x, f.group.position.y + 0.4, f.z, { count: 14, colors: [COLORS[f.colorIdx], '#ffffff'], speed: 1, up: 1.2, life: 0.7, size: 0.12 });
        chime?.([880 + carried.length * 60]);
        toast?.(
          carried.length >= NEEDED
            ? '🌸 Five flowers — you wove a crown! Stand beside your friend and press E to crown them'
            : `🌼 Wildflower picked (${carried.length}/${NEEDED}) — five make a crown for your friend`,
          3200
        );
      }
    }
    syncPatches();
    seat(crownOnMe, getAvatarApi());
    const partner = getPartner();
    seat(crownOnThem, partner?.avatar?.player?.visible ? partner.avatar : null);
  }

  return {
    prompt,
    interact,
    handleNetEvent,
    update,
    patches,
    get carried() {
      return carried.length;
    },
    get crowned() {
      return { me: crownOnMe.on, them: crownOnThem.on };
    }
  };
}
