// ============================================================================
// FISHING on Swan Lake (the deck south of the pier).
//   E casts · wait for the float to dive · E hooks the fish · tap E while the line is calm and let go
//   while the fish pulls. Which fish bite depends on the time of day. Every kind and its record size
//   is kept in the fish book. A friend on the deck brings luck, and two catches close together are a double.
// ============================================================================
import * as T from 'three';
import { FISHING_DECK, WATER_LEVEL, isOnFishingDeck } from '../../../layout.js';
import { createRng } from '../../art/materials.js';
import { ball, createKit, rod, turned } from '../../art/props/kit.js';
import { bambooRod } from '../../art/props/activityPlaces.js';
import { createPanel, meter, store } from './panel.js';

const ROD_LENGTH = 1.75;
const BITE_TIME = 1.35;

/** moods: when it bites (empty = always). w: how often, pull: how hard it fights, cm: [smallest, largest]. */
export const FISH = [
  { id: 'minnow', name: 'Reed Minnow', w: 10, pull: 0.25, cm: [5, 10], xp: 8, c: ['#7f9a86', '#e8eee0', '#b7c9a4'] },
  { id: 'carp', name: 'Silver Carp', w: 8, pull: 0.4, cm: [22, 48], xp: 12, c: ['#8f9db0', '#eef2f6', '#7d8aa0'] },
  { id: 'ribbon', name: 'Ribbon Loach', w: 6, pull: 0.35, cm: [12, 24], xp: 12, c: ['#a8784f', '#f0d9b4', '#c79a62'], long: 1.5 },
  { id: 'dewfin', name: 'Dewfin', moods: ['morning'], w: 7, pull: 0.4, cm: [14, 28], xp: 16, c: ['#6fc0c9', '#f0fbf6', '#f7c9da'] },
  { id: 'petal', name: 'Petal Koi', moods: ['morning', 'golden'], w: 5, pull: 0.5, cm: [24, 46], xp: 20, c: ['#f2a0b6', '#fff3f2', '#e87f9b'], spots: '#fff7f4' },
  { id: 'honey', name: 'Honey Koi', moods: ['golden', 'sunset'], w: 5, pull: 0.5, cm: [26, 50], xp: 20, c: ['#f0a63c', '#fff0cf', '#e88a2c'], spots: '#fff4dc' },
  { id: 'ember', name: 'Ember Perch', moods: ['sunset'], w: 6, pull: 0.55, cm: [18, 34], xp: 18, c: ['#d9553f', '#ffd9a8', '#8f2f3a'], stripes: '#7c2c36' },
  { id: 'lantern', name: 'Lantern Goby', moods: ['twilight'], w: 6, pull: 0.45, cm: [9, 18], xp: 18, c: ['#4b5a9c', '#ffe49a', '#f7c65c'], spots: '#ffe9a0' },
  { id: 'moon', name: 'Moon Trout', moods: ['twilight'], w: 3, pull: 0.65, cm: [30, 58], xp: 30, c: ['#8f9fe0', '#f6f4ff', '#c3b4f2'], spots: '#e9e4ff' },
  { id: 'smelt', name: 'Ice Smelt', moods: ['daylight'], w: 9, pull: 0.3, cm: [8, 16], xp: 14, c: ['#a9c9dd', '#ffffff', '#d5e8f2'] },
  { id: 'frost', name: 'Frost Salmon', moods: ['daylight'], w: 3, pull: 0.65, cm: [40, 78], xp: 30, c: ['#7aa4c9', '#f3f8fc', '#e58fa0'], spots: '#dfeefa' },
  { id: 'dragon', name: 'Dragon Carp', w: 0.8, pull: 0.8, cm: [70, 120], xp: 70, c: ['#3f8f7c', '#ffe9a8', '#e0b25c'], stripes: '#e0b25c', whiskers: true }
];
const byId = Object.fromEntries(FISH.map((f) => [f.id, f]));
const MOOD_NAMES = { morning: 'morning', golden: 'afternoon', sunset: 'sunset', twilight: 'twilight', daylight: 'winter' };

/** Side view for the fish book. */
function fishIcon(f, known) {
  const [back, belly, fin] = known ? f.c : ['#3a4152', '#2f3544', '#343b4a'];
  const l = f.long ? 30 : 26;
  const h = f.long ? 6.5 : 11;
  const marks = known && f.stripes ? [-8, 0, 8].map((x) => `<path d="M${40 + x} ${24 - h + 2} q3 ${h - 2} 0 ${h}" stroke="${f.stripes}" stroke-width="2.6" fill="none" opacity=".8"/>`).join('') : known && f.spots ? [[-6, -3, 4], [6, 1, 3], [-1, 3, 2.4]].map(([x, y, r]) => `<ellipse cx="${40 + x}" cy="${23 + y}" rx="${r * 1.3}" ry="${r}" fill="${f.spots}"/>`).join('') : '';
  return `<svg viewBox="0 0 80 48" aria-hidden="true"><path d="M${40 - l + 5} 24 L${40 - l - 9} 13 Q${40 - l - 4} 24 ${40 - l - 9} 35 Z" fill="${fin}"/><path d="M34 ${25 - h} Q42 ${17 - h} 52 ${26 - h} Z" fill="${fin}"/><path d="M42 ${24 + h - 2} Q40 ${31 + h} 32 ${29 + h} Z" fill="${fin}"/><ellipse cx="40" cy="24" rx="${l}" ry="${h}" fill="${back}"/><path d="M${40 - l + 2} 26 Q40 ${27 + h * 1.35} ${40 + l - 2} 26 Q40 29 ${40 - l + 2} 26" fill="${belly}"/>${marks}<circle cx="${40 + l - 8}" cy="21.5" r="3" fill="#fff"/><circle cx="${40 + l - 7.4}" cy="21.5" r="1.9" fill="#20222b"/>${known && f.whiskers ? `<path d="M${40 + l - 1} 26 q6 3 8 9 M${40 + l - 2} 27 q3 5 2 10" stroke="${fin}" stroke-width="1.4" fill="none"/>` : ''}</svg>`;
}

/** Fish model along +x, 1 unit long. */
function buildFish(f, materials) {
  const kit = createKit(createRng(900 + FISH.indexOf(f)));
  const [back, belly, fin] = f.c;
  const [B, S, X] = [new T.Color(belly), new T.Color(f.spots || back), new T.Color(f.stripes || back)];
  const thick = f.long ? 0.6 : 1;
  const body = turned([[0, -0.5], [0.02, -0.49], [0.045, -0.42], [0.1, -0.2], [0.135, 0.05], [0.12, 0.26], [0.075, 0.42], [0.03, 0.49], [0, 0.5]], 18).rotateZ(-Math.PI / 2).scale(1, 1.25 * thick, 0.8 * thick);
  kit.add('shine', body, back, {
    shade: false,
    paint: (c, i, p) => {
      const low = T.MathUtils.smoothstep(-p.y / (0.15 * thick), -0.15, 0.75);
      if (f.stripes && Math.sin(p.x * 26 + Math.abs(p.y) * 9) > 0.45 && p.y > -0.05) c.lerp(X, 0.85);
      if (f.spots && Math.sin(p.x * 13 + 1.1) * Math.sin(p.y * 24 + p.x * 9 + 0.7) > 0.34) c.lerp(S, 0.9);
      c.lerp(B, low * 0.92);
      c.multiplyScalar(0.94 + 0.1 * Math.sin(p.x * 95) * Math.sin(p.y * 80));
    }
  });
  const leaf = (len, wide) => ball(1, 10, 6).scale(len, wide, 0.012);
  for (const s of [-1, 1]) {
    kit.add('shine', leaf(0.15, 0.052), fin, { at: [-0.58, s * 0.075, 0], rot: [0, 0, s * -0.72], shade: false });
    kit.add('shine', leaf(0.085, 0.036), fin, { at: [0.16, -0.06, s * 0.105 * thick], rot: [s * 0.9, 0, 0.5], shade: false });
    kit.add('shine', ball(0.027, 12, 9), '#ffffff', { at: [0.36, 0.035, s * 0.066 * thick], shade: false });
    kit.add('shine', ball(0.019, 10, 8), '#1c1e26', { at: [0.366, 0.036, s * (0.066 * thick + 0.012)], shade: false });
    if (f.whiskers) kit.add('shine', rod([[0.46, -0.02, s * 0.03], [0.54, -0.08, s * 0.07], [0.52, -0.17, s * 0.09]], (t) => 0.006 * (1 - t * 0.7), { sides: 5 }), fin);
  }
  kit.add('shine', leaf(0.16, 0.062), fin, { at: [-0.02, 0.15 * thick, 0], rot: [0, 0, -0.16], shade: false });
  kit.add('shine', leaf(0.075, 0.04), fin, { at: [-0.2, -0.115 * thick, 0], rot: [0, 0, 0.5], shade: false });
  const g = new T.Group();
  kit.build(g, materials).forEach((m) => m.layers.set(1));
  return g;
}

export function createFishing({ scene, lib, fx, net, player, getPartner, getPartnerName, getAvatarApi, getMoodKey, progress, toast, banner, chime, releasePointer }) {
  const book = store('garden_fish_v1', {});
  const panel = createPanel();
  const bookPanel = createPanel('tall');
  const lineBar = meter('CATCH', '#9fd98a');
  const tensionBar = meter('LINE', '#8fc7ea');
  const models = {};
  const water = WATER_LEVEL + 0.02;
  const V3 = () => new T.Vector3();
  const [hand, tip, dir, target, pole, tmp] = [V3(), V3(), V3(), V3(), V3(), V3()];
  const UP = new T.Vector3(0, 1, 0);

  // ---------------------------------------------------------------- rod, line, float and the caught fish, for both anglers
  function makeAngler() {
    const kit = createKit(createRng(881));
    bambooRod(kit, ROD_LENGTH);
    const rodGroup = new T.Group();
    kit.build(rodGroup, lib.props);
    kit.add('shine', ball(0.045, 14, 9), '#e8514f', { at: [0, 0.018, 0], top: '#f2736c' });
    kit.add('shine', new T.SphereGeometry(0.0455, 14, 5, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), '#fff8ee', { at: [0, 0.018, 0] });
    kit.add('wood', new T.CylinderGeometry(0.006, 0.006, 0.11, 6), '#f5d292', { at: [0, 0.1, 0] });
    const float = new T.Group();
    kit.build(float, lib.props);
    const lineGeo = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(14 * 3), 3));
    const line = new T.Line(lineGeo, new T.LineBasicMaterial({ color: '#f7f3ea', transparent: true, opacity: 0.75 }));
    line.frustumCulled = false;
    const ring = new T.Mesh(new T.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#eaf6fb', transparent: true, opacity: 0, depthWrite: false }));
    const catchRoot = new T.Group();
    [rodGroup, float, line, ring, catchRoot].forEach((o) => {
      o.traverse((m) => m.layers.set(1));
      o.visible = false;
      scene.add(o);
    });
    return { rod: rodGroup, float, line, ring, catchRoot, state: 'idle', t: 0, from: V3(), to: V3(), ringT: 9, lift: 0, showing: null };
  }
  const me = makeAngler();
  const them = makeAngler();

  // ---------------------------------------------------------------- my own fishing
  let fish = null; // what is on the hook
  let cm = 0;
  let wait = 0;
  let nibble = 0;
  let line = 0; // how far the fish is in
  let tension = 0;
  let calm = 1;
  let phase = 0; // time left before the fish changes its mind
  let fight = 0;
  let stand = { x: 0, z: 0 };
  let myCatchAt = -99;
  let theirCatchAt = -99;
  const now = () => performance.now() / 1000;
  const onSpot = (x, z) => isOnFishingDeck(x, z) && x > FISHING_DECK.x1 - 1.75;
  const friendHere = () => {
    const p = getPartner();
    return !!p && p.avatar.player.visible && isOnFishingDeck(p.position.x, p.position.z, 0.3);
  };

  function pickFish() {
    const mood = getMoodKey();
    const list = FISH.filter((f) => !f.moods || f.moods.includes(mood));
    const luck = friendHere() ? 1.8 : 1;
    const weight = (f) => (f.w < 4 ? f.w * luck : f.w);
    let r = Math.random() * list.reduce((s, f) => s + weight(f), 0);
    return list.find((f) => (r -= weight(f)) <= 0) || list[0];
  }

  function setState(a, state) {
    a.state = state;
    a.t = 0;
  }
  function cast() {
    const side = T.MathUtils.clamp((player.position.z - FISHING_DECK.z) * 1.1, -0.9, 0.9);
    me.to.set(FISHING_DECK.x1 + 2.3 + Math.random() * 1.7, water, FISHING_DECK.z + side + (Math.random() - 0.5) * 0.7);
    player.rotation.y = Math.atan2(me.to.x - player.position.x, me.to.z - player.position.z);
    stand = { x: player.position.x, z: player.position.z };
    getAvatarApi()?.setEmote?.('stop');
    wait = 3.2 + Math.random() * 5.5 - (friendHere() ? 1.2 : 0);
    nibble = 1.2 + Math.random() * 1.4;
    setState(me, 'cast');
    net.sendEvent('fish', { s: 'cast', x: +me.to.x.toFixed(2), z: +me.to.z.toFixed(2) });
    chime?.([392]);
  }
  function putAway(text) {
    if (me.state === 'idle') return;
    setState(me, 'idle');
    me.showing = null;
    panel.hide();
    net.sendEvent('fish', { s: 'idle' });
    if (text) toast?.(text, 2600);
  }
  function hook() {
    fish = pickFish();
    const k = Math.pow(Math.random(), 1.5);
    cm = Math.round(fish.cm[0] + (fish.cm[1] - fish.cm[0]) * k);
    line = 0.18;
    tension = 0.15;
    calm = 1;
    phase = 1.3;
    fight = 0;
    setState(me, 'reel');
    net.sendEvent('fish', { s: 'reel' });
    panel.show('Something is on the line');
    panel.view.replaceChildren(lineBar.el, tensionBar.el);
    panel.setButtons([{ label: 'Reel in', code: 'KeyE', main: true, run: reel }]);
    chime?.([587.33, 783.99]);
  }
  function reel() {
    if (me.state !== 'reel') return;
    line += calm ? 0.075 : 0.03;
    tension += calm ? 0.055 : 0.2 + fish.pull * 0.12;
    me.lift = 1;
    if (tension >= 1) putAway('💨 The line slipped — the fish got away');
    else if (line >= 1) land();
  }
  function land() {
    const old = book.value[fish.id];
    const isNew = !old;
    const record = !isNew && cm > old.best;
    book.value[fish.id] = { n: (old?.n || 0) + 1, best: Math.max(cm, old?.best || 0) };
    book.save();
    setState(me, 'show');
    showFish(me, fish.id, cm);
    panel.hide();
    net.sendEvent('fish', { s: 'show', id: fish.id, cm });
    const note = isNew ? 'New in your fish book!' : record ? 'Your biggest one yet!' : `${book.value[fish.id].n} caught so far`;
    banner?.(`${fish.name} · ${cm} cm`, note);
    chime?.(isNew || record ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99]);
    splash(me.to);
    progress.addXp(fish.xp + (isNew ? 15 : 0), 'Fishing');
    progress.track('fish');
    myCatchAt = now();
    checkDouble();
  }
  function checkDouble() {
    if (Math.abs(myCatchAt - theirCatchAt) > 12) return;
    myCatchAt = theirCatchAt = -99;
    setTimeout(() => {
      banner?.('✦ DOUBLE CATCH ✦', `You and ${getPartnerName()} landed one together`);
      progress.addXp(25, 'Double catch');
    }, 2300);
  }
  function splash(p) {
    fx.burst(p.x, water + 0.1, p.z, { count: 26, colors: ['#eaf8ff', '#bfe4f2', '#ffffff'], speed: 1.4, up: 2.6, life: 0.8, size: 0.12 });
  }
  function showFish(a, id, size) {
    const model = (models[id] ||= buildFish(byId[id], lib.props));
    const copy = model.clone();
    copy.scale.setScalar(T.MathUtils.clamp(0.24 + size * 0.0058, 0.26, 0.86));
    a.catchRoot.clear();
    a.catchRoot.add(copy);
    a.showing = id;
  }

  // ---------------------------------------------------------------- the fish book
  function openBook() {
    releasePointer?.();
    const have = FISH.filter((f) => book.value[f.id]).length;
    bookPanel.show(`Fish book · ${have} of ${FISH.length}`);
    bookPanel.text(have === FISH.length ? 'Every fish in the lake knows your name by now.' : 'Different fish come out at different times of day. Fishing beside a friend brings luck.');
    const grid = document.createElement('div');
    grid.className = 'act-grid';
    grid.innerHTML = FISH.map((f) => {
      const got = book.value[f.id];
      const when = f.moods ? f.moods.map((m) => MOOD_NAMES[m]).join(' or ') : 'any time';
      return `<div class="act-card">${fishIcon(f, !!got)}<b>${got ? f.name : '???'}</b><small>${got ? `${Number(got.best) || 0} cm best · ${Number(got.n) || 0} caught` : `bites: ${when}`}</small></div>`;
    }).join('');
    bookPanel.view.replaceChildren(grid);
    bookPanel.setButtons([{ label: 'Close', code: 'Escape', main: true, run: () => bookPanel.hide() }]);
  }

  // ---------------------------------------------------------------- pose and drawing
  function poseAngler(a, avatar, root, dt, t) {
    const on = a.state !== 'idle';
    a.rod.visible = on && a.state !== 'show';
    a.float.visible = a.line.visible = on && a.state !== 'show';
    a.catchRoot.visible = a.state === 'show';
    a.lift = Math.max(0, a.lift - dt * 4);
    if (!on || !avatar) {
      if (a.posed) avatar?.setHandHold?.(null);
      a.posed = false;
      a.ring.visible = false;
      return;
    }
    a.posed = true;
    a.t += dt;
    const [sin, cos] = [Math.sin(root.rotation.y), Math.cos(root.rotation.y)];
    const put = (out, f, r, y) => out.set(root.position.x + sin * f - cos * r, root.position.y + y, root.position.z + cos * f + sin * r);
    // right hand in front of the waist; swung back at the start of a cast, lifted while reeling
    const swing = a.state === 'cast' ? T.MathUtils.smoothstep(a.t, 0, 0.3) * (1 - T.MathUtils.smoothstep(a.t, 0.3, 0.55)) : 0;
    const pull = a.state === 'reel' ? 0.05 * a.lift + 0.02 * Math.sin(t * 9) : 0;
    put(target, 0.3 - swing * 0.1, 0.14, 0.66 + swing * 0.28 + pull);
    if (a.state === 'show') put(target, 0.3, 0.04, 0.78);
    put(pole, -0.1, 0.5, 0.3);
    avatar.setHandHold?.('R');
    avatar.solveHandHold?.(target, pole);
    if (avatar.getHandWorld) avatar.getHandWorld('R', hand);
    else hand.copy(target);
    if (a.state === 'show') {
      a.catchRoot.position.copy(hand).add(tmp.set(0, 0.3 + Math.sin(a.t * 3) * 0.015, 0));
      a.catchRoot.rotation.set(0, root.rotation.y + Math.PI + Math.sin(a.t * 1.6) * 0.3, 0.25 + Math.sin(a.t * 12) * 0.07 * Math.max(0, 1.6 - a.t));
      a.ring.visible = false;
      return;
    }
    const lean = 0.95 - swing * 1.5 - pull * 5 - (a.state === 'reel' ? 0.32 : 0);
    dir.set(sin * Math.sin(lean), Math.cos(lean), cos * Math.sin(lean));
    a.rod.position.copy(hand).addScaledVector(dir, -0.06);
    a.rod.quaternion.setFromUnitVectors(UP, dir);
    // the rod is bent toward the water: its own +z is "down the line"
    a.rod.rotateY(root.rotation.y);
    a.rod.updateMatrixWorld(true);
    tip.set(0, ROD_LENGTH, 0.05 * ROD_LENGTH).applyMatrix4(a.rod.matrixWorld);
    // float: flies out, bobs, dives
    const f = a.float.position;
    if (a.state === 'cast') {
      const u = T.MathUtils.clamp((a.t - 0.35) / 0.75, 0, 1);
      if (u <= 0) a.from.copy(tip);
      f.lerpVectors(u <= 0 ? tip : a.from, a.to, u);
      f.y += Math.sin(u * Math.PI) * 1.1;
      if (u >= 1) {
        setState(a, 'wait');
        a.ringT = 0;
        splash(a.to);
      }
    } else {
      const wobble = a.state === 'reel' ? 0.22 : 0;
      const come = a === me && a.state === 'reel' ? line * 0.55 : 0;
      f.set(a.to.x + Math.sin(t * 5.1) * wobble, water + Math.sin(t * 2.3) * 0.012, a.to.z + Math.cos(t * 3.9) * wobble);
      f.x += (FISHING_DECK.x1 + 0.5 - f.x) * come;
      f.y += a.dip || 0;
      if (a.state === 'reel' && a.ringT > 0.45) a.ringT = 0;
    }
    a.ringT += dt;
    a.ring.visible = a.ringT < 1.1 && a.state !== 'cast';
    if (a.ring.visible) {
      a.ring.position.set(f.x, water + 0.012, f.z);
      a.ring.scale.setScalar(0.1 + a.ringT * 0.55);
      a.ring.material.opacity = 0.5 * (1 - a.ringT / 1.1);
    }
    const p = a.line.geometry.attributes.position;
    const sag = a.state === 'reel' ? 0.03 : 0.34;
    for (let i = 0; i < 14; i++) {
      const u = i / 13;
      tmp.lerpVectors(tip, f, u);
      p.setXYZ(i, tmp.x, tmp.y - Math.sin(u * Math.PI) * sag * (1 - u * 0.4) + u * 0.12 * (1 - u) + (u === 1 ? 0.14 : 0.14 * u), tmp.z);
    }
    p.needsUpdate = true;
  }

  function update(dt, t) {
    if (me.state !== 'idle') {
      const moved = Math.hypot(player.position.x - stand.x, player.position.z - stand.z) > 0.35;
      if (moved && me.state !== 'show') putAway('🎣 You put the rod away');
    }
    me.dip = 0;
    if (me.state === 'wait') {
      if (me.t < wait) {
        // little tugs that mean nothing yet
        const k = (me.t % nibble) / 0.28;
        if (me.t > nibble && k < 1) me.dip = -0.03 * Math.sin(k * Math.PI);
      } else {
        setState(me, 'bite');
        me.ringT = 0;
        net.sendEvent('fish', { s: 'bite' });
        chime?.([880, 880]);
        fx.floatText(me.to.x, water + 0.6, me.to.z, '!', 'fx-glow');
      }
    } else if (me.state === 'bite') {
      me.dip = -0.11;
      if (me.t > BITE_TIME) putAway('🫧 Too late — it only took the bait');
    } else if (me.state === 'reel') {
      fight += dt;
      phase -= dt;
      if (phase <= 0) {
        calm = calm ? 0 : 1;
        phase = calm ? 1.1 + Math.random() * 1.3 : 0.6 + Math.random() * (0.5 + fish.pull * 1.3);
        if (!calm) chime?.([196]);
      }
      tension = Math.max(0, tension - dt * (calm ? 0.34 : 0.2));
      line = Math.max(0, line - dt * (calm ? 0.015 : 0.04 + fish.pull * 0.06));
      lineBar.set(line);
      tensionBar.set(tension, tension > 0.75 ? '#e5706a' : tension > 0.5 ? '#f0c165' : '#8fc7ea');
      panel.text(calm ? 'It is calm — tap E to reel' : 'It is pulling — wait!');
      me.dip = calm ? -0.03 : -0.09;
      if (fight > 32) putAway('💨 It wore you out and swam off');
    } else if (me.state === 'show' && me.t > 3.2) {
      setState(me, 'idle');
      net.sendEvent('fish', { s: 'idle' });
    }
    poseAngler(me, getAvatarApi(), player, dt, t);

    const partner = getPartner();
    if (!partner || !partner.avatar.player.visible) setState(them, 'idle');
    if (them.state === 'show' && them.t > 3.4) setState(them, 'idle');
    them.dip = them.state === 'bite' ? -0.11 : 0;
    poseAngler(them, partner?.avatar, partner?.avatar.player || player, dt, t);
  }

  return {
    id: 'fishing',
    prompt(x, z) {
      if (me.state === 'bite') return '❗ Hook it now';
      if (me.state === 'reel') return null;
      if (me.state === 'cast' || me.state === 'wait') return '🎣 Wait for the float to dive…';
      return me.state === 'idle' && onSpot(x, z) ? '🎣 Cast your line' : null;
    },
    interact(x, z) {
      if (me.state === 'idle') {
        if (!onSpot(x, z)) return false;
        cast();
      } else if (me.state === 'bite') hook();
      else if (me.state === 'reel') reel();
      else if (me.state === 'wait') putAway('🎣 Reeled in — a little too early');
      return true;
    },
    onKeyDown(e) {
      return bookPanel.press(e.code);
    },
    handleNetEvent(type, p) {
      if (type !== 'fish') return false;
      if (p.s === 'cast') {
        them.to.set(Number(p.x) || FISHING_DECK.x1 + 3, water, Number(p.z) || FISHING_DECK.z);
        setState(them, 'cast');
      } else if (p.s === 'show' && Object.hasOwn(byId, p.id)) {
        const size = T.MathUtils.clamp(Number(p.cm) || 10, 1, 200);
        showFish(them, p.id, size);
        setState(them, 'show');
        toast?.(`🐟 ${getPartnerName()} caught a ${byId[p.id].name} (${Math.round(size)} cm)`, 3200);
        theirCatchAt = now();
        checkDouble();
      } else if (['idle', 'bite', 'reel'].includes(p.s)) setState(them, p.s);
      return true;
    },
    update,
    openBook,
    stop: () => putAway(),
    get active() {
      return me.state !== 'idle' && me.state !== 'show';
    },
    get modal() {
      return bookPanel.open;
    },
    get posing() {
      return me.state !== 'idle';
    },
    status: () => `Fish book ${FISH.filter((f) => book.value[f.id]).length}/${FISH.length} · cast from the deck south of the pier`,
    debug: { get state() { return { s: me.state, line, tension, calm, fish: fish?.id }; }, skip: () => (wait = 0) }
  };
}
