// ============================================================================
// VOICE CHAT UI & ROOM WIRING — opt-in two-player voice chat (key Z)
// Mounts a quiet chip next to #ghCoop inside .gh-party-dock, and a standalone
// settings box on document.body so Party panel refreshes never disturb it.
// ============================================================================
import { createVoiceCore } from './voiceCore.js';
import { ICE_SERVERS, RELAY_ENDPOINT } from './voiceConfig.js';

const STORAGE_KEY = 'hir_voice_v1';
const RELAY_TIMEOUT_MS = 3000;
const RELAY_REFRESH_MARGIN_MS = 600_000; // reuse until 10 min before expiry
const ALONE_TIMEOUT_SEC = 120;
const PARTNER_POLL_SEC = 0.2; // 200 ms: partner speaking level via getSynchronizationSources
const SELF_POLL_SEC = 0.4;    // 400 ms: local mic level via getStats() media-source
const SPEAK_THRESHOLD = 0.02;
const SPEAK_HOLD_SEC = 0.3;
const NEARBY_FULL_DIST = 6;
const NEARBY_FAR_DIST = 40;
const NEARBY_MIN_FACTOR = 0.25;

const VOICE_CSS = `
.gh-party-dock { z-index: 2; }
.gh-voice-bar {
  display: flex;
  align-items: center;
  gap: 5px;
  pointer-events: auto;
  position: relative;
  z-index: 2;
}
.gh-voice-bar[hidden] { display: none !important; }
body:not(.playing) .gh-voice-bar,
body.capturing-postcard .gh-voice-bar,
body:not(.playing) .gh-voice-panel,
body.capturing-postcard .gh-voice-panel {
  visibility: hidden !important;
  pointer-events: none !important;
}
.gh-voice-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: 'DM Sans', system-ui, sans-serif;
  font-size: 11.5px;
  line-height: 1.2;
  color: #fff8ee;
  background: linear-gradient(270deg, rgba(20, 24, 36, 0.66), rgba(20, 24, 36, 0.28));
  border: none;
  border-right: 2.5px solid rgba(245, 210, 146, 0.72);
  padding: 6px 11px;
  border-radius: 10px 4px 4px 10px;
  cursor: pointer;
  backdrop-filter: blur(8px);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
  transition: background 0.18s, border-color 0.18s, color 0.18s, box-shadow 0.2s;
  white-space: nowrap;
}
.gh-voice-chip:hover { background: rgba(245, 210, 146, 0.22); }
.gh-voice-chip kbd {
  font: 600 10px 'DM Sans', system-ui, sans-serif;
  color: #f5d292;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(245, 210, 146, 0.35);
  border-radius: 4px;
  padding: 0 4px;
}
.gh-voice-chip.is-live {
  border-right-color: #8ee4b8;
  color: #ebfff4;
  background: linear-gradient(270deg, rgba(22, 46, 40, 0.74), rgba(20, 24, 36, 0.36));
}
.gh-voice-chip.is-ptt-idle {
  border-right-color: #d8c298;
  color: #f6efe4;
  background: linear-gradient(270deg, rgba(28, 32, 46, 0.76), rgba(20, 24, 36, 0.42));
}
.gh-voice-chip.is-waiting,
.gh-voice-chip.is-connecting {
  border-right-color: #8be9fd;
  color: #ebfcff;
}
.gh-voice-chip.is-invite {
  border-right-color: #f5d292;
  background: linear-gradient(270deg, rgba(46, 36, 22, 0.76), rgba(20, 24, 36, 0.36));
}
.gh-voice-chip.is-muted {
  border-right-color: #ff9ec4;
  color: #ffe4ee;
  background: linear-gradient(270deg, rgba(52, 24, 38, 0.78), rgba(24, 18, 28, 0.44));
}
.gh-voice-chip.is-failed {
  border-right-color: #ff8c7a;
  color: #ffe7e2;
  background: linear-gradient(270deg, rgba(56, 24, 24, 0.78), rgba(24, 18, 22, 0.44));
}
.gh-voice-chip.is-asking {
  border-right-color: #8be9fd;
  color: #ebfcff;
  background: linear-gradient(270deg, rgba(20, 24, 36, 0.84), rgba(20, 24, 36, 0.52));
  cursor: progress;
}
.gh-voice-chip.is-speaking-self {
  box-shadow: 0 0 0 2px rgba(142, 228, 184, 0.55);
}
.gh-voice-chip.is-speaking-partner {
  box-shadow: 0 0 0 2px rgba(245, 210, 146, 0.52);
}
.gh-voice-chip.is-speaking-self.is-speaking-partner {
  box-shadow: 0 0 0 2px rgba(142, 228, 184, 0.62);
}
.gh-voice-icon-btn {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 8px;
  border: 1px solid rgba(245, 210, 146, 0.32);
  background: rgba(20, 24, 36, 0.68);
  color: #f2e5c9;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: background 0.16s, border-color 0.16s;
}
.gh-voice-icon-btn:hover,
.gh-voice-icon-btn[aria-expanded='true'] {
  background: rgba(245, 210, 146, 0.22);
  border-color: rgba(245, 210, 146, 0.68);
}
.gh-voice-icon-btn.is-leave:hover {
  background: rgba(255, 140, 140, 0.24);
  border-color: rgba(255, 168, 168, 0.62);
}
.gh-voice-icon-btn[hidden] { display: none !important; }
.gh-voice-panel {
  position: fixed;
  z-index: 46;
  width: min(272px, calc(100vw - 20px));
  padding: 12px 13px 13px;
  display: grid;
  gap: 10px;
  border-radius: 16px;
  border: 1px solid rgba(242, 229, 201, 0.28);
  background: rgba(18, 22, 34, 0.94);
  color: #f6efe4;
  color-scheme: dark;
  font-family: 'DM Sans', system-ui, sans-serif;
  font-size: 12.5px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(12px);
}
.gh-voice-panel[hidden] { display: none !important; }
.gh-voice-panel-title {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #f5d292;
}
.gh-voice-field {
  display: grid;
  gap: 5px;
}
.gh-voice-field[hidden] { display: none !important; }
.gh-voice-field-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: rgba(246, 239, 228, 0.88);
}
.gh-voice-field-head span {
  font-variant-numeric: tabular-nums;
  color: #f5d292;
  font-weight: 600;
}
.gh-voice-select {
  width: 100%;
  min-height: 36px;
  padding: 6px 9px;
  border-radius: 10px;
  border: 1px solid rgba(245, 210, 146, 0.34);
  background: rgba(10, 13, 22, 0.82);
  color: #fff8ee;
  font: 500 12px 'DM Sans', system-ui, sans-serif;
}
.gh-voice-range {
  width: 100%;
  accent-color: #f5d292;
  cursor: pointer;
}
.gh-voice-toggle {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  cursor: pointer;
}
.gh-voice-toggle[hidden] { display: none !important; }
.gh-voice-toggle input {
  margin-top: 2px;
  width: 16px;
  height: 16px;
  accent-color: #f5d292;
  cursor: pointer;
  flex-shrink: 0;
}
.gh-voice-toggle b {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  color: #fff8ee;
}
.gh-voice-toggle small {
  display: block;
  font-size: 11px;
  line-height: 1.3;
  color: rgba(246, 239, 228, 0.72);
  margin-top: 1px;
}
.partner-tag.voice-on::after {
  content: ' · 🎙';
  color: #8ee4b8;
  font-size: 11px;
}
.partner-tag.voice-speaking::after {
  content: ' · 🎙';
  color: #8ee4b8;
  font-size: 11px;
}
.partner-tag.voice-muted::after {
  content: ' · 🔇';
  color: #ff9ec4;
  font-size: 11px;
}
.partner-tag.voice-speaking {
  border-color: #8ee4b8;
  box-shadow: 0 0 0 2px rgba(142, 228, 184, 0.42);
}
@media (max-width: 720px) {
  body.voice-room .gh-quest {
    top: 136px;
  }
  .gh-voice-bar {
    max-width: calc(100vw - 20px);
  }
  .gh-voice-chip {
    min-height: 40px;
    padding: 8px 11px;
    font-size: 11.5px;
    min-width: 0;
    flex: 0 1 auto;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .gh-voice-chip .gh-voice-kbd {
    display: none;
  }
  .gh-voice-icon-btn {
    flex: 0 0 40px;
    width: 40px;
    height: 40px;
    font-size: 15px;
  }
  .gh-voice-select {
    min-height: 40px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .gh-voice-chip,
  .gh-voice-icon-btn {
    transition: none;
  }
}
`;

function describeVoiceError(code) {
  if (code === 'NotAllowedError' || code === 'PermissionDeniedError') {
    return 'The microphone is blocked. Click the icon beside the web address, allow the microphone, then try again.';
  }
  if (code === 'NotFoundError' || code === 'DevicesNotFoundError') {
    return 'No microphone was found. Plug one in and try again.';
  }
  if (code === 'NotReadableError' || code === 'TrackStartError') {
    return 'Another app may be using the microphone. Close it there and try again.';
  }
  if (code === 'unsupported') {
    return 'Voice needs a current browser and the https address of the garden.';
  }
  if (code === 'connection') {
    return "Voice couldn't connect right now. Click the chip or press Z to try again.";
  }
  return 'The microphone could not be started. Try again.';
}

function loadSettings() {
  const defaults = { deviceId: '', volume: 1, ptt: false, nearby: false };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const vol = Number(parsed?.volume);
    return {
      deviceId: typeof parsed?.deviceId === 'string' ? parsed.deviceId : '',
      volume: Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 1,
      ptt: !!parsed?.ptt,
      nearby: !!parsed?.nearby
    };
  } catch {
    return defaults;
  }
}

function saveSettings(settings) {
  try {
    // Never save "joined": reloading must never auto-open the microphone
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        deviceId: settings.deviceId || '',
        volume: settings.volume,
        ptt: !!settings.ptt,
        nearby: !!settings.nearby
      })
    );
  } catch {
    // storage may be unavailable in private browsing
  }
}

function detectVolumeSupport(audioEl) {
  try {
    const prev = audioEl.volume;
    audioEl.volume = 0.5;
    const ok = Math.abs(audioEl.volume - 0.5) < 0.05;
    audioEl.volume = prev;
    return ok;
  } catch {
    return false;
  }
}

export function createVoiceChat({
  net,
  getPartnerId,
  getPartnerName,
  getPartnerPosition,
  getPartner,
  player,
  keys,
  isFlatVolume,
  setGameAudioDuck,
  getGameAudioMasterGain,
  toast,
  dock
}) {
  if (!document.getElementById('ghVoiceStyle')) {
    const st = document.createElement('style');
    st.id = 'ghVoiceStyle';
    st.textContent = VOICE_CSS;
    document.head.appendChild(st);
  }

  const settings = loadSettings();

  // ---- Top-right voice bar (inside .gh-party-dock, sibling of #ghCoop) ----
  const bar = document.createElement('div');
  bar.className = 'gh-voice-bar';
  bar.id = 'ghVoiceBar';
  bar.hidden = true;

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'gh-voice-chip';
  chip.id = 'ghVoiceChip';

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = 'gh-voice-icon-btn';
  settingsBtn.id = 'ghVoiceSettingsBtn';
  settingsBtn.textContent = '⚙';
  settingsBtn.title = 'Voice settings';
  settingsBtn.setAttribute('aria-label', 'Voice settings');
  settingsBtn.setAttribute('aria-haspopup', 'true');
  settingsBtn.setAttribute('aria-expanded', 'false');
  settingsBtn.hidden = true;

  const leaveBtn = document.createElement('button');
  leaveBtn.type = 'button';
  leaveBtn.className = 'gh-voice-icon-btn is-leave';
  leaveBtn.id = 'ghVoiceLeave';
  leaveBtn.textContent = '✕';
  leaveBtn.title = 'Leave voice';
  leaveBtn.setAttribute('aria-label', 'Leave voice');
  leaveBtn.hidden = true;

  bar.append(chip, settingsBtn, leaveBtn);
  const hostDock = dock || document.querySelector('.gh-party-dock');
  hostDock?.appendChild(bar);

  // ---- Standalone settings panel on document.body (never rebuilt by hud.render) ----
  const panel = document.createElement('div');
  panel.className = 'gh-voice-panel';
  panel.id = 'ghVoiceSettings';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Voice settings');

  const panelTitle = document.createElement('div');
  panelTitle.className = 'gh-voice-panel-title';
  panelTitle.textContent = 'Voice settings';

  // Microphone picker
  const micField = document.createElement('label');
  micField.className = 'gh-voice-field';
  const micHead = document.createElement('div');
  micHead.className = 'gh-voice-field-head';
  micHead.textContent = 'Microphone';
  const micSelect = document.createElement('select');
  micSelect.className = 'gh-voice-select';
  micSelect.id = 'ghVoiceMic';
  micField.append(micHead, micSelect);

  // Partner volume slider
  const volField = document.createElement('label');
  volField.className = 'gh-voice-field';
  const volHead = document.createElement('div');
  volHead.className = 'gh-voice-field-head';
  const volText = document.createTextNode('Partner volume');
  const volReadout = document.createElement('span');
  volReadout.id = 'ghVoiceVolVal';
  volReadout.textContent = `${Math.round(settings.volume * 100)}%`;
  volHead.append(volText, volReadout);
  const volSlider = document.createElement('input');
  volSlider.type = 'range';
  volSlider.className = 'gh-voice-range';
  volSlider.id = 'ghVoiceVol';
  volSlider.min = '0';
  volSlider.max = '100';
  volSlider.step = '1';
  volSlider.value = String(Math.round(settings.volume * 100));
  volField.append(volHead, volSlider);

  // Hold Z to talk (push-to-talk)
  const pttLabel = document.createElement('label');
  pttLabel.className = 'gh-voice-toggle';
  const pttCheck = document.createElement('input');
  pttCheck.type = 'checkbox';
  pttCheck.id = 'ghVoicePtt';
  pttCheck.checked = settings.ptt;
  const pttCopy = document.createElement('span');
  const pttTitle = document.createElement('b');
  pttTitle.textContent = 'Hold Z to talk';
  const pttDesc = document.createElement('small');
  pttDesc.textContent = 'Your mic opens only while you hold Z.';
  pttCopy.append(pttTitle, pttDesc);
  pttLabel.append(pttCheck, pttCopy);

  // Nearby only (distance attenuation)
  const nearbyLabel = document.createElement('label');
  nearbyLabel.className = 'gh-voice-toggle';
  const nearbyCheck = document.createElement('input');
  nearbyCheck.type = 'checkbox';
  nearbyCheck.id = 'ghVoiceNearby';
  nearbyCheck.checked = settings.nearby;
  const nearbyCopy = document.createElement('span');
  const nearbyTitle = document.createElement('b');
  nearbyTitle.textContent = 'Nearby only';
  const nearbyDesc = document.createElement('small');
  nearbyDesc.textContent = 'Softer when far apart (off during Hide & Seek).';
  nearbyCopy.append(nearbyTitle, nearbyDesc);
  nearbyLabel.append(nearbyCheck, nearbyCopy);

  panel.append(panelTitle, micField, volField, pttLabel, nearbyLabel);
  document.body.appendChild(panel);

  let inRoom = false;
  let aloneSec = 0;
  let lastPartnerIn = false;
  let lastAnnouncedErr = '';
  let lastPartnerTagState = '';
  let cachedRelay = null; // { roomCode, iceServers, expiresAt }

  // Speaking level detection state (zero per-frame allocations)
  let partnerPollAcc = 0;
  let selfPollAcc = 0;
  let partnerHold = 0;
  let selfHold = 0;
  let selfStatsPending = false;
  let partnerSpeaking = false;
  let selfSpeaking = false;
  let appliedVol = settings.volume;

  const partnerLabel = () => {
    const raw = (getPartnerName?.() || '').trim();
    return raw || 'your friend';
  };

  function sendVoiceEvent(type, payload) {
    if (type === 'voiceOffer' || type === 'voiceAnswer') {
      net.sendTransient(type, payload, 20000);
    } else {
      net.sendEvent(type, payload);
    }
  }

  async function getIceServers() {
    if (!RELAY_ENDPOINT) return ICE_SERVERS;
    const roomCode = net.roomCode;
    if (!roomCode) return ICE_SERVERS;
    if (cachedRelay && cachedRelay.roomCode === roomCode && Date.now() < cachedRelay.expiresAt) {
      return cachedRelay.iceServers;
    }
    try {
      const idToken = await net.getIdToken?.();
      if (!idToken) return ICE_SERVERS;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), RELAY_TIMEOUT_MS);
      let resp;
      try {
        resp = await fetch(RELAY_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode, idToken }),
          signal: ctrl.signal
        });
      } finally {
        clearTimeout(timer);
      }
      if (!resp.ok) return ICE_SERVERS;
      const data = await resp.json();
      const servers = Array.isArray(data?.iceServers) ? data.iceServers : [];
      if (!servers.length) return ICE_SERVERS;
      const ttlMs = Math.max(60, Number(data?.ttl) || 14400) * 1000;
      const lifetime = Math.max(30_000, ttlMs - RELAY_REFRESH_MARGIN_MS);
      cachedRelay = { roomCode, iceServers: servers, expiresAt: Date.now() + lifetime };
      return servers;
    } catch {
      return ICE_SERVERS;
    }
  }

  const core = createVoiceCore({
    send: sendVoiceEvent,
    getMyId: () => net.myId,
    getPartnerId,
    getIceServers,
    onChange: () => {
      handleStateTransition();
      render();
    },
    onTrackEnded: () => {
      closeSettings();
      clearSpeaking();
      toast?.('🎙 Microphone disconnected — left voice', 4500);
      render();
    }
  });

  // Apply saved push-to-talk preference before any join
  if (settings.ptt) core.setPtt(true);

  const volumeSupported = detectVolumeSupport(core.audio);
  if (!volumeSupported) {
    volField.hidden = true;
    nearbyLabel.hidden = true;
  } else {
    core.audio.volume = settings.volume;
  }

  function isJoined() {
    return core.state !== 'off' && core.state !== 'asking';
  }

  function clearSpeaking() {
    partnerHold = 0;
    selfHold = 0;
    if (partnerSpeaking) {
      partnerSpeaking = false;
      setGameAudioDuck?.(false);
    }
    selfSpeaking = false;
    chip.classList.remove('is-speaking-self', 'is-speaking-partner');
    syncPartnerTag();
  }

  function handleStateTransition() {
    // Announce once when partner enters voice while we haven't joined yet
    if (core.partnerIn && !lastPartnerIn && core.state === 'off' && inRoom) {
      toast?.(`🎙 ${partnerLabel()} is in voice — press Z to join`, 4800);
    }
    lastPartnerIn = core.partnerIn;

    if (core.state !== 'live') {
      clearSpeaking();
    }
    if (!isJoined()) {
      closeSettings();
    }

    // Show helpful guidance whenever a new error appears
    if (core.error && core.error !== lastAnnouncedErr) {
      lastAnnouncedErr = core.error;
      toast?.(`🎙 ${describeVoiceError(core.error)}`, 6000);
    } else if (!core.error) {
      lastAnnouncedErr = '';
    }
  }

  function setChipContent(text, keyHint = '') {
    chip.textContent = '';
    chip.appendChild(document.createTextNode(text));
    if (keyHint) {
      const wrap = document.createElement('span');
      wrap.className = 'gh-voice-kbd';
      wrap.appendChild(document.createTextNode(' · '));
      const k = document.createElement('kbd');
      k.textContent = keyHint;
      wrap.appendChild(k);
      chip.appendChild(wrap);
    }
  }

  function syncPartnerTag() {
    const partner = getPartner?.();
    if (!partner?.setVoice) {
      lastPartnerTagState = '';
      return;
    }
    const next = !core.partnerIn
      ? 'none'
      : partnerSpeaking
        ? 'speaking'
        : core.partnerMuted
          ? 'muted'
          : 'on';
    if (next !== lastPartnerTagState) {
      lastPartnerTagState = next;
      partner.setVoice(next);
    }
  }

  function applySpeakingClasses() {
    chip.classList.toggle('is-speaking-self', selfSpeaking || (settings.ptt && core.pttOpen));
    chip.classList.toggle('is-speaking-partner', partnerSpeaking);
  }

  function render() {
    bar.hidden = !inRoom;
    document.body.classList.toggle('voice-room', inRoom);
    if (!inRoom) {
      closeSettings();
      clearSpeaking();
      return;
    }

    const st = core.state;
    const joined = isJoined();
    const audioPaused = !!(core.audio.srcObject && core.audio.paused);

    chip.className = 'gh-voice-chip';
    settingsBtn.hidden = !joined;
    leaveBtn.hidden = !joined;
    chip.setAttribute('aria-pressed', String(joined && (settings.ptt ? core.pttOpen : !core.muted)));

    if (st === 'off') {
      if (core.partnerIn) {
        chip.classList.add('is-invite');
        setChipContent(`🎙 ${partnerLabel()} is in voice`, 'Z');
        chip.title = 'Join voice chat (Z)';
      } else {
        setChipContent('🎙 Join voice', 'Z');
        chip.title = core.error ? describeVoiceError(core.error) : 'Join voice chat (Z)';
      }
    } else if (st === 'asking') {
      chip.classList.add('is-asking');
      setChipContent('Allow the microphone…');
      chip.title = 'Waiting for browser microphone permission';
    } else if (st === 'failed') {
      chip.classList.add('is-failed');
      setChipContent("Couldn't connect · Try again");
      chip.title = describeVoiceError('connection');
    } else if (settings.ptt) {
      if (audioPaused) {
        chip.classList.add('is-live');
        setChipContent('🎙 Tap to hear voice');
        chip.title = 'Browser paused audio — click to resume';
      } else if (core.pttOpen) {
        chip.classList.add('is-live');
        setChipContent('🎙 Talking…');
        chip.title = 'Release Z to stop talking';
      } else if (st === 'waiting') {
        chip.classList.add('is-waiting');
        setChipContent(`🎙 Waiting for ${partnerLabel()}`);
        chip.title = 'Hold Z to talk';
      } else if (st === 'connecting') {
        chip.classList.add('is-connecting');
        setChipContent('Connecting…');
        chip.title = 'Connecting voice · Hold Z to talk';
      } else {
        chip.classList.add('is-ptt-idle');
        setChipContent('🎙 Hold Z to talk');
        chip.title = 'Hold Z to talk · Click ⚙ for voice settings';
      }
    } else if (core.muted) {
      chip.classList.add('is-muted');
      setChipContent('🔇 Muted', 'Z');
      chip.title = 'Unmute microphone (Z)';
    } else if (st === 'waiting') {
      chip.classList.add('is-waiting');
      setChipContent(`🎙 Waiting for ${partnerLabel()}`);
      chip.title = 'Click or press Z to mute';
    } else if (st === 'connecting') {
      chip.classList.add('is-connecting');
      setChipContent('Connecting…');
      chip.title = 'Connecting voice · Click or press Z to mute';
    } else if (audioPaused) {
      chip.classList.add('is-live');
      setChipContent('🎙 Tap to hear voice');
      chip.title = 'Browser paused audio — click to resume';
    } else {
      chip.classList.add('is-live');
      setChipContent('🎙 On');
      chip.title = 'Voice live · Click or press Z to mute';
    }

    applySpeakingClasses();
    syncPartnerTag();
  }

  // ---- Microphone device list ----
  async function populateMics() {
    if (!navigator.mediaDevices?.enumerateDevices) {
      micField.hidden = true;
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput');
      const activeId = core.localStream?.getAudioTracks()[0]?.getSettings?.().deviceId || '';
      const desired = settings.deviceId || activeId || '';

      micSelect.textContent = '';
      const defOpt = document.createElement('option');
      defOpt.value = '';
      defOpt.textContent = 'System default';
      micSelect.appendChild(defOpt);

      let idx = 1;
      let matched = false;
      for (const dev of inputs) {
        if (!dev.deviceId || dev.deviceId === 'default') continue;
        const opt = document.createElement('option');
        opt.value = dev.deviceId;
        opt.textContent = dev.label || `Microphone ${idx}`;
        if (dev.deviceId === desired) matched = true;
        micSelect.appendChild(opt);
        idx++;
      }
      micSelect.value = matched ? desired : '';
      micField.hidden = false;
    } catch {
      micField.hidden = true;
    }
  }

  // ---- Settings panel open/close ----
  function positionPanel() {
    const r = settingsBtn.getBoundingClientRect();
    const w = panel.offsetWidth || 272;
    const left = Math.max(10, Math.min(r.right - w, innerWidth - w - 10));
    const top = Math.min(r.bottom + 8, innerHeight - (panel.offsetHeight || 220) - 10);
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.max(10, top)}px`;
  }

  function openSettings() {
    if (!isJoined() || !inRoom) return;
    panel.hidden = false;
    settingsBtn.setAttribute('aria-expanded', 'true');
    positionPanel();
    populateMics();
  }

  function closeSettings() {
    if (panel.hidden) return;
    panel.hidden = true;
    settingsBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleSettings() {
    if (panel.hidden) openSettings();
    else closeSettings();
  }

  function activateChip(fromKey = false) {
    if (!inRoom) return;
    if (core.audio.srcObject && core.audio.paused) {
      core.resumeAudio();
      render();
      return;
    }
    if (core.state === 'off') {
      core.join(settings.deviceId);
    } else if (core.state === 'failed') {
      core.retry();
    } else if (isJoined()) {
      if (settings.ptt) {
        if (fromKey) core.setPttActive(true);
        else toggleSettings();
      } else {
        core.setMuted(!core.muted);
      }
    }
  }

  chip.addEventListener('click', (e) => {
    e.stopPropagation();
    activateChip(false);
  });
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSettings();
  });
  leaveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSettings();
    clearSpeaking();
    core.leave();
    aloneSec = 0;
  });

  // Settings control handlers
  micSelect.addEventListener('change', async () => {
    const nextId = micSelect.value;
    settings.deviceId = nextId;
    saveSettings(settings);
    if (!isJoined()) return;
    try {
      await core.switchMic(nextId);
      toast?.('🎙 Microphone switched', 2200);
    } catch (err) {
      toast?.(`🎙 ${describeVoiceError(err?.name || 'unknown')}`, 5000);
      populateMics();
    }
  });

  volSlider.addEventListener('input', () => {
    const v = Math.max(0, Math.min(1, Number(volSlider.value) / 100));
    settings.volume = v;
    volReadout.textContent = `${Math.round(v * 100)}%`;
    saveSettings(settings);
    if (volumeSupported && !settings.nearby) {
      appliedVol = v;
      core.audio.volume = v;
    }
  });

  pttCheck.addEventListener('change', () => {
    settings.ptt = pttCheck.checked;
    saveSettings(settings);
    core.setPtt(settings.ptt);
    if (settings.ptt) core.setPttActive(false);
  });

  nearbyCheck.addEventListener('change', () => {
    settings.nearby = nearbyCheck.checked;
    saveSettings(settings);
    if (volumeSupported && !settings.nearby) {
      appliedVol = settings.volume;
      core.audio.volume = settings.volume;
    }
  });

  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    if (!panel.hidden) populateMics();
  });

  // Close settings on outside click, Escape, or resize (matches optionMenu.js)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (panel.hidden) return;
      if (panel.contains(e.target) || settingsBtn.contains(e.target)) return;
      closeSettings();
      if (e.target.tagName === 'CANVAS') e.stopPropagation();
    },
    true
  );
  addEventListener(
    'keydown',
    (e) => {
      if (panel.hidden) return;
      if (e.code === 'Escape') {
        closeSettings();
        e.stopPropagation();
      }
    },
    true
  );
  addEventListener('resize', () => {
    if (!panel.hidden) positionPanel();
  });

  // Push-to-talk safety: update() stops while tab is hidden, so mute directly on hide & blur
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && settings.ptt) {
      keys?.delete?.('KeyZ');
      core.setPttActive(false);
    }
  });
  addEventListener('blur', () => {
    if (settings.ptt) {
      keys?.delete?.('KeyZ');
      core.setPttActive(false);
    }
  });

  // Unlock partner <audio> element cleanly on the next user gesture if autoplay was blocked
  const onGesture = () => {
    if (core.audio.srcObject && core.audio.paused) {
      core.resumeAudio();
      render();
    }
  };
  addEventListener('pointerdown', onGesture, { passive: true });
  addEventListener('keydown', onGesture, { passive: true });

  // Always close microphone tracks cleanly when leaving/closing the page
  addEventListener('pagehide', () => {
    if (core.state !== 'off') core.leave();
  });

  render();

  function updateDistanceVolume(dt) {
    if (!volumeSupported) return;
    let distFactor = 1;
    if (settings.nearby && !isFlatVolume?.()) {
      const pPos = getPartnerPosition?.();
      if (pPos && player?.position) {
        const dx = player.position.x - pPos.x;
        const dy = player.position.y - pPos.y;
        const dz = player.position.z - pPos.z;
        const d = Math.hypot(dx, dy, dz);
        if (d <= NEARBY_FULL_DIST) {
          distFactor = 1;
        } else if (d >= NEARBY_FAR_DIST) {
          distFactor = NEARBY_MIN_FACTOR;
        } else {
          const u = (d - NEARBY_FULL_DIST) / (NEARBY_FAR_DIST - NEARBY_FULL_DIST);
          const s = u * u * (3 - 2 * u);
          distFactor = 1 - (1 - NEARBY_MIN_FACTOR) * s;
        }
      }
    }
    const targetVol = Math.max(0, Math.min(1, settings.volume * distFactor));
    const blend = Math.min(1, dt * 10);
    appliedVol += (targetVol - appliedVol) * blend;
    if (Math.abs(appliedVol - targetVol) < 0.004) appliedVol = targetVol;
    if (Math.abs(core.audio.volume - appliedVol) > 0.003) {
      core.audio.volume = appliedVol;
    }
  }

  function updateSpeakingLevels(dt) {
    const live = core.state === 'live' && !!core.peer;
    if (live) {
      // Partner audio level every ~200 ms via synchronization sources (zero getStats cost)
      partnerPollAcc += dt;
      if (partnerPollAcc >= PARTNER_POLL_SEC) {
        partnerPollAcc = 0;
        const receivers = core.peer.getReceivers();
        const rec = receivers.length ? receivers[0] : null;
        const srcs = rec?.getSynchronizationSources?.();
        const lvl = srcs && srcs.length ? srcs[0].audioLevel || 0 : 0;
        if (lvl >= SPEAK_THRESHOLD) partnerHold = SPEAK_HOLD_SEC;
      }

      // Local audio level at most every ~400 ms via media-source stats entry
      selfPollAcc += dt;
      const micOpen = settings.ptt ? core.pttOpen : !core.muted;
      if (selfPollAcc >= SELF_POLL_SEC && !selfStatsPending && micOpen) {
        selfPollAcc = 0;
        selfStatsPending = true;
        const pcRef = core.peer;
        pcRef
          .getStats()
          .then((stats) => {
            if (core.peer !== pcRef) return;
            stats.forEach((r) => {
              if (r.type === 'media-source' && r.kind === 'audio' && (r.audioLevel || 0) >= SPEAK_THRESHOLD) {
                selfHold = SPEAK_HOLD_SEC;
              }
            });
          })
          .catch(() => {})
          .finally(() => {
            selfStatsPending = false;
          });
      }

      if (partnerHold > 0) partnerHold = Math.max(0, partnerHold - dt);
      if (selfHold > 0) selfHold = Math.max(0, selfHold - dt);
    } else {
      partnerPollAcc = 0;
      selfPollAcc = 0;
      partnerHold = 0;
      selfHold = 0;
    }

    const micOpen = isJoined() && (settings.ptt ? core.pttOpen : !core.muted);
    const nextPartnerSpeaking = live && partnerHold > 0;
    const nextSelfSpeaking = live && micOpen && selfHold > 0;

    if (nextPartnerSpeaking !== partnerSpeaking) {
      partnerSpeaking = nextPartnerSpeaking;
      setGameAudioDuck?.(partnerSpeaking);
      applySpeakingClasses();
      syncPartnerTag();
    }
    if (nextSelfSpeaking !== selfSpeaking) {
      selfSpeaking = nextSelfSpeaking;
      applySpeakingClasses();
    }
  }

  return {
    core,
    get state() { return core.state; },
    get error() { return core.error; },
    get muted() { return core.muted; },
    get ptt() { return settings.ptt; },
    get pttOpen() { return core.pttOpen; },
    get nearby() { return settings.nearby; },
    get volume() { return settings.volume; },
    get volumeSupported() { return volumeSupported; },
    get partnerIn() { return core.partnerIn; },
    get partnerMuted() { return core.partnerMuted; },
    get partnerSpeaking() { return partnerSpeaking; },
    get selfSpeaking() { return selfSpeaking; },
    get audio() { return core.audio; },
    get settingsOpen() { return !panel.hidden; },
    getGameAudioMasterGain: () => getGameAudioMasterGain?.() || null,
    getIceServers,
    openSettings,
    closeSettings,
    join: (deviceId) => core.join(deviceId ?? settings.deviceId),
    switchMic: (deviceId) => core.switchMic(deviceId),
    leave() {
      aloneSec = 0;
      closeSettings();
      clearSpeaking();
      core.leave();
      lastPartnerIn = false;
      render();
    },
    retry: () => core.retry(),
    setMuted: (on) => core.setMuted(on),
    toggleKey() {
      if (!inRoom) return false;
      activateChip(true);
      return true;
    },
    refresh(room) {
      const nextInRoom = !!room?.code;
      if (!nextInRoom) {
        cachedRelay = null;
        if (core.state !== 'off') {
          closeSettings();
          clearSpeaking();
          core.leave();
        }
      }
      inRoom = nextInRoom;
      lastPartnerTagState = ''; // force re-sync if remote avatar was recreated
      render();
    },
    update(dt) {
      if (!inRoom) return;

      // Push-to-talk: open mic strictly while KeyZ is held in a focused, visible tab
      if (isJoined() && settings.ptt) {
        const held = !!(keys?.has('KeyZ') && !document.hidden);
        core.setPttActive(held);
      }

      if (isJoined() && !getPartnerId?.()) {
        aloneSec += dt;
        if (aloneSec >= ALONE_TIMEOUT_SEC) {
          aloneSec = 0;
          closeSettings();
          clearSpeaking();
          core.leave();
          toast?.('🎙 Left voice after 2 minutes alone — press Z anytime to rejoin', 4800);
        }
      } else {
        aloneSec = 0;
      }

      updateSpeakingLevels(dt);
      updateDistanceVolume(dt);
      // Keep partner tag class in sync if partner switched character
      syncPartnerTag();
    },
    handleNetEvent(type, p, from) {
      return core.handleNetEvent(type, p, from);
    },
    onPeerJoin() {
      aloneSec = 0;
      lastPartnerTagState = '';
      core.onPeerJoin();
      render();
    },
    onPeerLeave() {
      lastPartnerTagState = '';
      clearSpeaking();
      core.onPeerLeave();
      render();
    }
  };
}
