// ============================================================================
// HIDE & SEEK — one hides, one seeks; afterwards the roles swap.
//   count: the seeker's screen is covered while the hider runs off
//   seek : the hider's name tag is gone. They can turn into a garden object (stand still!), the seeker
//          has a hot/cold reading, a few calls that make the hider giggle, and E to check an object.
// Each client runs its own clock from the start event; the seeker's client decides the result.
// ============================================================================
import { PALACE_LAYOUT } from '../../layout.js';
import { HIDE_FORMS, createHideProp } from './hideProps.js';

const GATE_Z = PALACE_LAYOUT.huwonGate.z;
export const HIDE_AREAS = {
  garden: { label: '🌸 Garden', where: 'the Secret Garden', count: 25, seek: 150, inside: (z) => z < GATE_Z, start: [0, 19] },
  palace: { label: '🏯 Palace', where: 'the palace', count: 30, seek: 180, inside: (z) => z > GATE_Z, start: [0, 82] },
  all: { label: '🗺 Everywhere', where: 'the palace or the garden', count: 35, seek: 210, inside: () => true, start: null }
};
const TAG_RANGE = 2.1;
const CHECK_RANGE = 2.4;
const CHECK_PENALTY = 5; // seconds lost on a wrong guess
const CALLS = 3;
const CALL_COOLDOWN = 15;
const FINAL_S = 40; // near the end the hider cannot help giggling now and then
const FINAL_EVERY = 10;
const OUTSIDE_S = 4;
const HEAT = [
  [5, '🔥 Scorching!', 'rgba(255,92,64,.72)', '#ffb4a2', 1046.5],
  [12, '🔥 Burning hot', 'rgba(255,134,74,.62)', '#ffc8a2', 880],
  [24, '♨ Hot', 'rgba(255,176,92,.52)', '#ffe0ad', 739.99],
  [42, '☀ Warm', 'rgba(245,216,128,.45)', '#f8ebc2', 659.25],
  [68, '🌤 Cool', 'rgba(168,214,242,.42)', '#d8eefc', 587.33],
  [105, '❄ Cold', 'rgba(130,188,245,.44)', '#bfe0ff', 523.25],
  [1e9, '🧊 Freezing', 'rgba(110,162,235,.48)', '#a8d1ff', 440]
];

const CSS = `
.hs-blind { position:fixed; inset:0; z-index:58; display:grid; place-items:center; text-align:center; color:#f4ead6; background:radial-gradient(circle at 50% 45%,rgba(30,26,48,.97),rgba(10,10,20,.995)); }
.hs-blind small { font-size:13px; letter-spacing:.2em; opacity:.7 }
.hs-blind b { display:block; font-size:96px; font-weight:500; line-height:1.1; margin:8px 0 }
.hs-pill { position:fixed; left:50%; top:156px; transform:translateX(-50%); z-index:45; padding:8px 16px; border-radius:999px; border:1px solid rgba(242,229,201,.3); background:rgba(22,26,36,.88); color:#f4ead6; font-size:14px; white-space:nowrap; pointer-events:none }
.hs-pill.near { animation:hsBeat .7s ease-in-out infinite }
@keyframes hsBeat { 50% { transform:translateX(-50%) scale(1.06) } }
.hs-bar { position:fixed; left:50%; bottom:132px; transform:translateX(-50%); z-index:46; display:flex; gap:6px; padding:6px; border-radius:16px; border:1px solid rgba(242,229,201,.25); background:rgba(22,26,36,.82) }
.hs-bar button, .hs-card button { border:1px solid rgba(242,229,201,.25); border-radius:11px; background:rgba(255,255,255,.07); color:#f4ead6; font:600 13px inherit; font-family:inherit; min-height:40px; padding:6px 11px; cursor:pointer }
.hs-bar button.on { border-color:#f5d292; background:rgba(245,210,146,.22) }
.hs-bar button:disabled { opacity:.45; cursor:default }
.hs-card { position:fixed; left:50%; top:58%; transform:translateX(-50%); z-index:57; padding:16px 20px; border-radius:18px; border:1px solid rgba(242,229,201,.3); background:rgba(22,26,36,.94); color:#f4ead6; text-align:center; font-size:14px }
.hs-card p { margin:0 0 12px } .hs-card b { font-size:20px } .hs-card div { display:flex; gap:8px; justify-content:center }
.hs-card .go { background:#f2e5c9; color:#2b2431 }
.hs-blind[hidden], .hs-pill[hidden], .hs-bar[hidden], .hs-card[hidden] { display:none }
@media (max-width:700px) { .hs-bar { bottom:176px } .hs-bar button { padding:6px 9px } .hs-pill { font-size:12.5px } }
@media (prefers-reduced-motion:reduce) { .hs-pill.near { animation:none } }
`;

export function createHideSeek({ scene, lib, net, fx, player, getPartner, getPartnerName, getYaw, isAirborne, placeAt, prepareRound, clearFootprints, chimeFrom, progress, toast, banner, chime, onRefreshHud }) {
  let phase = 'idle'; // idle | count | seek
  let role = null; // 'seeker' | 'hider'
  let areaKey = 'all';
  let phaseStart = 0;
  let penalty = 0; // seconds taken off the clock by wrong guesses
  let refDist = null;
  let trendText = '';
  let lastHeat = -1;
  let calls = 0;
  let callReadyAt = 0;
  let checkReadyAt = 0;
  let nextGiggle = 0;
  let nextBeat = 0;
  let outsideSince = 0;
  let lastInside = null;
  let form = null; // what the hider currently looks like
  let formAt = 0;
  let pickedForm = 0;
  let nextRoleSeeker = true;
  const score = { me: 0, friend: 0 };
  const prop = createHideProp(scene, lib);
  const clock = () => performance.now() / 1000; // the real clock, never the frame clock

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = (cls) => {
    const d = document.createElement('div');
    d.className = cls;
    d.hidden = true;
    document.body.appendChild(d);
    return d;
  };
  const blind = el('hs-blind');
  blind.innerHTML = '<div><small>HIDE &amp; SEEK · NO PEEKING</small><b></b><span></span></div>';
  const pill = el('hs-pill');
  const bar = el('hs-bar');
  const card = el('hs-card');

  const fmt = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const area = () => HIDE_AREAS[areaKey];
  const setText = (node, text) => {
    if (node.textContent !== text) node.textContent = text;
  };

  function button(label, onClick, cls = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = cls;
    b.onclick = onClick;
    return b;
  }
  function renderBar() {
    bar.replaceChildren();
    bar.hidden = phase === 'idle' || (role === 'seeker' && phase === 'count');
    if (bar.hidden) return;
    if (role === 'hider') {
      HIDE_FORMS.forEach((f, i) => {
        const b = button(f.icon, () => becomeForm(i), form === f.id || (!form && pickedForm === i) ? 'on' : '');
        b.title = `${i + 1} · Hide as ${f.label}`;
        b.setAttribute('aria-label', b.title);
        bar.append(b);
      });
      bar.append(button(form ? 'Stand up (E)' : 'Hide (E)', interact));
    } else {
      const call = button(`🔔 Call out (C) · ${calls}`, callOut);
      call.disabled = !calls || clock() < callReadyAt;
      bar.append(call, button('Check here (E)', interact));
    }
  }

  // ---------------------------------------------------------------- disguise
  function puff(x, y, z) {
    fx.burst(x, y + 0.6, z, { count: 26, colors: ['#ffffff', '#ffe7c4', '#f7cfe0'], speed: 1.5, up: 1.4, life: 0.7, size: 0.16 });
  }
  /** Show or drop a disguise for whichever of the two is hiding. */
  function applyForm(id, x, y, z, yaw) {
    const mine = role === 'hider';
    if ((id || null) === form) return;
    form = id || null;
    if (form) prop.show(form, x, y, z, yaw);
    else prop.hide();
    if (mine) player.visible = !form;
    else getPartner()?.setHidden?.(!!form);
  }
  /** Tells the seeker what this player looks like now, also after a dropped connection */
  function share() {
    if (phase === 'idle' || role !== 'hider') return;
    const { x, y, z } = player.position;
    net.sendEvent('hsForm', { id: form || '', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), yaw: +player.rotation.y.toFixed(2) });
  }
  function setForm(id) {
    const { x, y, z } = player.position;
    applyForm(id, x, y, z, player.rotation.y);
    formAt = clock();
    puff(x, y, z);
    share();
    chime?.(id ? [659.25, 987.77] : [587.33]);
    renderBar();
  }
  function becomeForm(i) {
    if (phase === 'idle' || role !== 'hider' || isAirborne()) return;
    pickedForm = i;
    const id = HIDE_FORMS[i].id;
    if (form === id) return;
    form = null;
    setForm(id);
    toast?.(`${HIDE_FORMS[i].icon} You look like ${HIDE_FORMS[i].label}. Stand still!`, 2200);
  }

  // ---------------------------------------------------------------- seeker's tools
  /** Where the friend is, seen from the camera: -1 left … 1 right, and in words. */
  function direction() {
    const p = getPartner().position;
    const [dx, dz] = [p.x - player.position.x, p.z - player.position.z];
    const d = Math.hypot(dx, dz) || 1;
    const yaw = getYaw();
    const right = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d;
    const ahead = (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d;
    const words = Math.abs(right) > 0.75 ? (right > 0 ? 'to your right ➡' : 'to your left ⬅') : ahead > 0 ? 'ahead of you ⬆' : 'behind you ⬇';
    return { d, right, words };
  }
  function hearGiggle() {
    const { d, right, words } = direction();
    const volume = Math.max(0.16, 1 - d / 80);
    chimeFrom([880, 1174.66, 987.77, 1318.51], right, volume);
    toast?.(`🤭 A giggle ${words}${d < 15 ? ' · very close!' : d > 60 ? ' · far away' : ''}`, 3200);
  }
  function callOut() {
    if (phase !== 'seek' || role !== 'seeker') return;
    if (!calls) return void toast?.('🔔 No calls left. Follow the warmth!', 2000);
    if (clock() < callReadyAt) return void toast?.(`🔔 Call again in ${Math.ceil(callReadyAt - clock())} s`, 1500);
    calls--;
    callReadyAt = clock() + CALL_COOLDOWN;
    net.sendEvent('hsCall', {});
    hearGiggle();
    renderBar();
  }
  function check() {
    if (phase !== 'seek' || clock() < checkReadyAt) return;
    checkReadyAt = clock() + 1.6;
    const p = getPartner().position;
    if (Math.hypot(p.x - player.position.x, p.z - player.position.z) < CHECK_RANGE && Math.abs(p.y - player.position.y) < 2.6) {
      finish(true, clock() - phaseStart, true);
      return;
    }
    penalty += CHECK_PENALTY;
    net.sendEvent('hsMiss', { s: penalty });
    fx.burst(player.position.x, player.position.y + 0.5, player.position.z, { count: 10, colors: ['#cfd6e6'], speed: 0.9, up: 0.8, life: 0.5, size: 0.1 });
    chime?.([329.63, 277.18]);
    toast?.(`🔎 Nobody here… −${CHECK_PENALTY} s`, 1600);
  }
  /** E, or the button */
  function interact() {
    if (phase === 'idle') return;
    if (role === 'seeker') check();
    else if (form) setForm(null);
    else becomeForm(pickedForm);
  }

  // ---------------------------------------------------------------- round
  function clear() {
    if (form) applyForm(null);
    phase = 'idle';
    role = null;
    player.visible = true;
    getPartner()?.setHidden?.(false);
    getPartner()?.setTagHidden?.(false);
    for (const node of [blind, pill, bar]) node.hidden = true;
    pill.classList.remove('near');
  }

  function begin(myRole, where) {
    clear();
    card.hidden = true;
    phase = 'count';
    role = myRole;
    areaKey = HIDE_AREAS[where] ? where : 'all';
    phaseStart = clock();
    penalty = 0;
    calls = CALLS;
    callReadyAt = checkReadyAt = outsideSince = 0;
    lastHeat = -1;
    refDist = lastInside = null;
    trendText = '';
    prepareRound();
    const a = area();
    if (!a.inside(player.position.z)) placeAt(a.start[0] + (role === 'seeker' ? 1 : -1), a.start[1]);
    pill.style.borderColor = pill.style.color = '';
    pill.hidden = false;
    if (role === 'seeker') {
      getPartner()?.setTagHidden?.(true);
      blind.hidden = false;
      blind.querySelector('span').textContent = `${getPartnerName()} is hiding somewhere in ${a.where}…`;
      document.exitPointerLock?.();
    } else {
      banner?.('Hide!', `${getPartnerName()} is counting to ${a.count}. Find a spot in ${a.where}, then press E to blend in`);
    }
    chime?.([523.25, 659.25, 783.99]);
    renderBar();
    onRefreshHud?.();
  }

  function finish(found, seconds, local) {
    if (phase === 'idle') return;
    const wasSeeker = role === 'seeker';
    const total = area().seek;
    clear();
    if (local) net.sendEvent('hsEnd', { found, s: Math.round(seconds) });
    const p = getPartner();
    const iWon = found === wasSeeker;
    score[iWon ? 'me' : 'friend']++;
    if (found) {
      banner?.(wasSeeker ? 'Found!' : 'You were found', wasSeeker ? `You found ${getPartnerName()} in ${fmt(seconds)}` : `${getPartnerName()} found you after ${fmt(seconds)}`);
      if (p) fx.ring((p.position.x + player.position.x) / 2, player.position.y + 0.3, (p.position.z + player.position.z) / 2, 1.6, { colors: ['#ffd27a', '#ffb3d6', '#8be9fd'], count: 70 });
      progress.addXp(wasSeeker ? 25 : 10 + Math.min(25, Math.round((seconds / total) * 25)), 'Hide & Seek');
    } else {
      banner?.(wasSeeker ? 'Time is up' : 'Never found!', wasSeeker ? `${getPartnerName()} stayed hidden` : 'You stayed hidden the whole time');
      progress.addXp(wasSeeker ? 8 : 30, 'Hide & Seek');
    }
    chime?.(found ? [659.25, 783.99, 1046.5] : [523.25, 440, 392]);
    nextRoleSeeker = !wasSeeker; // roles swap for the next round
    showCard();
    onRefreshHud?.();
  }

  function showCard() {
    document.exitPointerLock?.();
    card.replaceChildren();
    const line = document.createElement('p');
    line.append(`You `, Object.assign(document.createElement('b'), { textContent: `${score.me} : ${score.friend}` }), ` ${getPartnerName()}`);
    const row = document.createElement('div');
    row.append(
      button(nextRoleSeeker ? '👀 Again: you seek' : '🙈 Again: you hide', () => start(nextRoleSeeker, areaKey), 'go'),
      button('Done', () => (card.hidden = true))
    );
    card.append(line, row);
    card.hidden = false;
  }

  /** start a round from the Hangout tab or the rematch card */
  function start(asSeeker = nextRoleSeeker, where = areaKey) {
    if (!getPartner()) {
      toast?.('🙈 Hide & Seek needs your friend in the room', 2800);
      return false;
    }
    if (phase !== 'idle') return false;
    net.sendEvent('hsStart', { seeker: !asSeeker, area: where }); // tells the partner their role
    begin(asSeeker ? 'seeker' : 'hider', where);
    return true;
  }
  function cancel() {
    if (phase === 'idle') return;
    net.sendEvent('hsCancel', {});
    clear();
    toast?.('🙈 Hide & Seek stopped', 2200);
    onRefreshHud?.();
  }

  function handleNetEvent(type, p) {
    switch (type) {
      case 'hsStart':
        if (phase === 'idle') begin(p.seeker ? 'seeker' : 'hider', p.area);
        return true;
      case 'hsEnd':
        finish(!!p.found, Number(p.s) || 0, false);
        return true;
      case 'hsForm':
        if (phase !== 'idle' && role === 'seeker') {
          if (form) applyForm(null);
          applyForm(p.id, Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0, Number(p.yaw) || 0);
        }
        return true;
      case 'hsCall':
        if (phase === 'seek' && role === 'hider') {
          chime?.([880, 1174.66]);
          toast?.(`🤭 ${getPartnerName()} called out, and you giggled!`, 2600);
        }
        return true;
      case 'hsMiss':
        if (phase === 'seek' && role === 'hider') {
          penalty = Number(p.s) || 0;
          toast?.(`😌 ${getPartnerName()} checked the wrong spot`, 2000);
        }
        return true;
      case 'hsCancel':
        if (phase !== 'idle') {
          clear();
          toast?.(`🙈 ${getPartnerName()} stopped the game`, 2400);
          onRefreshHud?.();
        }
        return true;
      default:
        return false;
    }
  }

  /** Nobody leaves the play area: a warning, then back to the last spot inside. */
  function keepInside(now) {
    const pos = player.position;
    if (area().inside(pos.z)) {
      outsideSince = 0;
      if (!isAirborne()) lastInside = { x: pos.x, z: pos.z };
    } else if (!outsideSince) {
      outsideSince = now;
      toast?.(`↩ This round is only in ${area().where}`, 2600);
    } else if (now - outsideSince > OUTSIDE_S && lastInside) {
      placeAt(lastInside.x, lastInside.z);
      outsideSince = 0;
    }
  }

  function updateSeeker(now, d, left) {
    let tier = HEAT.findIndex(([range]) => d < range);
    if (form && tier === 0) tier = 1; // a good disguise keeps its last metres to itself
    const [, heat, border, color, tone] = HEAT[tier];
    if (refDist === null) refDist = d;
    else if (Math.abs(d - refDist) >= 3.2) {
      trendText = d < refDist ? ' · ↗ warmer' : ' · ↘ colder';
      refDist = d;
    }
    if (tier !== lastHeat) {
      if (lastHeat >= 0) chime?.([tier < lastHeat ? tone : Math.max(392, tone * 0.85)]);
      lastHeat = tier;
    }
    pill.style.borderColor = border;
    pill.style.color = color;
    setText(pill, `👀 ${fmt(left)} · ${heat}${d < 5 ? '' : trendText}`);
    if (left < FINAL_S && left > 2 && now >= nextGiggle) {
      nextGiggle = now + FINAL_EVERY;
      hearGiggle();
    }
    const call = bar.firstChild;
    if (call?.disabled && calls && now >= callReadyAt) renderBar();
    if (!form && d < TAG_RANGE && Math.abs(getPartner().position.y - player.position.y) < 2.6) finish(true, now - phaseStart, true);
    else if (left <= 0) finish(false, area().seek, true);
  }

  function updateHider(now, d, left) {
    const near = d < 14;
    pill.classList.toggle('near', near);
    pill.style.borderColor = near ? 'rgba(255,120,96,.7)' : '';
    pill.style.color = near ? '#ffc9bb' : '';
    setText(pill, `🙈 ${fmt(left)} · ${near ? `👣 ${Math.round(d)} m, hold still!` : d < 35 ? '👣 footsteps nearby' : 'all quiet'}`);
    if (near && now >= nextBeat) {
      nextBeat = now + 0.45 + d * 0.06;
      chimeFrom([98], 0, 0.9);
    }
    if (left <= -6) finish(false, area().seek, true); // failsafe if the seeker's result never arrives
  }

  /** @param {number} speed how fast this player is walking */
  function update(dt, speed = 0) {
    if (phase === 'idle') return;
    const partner = getPartner();
    if (!partner) {
      clear();
      onRefreshHud?.();
      return;
    }
    const now = clock();
    const t = now - phaseStart;
    if (role === 'hider' && form && now - formAt > 0.35 && (speed > 0.6 || isAirborne())) setForm(null);
    if (!(phase === 'count' && role === 'seeker')) keepInside(now);
    if (phase === 'count') {
      const left = Math.max(1, Math.ceil(area().count - t));
      if (role === 'seeker') setText(blind.querySelector('b'), String(left));
      setText(pill, role === 'seeker' ? `🙈 Counting… ${left}` : `🙈 Hide! ${left} s`);
      if (t >= area().count) {
        phase = 'seek';
        phaseStart = now;
        nextGiggle = 0;
        blind.hidden = true;
        clearFootprints();
        chime?.([783.99, 1046.5]);
        if (role === 'seeker') banner?.('Ready or not…', `Find ${getPartnerName()}. Walk up to tag them, or press E to check something suspicious`);
        else toast?.('👀 They are coming! Stand still as a garden object, moving gives you away', 3800);
        renderBar();
      }
      return;
    }
    const d = Math.hypot(partner.position.x - player.position.x, partner.position.z - player.position.z);
    const left = area().seek - penalty - t;
    if (role === 'seeker') updateSeeker(now, d, left);
    else updateHider(now, d, left);
  }

  return {
    start,
    cancel,
    interact,
    handleNetEvent,
    share,
    update,
    onKeyDown(e) {
      if (phase === 'idle' || e.ctrlKey || e.metaKey || e.altKey) return false;
      const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
      if (digit && role === 'hider') {
        if (!e.repeat && HIDE_FORMS[digit - 1]) becomeForm(digit - 1);
        return true;
      }
      if (e.code === 'KeyC' && role === 'seeker') {
        if (!e.repeat) callOut();
        return true;
      }
      return false;
    },
    prompt() {
      if (phase === 'idle' || (role === 'seeker' && phase === 'count')) return null;
      if (role === 'seeker') return 'Check this spot · [C] call out';
      return form ? 'Stand up (moving gives you away)' : `Hide as ${HIDE_FORMS[pickedForm].label} · [1–6] choose`;
    },
    get active() {
      return phase !== 'idle';
    },
    /** the seeker cannot move while counting */
    get blindfolded() {
      return phase === 'count' && role === 'seeker';
    },
    status() {
      return { active: phase !== 'idle', phase, role, form, area: areaKey, nextSeeker: nextRoleSeeker, score: { ...score }, areas: Object.entries(HIDE_AREAS).map(([id, a]) => ({ id, label: a.label })) };
    },
    setArea(id) {
      if (HIDE_AREAS[id] && phase === 'idle') areaKey = id;
      onRefreshHud?.();
    }
  };
}
