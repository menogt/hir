// ============================================================================
// TEA CEREMONY — a calm rhythm game at the tea-house table (sit on a cushion, press E).
//   1. Whisk   — eight beats: press E as the ring closes on the bowl
//   2. Pour    — press E to start pouring your friend's cup, E again to stop on the line
//   3. Sip     — raise your cups and press E together
// With a partner seated at the table it is played together (each client judges its own timing,
// then the two scores are averaged, so clock differences never matter). Alone it is a quiet solo.
// ============================================================================
const BEATS = 8;
const BEAT_GAP = 1.15;
const FIRST_BEAT = 4.0;
const POUR_TIME = 3.2; // seconds from empty to overflowing
const POUR_BAND = [0.7, 0.86];
const TEAS = [
  { name: 'Warm Barley Tea', stars: 1, xp: 15 },
  { name: 'Plum Blossom Tea', stars: 2, xp: 25 },
  { name: 'Moonlight Dew Tea', stars: 3, xp: 40 }
];

export function createTeaCeremony({ net, fx, player, getPartner, getPartnerName, getSeatedId, progress, toast, banner, chime, drawTeaCard }) {
  const atTable = () => String(getSeatedId() || '').startsWith('teahouse');

  // ---------------------------------------------------------------- overlay
  const ui = document.createElement('div');
  ui.hidden = true;
  ui.style.cssText =
    'position:fixed;left:50%;bottom:112px;transform:translateX(-50%);z-index:46;width:min(340px,calc(100vw - 32px));padding:14px 16px 12px;border-radius:16px;border:1px solid rgba(242,229,201,.28);background:rgba(22,26,36,.9);backdrop-filter:blur(12px);box-shadow:0 14px 34px rgba(8,12,20,.5);color:#f4ead6;text-align:center;font-family:inherit;pointer-events:none';
  ui.innerHTML =
    '<div id="teaTitle" style="font-size:12px;letter-spacing:.14em;opacity:.75;text-transform:uppercase"></div><canvas id="teaCanvas" width="300" height="120" style="position:static;inset:auto;width:300px;max-width:100%;height:120px;display:block;margin:6px auto 2px"></canvas><div id="teaText" style="font-size:14px;min-height:20px"></div>';
  document.body.appendChild(ui);
  const titleEl = ui.querySelector('#teaTitle');
  const textEl = ui.querySelector('#teaText');
  const cv = ui.querySelector('#teaCanvas');
  const g = cv.getContext('2d');

  // ---------------------------------------------------------------- state
  let active = false;
  let duo = false;
  let starter = false;
  let tau = 0; // seconds since my ceremony began
  let phase = 'idle'; // intro | whisk | pour | sip | done
  let beatHit = [];
  let beatFlash = 0;
  let beatText = '';
  let pouring = 0; // 0 not started, 1 pouring, 2 stopped
  let fill = 0;
  let pourScore = 0;
  let phaseT = 0;
  let mySipAt = -99;
  let partnerSipAt = -99;
  let sipDone = false;
  let myScore = null;
  let partnerScore = null;
  let resultTimer = 0;
  const now = () => performance.now() / 1000;

  function begin(asStarter, withPartner) {
    active = true;
    starter = asStarter;
    duo = withPartner;
    tau = 0;
    phase = 'intro';
    beatHit = new Array(BEATS).fill(-1);
    beatFlash = 0;
    pouring = 0;
    fill = 0;
    pourScore = 0;
    mySipAt = partnerSipAt = -99;
    sipDone = false;
    myScore = partnerScore = null;
    ui.hidden = false;
    chime?.([392, 493.88, 587.33]);
  }
  function end(silent = false) {
    if (!active) return;
    active = false;
    phase = 'idle';
    ui.hidden = true;
    if (!silent) net.sendEvent('teaAbort', {});
  }

  function setPhase(p) {
    phase = p;
    phaseT = 0;
  }

  /** E pressed while seated at the tea table. Returns true when consumed. */
  function interact() {
    if (!active) {
      if (!atTable()) return false;
      const partner = getPartner();
      const near = partner && Math.hypot(partner.position.x - player.position.x, partner.position.z - player.position.z) < 3.2;
      begin(true, false);
      if (near) net.sendEvent('teaStart', {});
      return true;
    }
    if (phase === 'whisk') {
      // judge against the nearest beat that has not been played yet
      let best = -1;
      let bestD = 9;
      for (let i = 0; i < BEATS; i++) {
        const d = Math.abs(tau - (FIRST_BEAT + i * BEAT_GAP));
        if (beatHit[i] < 0 && d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best >= 0 && bestD < 0.5) {
        const s = bestD <= 0.14 ? 1 : bestD <= 0.3 ? 0.6 : 0.15;
        beatHit[best] = s;
        beatText = s === 1 ? 'Perfect' : s === 0.6 ? 'Good' : 'Off beat';
        beatFlash = 0.5;
        chime?.([s === 1 ? 783.99 : s === 0.6 ? 659.25 : 440]);
        if (s === 1) fx.burst(player.position.x, player.position.y + 0.9, player.position.z, { count: 6, colors: ['#d8f5c8', '#ffffff'], speed: 0.6, up: 0.9, life: 0.6, size: 0.09 });
      }
    } else if (phase === 'pour') {
      if (pouring === 0) {
        pouring = 1;
        chime?.([523.25]);
      } else if (pouring === 1) {
        pouring = 2;
        pourScore = fill >= POUR_BAND[0] && fill <= POUR_BAND[1] ? 1 : Math.abs(fill - (POUR_BAND[0] + POUR_BAND[1]) / 2) < 0.2 ? 0.6 : 0.2;
        chime?.([pourScore === 1 ? 880 : 587.33]);
        phaseT = 0;
      }
    } else if (phase === 'sip' && mySipAt < 0) {
      mySipAt = now();
      net.sendEvent('teaSip', {});
      chime?.([659.25, 783.99]);
    }
    return true;
  }

  function finish() {
    const whisk = beatHit.reduce((a, b) => a + Math.max(0, b), 0) / BEATS;
    const together = !duo || Math.abs(mySipAt - partnerSipAt) < 1.3;
    myScore = whisk * 0.5 + pourScore * 0.3 + (mySipAt > 0 && together ? 0.2 : 0.05);
    if (duo) net.sendEvent('teaScore', { s: Number(myScore.toFixed(3)) });
    setPhase('done');
    resultTimer = duo ? 3.5 : 0.6; // wait briefly for the partner's score
  }
  function reveal() {
    const total = duo && partnerScore !== null ? (myScore + partnerScore) / 2 : myScore;
    const tea = total >= 0.8 ? TEAS[2] : total >= 0.52 ? TEAS[1] : TEAS[0];
    banner?.(`🍵 ${'★'.repeat(tea.stars)}${'☆'.repeat(3 - tea.stars)}`, duo ? `You brewed ${tea.name} together` : `You brewed ${tea.name}`);
    chime?.([523.25, 659.25, 783.99, 1046.5].slice(0, tea.stars + 1));
    fx.burst(player.position.x, player.position.y + 1.1, player.position.z, { count: 30, colors: ['#e8fbe0', '#ffffff', '#ffe9b8'], speed: 0.9, up: 1.8, life: 1.6, size: 0.14 });
    progress.addXp(tea.xp, 'Tea ceremony');
    progress.track('tea');
    // the cup's last drops pick a question for the table
    if (starter) setTimeout(() => drawTeaCard?.(tea.stars === 3 ? 'deep' : 'icebreakers'), 2600);
    active = false;
    phase = 'idle';
    ui.hidden = true;
  }

  function handleNetEvent(type, p) {
    switch (type) {
      case 'teaStart':
        if (!active && atTable()) {
          begin(false, true);
          net.sendEvent('teaJoin', {});
          toast?.(`🍵 ${getPartnerName()} began a tea ceremony — follow the rhythm with E`, 3600);
        } else if (!active) {
          toast?.(`🍵 ${getPartnerName()} is holding a tea ceremony — sit at the tea table to join the next one`, 4200);
        }
        return true;
      case 'teaJoin':
        if (active) duo = true;
        return true;
      case 'teaSip':
        partnerSipAt = now();
        return true;
      case 'teaScore':
        partnerScore = Math.max(0, Math.min(1, Number(p.s) || 0));
        return true;
      case 'teaAbort':
        if (active && duo) {
          duo = false;
          toast?.(`🍵 ${getPartnerName()} stood up — finish the cup on your own`, 3000);
        }
        return true;
      default:
        return false;
    }
  }

  // ---------------------------------------------------------------- drawing
  function draw() {
    const W = cv.width;
    const H = cv.height;
    g.clearRect(0, 0, W, H);
    if (phase === 'whisk' || phase === 'intro') {
      // bowl + closing ring for the next beat + row of beat pips
      const cx = W / 2;
      const cy = 52;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(216,245,200,.9)';
      g.beginPath();
      g.arc(cx, cy, 20, 0, Math.PI * 2);
      g.stroke();
      let next = -1;
      for (let i = 0; i < BEATS; i++) {
        const bt = FIRST_BEAT + i * BEAT_GAP;
        if (bt - tau > -0.3 && next < 0) next = i;
      }
      if (next >= 0) {
        const dtb = FIRST_BEAT + next * BEAT_GAP - tau;
        const r = 20 + Math.max(0, Math.min(1, dtb / BEAT_GAP)) * 34;
        g.strokeStyle = `rgba(255,233,184,${dtb < 0.3 ? 1 : 0.55})`;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.stroke();
      }
      if (beatFlash > 0) {
        g.fillStyle = `rgba(216,245,200,${beatFlash * 1.2})`;
        g.beginPath();
        g.arc(cx, cy, 17, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < BEATS; i++) {
        const s = beatHit[i];
        g.fillStyle = s < 0 ? 'rgba(255,255,255,.22)' : s === 1 ? '#bff0a8' : s === 0.6 ? '#ffe9b8' : '#e58c8c';
        g.beginPath();
        g.arc(cx - (BEATS - 1) * 8 + i * 16, 108, 4.5, 0, Math.PI * 2);
        g.fill();
      }
    } else if (phase === 'pour') {
      // cup filling toward the marked band
      const x = W / 2 - 34;
      const y = 14;
      const w = 68;
      const h = 92;
      g.strokeStyle = 'rgba(244,234,214,.85)';
      g.lineWidth = 3;
      g.strokeRect(x, y, w, h);
      g.fillStyle = 'rgba(191,240,168,.25)';
      g.fillRect(x, y + h * (1 - POUR_BAND[1]), w, h * (POUR_BAND[1] - POUR_BAND[0]));
      g.fillStyle = fill > POUR_BAND[1] + 0.02 ? '#e58c8c' : '#9fd98a';
      const fh = Math.min(1.05, fill) * h;
      g.fillRect(x + 3, y + h - fh, w - 6, Math.max(0, fh - 3));
    } else if (phase === 'sip' || phase === 'done') {
      g.font = '54px serif';
      g.textAlign = 'center';
      g.fillText('🍵', W / 2 - (duo ? 34 : 0), 80);
      if (duo) g.fillText('🍵', W / 2 + 34, 80);
    }
  }

  let lastClock = 0;
  function update() {
    if (!active) {
      lastClock = 0;
      return;
    }
    // real elapsed time, so the rhythm never drifts when the frame rate dips
    const c = now();
    const dt = lastClock ? Math.min(0.25, c - lastClock) : 0;
    lastClock = c;
    if (!atTable()) {
      end(false);
      toast?.('🍵 You left the tea table — the ceremony ends', 2600);
      return;
    }
    tau += dt;
    phaseT += dt;
    beatFlash = Math.max(0, beatFlash - dt);
    titleEl.textContent = duo ? `Tea ceremony · with ${getPartnerName()}` : 'Tea ceremony';
    if (phase === 'intro') {
      textEl.textContent = 'Whisk the tea — press E each time the ring closes on the bowl';
      if (tau >= FIRST_BEAT - BEAT_GAP) setPhase('whisk');
    } else if (phase === 'whisk') {
      textEl.textContent = beatFlash > 0 ? beatText : 'Whisk… E on the beat';
      if (tau > FIRST_BEAT + (BEATS - 1) * BEAT_GAP + 0.7) {
        setPhase('pour');
        chime?.([440, 523.25]);
      }
    } else if (phase === 'pour') {
      if (pouring === 1) {
        fill += dt / POUR_TIME;
        if (fill >= 1.06) {
          pouring = 2;
          pourScore = 0;
          phaseT = 0;
          chime?.([196]);
        }
      }
      textEl.textContent =
        pouring === 0
          ? `Pour ${duo ? `${getPartnerName()}'s` : 'the'} cup — E to start, E to stop in the green band`
          : pouring === 1
          ? 'Pouring… press E to stop'
          : pourScore === 1
          ? 'A perfect pour'
          : pourScore === 0
          ? 'Oh — it overflowed a little'
          : 'A careful pour';
      if (pouring === 0 && phaseT > 9) {
        pouring = 2;
        pourScore = 0.1;
        phaseT = 0;
      }
      if (pouring === 2 && phaseT > 1.3) setPhase('sip');
    } else if (phase === 'sip') {
      const partnerPressed = partnerSipAt > 0;
      textEl.textContent =
        mySipAt < 0
          ? duo
            ? partnerPressed
              ? `${getPartnerName()} raised their cup — press E!`
              : 'Raise your cups — press E together'
            : 'Raise your cup — press E'
          : duo && !partnerPressed
          ? `Waiting for ${getPartnerName()}…`
          : 'Cheers';
      if (!sipDone && mySipAt > 0 && (!duo || partnerPressed || now() - mySipAt > 4)) {
        sipDone = true;
        finish();
      } else if (!sipDone && phaseT > 8) {
        sipDone = true;
        finish();
      }
    } else if (phase === 'done') {
      textEl.textContent = 'Savouring the tea…';
      resultTimer -= dt;
      if (resultTimer <= 0 || (duo && partnerScore !== null && phaseT > 0.6)) reveal();
    }
    if (active) draw();
  }

  return {
    interact,
    handleNetEvent,
    update,
    prompt() {
      if (active) return null; // the overlay carries the instructions
      return atTable() ? '🍵 Begin the tea ceremony' : null;
    },
    get active() {
      return active;
    },
    get debug() {
      return { phase, tau: +tau.toFixed(2), duo, fill: +fill.toFixed(2), beatHit, myScore, partnerScore };
    }
  };
}
