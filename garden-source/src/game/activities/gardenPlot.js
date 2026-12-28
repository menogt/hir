// ============================================================================
// YOUR OWN GARDEN PLOT — two raised beds by the garden entrance, one for each player.
// Pick a seed, plant it, water it, and it keeps growing while you are away (real time). Dry soil only
// pauses a plant, nothing ever dies. A friend may water your bed too: that day it grows faster.
// Your bed is saved in this browser; in a room both players see each other's bed.
// ============================================================================
import * as T from 'three';
import { STATION_LAYOUT } from '../../../layout.js';
import { createRng, worldIsRuined } from '../../art/materials.js';
import { TAU, ball, createKit, rod, turned } from '../../art/props/kit.js';
import { PLOT } from '../../art/props/activityPlaces.js';
import { createCosmos, createDaisy, createIris, createPeony } from '../../art/plants/index.js';
import { pack, unpack, createPanel, store } from './panel.js';

const HOUR = 3600e3;
const MOIST = 24; // hours one watering lasts
const SPROUT = 0.05; // three minutes
const LEAFY = 1.5;
const FRIEND_BOOST = 1.5;

/** hours: watered time until it can be picked. size: scale of the grown plant. */
export const SEEDS = [
  { id: 'daisy', name: 'Daisies', icon: '🌼', hours: 14, size: 0.95 },
  { id: 'cosmos', name: 'Cosmos', icon: '🌸', hours: 16, size: 0.62 },
  { id: 'iris', name: 'Irises', icon: '🪻', hours: 20, size: 0.6 },
  { id: 'peony', name: 'Peony', icon: '🌺', hours: 22, size: 0.72 },
  { id: 'strawberry', name: 'Strawberries', icon: '🍓', hours: 18, size: 1 },
  { id: 'pumpkin', name: 'Pumpkin', icon: '🎃', hours: 30, size: 1 }
];
const byId = Object.fromEntries(SEEDS.map((s) => [s.id, s]));

/** One plant in the bed: k seed, g hours grown when last counted, w time of the last watering, b helped by a friend. */
const clean = (p) =>
  p && Object.hasOwn(byId, p.k) ? { k: p.k, g: Math.max(0, Math.min(99, Number(p.g) || 0)), w: Math.max(0, Number(p.w) || 0), b: p.b ? 1 : 0 } : null;
const cleanBed = (list) => PLOT.slots.map((_, i) => clean(Array.isArray(list) ? list[i] : null));
const wetHours = (p, at) => (p.w ? Math.max(0, Math.min(MOIST, (at - p.w) / HOUR)) : 0);
const grown = (p, at) => p.g + wetHours(p, at) * (p.b ? FRIEND_BOOST : 1);
const isDry = (p, at) => !p.w || at - p.w >= MOIST * HOUR;
const stageOf = (p, at) => {
  const g = grown(p, at);
  return g >= byId[p.k].hours ? 3 : g >= LEAFY ? 2 : g >= SPROUT ? 1 : 0;
};

export function createGardenPlot({ scene, lib, fx, net, player, getWalkable, getPartner, getPartnerName, getAvatarApi, progress, toast, chime, releasePointer }) {
  const saved = store('garden_plot_v1', { bed: [], basket: {} });
  let mine = cleanBed(saved.value.bed);
  let theirs = null;
  const basket = saved.value.basket && typeof saved.value.basket === 'object' ? saved.value.basket : {};
  const panel = createPanel();
  const { x: cx, z: cz } = STATION_LAYOUT['garden-plot'];
  const y0 = getWalkable(cx, cz);
  const [cos, sin] = [Math.cos(PLOT.turn), Math.sin(PLOT.turn)];
  /** world place of slot i in bed b */
  const slotAt = (b, i) => {
    const [lx, lz] = [PLOT.beds[b] + PLOT.slots[i][0], PLOT.slots[i][1]];
    return { x: cx + lx * cos + lz * sin, z: cz - lx * sin + lz * cos };
  };
  const spots = PLOT.beds.map((_, b) => PLOT.slots.map((__, i) => slotAt(b, i)));
  /** the host's bed is the first one, so both screens agree; alone you have the first */
  const myBed = () => (net.connected && !net.isHost ? 1 : 0);
  const persist = () => saved.save({ bed: mine, basket });

  // ---------------------------------------------------------------- plants
  const root = new T.Group();
  scene.add(root);
  const kitMesh = (build, seed, surface = 'paint') => {
    const kit = createKit(createRng(seed));
    build(kit);
    const g = new T.Group();
    const [mesh] = kit.build(g, lib.props);
    g.clear();
    return { geometry: mesh.geometry, material: lib.props[surface] };
  };
  const leaf = (kit, at, yaw, tilt, len, wide, color, top) =>
    kit.add('paint', ball(1, 8, 5).scale(wide, 0.006, len).translate(0, 0, len * 0.9), color, { at, rot: [tilt, yaw, 0], top });
  const looks = {
    mound: kitMesh((kit) => {
      kit.add('paint', turned([[0.075, 0], [0.055, 0.02], [0, 0.034]], 12), '#6b4735');
      kit.add('paint', ball(0.012, 6, 5), '#f0dba6', { at: [0.02, 0.033, 0.01] });
    }, 71),
    sprout: kitMesh((kit) => {
      kit.add('paint', turned([[0.07, 0], [0.05, 0.016], [0, 0.026]], 12), '#5f3f2f');
      kit.add('paint', rod([[0, 0, 0], [0.004, 0.05, 0], [0, 0.085, 0.004]], 0.006, { sides: 5 }), '#8cc063');
      for (const s of [0, Math.PI]) leaf(kit, [0, 0.083, 0], s + 0.4, -0.5, 0.036, 0.02, '#7dbb52', '#b4de84');
    }, 72),
    leafy: kitMesh((kit) => {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        leaf(kit, [0, 0.02 + i * 0.011, 0], a, -0.95 + i * 0.075, 0.062 + (i % 3) * 0.013, 0.024, '#5b9a45', '#9ccf6a');
      }
      kit.add('paint', rod([[0, 0, 0], [0.004, 0.15, 0]], 0.008, { sides: 5 }), '#6fa850');
      kit.add('paint', ball(0.017, 8, 6).scale(1, 1.4, 1), '#b9d98a', { at: [0.004, 0.17, 0] });
    }, 73),
    strawberry: kitMesh((kit) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const [px, pz] = [Math.cos(a) * 0.085, Math.sin(a) * 0.085];
        kit.add('paint', rod([[0, 0, 0], [px * 0.6, 0.09, pz * 0.6], [px, 0.11, pz]], 0.004, { sides: 4, segs: 5 }), '#6fa850');
        for (const d of [-0.7, 0, 0.7]) leaf(kit, [px, 0.112, pz], Math.PI / 2 - a + d, 0.12, 0.034, 0.024, '#4f9142', '#8cc65c');
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.4;
        const [px, pz] = [Math.cos(a) * 0.15, Math.sin(a) * 0.15];
        kit.add('paint', rod([[0, 0.05, 0], [px * 0.6, 0.12, pz * 0.6], [px, 0.07, pz]], 0.003, { sides: 4, segs: 6 }), '#7fb55c');
        kit.add('paint', turned([[0, 0], [0.013, 0.006], [0.026, 0.028], [0.022, 0.045], [0, 0.049]], 10), '#e23b4a', { at: [px, 0.024, pz], paint: (c, k, p) => Math.sin(p.y * 330) * Math.sin(Math.atan2(p.z, p.x) * 6) > 0.72 && c.set('#ffe08a') });
        for (let j = 0; j < 5; j++) leaf(kit, [px, 0.073, pz], (j / 5) * TAU, 0.35, 0.011, 0.006, '#5f9a45', '#8cc65c');
      }
      kit.blossom('paint', 0.026, '#ffffff', '#ffd65a', { at: [0.04, 0.16, 0.06], rot: [-0.9, 0.5, 0] });
      kit.blossom('paint', 0.024, '#ffffff', '#ffd65a', { at: [-0.06, 0.15, -0.03], rot: [-1.1, -0.9, 0] });
    }, 74),
    pumpkin: kitMesh((kit) => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        kit.add('paint', ball(1, 9, 8).scale(0.052, 0.088, 0.05), '#e5812c', { at: [Math.cos(a) * 0.072, 0.086, Math.sin(a) * 0.072], rot: [0, -a, 0], top: '#f6ad55' });
      }
      kit.add('paint', rod([[0, 0.15, 0], [0.006, 0.2, 0], [0.035, 0.225, 0.01]], (t) => 0.017 - 0.006 * t, { sides: 7 }), '#7d9a4a');
      kit.add('paint', rod([[0.02, 0.18, 0], [0.12, 0.17, 0.06], [0.17, 0.05, 0.1], [0.19, 0.015, 0.02]], 0.005, { sides: 5 }), '#6fa850');
      for (const [a, r] of [[0.5, 0.17], [2.3, 0.16], [4.2, 0.17]]) for (const d of [-0.75, 0, 0.75]) leaf(kit, [Math.cos(a) * r, 0.06, Math.sin(a) * r], Math.PI / 2 - a + d, -0.1, 0.05, 0.036, '#4a8a3f', '#86bd58');
    }, 75)
  };
  const flowers = { daisy: createDaisy, cosmos: createCosmos, iris: createIris, peony: createPeony };
  for (const [id, make] of Object.entries(flowers)) looks[id] = { geometry: make(createRng(760 + id.length)), material: lib.plants.flower };
  const meshes = {};
  for (const [id, { geometry, material }] of Object.entries(looks)) {
    const m = new T.InstancedMesh(geometry, material, PLOT.slots.length * 2);
    m.count = 0;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.layers.set(1);
    root.add(m);
    meshes[id] = m;
  }
  // a soft ring under the planting place E would use, and dark patches where the soil is wet
  const ring = new T.Mesh(new T.RingGeometry(0.17, 0.195, 30).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0.8, depthWrite: false }));
  const wet = new T.InstancedMesh(new T.CircleGeometry(0.2, 18).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#23140e', transparent: true, opacity: 0.42, depthWrite: false }), PLOT.slots.length * 2);
  wet.frustumCulled = false;
  [ring, wet].forEach((o) => {
    o.layers.set(1);
    root.add(o);
  });
  ring.visible = false;

  const o3 = new T.Object3D();
  let drawn = '';
  function draw(force = false) {
    const at = Date.now();
    const beds = [];
    beds[myBed()] = mine;
    beds[1 - myBed()] = theirs;
    const key = JSON.stringify(beds.map((b) => b?.map((p) => p && [p.k, stageOf(p, at), Math.floor(Math.min(1, grown(p, at) / byId[p.k].hours) * 12), isDry(p, at)])));
    if (key === drawn && !force) return;
    drawn = key;
    const count = Object.fromEntries(Object.keys(meshes).map((k) => [k, 0]));
    let puddles = 0;
    beds.forEach((bed, b) => bed?.forEach((p, i) => {
      if (!p) return;
      const s = spots[b][i];
      const stage = stageOf(p, at);
      const look = stage === 3 ? p.k : ['mound', 'sprout', 'leafy'][stage];
      const part = Math.min(1, grown(p, at) / byId[p.k].hours);
      o3.position.set(s.x, y0 + PLOT.soil - 0.02, s.z);
      o3.rotation.set(0, b * 2 + i * 2.1, 0);
      o3.scale.setScalar(stage === 3 ? byId[p.k].size : stage === 2 ? 0.8 + part * 0.75 : stage ? 1.1 : 1);
      o3.updateMatrix();
      meshes[look].setMatrixAt(count[look]++, o3.matrix);
      if (!isDry(p, at)) {
        o3.position.y = y0 + PLOT.soil + 0.012;
        o3.scale.setScalar(1);
        o3.updateMatrix();
        wet.setMatrixAt(puddles++, o3.matrix);
      }
    }));
    for (const [k, m] of Object.entries(meshes)) {
      m.count = count[k];
      m.visible = count[k] > 0;
      m.instanceMatrix.needsUpdate = true;
    }
    wet.count = puddles;
    wet.visible = puddles > 0;
    wet.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- watering can in the hand
  function makeCan() {
    const kit = createKit(createRng(77));
    kit.add('shine', turned([[0, 0], [0.075, 0], [0.08, 0.008], [0.076, 0.13], [0.06, 0.14], [0, 0.135]], 18, { sharp: true }), '#8fbfa8', { top: '#c2e0d2' });
    kit.add('shine', rod([[0, 0.03, 0.07], [0, 0.08, 0.13], [0, 0.16, 0.18]], (t) => 0.015 - t * 0.004, { sides: 7 }), '#8fbfa8');
    kit.add('shine', turned([[0.009, 0], [0.028, 0.024], [0, 0.03]], 10), '#e0b25c', { at: [0, 0.155, 0.177], rot: [0.75, 0, 0] });
    kit.add('shine', rod([[0, 0.12, -0.055], [0, 0.21, -0.03], [0, 0.21, 0.04], [0, 0.14, 0.055]], 0.007, { sides: 6 }), '#e0b25c');
    const g = new T.Group();
    kit.build(g, lib.props).forEach((m) => m.layers.set(1));
    g.visible = false;
    scene.add(g);
    return { g, t: 9, at: null };
  }
  const cans = { me: makeCan(), them: makeCan() };
  const target = new T.Vector3();
  const pole = new T.Vector3();
  const hand = new T.Vector3();
  function pour(can, avatar, body, dt) {
    const on = can.t < 1.5 && can.at && body;
    if (!on) {
      if (can.posed) avatar?.setHandHold?.(null);
      can.posed = can.g.visible = false;
      return;
    }
    can.t += dt;
    can.posed = can.g.visible = true;
    const face = Math.atan2(can.at.x - body.position.x, can.at.z - body.position.z);
    body.rotation.y += Math.atan2(Math.sin(face - body.rotation.y), Math.cos(face - body.rotation.y)) * Math.min(1, dt * 10);
    const [s, c] = [Math.sin(body.rotation.y), Math.cos(body.rotation.y)];
    target.set(body.position.x + s * 0.34 - c * 0.1, body.position.y + 0.74, body.position.z + c * 0.34 + s * 0.1);
    pole.set(body.position.x - c * 0.5, body.position.y + 0.3, body.position.z + s * 0.5);
    avatar?.setHandHold?.('R');
    avatar?.solveHandHold?.(target, pole);
    if (avatar?.getHandWorld) avatar.getHandWorld('R', hand);
    else hand.copy(target);
    const tilt = T.MathUtils.smoothstep(can.t, 0.15, 0.45) * (1 - T.MathUtils.smoothstep(can.t, 1.2, 1.45));
    can.g.position.copy(hand).add(target.set(0, -0.2, 0));
    can.g.rotation.set(tilt * 0.75, body.rotation.y, 0, 'YXZ');
    if (tilt > 0.6) fx.burst(can.at.x, y0 + 0.62, can.at.z, { count: 2, colors: ['#bfe8ff', '#ffffff'], speed: 0.35, up: -0.4, life: 0.5, size: 0.07 });
  }
  const water = (can, at) => Object.assign(can, { t: 0, at });

  // ---------------------------------------------------------------- what E does
  /** the planting place in front of the player: { mine, i } */
  function reach(x, z) {
    if (Math.hypot(x - cx, z - cz) > 3.1) return null;
    const [fx0, fz0] = [x + Math.sin(player.rotation.y) * 0.45, z + Math.cos(player.rotation.y) * 0.45];
    let best = null;
    let bd = 1.05;
    spots.forEach((bed, b) => bed.forEach((s, i) => {
      if (Math.hypot(s.x - x, s.z - z) > 1.5) return;
      const d = Math.hypot(s.x - fx0, s.z - fz0);
      if (d < bd) {
        bd = d;
        best = { mine: b === myBed(), b, i };
      }
    }));
    return best;
  }
  const timeLeft = (p, at) => {
    const h = Math.max(0, byId[p.k].hours - grown(p, at)) / (p.b ? FRIEND_BOOST : 1);
    return h < 0.75 ? 'almost ready' : h < 2 ? 'about an hour to go' : h < 10 ? `about ${Math.round(h)} hours to go` : h < 26 ? 'come back tomorrow' : 'a couple of days to go';
  };
  let choosing = -1;
  function choose(i) {
    choosing = i;
    releasePointer?.();
    panel.show('Pick a seed');
    panel.text('It keeps growing while you are away.');
    panel.setButtons([
      ...SEEDS.map((s, k) => ({ label: `${s.icon} ${s.name}`, code: `Digit${k + 1}`, run: () => plant(i, s.id) })),
      { label: 'Not now', code: 'Escape', run: closeSeeds }
    ]);
  }
  function closeSeeds() {
    choosing = -1;
    panel.hide();
  }
  function changed() {
    persist();
    draw();
    share();
  }
  function plant(i, id) {
    closeSeeds();
    mine[i] = { k: id, g: 0, w: 0, b: 0 };
    changed();
    const s = spots[myBed()][i];
    fx.burst(s.x, y0 + 0.36, s.z, { count: 12, colors: ['#8a5f45', '#c79a6a'], speed: 0.6, up: 1, life: 0.6, size: 0.1 });
    chime?.([392, 523.25]);
    toast?.(`${byId[id].icon} ${byId[id].name} planted — give them some water (E)`, 2800);
    progress.track('plant');
  }
  function waterMine(i, byFriend = false) {
    const p = mine[i];
    if (!p) return;
    const at = Date.now();
    p.g = grown(p, at);
    p.w = at;
    p.b = byFriend ? 1 : 0;
    changed();
  }
  function pick(i) {
    const { k } = mine[i];
    const s = spots[myBed()][i];
    mine[i] = null;
    basket[k] = (Number(basket[k]) || 0) + 1;
    changed();
    fx.burst(s.x, y0 + 0.6, s.z, { count: 34, colors: ['#ffe9a8', '#ffc4d8', '#c8f0b0'], speed: 1.3, up: 2.2, life: 1.1, size: 0.13 });
    chime?.([523.25, 659.25, 783.99, 1046.5]);
    progress.addXp(22, 'Garden plot');
    progress.track('harvest');
    toast?.(`${byId[k].icon} ${byId[k].name} picked! In your basket: ${basket[k]}. You can use them in the café kitchen.`, 4200);
  }
  function prompt(x, z) {
    if (panel.open) return null;
    const r = reach(x, z);
    if (!r) return null;
    const at = Date.now();
    if (!r.mine) {
      if (!theirs) return net.connected && getPartner() ? null : '🌱 This bed is for a friend';
      const p = theirs[r.i];
      if (!p) return `🌱 ${getPartnerName()}'s bed`;
      if (stageOf(p, at) === 3) return `${byId[p.k].icon} ${getPartnerName()} can pick these`;
      return isDry(p, at) ? `💧 Water ${getPartnerName()}'s ${byId[p.k].name.toLowerCase()}` : `${byId[p.k].icon} ${getPartnerName()}'s ${byId[p.k].name.toLowerCase()} — ${timeLeft(p, at)}`;
    }
    const p = mine[r.i];
    if (!p) return '🌱 Plant something here';
    if (stageOf(p, at) === 3) return `${byId[p.k].icon} Pick the ${byId[p.k].name.toLowerCase()}`;
    return isDry(p, at) ? `💧 Water the ${byId[p.k].name.toLowerCase()}` : `${byId[p.k].icon} ${byId[p.k].name} — ${timeLeft(p, at)}`;
  }
  function interact(x, z) {
    if (panel.open) return closeSeeds(), true;
    const r = reach(x, z);
    if (!r) return false;
    const at = Date.now();
    const s = spots[r.b][r.i];
    if (!r.mine) {
      const p = theirs?.[r.i];
      if (p && stageOf(p, at) < 3 && isDry(p, at)) {
        water(cans.me, s);
        net.sendEvent('plotWater', { i: r.i });
        chime?.([659.25, 587.33]);
        toast?.(`💧 ${getPartnerName()}'s ${byId[p.k].name.toLowerCase()} will grow faster today`, 2800);
        progress.addXp(6, 'Helping hand');
        progress.track('water');
      } else if (!theirs) toast?.('🌱 Invite a friend (B) and this bed is theirs', 2600);
      return true;
    }
    const p = mine[r.i];
    if (!p) choose(r.i);
    else if (stageOf(p, at) === 3) pick(r.i);
    else if (isDry(p, at)) {
      water(cans.me, s);
      net.sendEvent('plotPour', { i: r.i });
      waterMine(r.i);
      chime?.([659.25, 587.33]);
      progress.addXp(3, 'Watering');
      progress.track('water');
    } else toast?.(`${byId[p.k].icon} The soil is still damp — ${timeLeft(p, at)}`, 2400);
    return true;
  }

  /** ages instead of times, so that two computers with different clocks agree */
  function share() {
    if (!net.connected) return;
    const at = Date.now();
    net.sendEvent('plot', { bed: pack(mine.map((p) => p && { k: p.k, g: +p.g.toFixed(3), a: p.w ? Math.round((at - p.w) / 1000) : -1, b: p.b })) });
  }

  let timer = 0;
  draw(true);
  return {
    id: 'plot',
    /** in front of your own bed, for fast travel */
    get stand() {
      const [lx, lz] = [PLOT.beds[myBed()], 1.12];
      return { x: cx + lx * cos + lz * sin, z: cz - lx * sin + lz * cos };
    },
    prompt,
    interact,
    onKeyDown: (e) => panel.press(e.code),
    handleNetEvent(type, p) {
      if (type === 'plot') {
        const at = Date.now();
        const sent = unpack(p.bed);
        const list = Array.isArray(sent) ? sent : [];
        theirs = cleanBed(list.map((q) => q && { ...q, w: Number(q.a) >= 0 ? at - Number(q.a) * 1000 : 0 }));
        draw();
        return true;
      }
      const i = Number(p?.i);
      if (type === 'plotWater') {
        if (mine[i] && isDry(mine[i], Date.now())) {
          waterMine(i, true);
          toast?.(`💧 ${getPartnerName()} watered your ${byId[mine[i].k].name.toLowerCase()} — they grow faster today`, 3200);
        }
        if (spots[myBed()][i]) water(cans.them, spots[myBed()][i]);
        return true;
      }
      if (type === 'plotPour') {
        if (spots[1 - myBed()][i]) water(cans.them, spots[1 - myBed()][i]);
        return true;
      }
      return false;
    },
    onPeerJoin: share,
    onPeerLeave() {
      theirs = null;
      draw(true);
    },
    update(dt, t) {
      const near = Math.hypot(player.position.x - cx, player.position.z - cz);
      root.visible = !worldIsRuined() && near < 34;
      timer -= dt;
      if (timer <= 0) {
        timer = 1.5;
        if (root.visible) draw();
      }
      const r = near < 3.4 && !panel.open ? reach(player.position.x, player.position.z) : panel.open ? { b: myBed(), i: choosing } : null;
      ring.visible = !!r && r.i >= 0;
      if (ring.visible) {
        const s = spots[r.b][r.i];
        ring.position.set(s.x, y0 + PLOT.soil + 0.02, s.z);
        ring.scale.setScalar(1 + Math.sin(t * 4) * 0.05);
      }
      if (panel.open && near > 3.6) closeSeeds();
      pour(cans.me, getAvatarApi(), player, dt);
      const partner = getPartner();
      pour(cans.them, partner?.avatar, partner?.avatar.player, dt);
    },
    stop: closeSeeds,
    get active() {
      return panel.open;
    },
    get modal() {
      return false;
    },
    get posing() {
      return cans.me.t < 1.5;
    },
    /** picked fruit and flowers, for the kitchen */
    basket: {
      count: (id) => Number(basket[id]) || 0,
      take(id) {
        if (!(Number(basket[id]) > 0)) return false;
        basket[id] -= 1;
        persist();
        return true;
      }
    },
    status() {
      const at = Date.now();
      const ready = mine.filter((p) => p && stageOf(p, at) === 3).length;
      const dry = mine.filter((p) => p && stageOf(p, at) < 3 && isDry(p, at)).length;
      const n = mine.filter(Boolean).length;
      return ready ? `${ready} ready to pick!` : dry ? `${dry} would like some water` : n ? `${n} of ${mine.length} growing` : 'Plant something today, see it grown tomorrow';
    },
    debug: { get mine() { return mine; }, age(hours) { mine.forEach((p) => p && (p.w -= hours * HOUR)); draw(true); share(); } }
  };
}
