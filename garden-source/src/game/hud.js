// ============================================================================
// GAME HUD — stamina ring, skill buttons, Bloom Level, co-op pill, quest line,
// and the Adventure book (B): Quest · Daily · Together · Umbrella
// ============================================================================
import { QUEST_STEPS, xpForLevel } from './progress.js';
import { UMBRELLA_COLORS } from './abilities.js';
import { KITS } from './combat.js';

const CSS = `
#gameHud { position: fixed; inset: 0; pointer-events: none; z-index: 30; font-family: 'DM Sans', system-ui, sans-serif; }
body:not(.playing) #gameHud { visibility: hidden; }
.gh-level { position: absolute; top: 100px; left: 20px; display: flex; align-items: center; gap: 10px; pointer-events: auto; }
.gh-lv { font-family: 'Cinzel', serif; font-size: 12px; letter-spacing: .12em; color: var(--gold-champagne, #f5d292);
  background: rgba(24, 18, 40, .72); border: 1px solid rgba(245, 210, 146, .38); padding: 5px 10px; border-radius: 999px; backdrop-filter: blur(8px); }
.gh-xp { width: 120px; height: 5px; border-radius: 9px; background: rgba(255,255,255,.14); overflow: hidden; }
.gh-xp i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #c99eff, #f3b4d0, #f5d292); transition: width .4s; }
.gh-pill { font-size: 12px; color: #f6ecf9; background: rgba(24, 18, 40, .72); border: 1px solid rgba(214, 178, 255, .28);
  padding: 5px 11px; border-radius: 999px; cursor: pointer; backdrop-filter: blur(8px); }
.gh-pill.on { border-color: #f3b4d0; color: #ffd6e8; }
.gh-pill b { color: #f5d292; font-weight: 600; }
.gh-quest { position: absolute; top: 214px; right: 20px; width: 228px; padding: 9px 12px; border-radius: 12px; pointer-events: auto; cursor: pointer;
  background: rgba(24, 18, 40, .7); border: 1px solid rgba(243, 180, 208, .32); color: #f6ecf9; font-size: 12.5px; line-height: 1.35; backdrop-filter: blur(8px); }
.gh-quest small { display: block; font-family: 'Cinzel', serif; letter-spacing: .14em; font-size: 10px; color: #f3b4d0; margin-bottom: 3px; }
.gh-quest em { color: #f5d292; font-style: normal; margin-left: 4px; }
.gh-quest .gh-hint { display: block; opacity: .7; font-size: 11px; margin-top: 2px; }
.gh-stamina { position: absolute; width: 34px; height: 34px; transform: translate(-50%, -50%); transition: opacity .3s; opacity: 0; }
.gh-stamina.show { opacity: 1; }
.gh-stamina circle { fill: none; stroke-width: 4; }
.gh-stamina .bg { stroke: rgba(20, 14, 34, .55); }
.gh-stamina .fg { stroke: #ffe28a; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 50% 50%; transition: stroke .2s; }
.gh-stamina.low .fg { stroke: #ff7f9e; }
.gh-skills { position: absolute; right: 22px; bottom: 92px; display: grid; grid-template-columns: repeat(2, auto); gap: 10px; pointer-events: auto; align-items: end; }
.gh-skill { position: relative; width: 58px; height: 58px; border-radius: 50%; border: 2px solid rgba(245, 210, 146, .5);
  background: radial-gradient(circle at 35% 30%, rgba(90, 64, 140, .95), rgba(28, 18, 48, .95)); color: #fff; cursor: pointer;
  display: grid; place-items: center; font-size: 22px; box-shadow: 0 6px 18px rgba(0,0,0,.35); user-select: none; touch-action: none; }
.gh-skill.big { width: 70px; height: 70px; font-size: 28px; border-color: #f3b4d0; }
.gh-skill.small { width: 48px; height: 48px; font-size: 17px; }
.gh-skill .key { position: absolute; bottom: -4px; right: -4px; font: 600 10px 'DM Sans', sans-serif; background: #f5d292; color: #2a1c40;
  border-radius: 6px; padding: 1px 5px; }
.gh-skill .cd { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(rgba(10, 6, 20, .72) var(--p, 0%), transparent 0); }
.gh-skill .cdn { position: absolute; font: 700 15px 'DM Sans', sans-serif; text-shadow: 0 1px 4px #000; }
.gh-skill.ready { animation: ghReady .5s ease; }
@keyframes ghReady { 0% { transform: scale(1.18); } 100% { transform: scale(1); } }
.gh-frost { position: absolute; inset: 0; opacity: 0; transition: opacity .5s;
  background: radial-gradient(ellipse at center, transparent 45%, rgba(190, 225, 255, .55) 100%); }
.gh-frost.hit { opacity: 1; transition: opacity .05s; }
.partner-tag { position: fixed; left: 0; top: 0; z-index: 29; pointer-events: none; font: 600 12px 'DM Sans', sans-serif; color: #fff;
  background: rgba(40, 24, 64, .72); border: 1px solid rgba(243, 180, 208, .6); padding: 3px 9px; border-radius: 999px; white-space: nowrap; }
.partner-tag span { color: #ff9ec4; }
.fx-text-layer { position: fixed; inset: 0; pointer-events: none; z-index: 28; }
.fx-float { position: absolute; left: 0; top: 0; font: 800 18px 'DM Sans', sans-serif; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.55); }
.fx-bloom { color: #ffb3d6; } .fx-glow { color: #ffd27a; } .fx-xp { color: #c9f0ff; font-size: 14px; }
.fx-reaction { color: #fff; font-size: 24px; text-shadow: 0 0 10px #ff9ec4, 0 0 18px #ffd27a; }
#adventure { position: fixed; top: 76px; right: 18px; width: min(390px, calc(100vw - 36px)); max-height: calc(100vh - 154px); overflow-y: auto;
  padding: 20px 20px 22px; border-radius: 18px; border: 1px solid rgba(242, 229, 201, .24); background: rgba(24, 22, 40, .86);
  backdrop-filter: blur(18px); color: #f6ecf9; z-index: 40; font-family: 'DM Sans', sans-serif; box-shadow: 0 18px 50px rgba(0,0,0,.4); }
#adventure h2 { font-family: 'Cormorant Garamond', serif; font-size: 26px; margin: 2px 0 10px; font-weight: 500; }
#adventure .adv-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 14px; }
#adventure .adv-tab { padding: 7px 4px; border-radius: 10px; border: 1px solid rgba(214, 178, 255, .25); background: rgba(255,255,255,.04);
  color: #e3ccff; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
#adventure .adv-tab.active { border-color: #f5d292; color: #f5d292; background: rgba(245, 210, 146, .1); }
#adventure .adv-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 9px 11px; border-radius: 11px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.06); margin-bottom: 7px; font-size: 13.5px; }
#adventure .adv-row.done { opacity: .62; } #adventure .adv-row.done b { text-decoration: line-through; }
#adventure .adv-row.cur { border-color: rgba(243, 180, 208, .55); background: rgba(243, 180, 208, .08); }
#adventure .adv-row small { display: block; opacity: .7; font-size: 11.5px; margin-top: 2px; }
#adventure .adv-sub { opacity: .75; font-size: 12.5px; margin: 0 0 10px; line-height: 1.45; }
#adventure .adv-btn { padding: 9px 14px; border-radius: 11px; border: 1px solid #f5d292; background: rgba(245, 210, 146, .12); color: #f5d292;
  font: 600 13px 'DM Sans', sans-serif; cursor: pointer; }
#adventure .adv-btn.ghost { border-color: rgba(214, 178, 255, .35); color: #e3ccff; background: transparent; }
#adventure .adv-btn:disabled { opacity: .45; cursor: default; }
#adventure input { flex: 1; min-width: 0; padding: 9px 11px; border-radius: 10px; border: 1px solid rgba(214,178,255,.35); background: rgba(0,0,0,.25);
  color: #fff; font: 700 16px 'DM Sans', sans-serif; letter-spacing: .3em; text-transform: uppercase; }
#adventure .adv-code { font: 800 34px 'DM Sans', sans-serif; letter-spacing: .32em; color: #f5d292; text-align: center; margin: 6px 0; }
#adventure .adv-roles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
#adventure .adv-role { padding: 11px; border-radius: 12px; border: 1px solid rgba(214,178,255,.25); background: rgba(255,255,255,.04); color: #f6ecf9;
  cursor: pointer; text-align: left; font: 13px 'DM Sans', sans-serif; }
#adventure .adv-role.sel { border-color: #f3b4d0; background: rgba(243,180,208,.12); }
#adventure .adv-role b { display: block; font-size: 14px; margin-bottom: 2px; }
#adventure .adv-sw { width: 22px; height: 22px; border-radius: 50%; display: inline-block; vertical-align: middle; margin-right: 8px; border: 2px solid rgba(255,255,255,.35); }
#adventure .adv-close { position: absolute; top: 14px; right: 14px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(255,255,255,.2);
  background: transparent; color: #fff; cursor: pointer; font-size: 18px; }
#adventure .adv-err { color: #ff9ec4; font-size: 12.5px; min-height: 16px; margin-top: 6px; }
@media (max-width: 720px) {
  .gh-level { top: 92px; left: 12px; } .gh-xp { width: 80px; }
  .gh-quest { top: auto; bottom: 176px; right: 12px; width: 190px; font-size: 11.5px; }
  .gh-skills { right: 12px; bottom: 96px; }
}
`;

const ICONS = {
  girl: { basic: '❀', skill: '🌸', burst: '🌺' },
  boy: { basic: '✦', skill: '🏮', burst: '🌠' }
};

export function createHud(h) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'gameHud';
  root.innerHTML = `
    <div class="gh-level">
      <span class="gh-lv" id="ghLv">BLOOM LV 1</span>
      <div class="gh-xp" title="Bloom XP"><i id="ghXp"></i></div>
      <span class="gh-pill" id="ghCoop" title="Adventure book (B)">Solo · <b>B</b> to play together</span>
    </div>
    <div class="gh-quest" id="ghQuest" title="Open the Adventure book (B)"></div>
    <div class="gh-stamina" id="ghStamina"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="14"/><circle class="fg" id="ghStaminaFg" cx="18" cy="18" r="14" stroke-dasharray="88 88"/></svg></div>
    <div class="gh-skills" id="ghSkills">
      <button class="gh-skill small" data-act="jump" title="Jump / glide (Space)">⤒<span class="key">Space</span></button>
      <button class="gh-skill small" data-act="basic" title="Basic attack (click / X)"><span class="ic"></span><span class="cd"></span><span class="key">X</span></button>
      <button class="gh-skill" data-act="skill" title="Skill (Q)"><span class="ic"></span><span class="cd"></span><span class="cdn"></span><span class="key">Q</span></button>
      <button class="gh-skill big" data-act="burst" title="Burst (R)"><span class="ic"></span><span class="cd"></span><span class="cdn"></span><span class="key">R</span></button>
    </div>
    <div class="gh-frost" id="ghFrost"></div>`;
  document.body.appendChild(root);

  const adv = document.createElement('aside');
  adv.id = 'adventure';
  adv.hidden = true;
  adv.setAttribute('aria-label', 'Adventure book');
  adv.innerHTML = `
    <button class="adv-close" id="advClose" aria-label="Close">×</button>
    <p class="eyebrow" style="margin:0;font-family:Cinzel,serif;letter-spacing:.16em;font-size:11px;color:#f3b4d0">✦ ADVENTURE BOOK</p>
    <h2 id="advTitle">A Garden for Two</h2>
    <div class="adv-tabs">
      <button class="adv-tab active" data-tab="quest">Quest</button>
      <button class="adv-tab" data-tab="daily">Daily</button>
      <button class="adv-tab" data-tab="together">Together</button>
      <button class="adv-tab" data-tab="umbrella">Umbrella</button>
    </div>
    <div id="advBody"></div>`;
  document.body.appendChild(adv);

  const $ = (id) => document.getElementById(id);
  let tab = 'quest';
  let lastData = null;
  let role = 'girl';

  adv.querySelectorAll('.adv-tab').forEach((b) =>
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      adv.querySelectorAll('.adv-tab').forEach((x) => x.classList.toggle('active', x === b));
      render();
    })
  );
  $('advClose').onclick = () => api.closeAdventure();
  $('ghCoop').onclick = () => api.openAdventure('together');
  $('ghQuest').onclick = () => api.openAdventure('quest');

  // skill buttons (mouse + touch)
  root.querySelectorAll('.gh-skill').forEach((b) => {
    const act = b.dataset.act;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (act === 'jump') h.onJump?.();
      else h.onSkill?.(act);
    });
  });

  function render() {
    const d = lastData;
    const body = $('advBody');
    if (!d || !body) return;
    if (tab === 'quest') {
      const st = d.progress.quest;
      body.innerHTML =
        `<p class="adv-sub">A quest made for two. Co-op steps need both of you in the same room.</p>` +
        QUEST_STEPS.map((s, i) => {
          const done = st.done || i < st.step;
          const cur = !st.done && i === st.step;
          const have = Math.min(s.goal || 1, (d.progress.achieved || {})[s.id] || 0);
          const prog = !done && s.goal ? ` · ${have}/${s.goal}` : '';
          return `<div class="adv-row ${done ? 'done' : ''} ${cur ? 'cur' : ''}"><div><b>${i + 1}. ${s.title}</b>${prog}${cur ? `<small>${s.hint}</small>` : ''}</div><span>${done ? '✓' : s.coop ? '♡' : ''}</span></div>`;
        }).join('') +
        `<p class="adv-sub" style="margin-top:12px">Collected: ${d.counts.crystals[0]}/${d.counts.crystals[1]} frost crystals · ${d.counts.letters[0]}/${d.counts.letters[1]} lost letters · ${d.counts.motes[1] - d.counts.motes[0]}/${d.counts.motes[1]} motes today</p>`;
    } else if (tab === 'daily') {
      const dl = d.progress.dailies;
      body.innerHTML =
        `<p class="adv-sub">Three small tasks, new every day. Finish all three for a bonus.</p>` +
        dl.tasks.map((t) => `<div class="adv-row ${t.done ? 'done' : ''}"><div><b>${t.text}</b></div><span>${t.progress}/${t.goal}</span></div>`).join('') +
        `<div class="adv-row ${dl.bonus ? 'done' : ''}"><div><b>Daily bonus</b><small>+80 Bloom XP</small></div><span>${dl.bonus ? '✓' : '…'}</span></div>`;
    } else if (tab === 'together') {
      const r = d.room;
      body.innerHTML = `
        <p class="adv-sub">Who are you playing as?</p>
        <div class="adv-roles">
          <button class="adv-role ${role === 'girl' ? 'sel' : ''}" data-role="girl"><b>She 🌸</b>Petal magic: gusts &amp; blossom storms</button>
          <button class="adv-role ${role === 'boy' ? 'sel' : ''}" data-role="boy"><b>He 🏮</b>Lantern light: sparks &amp; starfall</button>
        </div>
        ${
          r.code
            ? `<p class="adv-sub">Your room code. Send it to your partner:</p>
               <div class="adv-code">${r.code}</div>
               <div style="display:flex;gap:8px;justify-content:center;margin-bottom:10px">
                 <button class="adv-btn" id="advCopy">Copy invite link</button>
                 <button class="adv-btn ghost" id="advLeave">Leave room</button>
               </div>
               <p class="adv-sub" style="text-align:center">${r.partner ? '♡ Your partner is here' : 'Waiting for your partner to join…'}${r.mode === 'local' ? '<br><small>(Local room: only works between tabs of this browser)</small>' : ''}</p>`
            : `<div style="display:flex;gap:8px;margin-bottom:12px">
                 <button class="adv-btn" id="advCreate" style="flex:1">Create a room</button>
               </div>
               <p class="adv-sub">…or join your partner's room:</p>
               <div style="display:flex;gap:8px"><input id="advCode" maxlength="5" placeholder="CODE" value="${r.prefill || ''}"/><button class="adv-btn" id="advJoin">Join</button></div>`
        }
        <div class="adv-err" id="advErr">${r.error || ''}</div>
        ${r.online ? '' : '<p class="adv-sub" style="margin-top:8px">Online rooms switch on once the Firebase config is added. Until then, rooms connect two tabs in this browser.</p>'}`;
      body.querySelectorAll('.adv-role').forEach((b) => (b.onclick = () => h.onRole?.(b.dataset.role)));
      $('advCreate') && ($('advCreate').onclick = () => h.onCreate?.());
      $('advJoin') && ($('advJoin').onclick = () => h.onJoin?.($('advCode').value));
      $('advCode') && $('advCode').addEventListener('keydown', (e) => e.key === 'Enter' && h.onJoin?.($('advCode').value));
      $('advLeave') && ($('advLeave').onclick = () => h.onLeave?.());
      $('advCopy') &&
        ($('advCopy').onclick = () => {
          const link = `${location.origin}${location.pathname}?room=${r.code}`;
          navigator.clipboard?.writeText(link).then(
            () => ($('advCopy').textContent = 'Copied ✓'),
            () => ($('advCopy').textContent = link)
          );
        });
    } else if (tab === 'umbrella') {
      body.innerHTML =
        `<p class="adv-sub">Gliding umbrellas unlock as your Bloom Level grows.</p>` +
        UMBRELLA_COLORS.map((u) => {
          const locked = d.progress.level < u.level;
          const sel = d.progress.umbrella === u.id;
          return `<div class="adv-row ${sel ? 'cur' : ''}"><div><span class="adv-sw" style="background:${u.canopy}"></span><b style="display:inline">${u.name}</b>${locked ? `<small>Unlocks at Bloom Lv ${u.level}</small>` : ''}</div>${
            locked ? '<span>🔒</span>' : `<button class="adv-btn ${sel ? '' : 'ghost'}" data-umb="${u.id}">${sel ? 'Using' : 'Use'}</button>`
          }</div>`;
        }).join('');
      body.querySelectorAll('[data-umb]').forEach((b) => (b.onclick = () => h.onUmbrella?.(b.dataset.umb)));
    }
  }

  const api = {
    get adventureOpen() {
      return !adv.hidden;
    },
    openAdventure(t) {
      if (t) {
        tab = t;
        adv.querySelectorAll('.adv-tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === t));
      }
      adv.hidden = false;
      h.onOpen?.();
      render();
    },
    closeAdventure() {
      adv.hidden = true;
    },
    toggleAdventure() {
      if (adv.hidden) api.openAdventure();
      else api.closeAdventure();
    },
    setData(data) {
      lastData = data;
      role = data.role;
      const p = data.progress;
      $('ghLv').textContent = `BLOOM LV ${p.level}`;
      $('ghXp').style.width = `${Math.min(100, (p.xp / xpForLevel(p.level)) * 100)}%`;
      const q = data.quest;
      $('ghQuest').innerHTML = `<small>✦ A GARDEN FOR TWO</small>${q.title}<em>${q.progress || ''}</em>${q.hint ? `<span class="gh-hint">${q.hint}</span>` : ''}`;
      const r = data.room;
      const pill = $('ghCoop');
      pill.classList.toggle('on', !!r.partner);
      const touch = matchMedia('(pointer: coarse)').matches;
      pill.innerHTML = r.code
        ? `Room <b>${r.code}</b> · ${r.partner ? '♡ together' : 'waiting…'}`
        : touch
          ? 'Solo · <b>tap</b> to play together'
          : 'Solo · <b>B</b> to play together';
      const icons = ICONS[role] || ICONS.girl;
      root.querySelector('[data-act="basic"] .ic').textContent = icons.basic;
      root.querySelector('[data-act="skill"] .ic').textContent = icons.skill;
      root.querySelector('[data-act="burst"] .ic').textContent = icons.burst;
      root.querySelector('[data-act="skill"]').title = `${KITS[role].skill.name} (Q)`;
      root.querySelector('[data-act="burst"]').title = `${KITS[role].burst.name} (R)`;
      root.querySelector('[data-act="basic"]').title = `${KITS[role].basic.name} (click / X)`;
      if (!adv.hidden) render();
    },
    setError(msg) {
      if (lastData) lastData.room.error = msg;
      const el = $('advErr');
      if (el) el.textContent = msg || '';
    },
    setCooldowns(cds) {
      const kit = KITS[role];
      for (const which of ['basic', 'skill', 'burst']) {
        const b = root.querySelector(`[data-act="${which}"]`);
        const left = cds[which];
        const pct = left > 0 ? (left / kit[which].cd) * 100 : 0;
        b.querySelector('.cd').style.setProperty('--p', `${pct}%`);
        const n = b.querySelector('.cdn');
        if (n) n.textContent = left > 0.05 ? Math.ceil(left) : '';
        if (b.dataset.wasCd === '1' && left <= 0) {
          b.classList.remove('ready');
          void b.offsetWidth;
          b.classList.add('ready');
        }
        b.dataset.wasCd = left > 0 ? '1' : '0';
      }
    },
    setStamina(value, max, sx, sy, show) {
      const el = $('ghStamina');
      el.classList.toggle('show', show);
      el.classList.toggle('low', value < max * 0.25);
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
      $('ghStaminaFg').setAttribute('stroke-dasharray', `${(value / max) * 88} 88`);
    },
    frostHit() {
      const f = $('ghFrost');
      f.classList.add('hit');
      setTimeout(() => f.classList.remove('hit'), 120);
    }
  };
  return api;
}
