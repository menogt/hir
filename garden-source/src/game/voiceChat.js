// ============================================================================
// VOICE CHAT UI & ROOM WIRING — opt-in two-player voice chat (key Z)
// Mounts a quiet chip next to #ghCoop inside .gh-party-dock.
// ============================================================================
import { createVoiceCore } from './voiceCore.js';
import { ICE_SERVERS } from './voiceConfig.js';

const ALONE_TIMEOUT_SEC = 120;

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
body.capturing-postcard .gh-voice-bar {
  visibility: hidden !important;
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
  transition: background 0.18s, border-color 0.18s, color 0.18s;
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
.gh-voice-icon-btn:hover {
  background: rgba(255, 140, 140, 0.24);
  border-color: rgba(255, 168, 168, 0.62);
}
.gh-voice-icon-btn[hidden] { display: none !important; }
.partner-tag.voice-on::after {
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
  box-shadow: 0 0 0 2px rgba(142, 228, 184, 0.35);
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
    font-size: 14px;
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

export function createVoiceChat({
  net,
  getPartnerId,
  getPartnerName,
  getPartnerPosition,
  getPartner,
  player,
  keys,
  isFlatVolume,
  toast,
  dock
}) {
  void getPartnerPosition;
  void player;
  void keys;
  void isFlatVolume;

  if (!document.getElementById('ghVoiceStyle')) {
    const st = document.createElement('style');
    st.id = 'ghVoiceStyle';
    st.textContent = VOICE_CSS;
    document.head.appendChild(st);
  }

  const bar = document.createElement('div');
  bar.className = 'gh-voice-bar';
  bar.id = 'ghVoiceBar';
  bar.hidden = true;

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'gh-voice-chip';
  chip.id = 'ghVoiceChip';

  const leaveBtn = document.createElement('button');
  leaveBtn.type = 'button';
  leaveBtn.className = 'gh-voice-icon-btn';
  leaveBtn.id = 'ghVoiceLeave';
  leaveBtn.textContent = '✕';
  leaveBtn.title = 'Leave voice';
  leaveBtn.setAttribute('aria-label', 'Leave voice');
  leaveBtn.hidden = true;

  bar.append(chip, leaveBtn);
  const hostDock = dock || document.querySelector('.gh-party-dock');
  hostDock?.appendChild(bar);

  let inRoom = false;
  let aloneSec = 0;
  let lastPartnerIn = false;
  let lastAnnouncedErr = '';
  let lastPartnerTagState = '';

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

  const core = createVoiceCore({
    send: sendVoiceEvent,
    getMyId: () => net.myId,
    getPartnerId,
    getIceServers: async () => ICE_SERVERS,
    onChange: () => {
      handleStateTransition();
      render();
    },
    onTrackEnded: () => {
      toast?.('🎙 Microphone disconnected — left voice', 4500);
      render();
    }
  });

  function isJoined() {
    return core.state !== 'off' && core.state !== 'asking';
  }

  function handleStateTransition() {
    // Announce once when partner enters voice while we haven't joined yet
    if (core.partnerIn && !lastPartnerIn && core.state === 'off' && inRoom) {
      toast?.(`🎙 ${partnerLabel()} is in voice — press Z to join`, 4800);
    }
    lastPartnerIn = core.partnerIn;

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
    const next = !core.partnerIn ? 'none' : core.partnerMuted ? 'muted' : 'on';
    if (next !== lastPartnerTagState) {
      lastPartnerTagState = next;
      partner.setVoice(next);
    }
  }

  function render() {
    bar.hidden = !inRoom;
    document.body.classList.toggle('voice-room', inRoom);
    if (!inRoom) {
      syncPartnerTag();
      return;
    }

    const st = core.state;
    const joined = isJoined();
    const audioPaused = !!(core.audio.srcObject && core.audio.paused);

    chip.className = 'gh-voice-chip';
    leaveBtn.hidden = !joined;
    chip.setAttribute('aria-pressed', String(joined && !core.muted));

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

    syncPartnerTag();
  }

  function activateChip() {
    if (!inRoom) return;
    if (core.audio.srcObject && core.audio.paused) {
      core.resumeAudio();
      render();
      return;
    }
    if (core.state === 'off') {
      core.join();
    } else if (core.state === 'failed') {
      core.retry();
    } else if (isJoined()) {
      core.setMuted(!core.muted);
    }
  }

  chip.addEventListener('click', (e) => {
    e.stopPropagation();
    activateChip();
  });
  leaveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    core.leave();
    aloneSec = 0;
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

  return {
    core,
    get state() { return core.state; },
    get error() { return core.error; },
    get muted() { return core.muted; },
    get partnerIn() { return core.partnerIn; },
    get partnerMuted() { return core.partnerMuted; },
    get audio() { return core.audio; },
    join: (deviceId) => core.join(deviceId),
    leave() {
      aloneSec = 0;
      core.leave();
      lastPartnerIn = false;
      render();
    },
    retry: () => core.retry(),
    setMuted: (on) => core.setMuted(on),
    toggleKey() {
      if (!inRoom) return false;
      activateChip();
      return true;
    },
    refresh(room) {
      const nextInRoom = !!room?.code;
      if (!nextInRoom && core.state !== 'off') {
        core.leave();
      }
      inRoom = nextInRoom;
      lastPartnerTagState = ''; // force re-sync if remote avatar was recreated
      render();
    },
    update(dt) {
      if (!inRoom) return;
      if (isJoined() && !getPartnerId?.()) {
        aloneSec += dt;
        if (aloneSec >= ALONE_TIMEOUT_SEC) {
          aloneSec = 0;
          core.leave();
          toast?.('🎙 Left voice after 2 minutes alone — press Z anytime to rejoin', 4800);
        }
      } else {
        aloneSec = 0;
      }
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
      core.onPeerLeave();
      render();
    }
  };
}
