// ============================================================================
// HIDE & SEEK — one hides, one seeks across the full Joseon Palace & Secret Garden.
//   count (35 s): the seeker's screen is covered while the hider runs off across the 5 zones
//   seek (210 s / 3:30): the hider's name tag is gone; the seeker gets a 7-tier palace-scale
//                        heat reading + warmer/colder movement trend and tags them up close.
//                        Vehicles are off-limits for the hider.
// Each client runs its own clock from the start event; the seeker's client decides the result.
// ============================================================================
const COUNT_S = 35;
const SEEK_S = 210;
const TAG_RANGE = 2.1;
const HEAT = [
  [5, '🔥 Scorching!', 'rgba(255,92,64,.72)', '#ffb4a2', 1046.5],
  [12, '🔥 Burning hot', 'rgba(255,134,74,.62)', '#ffc8a2', 880],
  [24, '♨ Hot', 'rgba(255,176,92,.52)', '#ffe0ad', 739.99],
  [42, '☀ Warm', 'rgba(245,216,128,.45)', '#f8ebc2', 659.25],
  [68, '🌤 Cool', 'rgba(168,214,242,.42)', '#d8eefc', 587.33],
  [105, '❄ Cold', 'rgba(130,188,245,.44)', '#bfe0ff', 523.25],
  [1e9, '🧊 Freezing', 'rgba(110,162,235,.48)', '#a8d1ff', 440]
];

export function createHideSeek({ net, fx, player, getPartner, getPartnerName, progress, toast, banner, chime, onRefreshHud }) {
  let phase = 'idle'; // idle | count | seek
  let role = null; // 'seeker' | 'hider'
  let t = 0; // seconds into the current phase, from the real clock (never the frame clock)
  let phaseStart = 0;
  const clock = () => performance.now() / 1000;
  let lastHeat = '';
  let lastHeatIdx = -1;
  let refDist = null;
  let trendText = '';
  let nextRoleSeeker = true;

  const blind = document.createElement('div');
  blind.hidden = true;
  blind.style.cssText =
    'position:fixed;inset:0;z-index:58;display:grid;place-items:center;background:radial-gradient(circle at 50% 45%,rgba(30,26,48,.97),rgba(10,10,20,.995));color:#f4ead6;text-align:center;font-family:inherit';
  blind.innerHTML =
    '<div><div style="font-size:13px;letter-spacing:.2em;opacity:.7">HIDE &amp; SEEK · NO PEEKING</div><div id="hsCount" style="font-size:96px;line-height:1.1;margin:8px 0"></div><div id="hsWho" style="font-size:15px;opacity:.85"></div></div>';
  document.body.appendChild(blind);
  const pill = document.createElement('div');
  pill.hidden = true;
  pill.style.cssText =
    'position:fixed;left:50%;top:112px;transform:translateX(-50%);z-index:45;padding:8px 16px;border-radius:999px;border:1px solid rgba(242,229,201,.3);background:rgba(22,26,36,.88);backdrop-filter:blur(10px);color:#f4ead6;font-size:14px;font-family:inherit;white-space:nowrap;pointer-events:none';
  document.body.appendChild(pill);

  const fmt = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

  function begin(myRole) {
    phase = 'count';
    role = myRole;
    t = 0;
    phaseStart = clock();
    lastHeat = '';
    lastHeatIdx = -1;
    refDist = null;
    trendText = '';
    pill.style.borderColor = 'rgba(242,229,201,.3)';
    pill.style.color = '#f4ead6';
    pill.hidden = false;
    getPartner()?.setTagHidden?.(role === 'seeker');
    if (role === 'seeker') {
      blind.hidden = false;
      blind.querySelector('#hsWho').textContent = `${getPartnerName()} is hiding somewhere in the palace or garden…`;
      document.exitPointerLock?.();
    } else {
      banner?.('🙈 HIDE!', `${getPartnerName()} is counting to ${COUNT_S} — find a hiding spot across the palace or garden`);
    }
    chime?.([523.25, 659.25, 783.99]);
    onRefreshHud?.();
  }

  function finish(found, seconds, local) {
    if (phase === 'idle') return;
    const wasSeeker = role === 'seeker';
    phase = 'idle';
    blind.hidden = true;
    pill.hidden = true;
    getPartner()?.setTagHidden?.(false);
    if (local) net.sendEvent('hsEnd', { found, s: Math.round(seconds) });
    const p = getPartner();
    if (found) {
      banner?.(wasSeeker ? '🎉 FOUND YOU!' : '🙈 FOUND!', wasSeeker ? `You found ${getPartnerName()} in ${fmt(seconds)}` : `${getPartnerName()} found you after ${fmt(seconds)}`);
      if (p) fx.ring((p.position.x + player.position.x) / 2, player.position.y + 0.3, (p.position.z + player.position.z) / 2, 1.6, { colors: ['#ffd27a', '#ffb3d6', '#8be9fd'], count: 70 });
      progress.addXp(wasSeeker ? 25 : 10 + Math.min(25, Math.round(seconds / 8)), 'Hide & Seek');
    } else {
      banner?.(wasSeeker ? '⌛ TIME IS UP' : '🏆 NEVER FOUND!', wasSeeker ? `${getPartnerName()} stayed hidden — your turn to hide?` : 'You stayed hidden the whole time');
      progress.addXp(wasSeeker ? 8 : 30, 'Hide & Seek');
    }
    chime?.(found ? [659.25, 783.99, 1046.5] : [523.25, 440, 392]);
    nextRoleSeeker = !wasSeeker; // roles swap for the next round
    role = null;
    onRefreshHud?.();
  }

  /** start a round from the Hangout tab */
  function start(asSeeker = nextRoleSeeker) {
    if (!getPartner()) {
      toast?.('🙈 Hide & Seek needs your friend in the room', 2800);
      return false;
    }
    if (phase !== 'idle') return false;
    net.sendEvent('hsStart', { seeker: !asSeeker }); // tells the partner their role
    begin(asSeeker ? 'seeker' : 'hider');
    return true;
  }
  function cancel() {
    if (phase === 'idle') return;
    net.sendEvent('hsCancel', {});
    phase = 'idle';
    role = null;
    blind.hidden = true;
    pill.hidden = true;
    getPartner()?.setTagHidden?.(false);
    toast?.('🙈 Hide & Seek stopped', 2200);
    onRefreshHud?.();
  }

  function handleNetEvent(type, p) {
    switch (type) {
      case 'hsStart':
        if (phase === 'idle') begin(p.seeker ? 'seeker' : 'hider');
        return true;
      case 'hsEnd':
        finish(!!p.found, Number(p.s) || 0, false);
        return true;
      case 'hsCancel':
        if (phase !== 'idle') {
          phase = 'idle';
          role = null;
          blind.hidden = true;
          pill.hidden = true;
          getPartner()?.setTagHidden?.(false);
          toast?.(`🙈 ${getPartnerName()} stopped the game`, 2400);
          onRefreshHud?.();
        }
        return true;
      default:
        return false;
    }
  }

  function update(dt) {
    if (phase === 'idle') return;
    const partner = getPartner();
    if (!partner) {
      phase = 'idle';
      role = null;
      blind.hidden = true;
      pill.hidden = true;
      onRefreshHud?.();
      return;
    }
    t = clock() - phaseStart;
    if (phase === 'count') {
      const left = COUNT_S - t;
      if (role === 'seeker') blind.querySelector('#hsCount').textContent = String(Math.max(1, Math.ceil(left)));
      pill.textContent = role === 'seeker' ? `🙈 Counting… ${Math.ceil(left)}` : `🙈 Hide! ${Math.ceil(left)} s`;
      if (left <= 0) {
        phase = 'seek';
        t = 0;
        phaseStart = clock();
        blind.hidden = true;
        chime?.([783.99, 1046.5]);
        if (role === 'seeker') banner?.('👀 READY OR NOT…', `Find ${getPartnerName()} — walk right up to tag them`);
        else toast?.('👀 They are coming — stay hidden! (no boats or balloons)', 3600);
      }
      return;
    }
    const left = SEEK_S - t;
    const d = Math.hypot(partner.position.x - player.position.x, partner.position.z - player.position.z);
    if (role === 'seeker') {
      let tierIdx = HEAT.length - 1;
      for (let i = 0; i < HEAT.length; i++) {
        if (d < HEAT[i][0]) {
          tierIdx = i;
          break;
        }
      }
      const [, heat, borderCol, textCol, toneHz] = HEAT[tierIdx];
      if (refDist === null) {
        refDist = d;
      } else if (d <= refDist - 3.2) {
        trendText = ' · ↗ warmer';
        refDist = d;
      } else if (d >= refDist + 3.2) {
        trendText = ' · ↘ colder';
        refDist = d;
      }
      if (heat !== lastHeat) {
        if (lastHeat) chime?.([tierIdx < lastHeatIdx ? toneHz : Math.max(392, toneHz * 0.85)]);
        lastHeat = heat;
        lastHeatIdx = tierIdx;
      }
      pill.style.borderColor = borderCol;
      pill.style.color = textCol;
      pill.textContent = `👀 ${fmt(left)} · ${heat}${d < 5 ? '' : trendText}`;
      if (d < TAG_RANGE && Math.abs(partner.position.y - player.position.y) < 2.6) finish(true, t, true);
      else if (left <= 0) finish(false, SEEK_S, true);
    } else {
      pill.style.borderColor = 'rgba(242,229,201,.3)';
      pill.style.color = '#f4ead6';
      pill.textContent = `🙈 Stay hidden · ${fmt(left)}`;
      if (left <= -6) finish(false, SEEK_S, true); // failsafe if the seeker's result never arrives
    }
  }

  return {
    start,
    cancel,
    handleNetEvent,
    update,
    get active() {
      return phase !== 'idle';
    },
    /** the seeker cannot move while counting */
    get blindfolded() {
      return phase === 'count' && role === 'seeker';
    },
    /** hiding players may not use vehicles */
    get noVehicles() {
      return phase !== 'idle' && role === 'hider';
    },
    status() {
      return { active: phase !== 'idle', phase, role, nextSeeker: nextRoleSeeker };
    }
  };
}
