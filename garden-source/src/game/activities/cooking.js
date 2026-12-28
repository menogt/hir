// ============================================================================
// COOKING TOGETHER in the little kitchen by the café table: rice cakes or cupcakes.
//   1. Gather  — put the ingredients in, in order. Alone you memorise the card; with a friend each of you
//                sees only half of it, so you have to tell each other.
//   2. Stir    — stop the spoon in the green part, three times (you take turns)
//   3. Heat    — keep the fire in the green band
//   4. Decorate— colour and topping, also with what you picked in the garden plot
// Whoever starts runs the recipe; the friend sends key presses and gets the whole state back, so both
// screens always agree. The finished plate stays on the counter for everybody.
// ============================================================================
import * as T from 'three';
import { STATION_LAYOUT } from '../../../layout.js';
import { createRng, worldIsRuined } from '../../art/materials.js';
import { propFacing } from '../../art/props/index.js';
import { TAU, ball, createKit, rod, turned } from '../../art/props/kit.js';
import { KITCHEN } from '../../art/props/activityPlaces.js';
import { cupcake, strawberry } from '../../art/props/furniture.js';
import { createPanel, meter } from './panel.js';

const RECIPES = {
  tteok: { name: 'Rice cakes', icon: '🍡', heat: 'Steam', items: [['🍚', 'rice flour'], ['💧', 'water'], ['🧂', 'salt'], ['🍯', 'honey'], ['🫘', 'red bean'], ['🌰', 'chestnut']] },
  cupcake: { name: 'Cupcakes', icon: '🧁', heat: 'Bake', items: [['🌾', 'flour'], ['🥚', 'egg'], ['🧈', 'butter'], ['🥛', 'milk'], ['🍯', 'honey'], ['🍫', 'chocolate']] }
};
const COLOURS = [['Pink', '#f7a8bd'], ['Green', '#b5d69a'], ['Cream', '#fff1d6'], ['Violet', '#c9b4ec'], ['Yellow', '#fbdc8a']];
/** garden: needs one from the player's basket */
const TOPPINGS = [
  { id: 'blossom', label: '🌸 Blossom' }, { id: 'nut', label: '🌰 Pine nuts' }, { id: 'cherry', label: '🍒 Cherry' },
  { id: 'berry', label: '🍓 Strawberry', garden: 'strawberry' }, { id: 'pumpkin', label: '🎃 Pumpkin', garden: 'pumpkin' }, { id: 'daisy', label: '🌼 Daisy', garden: 'daisy' }
];
const STEPS = 5;
const STIRS = 3;
const HEAT_SECONDS = 11;
const BAND = [0.5, 0.74];
const LOOK_SECONDS = 5;

const marker = (tau, k) => 0.5 + 0.5 * Math.sin(tau * (2.1 + k * 0.55));

export function createCooking({ scene, lib, fx, net, player, getWalkable, getPartner, getPartnerName, getAvatarApi, basket, progress, toast, banner, chime, releasePointer }) {
  const { x: cx, z: cz } = STATION_LAYOUT.cafe;
  const turn = propFacing('cafe-table');
  const place = (lx, lz) => ({ x: cx + lx * Math.cos(turn) + lz * Math.sin(turn), z: cz - lx * Math.sin(turn) + lz * Math.cos(turn) });
  const at = place(KITCHEN.x, KITCHEN.z);
  const y0 = getWalkable(at.x, at.z);
  const panel = createPanel();
  const heatBar = meter('FIRE', '#f0c165');
  const doneBar = meter('READY', '#9fd98a');
  const card = document.createElement('div');
  card.style.cssText = 'display:flex;gap:6px;justify-content:center;margin-bottom:9px;font-size:25px';
  const track = document.createElement('div');
  track.style.cssText = 'position:relative;height:22px;border-radius:99px;background:rgba(255,255,255,.12);margin:2px 8px 10px;overflow:hidden';
  track.innerHTML = '<i style="position:absolute;left:38%;width:24%;top:0;bottom:0;background:rgba(159,217,138,.5)"></i><b style="position:absolute;top:2px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:#ffe9bf;box-shadow:0 1px 5px rgba(0,0,0,.5)"></b>';
  const dot = track.lastChild;
  const band = document.createElement('div');
  band.style.cssText = `position:absolute;top:0;bottom:0;left:${BAND[0] * 100}%;width:${(BAND[1] - BAND[0]) * 100}%;background:rgba(159,217,138,.35);border-left:2px solid #bff0a8;border-right:2px solid #bff0a8`;
  heatBar.el.appendChild(band);

  // ---------------------------------------------------------------- state: S is shared, the rest is mine
  const reach = () => (now() - askedAt < 25 ? 2.3 : 1.6); // helping works from a step behind the cook
  const near = (p, r = 2.3) => !!p && Math.hypot(p.x - at.x, p.z - at.z) < r;
  let S = null; // { r, need, n, miss, phase, tau, k, stir, heat, good, color, top, duo }
  let boss = false;
  let choosing = false;
  let askedAt = -99; // a friend is cooking and waits for me
  let sendTimer = 0;
  let dish = null; // finished plate: { r, color, top, stars, left }
  const now = () => performance.now() / 1000;
  const send = () => S?.duo && boss && net.sendEvent('cook', S);

  function begin(r) {
    choosing = false;
    const pool = RECIPES[r].items.map((_, i) => i);
    const need = Array.from({ length: STEPS }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    boss = true;
    S = { r, need, n: 0, miss: 0, phase: 'gather', tau: 0, k: 0, stir: 0, heat: 0.3, good: 0, color: 0, top: 0, duo: false };
    askedAt = -99;
    net.sendEvent('cookCall', { r });
    chime?.([523.25, 659.25]);
    refresh();
  }
  function choose() {
    choosing = true;
    releasePointer?.();
    panel.show('The little kitchen');
    panel.text(near(getPartner()?.position) ? `Cook something with ${getPartnerName()}` : 'What shall we make?');
    panel.view.replaceChildren();
    panel.setButtons([
      ...Object.entries(RECIPES).map(([id, r], i) => ({ label: `${r.icon} ${r.name}`, code: `Digit${i + 1}`, main: true, run: () => begin(id) })),
      { label: 'Not now', code: 'Escape', run: stop }
    ]);
  }
  function stop(tell = true) {
    if (S && tell && S.duo) net.sendEvent('cookEnd', {});
    S = null;
    boss = choosing = false;
    panel.hide();
  }
  const setPhase = (p) => {
    S.phase = p;
    S.tau = 0;
    chime?.([440, 523.25]);
  };

  /** Everything both players can do; runs on the starter's side. `from`: 0 the starter, 1 the friend. */
  function act(a, from) {
    if (!S) return;
    if (a.t === 'add' && S.phase === 'gather') {
      if (a.i === S.need[S.n]) {
        S.n += 1;
        if (S.n >= STEPS) setPhase('stir');
      } else S.miss += 1;
    } else if (a.t === 'stir' && S.phase === 'stir' && (!S.duo || S.k % 2 === from)) {
      S.stir += Math.max(0, Math.min(1, Number(a.s) || 0));
      S.k += 1;
      S.tau = 0;
      if (S.k >= STIRS) setPhase('heat');
    } else if (a.t === 'fan' && S.phase === 'heat') {
      S.heat = Math.min(1, S.heat + (S.duo ? 0.095 : 0.12));
    } else if (a.t === 'color' && S.phase === 'decorate') S.color = T.MathUtils.clamp(a.i | 0, 0, COLOURS.length - 1);
    else if (a.t === 'top' && S.phase === 'decorate') S.top = T.MathUtils.clamp(a.i | 0, 0, TOPPINGS.length - 1);
    else if (a.t === 'finish' && S.phase === 'decorate') return finish();
    send();
    refresh();
  }
  /** a press on this side: straight to the recipe, or over to the friend who runs it */
  function press(a) {
    if (!S) return;
    if (a.t === 'add') {
      const ok = a.i === S.need[S.n];
      chime?.([ok ? 659.25 + S.n * 60 : 196]);
      if (!ok) toast?.('🥣 Oh — not that one yet', 1500);
    }
    if (boss) act(a, 0);
    else net.sendEvent('cookAct', a);
  }
  function stirNow() {
    if (S.duo && S.k % 2 !== (boss ? 0 : 1)) return;
    if (S.tau < 0.4) return;
    const off = Math.abs(marker(S.tau, S.k) - 0.5);
    const s = off < 0.12 ? 1 : off < 0.22 ? 0.6 : 0.2;
    chime?.([s === 1 ? 880 : s > 0.5 ? 659.25 : 330]);
    fx.floatText(at.x, y0 + 1.5, at.z, s === 1 ? 'Perfect stir!' : s > 0.5 ? 'Good' : 'A little splash', 'fx-xp');
    press({ t: 'stir', s });
  }
  function finish() {
    const score = 0.35 * Math.max(0, 1 - S.miss * 0.2) + 0.3 * (S.stir / STIRS) + 0.35 * Math.min(1, S.good / (HEAT_SECONDS * 0.72));
    const stars = score > 0.8 ? 3 : score > 0.5 ? 2 : 1;
    const plate = { r: S.r, color: S.color, top: S.top, stars, left: 5, duo: S.duo };
    if (S.duo) net.sendEvent('cookDone', plate);
    done(plate);
    net.sendShared('treat', plate);
  }
  function done(plate) {
    stop(false);
    setDish(plate);
    const p = place(KITCHEN.x + KITCHEN.dish[0], KITCHEN.z + KITCHEN.dish[1]);
    fx.burst(p.x, y0 + 1.25, p.z, { count: 44, colors: ['#ffe9a8', '#ffc4d8', '#ffffff'], speed: 1.3, up: 2.2, life: 1.2, size: 0.13 });
    banner?.(`${'★'.repeat(plate.stars)}${'☆'.repeat(3 - plate.stars)}`, `${COLOURS[plate.color][0]} ${RECIPES[plate.r].name.toLowerCase()}${plate.duo ? `, made with ${getPartnerName()}` : ''}`);
    chime?.([523.25, 659.25, 783.99, 1046.5].slice(0, plate.stars + 1));
    progress.addXp(12 + plate.stars * 8 + (plate.duo ? 12 : 0), 'Cooking');
    progress.track('cook');
  }

  // ---------------------------------------------------------------- the finished plate
  const holder = new T.Group();
  const spot = place(KITCHEN.x + KITCHEN.dish[0], KITCHEN.z + KITCHEN.dish[1]);
  holder.position.set(spot.x, y0 + 0.02 + KITCHEN.top + 0.066, spot.z);
  holder.rotation.y = turn;
  scene.add(holder);
  let pieces = [];
  function topping(kit, id, y) {
    if (id === 'blossom') kit.blossom('paint', 0.024, '#ffd3e0', '#eabb5c', { at: [0, y, 0], rot: [-Math.PI / 2, 0, 0] });
    if (id === 'daisy') {
      for (let i = 0; i < 9; i++) kit.add('paint', ball(1, 6, 4).scale(0.0055, 0.002, 0.015).translate(0, 0, 0.018), '#ffffff', { at: [0, y + 0.002, 0], rot: [-0.12, (i / 9) * TAU, 0] });
      kit.add('paint', ball(0.009, 8, 6).scale(1, 0.7, 1), '#f7b733', { at: [0, y + 0.004, 0] });
    }
    if (id === 'nut') for (let i = 0; i < 4; i++) kit.add('paint', ball(1, 7, 5).scale(0.005, 0.004, 0.011), '#e9c48c', { at: [Math.cos(i * 1.7) * 0.012, y + 0.002, Math.sin(i * 1.7) * 0.012], rot: [0, i * 1.1, 0] });
    if (id === 'cherry') {
      kit.add('shine', ball(0.014, 9, 7), '#c91f3c', { at: [0, y + 0.01, 0] });
      kit.add('paint', rod([[0, y + 0.02, 0], [0.006, y + 0.038, 0], [0.018, y + 0.046, 0]], 0.0018, { sides: 4 }), '#5d7d3a');
    }
    if (id === 'berry') strawberry(kit, [0, y - 0.003, 0], 0.85);
    if (id === 'pumpkin') {
      for (let i = 0; i < 7; i++) kit.add('paint', ball(1, 7, 6).scale(0.0085, 0.012, 0.008), '#ee8c34', { at: [Math.cos((i / 7) * TAU) * 0.01, y + 0.01, Math.sin((i / 7) * TAU) * 0.01] });
      kit.add('paint', new T.CylinderGeometry(0.002, 0.003, 0.012, 5), '#7d9a4a', { at: [0, y + 0.026, 0] });
    }
  }
  function setDish(d) {
    pieces.forEach((g) => {
      holder.remove(g);
      g.traverse((m) => m.geometry?.dispose());
    });
    pieces = [];
    dish = d;
    if (!d) return;
    const [, color] = COLOURS[d.color];
    const top = TOPPINGS[d.top].id;
    for (let i = 0; i < 5; i++) {
      const kit = createKit(createRng(300 + i));
      if (d.r === 'cupcake') {
        cupcake(kit, [0, 0, 0], 0.72, color, ['#e07a94', '#7fa36b', '#c98a55', '#9b83cf', '#e0a53c'][d.color], ['berry', 'cherry', 'blossom'].includes(top) ? top : 'none');
        if (!['berry', 'cherry', 'blossom'].includes(top)) topping(kit, top, 0.172);
      } else {
        // songpyeon: a plump half moon with a pinched seam
        const cake = ball(1, 20, 14).scale(0.058, 0.032, 0.041);
        const p = cake.attributes.position;
        for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + (p.getX(k) / 0.058) ** 2 * 0.013);
        cake.computeVertexNormals();
        kit.add('shine', cake, color, { at: [0, 0.031, 0], top: '#fffdf8' });
        kit.add('shine', rod([[-0.05, 0.035, 0.014], [-0.022, 0.058, 0.004], [0.022, 0.058, 0.004], [0.05, 0.035, 0.014]], 0.0045, { sides: 6 }), color, { top: '#ffffff' });
        topping(kit, top, 0.066);
      }
      const g = new T.Group();
      kit.build(g, lib.props).forEach((m) => m.layers.set(1));
      const a = (i / 4) * TAU + 0.5;
      const r = i === 4 ? 0 : 0.108;
      g.position.set(Math.cos(a) * r, i === 4 && d.r === 'tteok' ? 0.05 : 0, Math.sin(a) * r);
      g.rotation.y = -a + 0.6;
      if (i === 4 && d.r === 'cupcake') g.position.y = 0.012;
      g.visible = i >= 5 - d.left;
      holder.add(g);
      pieces.push(g);
    }
    // the middle one is eaten last
    pieces.forEach((g, i) => (g.visible = i >= 5 - d.left));
  }
  const cleanDish = (v) => {
    if (!v || !Object.hasOwn(RECIPES, v.r)) return null;
    const int = (n, max) => T.MathUtils.clamp(n | 0, 0, max);
    return { r: v.r, color: int(v.color, COLOURS.length - 1), top: int(v.top, TOPPINGS.length - 1), stars: Math.max(1, int(v.stars, 3)), left: int(v.left, 5), duo: !!v.duo };
  };
  function eat() {
    dish.left -= 1;
    pieces.forEach((g, i) => (g.visible = i >= 5 - dish.left));
    net.sendEvent('cookBite', {});
    net.sendShared('treat', dish.left ? dish : null);
    getAvatarApi()?.setExpression?.('happy', 3);
    chime?.([783.99, 987.77]);
    fx.floatText(player.position.x, player.position.y + 1.6, player.position.z, ['Mmm!', 'So soft!', 'Yum!', 'Still warm!', 'The last one!'][4 - dish.left] || 'Yum!', 'fx-xp');
    fx.burst(player.position.x, player.position.y + 1.1, player.position.z, { count: 10, colors: ['#ffe9a8', '#ffffff'], speed: 0.6, up: 1, life: 0.7, size: 0.08 });
    progress.addXp(3, 'A sweet bite');
    if (!dish.left) dish = null;
  }

  // ---------------------------------------------------------------- the card on screen
  function refresh() {
    if (!S) return;
    const r = RECIPES[S.r];
    const mineIs = boss ? 0 : 1;
    if (!panel.open) {
      releasePointer?.();
      panel.show(r.name);
    }
    panel.title(`${r.name}${S.duo ? ` · with ${getPartnerName()}` : ''}`);
    const leave = { label: 'Leave', code: 'Escape', run: () => stop() };
    if (S.phase === 'gather') {
      const hidden = !S.duo && S.tau > LOOK_SECONDS;
      card.replaceChildren(...S.need.map((id, i) => {
        const el = document.createElement('span');
        const see = i < S.n || (S.duo ? i % 2 === mineIs : !hidden);
        el.textContent = see ? r.items[id][0] : '❔';
        el.style.cssText = `width:44px;height:44px;display:grid;place-items:center;border-radius:11px;border:1px solid ${i === S.n ? '#f5d292' : 'rgba(255,255,255,.14)'};background:rgba(255,255,255,${i < S.n ? 0.16 : 0.05});opacity:${i < S.n ? 0.55 : 1}`;
        return el;
      }));
      panel.view.replaceChildren(card);
      panel.text(S.duo ? (S.need && S.n % 2 === mineIs ? 'You can see the next one — add it or say it' : `Only ${getPartnerName()} can see the next one — ask!`) : hidden ? 'Now from memory, in the same order' : 'Remember the order…');
      panel.setButtons([...r.items.map(([icon, name], i) => ({ label: icon, title: name, big: true, code: `Digit${i + 1}`, off: !S.duo && !hidden, run: () => press({ t: 'add', i }) })), leave]);
    } else if (S.phase === 'stir') {
      const mine = !S.duo || S.k % 2 === mineIs;
      panel.view.replaceChildren(track);
      panel.text(mine ? `Stop the spoon in the green (${S.k + 1} of ${STIRS})` : `${getPartnerName()} is stirring…`);
      panel.setButtons([{ label: 'Stop', code: 'KeyE', main: true, off: !mine, run: stirNow }, leave]);
    } else if (S.phase === 'heat') {
      panel.view.replaceChildren(heatBar.el, doneBar.el);
      panel.text(`${r.heat} them gently: keep the fire in the green`);
      panel.setButtons([{ label: 'Fan the fire', code: 'KeyE', main: true, run: () => press({ t: 'fan' }) }, leave]);
    } else if (S.phase === 'decorate') {
      panel.view.replaceChildren();
      panel.text('Now make them pretty');
      const gardenLeft = (t) => !t.garden || basket.count(t.garden) > 0;
      panel.setButtons([
        ...COLOURS.map(([name], i) => ({ label: name, code: `Digit${i + 1}`, on: S.color === i, run: () => press({ t: 'color', i }) })),
        ...TOPPINGS.map((t, i) => ({ label: gardenLeft(t) ? t.label : `${t.label} (grow it)`, on: S.top === i, off: !gardenLeft(t) && S.top !== i, title: t.garden ? 'From your garden plot' : '', code: `Key${'ZXCVBN'[i]}`, run: () => press({ t: 'top', i }) })),
        { label: 'Serve', code: 'KeyE', main: true, run: serve }
      ]);
    }
  }
  function serve() {
    const t = TOPPINGS[S.top];
    if (t.garden) basket.take(t.garden);
    press({ t: 'finish' });
  }

  function join() {
    askedAt = -99;
    net.sendEvent('cookJoin', {});
    toast?.(`🍡 You are helping ${getPartnerName()}`, 2200);
  }

  return {
    id: 'cooking',
    /** where to stand, for fast travel */
    stand: place(KITCHEN.x, KITCHEN.z + 0.95),
    prompt(x, z) {
      if (panel.open) return null;
      if (!near({ x, z }, reach())) return null;
      if (now() - askedAt < 25) return `🥣 Help ${getPartnerName()} cook`;
      if (dish) return `${RECIPES[dish.r].icon} Taste one (${dish.left} left)`;
      return '🥣 Cook something';
    },
    interact(x, z) {
      if (S) {
        if (S.phase === 'stir') stirNow();
        else if (S.phase === 'heat') press({ t: 'fan' });
        else if (S.phase === 'decorate') serve();
        return true;
      }
      if (choosing) return stop(), true;
      if (!near({ x, z }, reach())) return false;
      if (now() - askedAt < 25) join();
      else if (dish) eat();
      else choose();
      return true;
    },
    onKeyDown: (e) => panel.press(e.code),
    handleNetEvent(type, p) {
      switch (type) {
        case 'cookCall':
          askedAt = now();
          toast?.(`🥣 ${getPartnerName()} is cooking ${Object.hasOwn(RECIPES, p.r) ? RECIPES[p.r].name.toLowerCase() : 'something'} by the café — go and help (E)`, 4200);
          return true;
        case 'cookJoin':
          if (S && boss) {
            S.duo = true;
            toast?.(`🥣 ${getPartnerName()} is helping`, 2200);
            send();
            refresh();
          } else net.sendEvent('cookEnd', {});
          return true;
        case 'cook':
          if (!boss && p && Object.hasOwn(RECIPES, p.r) && Array.isArray(p.need)) {
            const fresh = !S || S.phase !== p.phase || S.k !== p.k;
            const tau = fresh ? 0 : S.tau;
            S = { ...p, tau, need: p.need.map((n) => T.MathUtils.clamp(n | 0, 0, 5)), color: T.MathUtils.clamp(p.color | 0, 0, 4), top: T.MathUtils.clamp(p.top | 0, 0, 5) };
            refresh();
          }
          return true;
        case 'cookAct':
          if (boss && p) act(p, 1);
          return true;
        case 'cookDone': {
          const plate = cleanDish(p);
          if (plate) done(plate);
          return true;
        }
        case 'cookEnd':
          askedAt = -99;
          if (S?.duo || (S && !boss)) {
            if (boss) {
              S.duo = false;
              refresh();
              toast?.(`🥣 ${getPartnerName()} had to go — carry on by yourself`, 2600);
            } else {
              stop(false);
              toast?.(`🥣 ${getPartnerName()} stopped cooking`, 2400);
            }
          }
          return true;
        case 'cookBite':
          if (dish) {
            const left = dish.left - 1;
            dish.left = left;
            pieces.forEach((g, i) => (g.visible = i >= 5 - left));
            if (left <= 0) dish = null;
          }
          return true;
        default:
          return false;
      }
    },
    applyShared(key, v) {
      if (key !== 'treat') return false;
      if (!S && !dish) setDish(cleanDish(v));
      return true;
    },
    onPeerJoin() {
      if (dish) net.sendShared('treat', dish);
    },
    onPeerLeave() {
      if (S && !boss) stop(false);
      else if (S) S.duo = false;
      askedAt = -99;
    },
    update(dt) {
      holder.visible = !!dish && !worldIsRuined() && Math.hypot(player.position.x - at.x, player.position.z - at.z) < 30;
      if ((S || choosing) && !near(player.position, 2.6)) {
        toast?.('🥣 You left the kitchen', 2000);
        stop();
      }
      if (!S) return;
      const before = S.tau;
      S.tau += dt;
      if (S.phase === 'gather' && !S.duo && before <= LOOK_SECONDS && S.tau > LOOK_SECONDS) refresh();
      if (S.phase === 'stir') dot.style.left = `${4 + marker(S.tau, S.k) * 92}%`;
      if (S.phase === 'heat') {
        const inBand = S.heat >= BAND[0] && S.heat <= BAND[1];
        S.heat = Math.max(0, S.heat - dt * (0.17 + 0.06 * Math.sin(S.tau * 1.3)));
        if (inBand) S.good += dt;
        heatBar.set(S.heat, S.heat > BAND[1] ? '#e5706a' : inBand ? '#9fd98a' : '#f0c165');
        doneBar.set(S.tau / HEAT_SECONDS);
        if (boss) {
          sendTimer -= dt;
          if (sendTimer <= 0) {
            sendTimer = 0.25;
            send();
          }
          if (S.tau >= HEAT_SECONDS) {
            setPhase('decorate');
            send();
            refresh();
          }
        }
      }
    },
    stop: () => (S || choosing) && stop(),
    get active() {
      return !!S || choosing;
    },
    modal: false,
    get posing() {
      return false;
    },
    status: () => (dish ? `${RECIPES[dish.r].name} on the counter — ${dish.left} left` : 'Rice cakes or cupcakes, at the kitchen by the café table'),
    debug: { get S() { return S; }, marker: () => S && marker(S.tau, S.k), get dish() { return dish; } }
  };
}
