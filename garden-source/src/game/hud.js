// ============================================================================
// GAME HUD — stamina ring, skill buttons, Bloom Level, Party pill, quest line,
// and the Adventure Log (B): Party · Hangout · Quest · Daily · Umbrella
// ============================================================================
import { QUEST_STEPS, xpForLevel } from './progress.js';
import { UMBRELLA_COLORS } from './abilities.js';
import { KITS } from './combat.js';
import { ROLES, roleInfo } from './roles.js';
import { EMOTES, TEA_DECKS } from './hangout.js';

const CSS = `
#gameHud { position: fixed; inset: 0; pointer-events: none; z-index: 30; font-family: 'DM Sans', system-ui, sans-serif; }
body:not(.playing) #gameHud { visibility: hidden; }
.gh-level { position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: none; }
.gh-lv-row { display: flex; align-items: baseline; gap: 8px; }
.gh-lv { font-family: 'Cinzel', serif; font-size: 11px; font-weight: 600; letter-spacing: .12em; color: #fff6e0;
  text-shadow: 0 1px 6px rgba(8, 12, 22, 0.92); }
.gh-xp { width: 210px; height: 5px; border-radius: 99px; background: rgba(16, 20, 30, 0.56); border: 1px solid rgba(255, 255, 255, 0.22); overflow: hidden; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.32); }
.gh-xp i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #98e8c8, #f5d292); transition: width .4s; }
.gh-party-dock { position: absolute; top: 68px; right: 18px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; pointer-events: auto; }
.gh-pill { font-size: 11.5px; color: #fff8ee; background: linear-gradient(270deg, rgba(20, 24, 36, 0.62), rgba(20, 24, 36, 0.22)); border: none; border-right: 2.5px solid rgba(245, 210, 146, 0.78);
  padding: 6px 12px; border-radius: 10px 4px 4px 10px; cursor: pointer; backdrop-filter: blur(8px); text-shadow: 0 1px 4px rgba(0,0,0,0.7); transition: background .18s; }
.gh-pill:hover { background: rgba(245, 210, 146, 0.24); }
.gh-pill.on { border-right-color: #8be9fd; color: #ebfcff; }
.gh-pill b { color: #f5d292; font-weight: 600; }
.gh-quest { position: absolute; top: 132px; left: 18px; width: 224px; padding: 8px 12px; border-radius: 4px 10px 10px 4px; pointer-events: auto; cursor: pointer;
  background: linear-gradient(90deg, rgba(20, 24, 36, 0.58), rgba(20, 24, 36, 0.14)); border: none; border-left: 2.5px solid #f5d292; color: #fff8ee; font-size: 12px; line-height: 1.35; backdrop-filter: blur(6px); text-shadow: 0 1px 5px rgba(8,12,22,0.82); }
.gh-quest small { display: block; font-family: 'Cinzel', serif; letter-spacing: .14em; font-size: 9.5px; color: #f5d292; margin-bottom: 2px; }
.gh-quest em { color: #9eeaff; font-style: normal; margin-left: 4px; }
.gh-quest .gh-hint { display: block; opacity: .78; font-size: 10.5px; margin-top: 2px; }
.gh-stamina { position: absolute; width: 34px; height: 34px; transform: translate(-50%, -50%); transition: opacity .3s; opacity: 0; }
.gh-stamina.show { opacity: 1; }
.gh-stamina circle { fill: none; stroke-width: 4; }
.gh-stamina .bg { stroke: rgba(20, 14, 34, .55); }
.gh-stamina .fg { stroke: #ffe28a; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 50% 50%; transition: stroke .2s; }
.gh-stamina.low .fg { stroke: #ff7f9e; }
.gh-skills { position: absolute; right: 20px; bottom: 18px; display: grid; grid-template-columns: repeat(2, auto); gap: 9px; pointer-events: auto; align-items: end; }
.gh-skill { position: relative; width: 52px; height: 52px; border-radius: 50%; border: 1.5px solid rgba(245, 210, 146, .52);
  background: radial-gradient(circle at 35% 30%, rgba(44, 52, 70, .68), rgba(18, 22, 34, .78)); color: #fff; cursor: pointer;
  display: grid; place-items: center; font-size: 20px; box-shadow: 0 6px 16px rgba(0,0,0,.28); backdrop-filter: blur(8px); user-select: none; touch-action: none; }
.gh-skill.big { width: 62px; height: 62px; font-size: 25px; border-color: rgba(245, 210, 146, .78); }
.gh-skill.small { width: 44px; height: 44px; font-size: 16px; }
.gh-skill .key { position: absolute; bottom: -4px; right: -3px; font: 600 9.5px 'DM Sans', sans-serif; background: rgba(20, 24, 34, .92); color: #f5d292;
  border: 1px solid rgba(245, 210, 146, .48); border-radius: 5px; padding: 1px 4px; }
.gh-skill .cd { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(rgba(10, 6, 20, .72) var(--p, 0%), transparent 0); }
.gh-skill .cdn { position: absolute; font: 700 14px 'DM Sans', sans-serif; text-shadow: 0 1px 4px #000; }
.gh-skill.ready { animation: ghReady .5s ease; }
@keyframes ghReady { 0% { transform: scale(1.16); } 100% { transform: scale(1); } }
.gh-frost { position: absolute; inset: 0; opacity: 0; transition: opacity .5s;
  background: radial-gradient(ellipse at center, transparent 45%, rgba(190, 225, 255, .55) 100%); }
.gh-frost.hit { opacity: 1; transition: opacity .05s; }
.partner-tag { position: fixed; left: 0; top: 0; z-index: 29; pointer-events: none; font: 600 12px 'DM Sans', sans-serif; color: #fff;
  background: rgba(20, 24, 36, .74); border: 1px solid rgba(245, 210, 146, .52); padding: 3px 10px; border-radius: 999px; white-space: nowrap; }
.partner-tag span { color: #f5d292; }
.fx-text-layer { position: fixed; inset: 0; pointer-events: none; z-index: 28; }
.fx-float { position: absolute; left: 0; top: 0; font: 800 18px 'DM Sans', sans-serif; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.55); }
.fx-bloom { color: #ffb3d6; } .fx-glow { color: #ffd27a; } .fx-xp { color: #c9f0ff; font-size: 14px; }
.fx-reaction { color: #fff; font-size: 24px; text-shadow: 0 0 10px #8be9fd, 0 0 18px #ffd27a; }
#adventure { color: #f6ecf9; font-family: 'DM Sans', sans-serif; }
#adventure .adv-head { position: relative; flex-shrink: 0; padding: 15px 18px 10px; background: rgba(20, 24, 34, 0.96); border-bottom: 1px solid rgba(242, 229, 201, 0.16); }
#adventure h2 { font-family: 'Cormorant Garamond', serif; font-size: 25px; margin: 2px 0 0; font-weight: 500; }
#adventure .adv-tabs { flex-shrink: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; padding: 10px 18px 6px; background: rgba(20, 24, 34, 0.5); }
#adventure #advBody { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 10px 18px 18px; scrollbar-width: thin; }
#adventure .adv-tab { padding: 7px 3px; border-radius: 10px; border: 1px solid rgba(214, 178, 255, .25); background: rgba(255,255,255,.04);
  color: #e3ccff; font: 600 11.5px 'DM Sans', sans-serif; cursor: pointer; }
#adventure .adv-tab.active { border-color: #f5d292; color: #f5d292; background: rgba(245, 210, 146, .12); }
#adventure .adv-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 9px 11px; border-radius: 11px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.06); margin-bottom: 7px; font-size: 13px; }
#adventure .adv-row.done { opacity: .62; } #adventure .adv-row.done b { text-decoration: line-through; }
#adventure .adv-row.cur { border-color: rgba(245, 210, 146, .55); background: rgba(245, 210, 146, .08); }
#adventure .adv-row small { display: block; opacity: .72; font-size: 11.5px; margin-top: 2px; }
#adventure .adv-sub { opacity: .78; font-size: 12.5px; margin: 0 0 8px; line-height: 1.45; }
#adventure .adv-sec { font-family: 'Cinzel', serif; font-size: 10.5px; letter-spacing: .14em; color: #f5d292; margin: 12px 0 6px; text-transform: uppercase; }
#adventure .adv-btn { padding: 8px 13px; border-radius: 10px; border: 1px solid #f5d292; background: rgba(245, 210, 146, .13); color: #f5d292;
  font: 600 12.5px 'DM Sans', sans-serif; cursor: pointer; }
#adventure .adv-btn.ghost { border-color: rgba(214, 178, 255, .32); color: #e3ccff; background: transparent; }
#adventure .adv-btn:disabled { opacity: .45; cursor: default; }
#adventure input.code-in { flex: 1; min-width: 0; padding: 9px 11px; border-radius: 10px; border: 1px solid rgba(214,178,255,.35); background: rgba(0,0,0,.28);
  color: #fff; font: 700 16px 'DM Sans', sans-serif; letter-spacing: .3em; text-transform: uppercase; }
#adventure input.name-in { flex: 1; min-width: 0; padding: 8px 11px; border-radius: 10px; border: 1px solid rgba(245,210,146,.38); background: rgba(0,0,0,.28);
  color: #fff; font: 500 13.5px 'DM Sans', sans-serif; }
#adventure .adv-code { font: 800 32px 'DM Sans', sans-serif; letter-spacing: .3em; color: #f5d292; text-align: center; margin: 6px 0; }
#adventure .adv-roles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
#adventure .adv-role { padding: 10px 11px; border-radius: 12px; border: 1px solid rgba(214,178,255,.25); background: rgba(255,255,255,.04); color: #f6ecf9;
  cursor: pointer; text-align: left; font: 12.5px 'DM Sans', sans-serif; }
#adventure .adv-role.sel { border-color: #f5d292; background: rgba(245,210,146,.12); }
#adventure .adv-role b { display: block; font-size: 13.5px; margin-bottom: 2px; color: #fff; }
#adventure .adv-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 8px; }
#adventure .adv-sw { width: 22px; height: 22px; border-radius: 50%; display: inline-block; vertical-align: middle; margin-right: 8px; border: 2px solid rgba(255,255,255,.35); }
#adventure .adv-close { position: absolute; top: 14px; right: 14px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(255,255,255,.2);
  background: transparent; color: #fff; cursor: pointer; font-size: 18px; display: grid; place-items: center; padding: 0; min-height: 0; }
#adventure .adv-err { color: #ff9ec4; font-size: 12.5px; min-height: 16px; margin-top: 6px; }
#adventure .adv-chatlog { max-height: 96px; overflow-y: auto; padding: 7px 9px; border-radius: 10px; background: rgba(0,0,0,.24); font-size: 12px; margin-top: 8px; }
#adventure .adv-chatlog div { margin-bottom: 3px; line-height: 1.35; }
@media (max-width: 720px) {
  .gh-level { bottom: 12px; }
  .gh-xp { width: 132px; }
  .gh-party-dock { top: 52px; right: 10px; }
  .gh-quest { top: 92px; left: 10px; width: 175px; font-size: 11px; padding: 6px 9px; }
  .gh-skills { right: 10px; bottom: 16px; gap: 7px; }
  .gh-skill { width: 46px; height: 46px; font-size: 18px; }
  .gh-skill.big { width: 54px; height: 54px; font-size: 22px; }
  .gh-skill.small { width: 40px; height: 40px; font-size: 15px; }
}
`;

const ICONS = {
  girl: { basic: '❀', skill: '🌸', burst: '🌺' },
  boy: { basic: '✦', skill: '🏮', burst: '🌠' }
};

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function createHud(h) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'gameHud';
  root.innerHTML = `
    <div class="gh-party-dock">
      <span class="gh-pill" id="ghCoop" title="Party & Hangout (B)">Solo · <b>B</b> Party</span>
    </div>
    <div class="gh-quest" id="ghQuest" title="Open Adventure Log (B)"></div>
    <div class="gh-level">
      <div class="gh-lv-row"><span class="gh-lv" id="ghLv">LV 1</span></div>
      <div class="gh-xp" title="Bloom XP"><i id="ghXp"></i></div>
    </div>
    <div class="gh-stamina" id="ghStamina"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="14"/><circle class="fg" id="ghStaminaFg" cx="18" cy="18" r="14" stroke-dasharray="88 88"/></svg></div>
    <div class="gh-skills" id="ghSkills">
      <button class="gh-skill small" data-act="jump" title="Jump / glide (Space)">⤒<span class="key">Space</span></button>
      <button class="gh-skill small" data-act="basic" title="Basic skill (click / X)"><span class="ic"></span><span class="cd"></span><span class="key">X</span></button>
      <button class="gh-skill" data-act="skill" title="Skill (Q)"><span class="ic"></span><span class="cd"></span><span class="cdn"></span><span class="key">Q</span></button>
      <button class="gh-skill big" data-act="burst" title="Burst (R)"><span class="ic"></span><span class="cd"></span><span class="cdn"></span><span class="key">R</span></button>
    </div>
    <div class="gh-frost" id="ghFrost"></div>`;
  document.body.appendChild(root);

  const adv = document.createElement('aside');
  adv.id = 'adventure';
  adv.hidden = true;
  adv.setAttribute('aria-label', 'Adventure Log');
  adv.innerHTML = `
    <div class="adv-head">
      <button class="adv-close" id="advClose" aria-label="Close">×</button>
      <p class="eyebrow" style="margin:0;font-family:Cinzel,serif;letter-spacing:.16em;font-size:10.5px;color:#f5d292">✦ REALM JOURNAL</p>
      <h2 id="advTitle">Blossom Realm</h2>
    </div>
    <div class="adv-tabs">
      <button class="adv-tab active" data-tab="together">Party</button>
      <button class="adv-tab" data-tab="hangout">Hangout</button>
      <button class="adv-tab" data-tab="quest">Quest</button>
      <button class="adv-tab" data-tab="daily">Daily</button>
      <button class="adv-tab" data-tab="umbrella">Umbrella</button>
    </div>
    <div id="advBody"></div>`;
  document.body.appendChild(adv);

  const $ = (id) => document.getElementById(id);
  let tab = 'together';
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

    if (tab === 'together') {
      const r = d.room;
      // keep whatever is being typed (and the caret) across re-renders
      const typed = { code: $('advCode')?.value, name: $('advName')?.value, focus: document.activeElement?.id };
      queueMicrotask(() => {
        if (typed.code && $('advCode') && !$('advCode').value) $('advCode').value = typed.code;
        if (typed.name !== undefined && $('advName') && typed.focus === 'advName') $('advName').value = typed.name;
        if ((typed.focus === 'advCode' || typed.focus === 'advName') && $(typed.focus)) {
          const el = $(typed.focus);
          el.focus();
          el.setSelectionRange?.(el.value.length, el.value.length);
        }
      });
      const curName = d.progress.playerName || '';
      const chatRows = (d.chatHistory || [])
        .slice(-6)
        .map((m) => `<div><b style="color:${m.self ? '#f5d292' : '#8be9fd'}">${esc(m.from)}:</b> ${esc(m.text)}</div>`)
        .join('');

      body.innerHTML = `
        <div class="adv-sec" style="margin-top:2px">Your Name &amp; Character</div>
        <div style="display:flex;gap:7px;margin-bottom:10px">
          <input id="advName" class="name-in" maxlength="20" placeholder="Enter your display name…" value="${esc(curName)}" />
          <button class="adv-btn" id="advSaveName">Save</button>
        </div>
        <div class="adv-roles">
          ${Object.entries(ROLES)
            .map(([id, r]) => `<button class="adv-role ${role === id ? 'sel' : ''}" data-role="${id}" aria-pressed="${role === id}"><b>${esc(r.title)}</b>${esc(r.skills)}</button>`)
            .join('')}
        </div>
        <div class="adv-sec">Online Co-op Room</div>
        ${
          r.code
            ? `<p class="adv-sub">${r.shared ? 'Shared room with its own save — progress here is separate from your normal garden and kept for next time. Anyone with this code can join:' : 'Share this room code or invite link:'}</p>
               <div class="adv-code">${r.code}</div>
               <div style="display:flex;gap:8px;justify-content:center;margin-bottom:10px">
                 <button class="adv-btn" id="advCopy">Copy invite link</button>
                 <button class="adv-btn ghost" id="advLeave">${r.shared ? 'Leave (back to my garden)' : 'Leave room'}</button>
               </div>
               <p class="adv-sub" style="text-align:center">${
                 r.partner ? `✦ Connected with <b>${esc(r.partnerName || 'Traveler')}</b>` : 'Waiting for your friend to join…'
               }${r.mode === 'local' ? '<br><small>(Local room: connects tabs in this browser)</small>' : ''}</p>`
            : `<div style="display:flex;gap:8px;margin-bottom:10px">
                 <button class="adv-btn" id="advCreate" style="flex:1">Create a room</button>
               </div>
               <p class="adv-sub">…or enter a 5-letter room code:</p>
               <div style="display:flex;gap:8px"><input id="advCode" class="code-in" maxlength="5" placeholder="CODE" value="${esc(r.prefill || '')}"/><button class="adv-btn" id="advJoin">Join</button></div>`
        }
        <div class="adv-err" id="advErr">${esc(r.error || '')}</div>
        ${chatRows ? `<div class="adv-sec">Recent Chat (press Enter in garden)</div><div class="adv-chatlog">${chatRows}</div>` : ''}`;

      const saveNameNow = () => {
        const val = $('advName')?.value || '';
        h.onNameChange?.(val);
        const btn = $('advSaveName');
        if (btn) btn.textContent = 'Saved ✓';
      };
      $('advSaveName')?.addEventListener('click', saveNameNow);
      $('advName')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          saveNameNow();
        }
      });
      body.querySelectorAll('.adv-role').forEach((b) => (b.onclick = () => h.onRole?.(b.dataset.role)));
      $('advCreate') &&
        ($('advCreate').onclick = () => {
          if ($('advName')?.value) h.onNameChange?.($('advName').value);
          h.onCreate?.();
        });
      // read the code BEFORE saving the name: saving re-renders this panel and would empty the field
      const joinNow = () => {
        const code = $('advCode')?.value || '';
        if ($('advName')?.value) h.onNameChange?.($('advName').value);
        h.onJoin?.(code);
      };
      $('advJoin') && ($('advJoin').onclick = joinNow);
      $('advCode') &&
        $('advCode').addEventListener('keydown', (e) => {
          if (e.key === 'Enter') joinNow();
        });
      $('advLeave') && ($('advLeave').onclick = () => h.onLeave?.());
      $('advCopy') &&
        ($('advCopy').onclick = () => {
          const link = `${location.origin}${location.pathname}?room=${r.code}`;
          navigator.clipboard?.writeText(link).then(
            () => ($('advCopy').textContent = 'Copied ✓'),
            () => ($('advCopy').textContent = link)
          );
        });
    } else if (tab === 'hangout') {
      const spiritFollowing = !!d.spiritFollowing;
      body.innerHTML = `
        <p class="adv-sub">Synced activities, mini-games &amp; conversation decks for hanging out together.</p>
        <div class="adv-sec">🍵 Tea &amp; Talk Card Decks (Synced)</div>
        <div class="adv-grid2">
          ${Object.entries(TEA_DECKS)
            .map(([k, dk]) => `<button class="adv-btn ghost" data-deck="${k}" style="text-align:left">${dk.label}</button>`)
            .join('')}
        </div>
        ${d.festival ? `<div class="adv-sec">🎄 Winter Festival</div>
        <div class="adv-row"><div><b>🎄 Decorate the Christmas Tree</b><small>${d.festival.star ? 'Star placed — Merry Christmas ✦' : `Ornaments ${d.festival.found}/${d.festival.total} found · ${d.festival.hung}/${d.festival.total} hung${d.festival.carrying ? ` · carrying ${d.festival.carrying}` : ''}`}</small></div><button class="adv-btn" id="xmTreeBtn">Go to Tree</button></div>
        ${d.snowman ? `<div class="adv-row"><div><b>⛄ Build a Snowman</b><small>${d.snowman.done ? 'Built — dress him up together (E beside him)' : `${d.snowman.parts}/3 snowballs stacked · roll them from the snow drifts`}</small></div><button class="adv-btn ghost" id="xmSnowBtn">Go</button></div>` : ''}
        <div class="adv-row"><div><b>🎁 Gift Exchange</b><small>${d.festival.giftForMe ? 'A gift is waiting for you under the tree!' : d.festival.myGift === 'waiting' ? 'Your gift is waiting under the tree' : d.festival.myGift === 'opened' ? 'Your gift was unwrapped ✦' : 'Wrap a message for your friend'}</small></div><button class="adv-btn ${d.festival.giftForMe ? '' : 'ghost'}" id="xmGiftBtn">${d.festival.giftForMe ? 'Unwrap' : d.festival.myGift === 'waiting' ? 'Rewrap' : 'Wrap'}</button></div>` : ''}
        <div class="adv-sec">🌿 Garden Activities</div>
        ${[
          ['🌱', 'plot', 'Your Garden Plot', [['go', 'Go']]],
          ['🎣', 'fishing', 'Fishing', [['go', 'Go'], ['book', 'Book']]],
          ['🥣', 'cooking', 'The Little Kitchen', [['go', 'Go']]],
          ['🎲', 'yut', 'Yutnori', [['go', 'Go']]],
          ['📷', 'photo', 'Photo Mode', [['photo', 'Open'], ['album', 'Album']]]
        ]
          .map(([icon, id, name, acts]) => `<div class="adv-row"><div><b>${icon} ${name}</b><small>${esc(d.activities?.[id])}</small></div><div style="display:flex;gap:6px">${acts.map(([a, label], i) => `<button class="adv-btn ${i ? 'ghost' : ''}" data-activity="${a}:${id}">${label}</button>`).join('')}</div></div>`)
          .join('')}
        <div class="adv-sec">🎮 Realm Mini-Games &amp; Activities</div>
        <div class="adv-row"><div><b>🦢 Moonlight Swan Lake (2-Seater)</b><small>${d.inSwanBoat ? 'Currently cruising Moonlight Lake' : ({ pier: 'Boat is docked at the Pier', island: 'Boat is moored at Moon Island', lake: 'Boat is drifting out on the lake', coming: 'Boat is gliding to its dock…' }[d.boatWhere] || 'Pedal past lotus lanterns to Moon Island') + (d.boatBusy ? ' · your friend is aboard' : '')}</small></div><div style="display:flex;gap:6px">${d.inSwanBoat ? '' : '<button class="adv-btn ghost" id="mgCallBoatBtn" title="Ring for the empty boat to come to the nearest dock">🔔 Call</button>'}<button class="adv-btn ghost" id="mgResetBoatBtn" title="Boat stuck? Put it back at the pier">↺ Reset</button><button class="adv-btn" id="mgSwanBtn">${d.inSwanBoat ? 'Dock at Pier' : 'Visit Pier'}</button></div></div>
        <div class="adv-row"><div><b>🔥 Moon Island Campfire</b><small>${d.campfire || 'Sail to the island, light the fire &amp; roast marshmallows'}</small></div><button class="adv-btn" id="mgCampBtn">${d.inSwanBoat ? 'Sail There' : 'Go via Boat'}</button></div>
        <div class="adv-row"><div><b>🎈 Hot Air Balloon (2-Seater)</b><small>${d.inBalloon ? 'Currently soaring above Blossom Valley' : 'Lift off together high above the cherry blossom valley'}</small></div><button class="adv-btn" id="mgBalloonBtn">${d.inBalloon ? 'Land at Pad' : 'Visit Pad'}</button></div>
        <div class="adv-row"><div><b>🙈 Hide &amp; Seek</b><small>${d.hideSeek?.active ? (d.hideSeek.role === 'seeker' ? 'You are seeking…' : 'You are hiding…') : d.room?.partner ? `Blend in as a bush, rock, lantern…${d.hideSeek?.score.me || d.hideSeek?.score.friend ? ` · You ${d.hideSeek.score.me} : ${d.hideSeek.score.friend}` : ''}` : 'Needs your friend in the room'}</small>${d.hideSeek?.active || !d.room?.partner ? '' : `<span style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px" role="group" aria-label="Where to play">${(d.hideSeek?.areas || []).map((a) => `<button class="adv-btn ${a.id === d.hideSeek.area ? '' : 'ghost'}" data-hs-area="${a.id}" aria-pressed="${a.id === d.hideSeek.area}" style="padding:5px 9px;font-size:12px">${a.label}</button>`).join('')}</span>`}</div><div style="display:flex;gap:6px">${d.hideSeek?.active ? '<button class="adv-btn ghost" id="hsStopBtn">Stop</button>' : '<button class="adv-btn" id="hsSeekBtn">I seek</button><button class="adv-btn ghost" id="hsHideBtn">I hide</button>'}</div></div>
        <div class="adv-row"><div><b>🍵 Tea Ceremony</b><small>Sit at the tea-house table and press E · whisk, pour &amp; sip in rhythm</small></div><button class="adv-btn ghost" id="teaGoBtn">Go</button></div>
        <div class="adv-row"><div><b>✦ Draw Constellations</b><small>${d.constellations ? `${d.constellations} in your night sky · ` : ''}Stargazing blanket north of the lake</small></div><button class="adv-btn ghost" id="starGoBtn">Go</button></div>
        <div class="adv-row"><div><b>🌠 Starfall Catch (60s)</b><small>Catch 18 low &amp; sky stars across the garden</small></div><button class="adv-btn" id="mgStarBtn">Start</button></div>
        <div class="adv-row"><div><b>🏁 Sky-Ring Parkour Race</b><small>10-gate sprint &amp; glide course to the Shrine</small></div><button class="adv-btn" id="mgRaceBtn">Race</button></div>
        <div class="adv-row"><div><b>⚔ Guardian Trial (3 Waves)</b><small>Co-op arena + Giant Frost Sovereign Boss</small></div><button class="adv-btn" id="mgTrialBtn">Summon</button></div>
        <div class="adv-sec">👻 Shy Spirit &amp; Quick Emotes</div>
        <div class="adv-row">
          <div><b>Little Garden Spirit</b><small>${spiritFollowing ? 'Currently floating beside you' : 'Resting quietly at its home lantern'}</small></div>
          <button class="adv-btn ${spiritFollowing ? '' : 'ghost'}" id="advSpiritBtn">${spiritFollowing ? 'Let Rest' : 'Call Spirit'}</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
          ${EMOTES.map((e) => `<button class="adv-btn ghost" data-trig-emote="${e.id}" style="padding:6px 10px">${e.icon} ${e.label}</button>`).join('')}
        </div>`;

      body.querySelectorAll('[data-deck]').forEach((b) => {
        b.onclick = () => {
          h.onDrawTea?.(b.dataset.deck);
          api.closeAdventure();
        };
      });
      $('mgSwanBtn').onclick = () => {
        if (d.inSwanBoat) h.onBoardOrLeaveSwanBoat?.();
        else h.onGoSwanLake?.();
        api.closeAdventure();
      };
      $('xmTreeBtn') &&
        ($('xmTreeBtn').onclick = () => {
          h.onGoXmasTree?.();
          api.closeAdventure();
        });
      $('xmSnowBtn') &&
        ($('xmSnowBtn').onclick = () => {
          h.onGoSnowman?.();
          api.closeAdventure();
        });
      $('xmGiftBtn') &&
        ($('xmGiftBtn').onclick = () => {
          api.closeAdventure();
          if (d.festival?.giftForMe) h.onGoXmasTree?.();
          else h.onWriteGift?.();
        });
      body.querySelectorAll('[data-activity]').forEach((b) => {
        b.onclick = () => {
          const [what, id] = b.dataset.activity.split(':');
          api.closeAdventure();
          ({ go: () => h.onGoActivity?.(id), book: () => h.onFishBook?.(), photo: () => h.onPhoto?.(), album: () => h.onAlbum?.() })[what]();
        };
      });
      $('hsSeekBtn') && ($('hsSeekBtn').onclick = () => (h.onHideSeek?.(true), api.closeAdventure()));
      $('hsHideBtn') && ($('hsHideBtn').onclick = () => (h.onHideSeek?.(false), api.closeAdventure()));
      body.querySelectorAll('[data-hs-area]').forEach((b) => (b.onclick = () => h.onHideSeekArea?.(b.dataset.hsArea)));
      $('hsStopBtn') && ($('hsStopBtn').onclick = () => (h.onHideSeekStop?.(), api.closeAdventure()));
      $('teaGoBtn') && ($('teaGoBtn').onclick = () => (h.onGoTeaTable?.(), api.closeAdventure()));
      $('starGoBtn') && ($('starGoBtn').onclick = () => (h.onGoStargaze?.(), api.closeAdventure()));
      $('mgResetBoatBtn').onclick = () => {
        h.onResetBoat?.();
        api.closeAdventure();
      };
      $('mgCallBoatBtn') &&
        ($('mgCallBoatBtn').onclick = () => {
          h.onCallBoat?.();
          api.closeAdventure();
        });
      $('mgCampBtn').onclick = () => {
        if (!d.inSwanBoat) h.onGoSwanLake?.();
        api.closeAdventure();
      };
      $('mgBalloonBtn').onclick = () => {
        if (d.inBalloon) h.onBoardOrLeaveBalloon?.();
        else h.onGoBalloonPad?.();
        api.closeAdventure();
      };
      $('mgStarBtn').onclick = () => {
        h.onStartStarfall?.();
        api.closeAdventure();
      };
      $('mgRaceBtn').onclick = () => {
        h.onStartRace?.();
        api.closeAdventure();
      };
      $('mgTrialBtn').onclick = () => {
        h.onStartTrial?.();
        api.closeAdventure();
      };
      $('advSpiritBtn').onclick = () => {
        h.onToggleSpirit?.();
        render();
      };
      body.querySelectorAll('[data-trig-emote]').forEach((b) => {
        b.onclick = () => h.onEmote?.(b.dataset.trigEmote);
      });
    } else if (tab === 'quest') {
      const st = d.progress.quest;
      body.innerHTML =
        `<p class="adv-sub">Explore solo or team up in a room to clear co-op realm steps (marked ✦).</p>` +
        QUEST_STEPS.map((s, i) => {
          const done = st.done || i < st.step;
          const cur = !st.done && i === st.step;
          const have = Math.min(s.goal || 1, (d.progress.achieved || {})[s.id] || 0);
          const prog = !done && s.goal ? ` · ${have}/${s.goal}` : '';
          return `<div class="adv-row ${done ? 'done' : ''} ${cur ? 'cur' : ''}"><div><b>${i + 1}. ${s.title}</b>${prog}${cur ? `<small>${s.hint}</small>` : ''}</div><span>${done ? '✓' : s.coop ? '✦' : ''}</span></div>`;
        }).join('') +
        `<p class="adv-sub" style="margin-top:12px">Collected: ${d.counts.crystals[0]}/${d.counts.crystals[1]} sky crystals · ${d.counts.letters[0]}/${d.counts.letters[1]} lost notes · ${d.counts.motes[1] - d.counts.motes[0]}/${d.counts.motes[1]} motes today</p>`;
    } else if (tab === 'daily') {
      const dl = d.progress.dailies;
      body.innerHTML =
        `<p class="adv-sub">Three daily garden challenges. Finish all three for +80 bonus XP.</p>` +
        dl.tasks.map((t) => `<div class="adv-row ${t.done ? 'done' : ''}"><div><b>${t.text}</b></div><span>${t.progress}/${t.goal}</span></div>`).join('') +
        `<div class="adv-row ${dl.bonus ? 'done' : ''}"><div><b>Daily bonus</b><small>+80 Bloom XP</small></div><span>${dl.bonus ? '✓' : '…'}</span></div>`;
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
    dock: root.querySelector('.gh-party-dock'),
    get adventureOpen() {
      return !adv.hidden;
    },
    openAdventure(t) {
      h.onFresh?.();
      if (t) {
        const mapped = t === 'party' ? 'together' : t;
        tab = mapped;
        adv.querySelectorAll('.adv-tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === mapped));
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
      const myName = p.playerName ? ` · ${esc(p.playerName)}` : '';
      $('ghLv').innerHTML = `LV ${p.level}${myName}`;
      $('ghXp').style.width = `${Math.min(100, (p.xp / xpForLevel(p.level)) * 100)}%`;
      const q = data.quest;
      $('ghQuest').innerHTML = `<small>✦ REALM QUEST</small>${q.title}<em>${q.progress || ''}</em>${q.hint ? `<span class="gh-hint">${q.hint}</span>` : ''}`;
      const r = data.room;
      const pill = $('ghCoop');
      pill.classList.toggle('on', !!r.partner);
      const touch = matchMedia('(pointer: coarse)').matches;
      pill.innerHTML = r.code
        ? `Room <b>${r.code}</b> · ${r.partner ? `✦ ${esc(r.partnerName || '2 Online')}` : 'waiting…'}`
        : touch
          ? 'Party · <b>tap</b>'
          : 'Party &amp; Games · <b>B</b>';
      const { kit } = roleInfo(role);
      const icons = ICONS[kit];
      root.querySelector('[data-act="basic"] .ic').textContent = icons.basic;
      root.querySelector('[data-act="skill"] .ic').textContent = icons.skill;
      root.querySelector('[data-act="burst"] .ic').textContent = icons.burst;
      root.querySelector('[data-act="skill"]').title = `${KITS[kit].skill.name} (Q)`;
      root.querySelector('[data-act="burst"]').title = `${KITS[kit].burst.name} (R)`;
      root.querySelector('[data-act="basic"]').title = `${KITS[kit].basic.name} (click / X)`;
      if (!adv.hidden) render();
    },
    setError(msg) {
      if (lastData) lastData.room.error = msg;
      const el = $('advErr');
      if (el) el.textContent = msg || '';
    },
    setCooldowns(cds) {
      const kit = KITS[roleInfo(role).kit];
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
