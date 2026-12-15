// ============================================================================
// WINTER FESTIVAL (December → Jan 6) — a co-op Christmas event layered onto the garden.
//  • A big tree stands in the east meadow (on the walk to Moonlight Swan Lake)
//  • 12 glowing ornaments are hidden around the garden; walk through one to pick it up,
//    carry them to the tree and press E to hang them — each one lights more of the garland
//  • With all 12 hung, place the star together (both press E within a few seconds; solo if alone)
//  • Gift exchange: wrap a present with a written message; only your friend can unwrap it
// Progress is shared (union-merged over net) and saved per festival year in localStorage.
// ============================================================================
import * as T from 'three';
import { XMAS_TREE, getWalkableHeight } from '../../layout.js';
import { batchStaticGroup } from '../art/materials.js';

const ORNAMENT_COUNT = 12;
const GARLAND_BULBS = 96;
const BAUBLE_COLORS = ['#d8343f', '#f2c14e', '#e9eef5', '#3f7fd9', '#b04fd1', '#2fa36b'];
const WRAP_COLORS = { red: '#c8323d', green: '#2f8a57', gold: '#d9a63a', blue: '#3b6fcf', pink: '#e27aa6' };
// Spread across the garden: paths, meadows, the pond banks, the balloon meadow and the lake shore
const ORNAMENT_ANCHORS = [
  [-12.0, 10.5], [-17.5, -2.5], [-15.5, -15.0], [-4.0, -19.5], [5.5, -20.5], [15.0, -9.5],
  [16.5, 2.0], [9.0, 13.5], [-22.5, 10.0], [17.5, -4.5], [24.5, 6.0], [-1.5, 21.5]
];

export function isFestivalActive(d = new Date()) {
  const q = new URLSearchParams(location.search).get('festival');
  if (q === '1') return true;
  if (q === '0') return false;
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}

function festivalYear(d = new Date()) {
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

export function createChristmas({ scene, camera, lib, fx, net, player, getPartner, getPartnerName, getMyName, findFree, progress, toast, banner, chime, spawnSkyLantern, onRefreshHud }) {
  const { materials, textures } = lib;
  const KEY = `hir_xmas_${festivalYear()}`;
  const st = { picked: [], hung: [], star: false, myGift: null, inbox: [], openedIds: [] };
  try {
    Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {
    // fresh festival
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      // storage unavailable
    }
  };

  const tx = XMAS_TREE.x;
  const tz = XMAS_TREE.z;
  const ty = getWalkableHeight(tx, tz);
  const colliders = [{ x: tx, z: tz, r: XMAS_TREE.trunkCollider }];

  // ---------------------------------------------------------------- tree (static)
  const stat = new T.Group();
  const needleMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.90 });
  const snowMat = new T.MeshStandardMaterial({ color: '#eef3f8', roughness: 1 });
  const tiers = [
    { y: 0.75, h: 1.75, r: 2.3 },
    { y: 1.85, h: 1.6, r: 1.9 },
    { y: 2.85, h: 1.45, r: 1.5 },
    { y: 3.8, h: 1.3, r: 1.1 },
    { y: 4.65, h: 1.2, r: 0.72 }
  ];
  const deep = new T.Color('#143b27');
  const tipC = new T.Color('#2d6b41');
  const snowC = new T.Color('#e9f0f5');
  const jitter = (a, b) => Math.sin(a * 12.9898 + b * 78.233) * 0.5 + 0.5;
  const tmpC = new T.Color();
  // Shaded inner pine core (slightly recessed so outer painted pine bough cards create lush natural silhouette)
  tiers.forEach((tier, ti) => {
    const segs = 18;
    const g = new T.ConeGeometry(tier.r * 0.84, tier.h, segs, 5, true);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const v = (y + tier.h / 2) / tier.h;
      const ang = Math.atan2(z, x);
      const clump = 0.9 + 0.18 * jitter(ang * 3 + ti, v * 7);
      const k = (1 - v) * (1 + 0.14 * Math.cos(ang * segs * 0.5)) * (v > 0.01 ? clump : 1);
      if (v < 0.99) {
        const rr = Math.hypot(x, z) || 1;
        pos.setX(i, (x / rr) * tier.r * 0.84 * k);
        pos.setZ(i, (z / rr) * tier.r * 0.84 * k);
      }
      tmpC.copy(deep).lerp(tipC, 0.22 + 0.50 * v * jitter(ang + ti, v));
      if (v < 0.03) tmpC.lerp(snowC, 0.35);
      cols[i * 3] = tmpC.r;
      cols[i * 3 + 1] = tmpC.g;
      cols[i * 3 + 2] = tmpC.b;
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, needleMat);
    m.position.set(tx, ty + tier.y + tier.h / 2, tz);
    m.rotation.y = ti * 0.37;
    m.castShadow = true;
    m.receiveShadow = true;
    stat.add(m);
  });

  // Layered painted pine bough alpha cards clothing all 5 tiers (replaces primitive stacked-cone look!)
  if (materials.evergreenMat) {
    const boughGeo = new T.PlaneGeometry(1.15, 1.05);
    const boughMatrices = [];
    const boughColors = [];
    const bDummy = new T.Object3D();
    tiers.forEach((tier, ti) => {
      const rings = 3;
      for (let rIdx = 0; rIdx < rings; rIdx++) {
        const frac = rIdx / rings;
        const rad = tier.r * (0.94 - frac * 0.44);
        const by = ty + tier.y + 0.25 + frac * (tier.h * 0.72);
        const count = Math.max(6, Math.round(rad * 6.5));
        for (let c = 0; c < count; c++) {
          const a = (c / count) * Math.PI * 2 + ti * 0.6 + rIdx * 0.4;
          bDummy.position.set(tx + Math.cos(a) * rad * 0.78, by, tz + Math.sin(a) * rad * 0.78);
          bDummy.rotation.set(0.32 + frac * 0.14, -a + Math.PI / 2, (c % 2 === 0 ? 1 : -1) * 0.14);
          const sc = (0.72 + (1 - frac) * 0.48) * (0.72 + (1 - ti / tiers.length) * 0.45);
          bDummy.scale.set(sc * 1.15, sc, sc);
          bDummy.updateMatrix();
          boughMatrices.push(bDummy.matrix.clone());
          const cCol = new T.Color('#1f5a38').lerp(new T.Color('#4a9454'), frac * 0.65 + (ti / tiers.length) * 0.35);
          if (frac < 0.25 && c % 2 === 0) cCol.lerp(snowC, 0.32);
          boughColors.push(cCol);
        }
      }
    });
    const boughInst = new T.InstancedMesh(boughGeo, materials.evergreenMat, boughMatrices.length);
    boughInst.castShadow = true;
    boughInst.receiveShadow = true;
    boughMatrices.forEach((m, i) => {
      boughInst.setMatrixAt(i, m);
      boughInst.setColorAt(i, boughColors[i]);
    });
    scene.add(boughInst);
  }
  const trunk = new T.Mesh(new T.CylinderGeometry(0.24, 0.34, 1.1, 10), materials.barkMat || materials.woodDarkMat);
  trunk.position.set(tx, ty + 0.5, tz);
  stat.add(trunk);
  // snowy plaza + soft snow mounds
  const plaza = new T.Mesh(new T.CircleGeometry(XMAS_TREE.plazaRadius - 0.15, 40), snowMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(tx, ty + 0.025, tz);
  plaza.receiveShadow = true;
  stat.add(plaza);
  const moundGeo = new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const r = XMAS_TREE.plazaRadius - 0.35;
    const m = new T.Mesh(moundGeo, snowMat);
    m.position.set(tx + Math.cos(a) * r, ty, tz + Math.sin(a) * r);
    m.scale.set(0.42 + (i % 3) * 0.1, 0.16 + (i % 2) * 0.06, 0.34);
    m.rotation.y = -a;
    stat.add(m);
  }
  // decorative presents (always under the tree)
  const ribbonMat = new T.MeshStandardMaterial({ color: '#f4d27a', roughness: 0.4, metalness: 0.3 });
  const wrapMats = Object.fromEntries(Object.entries(WRAP_COLORS).map(([k, c]) => [k, new T.MeshStandardMaterial({ color: c, roughness: 0.55 })]));
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  function buildPresent(parent, w, h, d, wrap) {
    const box = new T.Mesh(boxGeo, wrapMats[wrap] || wrapMats.red);
    box.scale.set(w, h, d);
    box.position.y = h / 2;
    box.castShadow = true;
    parent.add(box);
    const r1 = new T.Mesh(boxGeo, ribbonMat);
    r1.scale.set(w + 0.01, h + 0.01, 0.06);
    r1.position.y = h / 2;
    parent.add(r1);
    const r2 = new T.Mesh(boxGeo, ribbonMat);
    r2.scale.set(0.06, h + 0.01, d + 0.01);
    r2.position.y = h / 2;
    parent.add(r2);
    return box;
  }
  [
    [-0.4, 2.05, 0.42, 0.34, 0.42, 'red', 0.3],
    [0.35, 2.15, 0.34, 0.28, 0.34, 'gold', -0.4],
    [1.9, 1.15, 0.36, 0.42, 0.3, 'blue', 0.9],
    [-1.85, -1.2, 0.4, 0.3, 0.4, 'green', 0.2]
  ].forEach(([ox, oz, w, h, d, wrap, rot]) => {
    const g = new T.Group();
    g.position.set(tx + ox, ty + 0.02, tz + oz);
    g.rotation.y = rot;
    buildPresent(g, w, h, d, wrap);
    stat.add(g);
  });
  batchStaticGroup(stat);
  scene.add(stat);

  // ---------------------------------------------------------------- dynamic decorations
  const envelope = (y) => {
    // outermost needle radius of any tier at height y (above plaza)
    let r = 0.2;
    for (const t of tiers) {
      if (y < t.y - 0.05 || y > t.y + t.h) continue;
      r = Math.max(r, t.r * (1 - Math.max(0, y - t.y) / t.h));
    }
    return r;
  };
  // garland bulbs spiral
  const bulbMat = new T.MeshBasicMaterial({ toneMapped: false });
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.055, 6, 5), bulbMat, GARLAND_BULBS);
  bulbs.frustumCulled = false;
  const bulbBase = [];
  const mtx = new T.Matrix4();
  for (let i = 0; i < GARLAND_BULBS; i++) {
    const u = i / (GARLAND_BULBS - 1);
    const y = 0.95 + u * 4.6;
    const a = u * Math.PI * 2 * 5.2;
    const r = envelope(y) * 1.0 + 0.04;
    mtx.makeTranslation(tx + Math.cos(a) * r, ty + y, tz + Math.sin(a) * r);
    bulbs.setMatrixAt(i, mtx);
    bulbBase.push(new T.Color(['#ff5a5a', '#ffd36b', '#7fd4ff', '#9cff9c', '#ff9de0'][i % 5]));
    bulbs.setColorAt(i, new T.Color(0.05, 0.12, 0.07));
  }
  scene.add(bulbs);

  // hung ornaments (12 slots)
  const baubleMat = new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.45, emissive: '#000000' });
  const hungMesh = new T.InstancedMesh(new T.SphereGeometry(0.15, 12, 8), baubleMat, ORNAMENT_COUNT);
  hungMesh.frustumCulled = false;
  const slots = [];
  for (let i = 0; i < ORNAMENT_COUNT; i++) {
    const y = 1.2 + ((i * 7) % ORNAMENT_COUNT) / ORNAMENT_COUNT * 3.7;
    const a = i * 2.39996 + 0.5;
    const r = envelope(y) * 0.96 + 0.1;
    slots.push(new T.Vector3(tx + Math.cos(a) * r, ty + y - 0.12, tz + Math.sin(a) * r));
    hungMesh.setColorAt(i, new T.Color(BAUBLE_COLORS[i % BAUBLE_COLORS.length]));
  }
  scene.add(hungMesh);
  const zeroM = new T.Matrix4().makeScale(0, 0, 0);
  function refreshHung() {
    for (let i = 0; i < ORNAMENT_COUNT; i++) {
      if (st.hung.includes(i)) mtx.makeTranslation(slots[i].x, slots[i].y, slots[i].z);
      else mtx.copy(zeroM);
      hungMesh.setMatrixAt(i, mtx);
    }
    hungMesh.instanceMatrix.needsUpdate = true;
  }
  refreshHung();

  // star topper
  const starShape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.42 : 0.18;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new T.ExtrudeGeometry(starShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 1 });
  starGeo.center();
  const starMat = new T.MeshStandardMaterial({ color: '#f7d36a', emissive: '#ffcf5a', emissiveIntensity: 0.15, roughness: 0.3, metalness: 0.6 });
  const star = new T.Mesh(starGeo, starMat);
  star.position.set(tx, ty + 6.15, tz);
  scene.add(star);
  const starHaloMat = new T.SpriteMaterial({ map: textures.glowTex, color: '#ffe08a', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const starHalo = new T.Sprite(starHaloMat);
  starHalo.scale.setScalar(2.4);
  starHalo.position.copy(star.position);
  scene.add(starHalo);
  [bulbs, hungMesh, star, starHalo].forEach((o) => o.layers.set(1));

  const light = { x: tx, y: ty + 3.2, z: tz, color: '#ffd9a0', intensity: 0, distance: 11, decay: 1.6 };

  // ---------------------------------------------------------------- field ornaments
  const fieldGroup = new T.Group();
  scene.add(fieldGroup);
  const fieldMats = BAUBLE_COLORS.map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.5, emissive: c, emissiveIntensity: 0.35 }));
  const capMat = new T.MeshStandardMaterial({ color: '#d8c27a', roughness: 0.3, metalness: 0.8 });
  const fBallGeo = new T.SphereGeometry(0.17, 14, 10);
  const fCapGeo = new T.CylinderGeometry(0.045, 0.05, 0.07, 8);
  const field = ORNAMENT_ANCHORS.map(([ax, az], i) => {
    const spot = findFree(ax, az, 0.6);
    const g = new T.Group();
    const y = getWalkableHeight(spot.x, spot.z) + 0.95;
    g.position.set(spot.x, y, spot.z);
    const ball = new T.Mesh(fBallGeo, fieldMats[i % fieldMats.length]);
    g.add(ball);
    const cap = new T.Mesh(fCapGeo, capMat);
    cap.position.y = 0.18;
    g.add(cap);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: textures.glowTex, color: BAUBLE_COLORS[i % BAUBLE_COLORS.length], transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
    halo.scale.setScalar(1.1);
    g.add(halo);
    g.traverse((o) => o.layers.set(1));
    g.visible = !st.picked.includes(i);
    fieldGroup.add(g);
    return { id: i, x: spot.x, z: spot.z, y, group: g };
  });

  // ---------------------------------------------------------------- gifts under the tree (dynamic)
  const giftSlots = { mine: new T.Vector3(tx - 1.05, ty + 0.02, tz + 2.2), theirs: new T.Vector3(tx + 1.15, ty + 0.02, tz + 2.05) };
  const giftObjs = { mine: null, theirs: null };
  function setGiftObj(which, gift) {
    if (giftObjs[which]) {
      scene.remove(giftObjs[which]);
      giftObjs[which] = null;
    }
    if (!gift) return;
    const g = new T.Group();
    g.position.copy(giftSlots[which]);
    g.rotation.y = which === 'mine' ? 0.35 : -0.3;
    buildPresent(g, 0.5, 0.4, 0.5, gift.wrap);
    const bowGeo = new T.TorusGeometry(0.08, 0.025, 6, 12);
    for (const s of [-1, 1]) {
      const bow = new T.Mesh(bowGeo, ribbonMat);
      bow.position.set(s * 0.07, 0.45, 0);
      bow.rotation.y = s * 0.6;
      g.add(bow);
    }
    const tag = new T.Sprite(new T.SpriteMaterial({ map: textures.glowTex, color: which === 'theirs' ? '#ffd27a' : '#bfe6ff', transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending }));
    tag.scale.setScalar(1.3);
    tag.position.y = 0.3;
    g.add(tag);
    g.userData.tag = tag;
    scene.add(g);
    giftObjs[which] = g;
  }
  const unopened = () => st.inbox.find((g) => !st.openedIds.includes(g.id)) || null;
  setGiftObj('mine', st.myGift && !st.myGift.opened ? st.myGift : null);
  setGiftObj('theirs', unopened());

  // ---------------------------------------------------------------- DOM: gift writer + gift card
  const style = document.createElement('style');
  style.textContent = `
  .xmas-modal{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(8,12,20,.45);backdrop-filter:blur(3px)}
  .xmas-modal[hidden]{display:none}
  .xmas-card{width:min(420px,calc(100vw - 32px));padding:20px 20px 16px;border-radius:16px;border:1px solid rgba(242,229,201,.3);background:rgba(22,26,36,.94);color:#f4ead6;box-shadow:0 22px 54px rgba(8,12,20,.55);font-family:inherit}
  .xmas-card h3{margin:0 0 4px;font-size:18px;letter-spacing:.02em}
  .xmas-card p{margin:0 0 12px;font-size:13px;opacity:.78;line-height:1.45}
  .xmas-card textarea{width:100%;box-sizing:border-box;min-height:110px;resize:vertical;border-radius:10px;border:1px solid rgba(242,229,201,.25);background:rgba(255,255,255,.06);color:#fff;padding:10px;font:inherit;font-size:14px;line-height:1.45}
  .xmas-wraps{display:flex;gap:8px;margin:12px 0 14px;align-items:center;font-size:12px;opacity:.9}
  .xmas-wraps button{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
  .xmas-wraps button.on{border-color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.25)}
  .xmas-row{display:flex;gap:8px;justify-content:flex-end}
  .xmas-msg{white-space:pre-wrap;font-size:15px;line-height:1.55;margin:10px 0 16px;padding:14px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(242,229,201,.18)}
  `;
  document.head.appendChild(style);
  const writer = document.createElement('div');
  writer.className = 'xmas-modal';
  writer.hidden = true;
  writer.innerHTML = `<div class="xmas-card" role="dialog" aria-label="Wrap a gift">
    <h3>🎁 Wrap a gift</h3>
    <p id="xmasWriterSub">Write a little message. It will wait under the tree until your friend unwraps it.</p>
    <textarea id="xmasText" maxlength="400" placeholder="Merry Christmas! …"></textarea>
    <div class="xmas-wraps">Wrapping: ${Object.entries(WRAP_COLORS).map(([k, c]) => `<button type="button" data-wrap="${k}" style="background:${c}" aria-label="${k} wrapping"></button>`).join('')}</div>
    <div class="xmas-row"><button class="adv-btn ghost" id="xmasCancel" type="button">Cancel</button><button class="adv-btn" id="xmasWrap" type="button">Wrap &amp; place under the tree</button></div>
  </div>`;
  document.body.appendChild(writer);
  const card = document.createElement('div');
  card.className = 'xmas-modal';
  card.hidden = true;
  card.innerHTML = `<div class="xmas-card" role="dialog" aria-label="Gift"><h3 id="xmasCardTitle"></h3><div class="xmas-msg" id="xmasCardMsg"></div><div class="xmas-row"><button class="adv-btn" id="xmasCardClose" type="button">Close</button></div></div>`;
  document.body.appendChild(card);
  let wrapChoice = 'red';
  const wrapBtns = writer.querySelectorAll('[data-wrap]');
  const markWrap = () => wrapBtns.forEach((b) => b.classList.toggle('on', b.dataset.wrap === wrapChoice));
  wrapBtns.forEach((b) => (b.onclick = () => ((wrapChoice = b.dataset.wrap), markWrap())));
  markWrap();
  writer.querySelector('#xmasCancel').onclick = () => (writer.hidden = true);
  card.querySelector('#xmasCardClose').onclick = () => (card.hidden = true);
  addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    writer.hidden = true;
    card.hidden = true;
  });
  writer.querySelector('#xmasWrap').onclick = () => {
    const text = writer.querySelector('#xmasText').value.trim().slice(0, 400);
    if (!text) {
      writer.querySelector('#xmasText').focus();
      return;
    }
    st.myGift = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, text, wrap: wrapChoice, from: getMyName(), ts: Date.now() };
    save();
    setGiftObj('mine', st.myGift);
    writer.hidden = true;
    net?.sendEvent?.('xmasGift', st.myGift);
    fx.ring(giftSlots.mine.x, giftSlots.mine.y + 0.3, giftSlots.mine.z, 0.9, { colors: ['#ffd27a', '#ffffff'], count: 40 });
    chime?.([659.25, 783.99, 1046.5]);
    toast?.(getPartner() ? `🎁 Your gift is under the tree — ${getPartnerName()} can unwrap it now` : '🎁 Gift wrapped! It will be delivered when your friend joins your room', 4200);
    onRefreshHud?.();
  };
  function openWriter() {
    if (!writer.hidden) return; // already writing: never reset the text
    document.exitPointerLock?.();
    writer.querySelector('#xmasWriterSub').textContent = getPartner()
      ? `Write a little message for ${getPartnerName()}. Only they can unwrap it.`
      : 'Write a little message. It will wait under the tree and is delivered when your friend joins your room.';
    writer.querySelector('#xmasText').value = st.myGift && !st.myGift.opened ? st.myGift.text : '';
    wrapChoice = st.myGift?.wrap || wrapChoice;
    markWrap();
    writer.hidden = false;
    setTimeout(() => writer.querySelector('#xmasText').focus(), 30);
  }
  function openGift() {
    const gift = unopened();
    if (!gift) return false;
    st.openedIds.push(gift.id);
    save();
    const g = giftObjs.theirs;
    if (g) fx.burst(g.position.x, g.position.y + 0.4, g.position.z, { count: 90, colors: ['#ffd27a', '#ff6b6b', '#7fd4ff', '#ffffff', '#9cff9c'], speed: 3, up: 3.5, life: 1.4, size: 0.2 });
    setGiftObj('theirs', unopened());
    chime?.([523.25, 659.25, 783.99, 1046.5, 1318.5]);
    document.exitPointerLock?.();
    card.querySelector('#xmasCardTitle').textContent = `🎁 A gift from ${gift.from || getPartnerName()}`;
    card.querySelector('#xmasCardMsg').textContent = gift.text;
    card.hidden = false;
    net?.sendEvent?.('xmasGiftOpened', { id: gift.id });
    progress.addXp(20, 'Christmas gift');
    onRefreshHud?.();
    return true;
  }

  // ---------------------------------------------------------------- shared progress
  function shareState() {
    net?.sendShared?.('xmas', { picked: st.picked, hung: st.hung, star: st.star, ts: Date.now() });
  }
  function applyShared(v) {
    if (!v) return;
    const remotePicked = Array.isArray(v.picked) ? v.picked : [];
    const remoteHung = Array.isArray(v.hung) ? v.hung : [];
    for (const id of remotePicked) if (!st.picked.includes(id)) st.picked.push(id);
    for (const id of remoteHung) {
      if (!st.hung.includes(id)) st.hung.push(id);
      if (!st.picked.includes(id)) st.picked.push(id);
    }
    const starNew = !!v.star && !st.star;
    if (v.star) st.star = true;
    field.forEach((f) => (f.group.visible = !st.picked.includes(f.id)));
    refreshHung();
    save();
    if (starNew) celebrate(false);
    // if we know more than the remote copy, publish the union back
    if (st.picked.length > new Set(remotePicked).size || st.hung.length > new Set(remoteHung).size || (st.star && !v.star)) shareState();
    onRefreshHud?.();
  }
  // which picked-but-unhung ornaments are in *my* pockets
  const myPicks = new Set(st.picked.filter((id) => !st.hung.includes(id)));

  function pickup(f) {
    if (st.picked.includes(f.id)) return;
    st.picked.push(f.id);
    myPicks.add(f.id);
    f.group.visible = false;
    save();
    fx.ring(f.x, f.y - 0.6, f.z, 1.0, { colors: [BAUBLE_COLORS[f.id % BAUBLE_COLORS.length], '#ffffff'], count: 46 });
    chime?.([1046.5, 1318.5]);
    progress.addXp(6, 'Ornament');
    const left = ORNAMENT_COUNT - st.picked.length;
    toast?.(`🎄 Ornament found! Carrying ${myPicks.size} · ${left ? `${left} still hidden in the garden` : 'all found — hang them on the tree!'}`, 3000);
    shareState();
    onRefreshHud?.();
  }

  function hangCarried() {
    const toHang = [...myPicks].filter((id) => !st.hung.includes(id));
    if (!toHang.length) return false;
    toHang.forEach((id) => {
      st.hung.push(id);
      myPicks.delete(id);
      fx.burst(slots[id].x, slots[id].y, slots[id].z, { count: 18, colors: [BAUBLE_COLORS[id % BAUBLE_COLORS.length], '#fff6c8'], speed: 1.2, up: 1, life: 0.8, size: 0.14 });
    });
    refreshHung();
    save();
    chime?.([783.99, 987.77, 1174.66]);
    progress.addXp(8 * toHang.length, 'Decorating the tree');
    toast?.(st.hung.length >= ORNAMENT_COUNT ? '⭐ Every ornament is hung — now place the star together!' : `🎄 Hung ${toHang.length} · ${st.hung.length}/${ORNAMENT_COUNT} on the tree`, 3400);
    shareState();
    onRefreshHud?.();
    return true;
  }

  // ---------------------------------------------------------------- star & celebration
  let myStarAt = -99;
  let partnerStarAt = -99;
  const now = () => performance.now() / 1000;
  function tryStar() {
    if (st.star || st.hung.length < ORNAMENT_COUNT) return false;
    myStarAt = now();
    if (getPartner()) {
      net?.sendEvent?.('xmasStar', {});
      if (myStarAt - partnerStarAt < 8) placeStar(true);
      else toast?.(`⭐ You lifted the star — ${getPartnerName()} needs to press E at the tree too!`, 4200);
    } else {
      placeStar(true);
    }
    return true;
  }
  function placeStar(announce) {
    if (st.star) return;
    st.star = true;
    save();
    if (announce) shareState();
    celebrate(true);
  }
  function jingle() {
    // public-domain "Jingle Bells" opening, played on the garden chime
    const E = 659.25;
    const G = 783.99;
    const C = 523.25;
    const D = 587.33;
    const notes = [E, E, E, 0, E, E, E, 0, E, G, C, D, E];
    const beat = [1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 1.5, 0.5, 3];
    let tAcc = 0;
    notes.forEach((n, i) => {
      if (n) setTimeout(() => chime?.([n]), tAcc * 230);
      tAcc += beat[i] || 1;
    });
  }
  let celebrateT = 0;
  function celebrate(local) {
    celebrateT = 6;
    banner?.('✦ MERRY CHRISTMAS ✦', 'The festival star shines over the garden');
    jingle();
    if (local) progress.addXp(60, 'Festival Star');
    fx.ring(tx, ty + 0.3, tz, 3.2, { colors: ['#ffd27a', '#ff6b6b', '#9cff9c', '#7fd4ff'], count: 150, size: 0.3, up: 3 });
    fx.burst(star.position.x, star.position.y, star.position.z, { count: 120, colors: ['#ffe08a', '#ffffff', '#ffd27a'], speed: 4, up: 3, life: 1.6, size: 0.26 });
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        const a = (i / 8) * Math.PI * 2;
        spawnSkyLantern?.(tx + Math.cos(a) * 3.4, ty + 1, tz + Math.sin(a) * 3.4);
      }, 400 + i * 240);
    }
    onRefreshHud?.();
  }

  // ---------------------------------------------------------------- interaction
  const distTree = (x, z) => Math.hypot(x - tx, z - tz);
  function nearGift(which, x, z) {
    const g = giftObjs[which];
    return g && Math.hypot(x - g.position.x, z - g.position.z) < 1.35;
  }
  function prompt(px, pz) {
    if (distTree(px, pz) > 3.9) return null;
    if (nearGift('theirs', px, pz)) return `🎁 Unwrap the gift from ${unopened()?.from || getPartnerName()}`;
    if (myPicks.size) return `🎄 Hang ${myPicks.size} ornament${myPicks.size > 1 ? 's' : ''} on the tree`;
    if (!st.star && st.hung.length >= ORNAMENT_COUNT) return getPartner() ? '⭐ Lift the star (both press E together)' : '⭐ Place the star on top';
    if (nearGift('mine', px, pz)) return '🎁 Rewrap your gift';
    if (!st.myGift || st.myGift.opened) return st.myGift?.opened ? '🎁 Wrap another gift' : '🎁 Wrap a gift for your friend';
    return st.star ? '🎄 Merry Christmas! (gift waiting under the tree)' : `🎄 ${st.hung.length}/${ORNAMENT_COUNT} ornaments — find the rest in the garden`;
  }
  function interact(px, pz) {
    if (distTree(px, pz) > 3.9) return false;
    if (nearGift('theirs', px, pz)) return openGift();
    if (hangCarried()) return true;
    if (tryStar()) return true;
    if (nearGift('mine', px, pz) || !st.myGift || st.myGift.opened) {
      openWriter();
      return true;
    }
    toast?.(st.star ? '🎄 Merry Christmas! ✦' : `🎄 ${ORNAMENT_COUNT - st.picked.length} ornaments are still hidden around the garden`, 2600);
    return true;
  }

  function handleNetEvent(type, p) {
    switch (type) {
      case 'xmasGift':
        if (!p?.id || typeof p.text !== 'string') return true;
        if (!st.inbox.some((g) => g.id === p.id)) {
          // a rewrap replaces their previous unopened gift
          st.inbox = st.inbox.filter((g) => st.openedIds.includes(g.id));
          st.inbox.push({ id: p.id, text: String(p.text).slice(0, 400), wrap: WRAP_COLORS[p.wrap] ? p.wrap : 'red', from: String(p.from || '').slice(0, 20), ts: p.ts || Date.now() });
          save();
          setGiftObj('theirs', unopened());
          toast?.(`🎁 ${getPartnerName()} left a gift for you under the Christmas tree!`, 4600);
          chime?.([783.99, 1046.5]);
          onRefreshHud?.();
        }
        return true;
      case 'xmasGiftOpened':
        if (st.myGift && p?.id === st.myGift.id) {
          toast?.(`🎁 ${getPartnerName()} unwrapped your gift!`, 4200);
          chime?.([659.25, 880, 1046.5]);
          st.myGift = { ...st.myGift, opened: true };
          save();
          setGiftObj('mine', null);
          onRefreshHud?.();
        }
        return true;
      case 'xmasStar':
        partnerStarAt = now();
        if (partnerStarAt - myStarAt < 8) placeStar(false);
        else if (!st.star && st.hung.length >= ORNAMENT_COUNT) toast?.(`⭐ ${getPartnerName()} is lifting the star — press E at the tree!`, 4200);
        return true;
      default:
        return false;
    }
  }

  /** call when a partner joins: sync progress + deliver any waiting gift */
  function onPeerJoin() {
    shareState();
    if (st.myGift && !st.myGift.opened) net?.sendEvent?.('xmasGift', st.myGift);
  }

  // ---------------------------------------------------------------- per-frame
  const bulbC = new T.Color();
  let bulbTimer = 0;
  function update(dt, t) {
    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z;
    // field ornaments bob & get picked up by walking through them
    for (let i = 0; i < field.length; i++) {
      const f = field[i];
      if (!f.group.visible) continue;
      f.group.position.y = f.y + Math.sin(t * 1.8 + i) * 0.12;
      f.group.rotation.y = t * 0.9 + i;
      if (Math.abs(px - f.x) < 1.2 && Math.abs(pz - f.z) < 1.2 && Math.hypot(px - f.x, pz - f.z) < 1.15 && Math.abs(py + 0.9 - f.y) < 2.2) pickup(f);
    }
    // garland lights: fraction lit = hung / 12, full twinkle chase after the star
    bulbTimer -= dt;
    const lit = st.star ? 1 : st.hung.length / ORNAMENT_COUNT;
    if (bulbTimer <= 0 && distTree(px, pz) < 70) {
      bulbTimer = 0.06;
      const n = Math.round(lit * GARLAND_BULBS);
      for (let i = 0; i < GARLAND_BULBS; i++) {
        if (i < n) {
          const tw = st.star ? 0.65 + 0.55 * Math.max(0, Math.sin(t * 3 - i * 0.45)) : 0.8 + 0.25 * Math.sin(t * 2.2 + i * 1.7);
          bulbC.copy(bulbBase[i]).multiplyScalar(tw * 1.6);
        } else bulbC.setRGB(0.05, 0.12, 0.07); // unlit: blends into the needles
        bulbs.setColorAt(i, bulbC);
      }
      bulbs.instanceColor.needsUpdate = true;
    }
    star.rotation.y = t * 0.6;
    const starGlow = st.star ? 1 : 0;
    starMat.emissiveIntensity = st.star ? 2.2 + Math.sin(t * 3) * 0.4 : 0.15;
    starHaloMat.opacity = st.star ? 0.75 + Math.sin(t * 2.4) * 0.15 : 0;
    light.intensity = 0.4 + lit * 1.4 + starGlow * 0.8;
    if (celebrateT > 0) {
      celebrateT -= dt;
      if (Math.random() < dt * 6) fx.burst(tx + (Math.random() - 0.5) * 3, ty + 3 + Math.random() * 3, tz + (Math.random() - 0.5) * 3, { count: 24, colors: ['#ffd27a', '#ff6b6b', '#9cff9c', '#7fd4ff', '#ffffff'], speed: 2.4, up: 1.5, life: 1.1, size: 0.18 });
    }
    // gift tags pulse
    for (const k of ['mine', 'theirs']) {
      const g = giftObjs[k];
      if (g?.userData.tag) g.userData.tag.material.opacity = 0.35 + 0.25 * Math.sin(t * 3 + (k === 'mine' ? 0 : 1.5));
    }
  }

  return {
    colliders,
    light,
    tree: { x: tx, z: tz },
    prompt,
    interact,
    handleNetEvent,
    applyShared,
    onPeerJoin,
    update,
    openWriter,
    get modalOpen() {
      return !writer.hidden || !card.hidden;
    },
    status() {
      return {
        found: st.picked.length,
        hung: st.hung.length,
        total: ORNAMENT_COUNT,
        carrying: myPicks.size,
        star: st.star,
        myGift: st.myGift ? (st.myGift.opened ? 'opened' : 'waiting') : null,
        giftForMe: !!unopened()
      };
    },
    get state() {
      return st;
    },
    fieldOrnaments: field
  };
}
