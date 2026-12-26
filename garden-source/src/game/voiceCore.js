// VOICE CORE: one audio-only WebRTC call between two players. No DOM besides one <audio>, no game imports.
const RESEND_MS = 5000;     // repeat an unanswered offer
const MAX_RESENDS = 12;     // about one minute
const GATHER_MS = 2500;     // wait at most this long for network candidates
const GRACE_MS = 12000;     // presence may flicker while the call itself is fine
const HEAL_MS = 8000;       // 'disconnected' often heals by itself
const MAX_RETRIES = 2;

export function createVoiceCore({
  send,
  getMyId,
  getPartnerId,
  getIceServers,
  onChange = () => {},
  onTrackEnded = () => {}
}) {
  let state = 'off'; // off | asking | waiting | connecting | live | failed
  let error = '';
  let stream = null;
  let pc = null;
  let callId = null;
  let lastAnswer = null;
  let gen = 0; // every closed call invalidates the async work that belonged to it
  let retries = 0;
  let muted = false;
  let ptt = false;
  let pttOpen = false;
  let partnerIn = false;
  let partnerMuted = false;
  let partnerPtt = false;
  let resendTimer = null;
  let graceTimer = null;
  let healTimer = null;

  const audio = document.createElement('audio');
  audio.autoplay = true;
  audio.setAttribute('playsinline', '');

  const joined = () => state !== 'off' && state !== 'asking';
  const iOffer = () => String(getMyId()) < String(getPartnerId()); // exactly one side starts the call
  function set(next, why = '') {
    state = next;
    error = why;
    onChange();
  }

  function closeCall() {
    gen++;
    clearInterval(resendTimer);
    clearTimeout(healTimer);
    if (pc) {
      pc.ontrack = pc.onconnectionstatechange = null;
      pc.close();
    }
    pc = callId = lastAnswer = null;
    audio.srcObject = null;
  }

  function stopLocalStream() {
    if (!stream) return;
    stream.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    stream = null;
  }

  function syncLocalTracks() {
    const enabled = ptt ? pttOpen : !muted;
    stream?.getAudioTracks().forEach((t) => {
      t.enabled = enabled;
    });
  }

  function bindStreamTracks(s) {
    const enabled = ptt ? pttOpen : !muted;
    s.getAudioTracks().forEach((t) => {
      t.enabled = enabled;
      t.onended = () => {
        if (stream !== s || !joined()) return;
        leave();
        onTrackEnded();
      };
    });
  }

  function makePeer(iceServers) {
    const p = new RTCPeerConnection({ iceServers, bundlePolicy: 'max-bundle' });
    p.ontrack = (e) => {
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => onChange()); // blocked autoplay: the next click calls resumeAudio()
    };
    p.onconnectionstatechange = () => {
      if (p !== pc) return;
      clearTimeout(healTimer);
      if (p.connectionState === 'connected') {
        retries = 0;
        set('live');
      } else if (p.connectionState === 'disconnected') {
        set('connecting');
        healTimer = setTimeout(callFailed, HEAL_MS);
      } else if (p.connectionState === 'failed') callFailed();
    };
    stream.getAudioTracks().forEach((t) => p.addTrack(t, stream));
    return p;
  }

  /** All candidates travel inside one offer and one answer, so message order never matters. */
  function gathered(p) {
    if (p.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((done) => {
      const timer = setTimeout(done, GATHER_MS);
      p.addEventListener('icegatheringstatechange', () => {
        if (p.iceGatheringState !== 'complete') return;
        clearTimeout(timer);
        done();
      });
    });
  }

  function callFailed() {
    closeCall();
    if (!joined()) return;
    if (iOffer() && partnerIn && retries < MAX_RETRIES) {
      retries++;
      startCall();
    } else set('failed', 'connection');
  }

  async function startCall() {
    closeCall();
    const g = gen;
    callId = Math.random().toString(36).slice(2, 12);
    set('connecting');
    try {
      const iceServers = await getIceServers();
      if (g !== gen) return;
      const p = (pc = makePeer(iceServers));
      await p.setLocalDescription();
      await gathered(p);
      if (g !== gen) return;
      const offer = { callId, sdp: p.localDescription.sdp };
      send('voiceOffer', offer);
      let n = 0;
      resendTimer = setInterval(() => {
        if (++n > MAX_RESENDS) callFailed();
        else send('voiceOffer', offer);
      }, RESEND_MS);
    } catch {
      if (g === gen) callFailed();
    }
  }

  async function onOffer({ callId: id, sdp }) {
    if (!joined() || iOffer() || !id || !sdp) return;
    if (id === callId) {
      if (lastAnswer) send('voiceAnswer', lastAnswer); // our answer got lost
      return;
    }
    closeCall();
    const g = gen;
    callId = id;
    partnerIn = true;
    set('connecting');
    try {
      const iceServers = await getIceServers();
      if (g !== gen) return;
      const p = (pc = makePeer(iceServers));
      await p.setRemoteDescription({ type: 'offer', sdp });
      await p.setLocalDescription();
      await gathered(p);
      if (g !== gen) return;
      lastAnswer = { callId: id, sdp: p.localDescription.sdp };
      send('voiceAnswer', lastAnswer);
    } catch {
      if (g === gen) callFailed();
    }
  }

  async function onAnswer({ callId: id, sdp }) {
    if (!pc || id !== callId || pc.signalingState !== 'have-local-offer') return;
    clearInterval(resendTimer);
    try {
      await pc.setRemoteDescription({ type: 'answer', sdp });
    } catch {
      callFailed();
    }
  }

  function onHello({ on, reply, muted: m, ptt: pp }) {
    partnerIn = !!on;
    partnerMuted = !!m;
    partnerPtt = !!pp;
    if (!on) {
      closeCall();
      if (joined()) set('waiting');
      else onChange();
      return;
    }
    if (!joined()) return onChange();
    if (!reply) {
      // they have just joined (or reloaded): whatever call existed before is stale
      send('voiceHello', { on: true, reply: true, muted: ptt ? false : muted, ptt });
      retries = 0;
      if (iOffer()) startCall();
      else {
        closeCall();
        set('waiting');
      }
    } else if (iOffer() && (state === 'waiting' || state === 'failed')) startCall();
    else onChange();
  }

  function leave() {
    if (joined()) send('voiceHello', { on: false });
    clearTimeout(graceTimer);
    pttOpen = false;
    closeCall();
    stopLocalStream(); // the browser's recording mark must go out
    set('off');
  }

  return {
    audio,
    get state() { return state; },
    get error() { return error; },
    get muted() { return muted; },
    get ptt() { return ptt; },
    get pttOpen() { return pttOpen; },
    get partnerIn() { return partnerIn; },
    get partnerMuted() { return partnerMuted; },
    get partnerPtt() { return partnerPtt; },
    get peer() { return pc; },
    get localStream() { return stream; },

    /** Call this from a click or key press only. */
    async join(deviceId = '') {
      if (state !== 'off') return;
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') return set('off', 'unsupported');
      set('asking');
      let s;
      try {
        s = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
            ...(deviceId ? { deviceId: { ideal: deviceId } } : {})
          },
          video: false
        });
      } catch (err) {
        if (state === 'asking') set('off', err?.name || 'unknown');
        return;
      }
      if (state !== 'asking') return s.getTracks().forEach((t) => t.stop()); // left while the browser was asking
      stream = s;
      pttOpen = false;
      bindStreamTracks(stream);
      retries = 0;
      set('waiting');
      send('voiceHello', { on: true, reply: false, muted: ptt ? false : muted, ptt });
    },
    leave,
    retry() {
      if (state !== 'failed') return;
      retries = 0;
      set('waiting');
      send('voiceHello', { on: true, reply: false, muted: ptt ? false : muted, ptt });
    },
    setMuted(on) {
      if (muted === !!on) return;
      muted = !!on;
      syncLocalTracks();
      if (joined() && !ptt) send('voiceMute', { muted, ptt: false });
      onChange();
    },
    setPtt(on) {
      const next = !!on;
      if (ptt === next) return;
      ptt = next;
      pttOpen = false;
      syncLocalTracks();
      if (joined()) send('voiceMute', { muted: ptt ? false : muted, ptt });
      onChange();
    },
    setPttActive(open) {
      if (!ptt) return;
      const next = !!open;
      if (pttOpen === next) return;
      pttOpen = next;
      syncLocalTracks();
      onChange();
    },
    async switchMic(deviceId = '') {
      if (!joined()) return false;
      if (!navigator.mediaDevices?.getUserMedia) return false;
      const baseAudio = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1
      };
      let nextStream;
      try {
        nextStream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId ? { ...baseAudio, deviceId: { exact: deviceId } } : baseAudio,
          video: false
        });
      } catch (err) {
        if (deviceId && (err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError')) {
          nextStream = await navigator.mediaDevices.getUserMedia({
            audio: { ...baseAudio, deviceId: { ideal: deviceId } },
            video: false
          });
        } else {
          throw err;
        }
      }
      if (!joined()) {
        nextStream.getTracks().forEach((t) => t.stop());
        return false;
      }
      const newTrack = nextStream.getAudioTracks()[0];
      if (!newTrack) {
        nextStream.getTracks().forEach((t) => t.stop());
        return false;
      }
      const oldStream = stream;
      stream = nextStream;
      bindStreamTracks(stream);
      if (pc) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio') || pc.getSenders()[0];
        if (sender) await sender.replaceTrack(newTrack);
      }
      oldStream?.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      onChange();
      return true;
    },
    resumeAudio: () => audio.srcObject && audio.paused && audio.play().catch(() => {}),

    onPeerJoin() {
      clearTimeout(graceTimer);
      if (joined()) send('voiceHello', { on: true, reply: state === 'live', muted: ptt ? false : muted, ptt });
    },
    onPeerLeave() {
      clearTimeout(graceTimer);
      const gone = () => {
        partnerIn = false;
        partnerPtt = false;
        closeCall();
        if (joined()) set('waiting');
        else onChange();
      };
      if (state === 'live') graceTimer = setTimeout(gone, GRACE_MS);
      else gone();
    },
    /** @returns {boolean} true when the event was a voice event */
    handleNetEvent(type, p, from) {
      if (!type.startsWith('voice')) return false;
      if (from !== getPartnerId()) return true;
      if (type === 'voiceHello') onHello(p);
      else if (type === 'voiceOffer') onOffer(p);
      else if (type === 'voiceAnswer') onAnswer(p);
      else if (type === 'voiceMute') {
        partnerMuted = !!p.muted;
        partnerPtt = !!p.ptt;
        onChange();
      }
      return true;
    }
  };
}
