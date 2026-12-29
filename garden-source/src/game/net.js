// ============================================================================
// TWO-PLAYER NETWORKING
//  - FirebaseTransport: Realtime Database rooms (real online play, anonymous auth)
//  - LocalTransport:    BroadcastChannel (two tabs in one browser — for testing / same PC)
// Both expose the same tiny API so the game never cares which one is active.
//
// Room layout (Firebase):
//   rooms/{CODE}/meta            { host, createdAt }
//   rooms/{CODE}/players/{uid}   { role, t, s: [x, y, z, ry, speed, flags] }   (removed on disconnect)
//   rooms/{CODE}/events/{push}   { from, type, p, t }                          (fire-and-forget game events)
//   rooms/{CODE}/world           host-authored snapshot for late joiners
// ============================================================================
import { FIREBASE_CONFIG } from './firebaseConfig.js';
import { SHARED_ROOMS } from '../profile.js';

const AWAY_MS = 12000; // a partner whose connection drops for less than this has not left
const STILL_MS = 5000; // a player who does not move repeats the position this often

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L confusion

export function makeRoomCode() {
  let c = '';
  do {
    c = '';
    for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  } while (SHARED_ROOMS.includes(c)); // never hand out a permanent shared room by chance
  return c;
}

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
}

export function onlineAvailable() {
  return !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL);
}

// ============================================================================
// SERVER-WIDE GLOBAL WORLD STATE (/serverWorld — controlled from DEMEN room)
//  - Every visitor (solo, any room, or DEMEN) subscribes live on load.
//  - Only players connected inside DEMEN can write /serverWorld (enforced by database.rules.json).
//  - Also broadcasts on local BroadcastChannel so two tabs on localhost stay in sync.
// ============================================================================
let globalFbPromise = null;
async function getGlobalFirebase() {
  if (!onlineAvailable()) return null;
  if (!globalFbPromise) {
    globalFbPromise = (async () => {
      const [{ initializeApp, getApps }, authMod, db] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/database')
      ]);
      const app = getApps()[0] || initializeApp(FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      if (!auth.currentUser) await authMod.signInAnonymously(auth);
      const database = db.getDatabase(app);
      return { db, database, uid: auth.currentUser.uid };
    })().catch(() => {
      globalFbPromise = null;
      return null;
    });
  }
  return globalFbPromise;
}

const globalLocalTabId = 'gt_' + Math.random().toString(36).slice(2, 10);
const globalLocalChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('garden-server-world') : null;

export function watchGlobalWorldState(onChange) {
  let disposed = false;
  let unsubDb = null;
  let seenFirst = false;
  let lastCorrupt = null;

  const emit = (corrupt, isInitial) => {
    const flag = !!corrupt;
    if (lastCorrupt === flag && !isInitial) return;
    lastCorrupt = flag;
    onChange({ corrupt: flag, initial: isInitial });
  };

  if (globalLocalChannel) {
    const onMsg = (ev) => {
      const m = ev.data;
      if (!m || m.from === globalLocalTabId) return;
      if (typeof m.corrupt === 'boolean') emit(m.corrupt, false);
    };
    globalLocalChannel.addEventListener('message', onMsg);
  }

  if (onlineAvailable()) {
    getGlobalFirebase().then((fb) => {
      if (disposed || !fb) return;
      const ref = fb.db.ref(fb.database, 'serverWorld');
      unsubDb = fb.db.onValue(
        ref,
        (snap) => {
          const val = snap.exists() ? snap.val() : null;
          const isInitial = !seenFirst;
          seenFirst = true;
          if (val && typeof val.corrupt === 'boolean') {
            emit(val.corrupt, isInitial);
          }
        },
        () => {
          // Rules not yet published or offline — fail silently without console noise
        }
      );
    });
  }

  return () => {
    disposed = true;
    unsubDb?.();
  };
}

export async function setGlobalWorldState(corrupt) {
  const flag = !!corrupt;
  if (globalLocalChannel) {
    globalLocalChannel.postMessage({ from: globalLocalTabId, corrupt: flag, updatedAt: Date.now() });
  }
  if (!onlineAvailable()) return { ok: true, mode: 'local' };
  const fb = await getGlobalFirebase();
  if (!fb) return { ok: false, reason: 'offline' };
  try {
    await fb.db.set(fb.db.ref(fb.database, 'serverWorld'), {
      corrupt: flag,
      updatedAt: Date.now(),
      from: fb.uid
    });
    return { ok: true, mode: 'firebase' };
  } catch (err) {
    return { ok: false, reason: err?.code || err?.message || 'permission_denied' };
  }
}

function makeLocalId() {
  return 'p' + Math.random().toString(36).slice(2, 10);
}

/**
 * @param {object} handlers { onPeerJoin(peer), onPeerLeave(id), onPeerState(id, s), onEvent(type, p, from), onWorld(world), onStatus(text),
 *   onPeerBack(id): the partner had a short drop and is here again; onBack(): the same for this player;
 *   onLink(up): this player's own connection has been down for a while, or is up again }
 */
export function createNet(handlers) {
  let transport = null;
  let myId = null;
  let roomCode = null;
  let isHost = false;
  let sharedRoom = false; // permanent room: nobody owns it, it is never deleted
  let lastStateSent = 0;
  const peers = new Map(); // id -> { role, lastSeen }

  const h = {
    onPeerJoin: () => {},
    onPeerLeave: () => {},
    onPeerState: () => {},
    onEvent: () => {},
    onWorld: () => {},
    onShared: () => {},
    onStatus: () => {},
    onPeerBack: () => {},
    onBack: () => {},
    onLink: () => {},
    ...handlers
  };

  // ------------------------------------------------------------------ who is here
  const away = new Map(); // id -> timer: connection lost, may come back
  const saidBye = new Set();
  function peerHere(id, role) {
    if (away.has(id)) {
      clearTimeout(away.get(id));
      away.delete(id);
      h.onPeerBack(id);
    } else if (!peers.has(id)) {
      for (const other of [...away.keys()]) peerGone(other); // somebody new has the place

      peers.set(id, { role, lastSeen: performance.now() });
      h.onPeerJoin({ id, role });
    }
  }
  function peerGone(id) {
    clearTimeout(away.get(id));
    away.delete(id);
    saidBye.delete(id);
    if (peers.delete(id)) h.onPeerLeave(id);
  }
  /** The server no longer has them: gone at once after a goodbye, otherwise wait for them to come back */
  function peerAway(id) {
    if (!peers.has(id) || away.has(id)) return;
    if (saidBye.has(id)) return peerGone(id);
    away.set(id, setTimeout(() => peerGone(id), AWAY_MS));
    const s = peers.get(id).s;
    if (s) h.onPeerState(id, [s[0], s[1], s[2], s[3], 0, s[5]]); // stand still, not walk on the spot
  }
  function stateIn(id, s) {
    if (peers.has(id)) peers.get(id).s = s;
    h.onPeerState(id, s);
  }

  // ------------------------------------------------------------------ local (BroadcastChannel)
  function localTransport(code, me) {
    const ch = new BroadcastChannel('garden-room-' + code);
    const id = makeLocalId();
    const post = (msg) => ch.postMessage({ ...msg, from: id });
    let helloTimer = null;
    ch.onmessage = (ev) => {
      const m = ev.data;
      if (!m || m.from === id) return;
      if (m.kind === 'hello' || m.kind === 'state') {
        if (!peers.has(m.from)) {
          peers.set(m.from, { role: m.role, lastSeen: performance.now() });
          h.onPeerJoin({ id: m.from, role: m.role });
          if (m.kind === 'hello') post({ kind: 'hello', role: me.role });
        }
        peers.get(m.from).lastSeen = performance.now();
        if (m.kind === 'state') h.onPeerState(m.from, m.s);
      } else if (m.kind === 'bye') {
        if (peers.delete(m.from)) h.onPeerLeave(m.from);
      } else if (m.kind === 'event') {
        h.onEvent(m.type, m.p, m.from);
      } else if (m.kind === 'world') {
        h.onWorld(m.w);
      } else if (m.kind === 'shared') {
        h.onShared(m.key, m.v, m.from);
      }
    };
    post({ kind: 'hello', role: me.role });
    // tabs can't detect a closed peer instantly — time out silent peers
    helloTimer = setInterval(() => {
      const now = performance.now();
      for (const [pid, p] of peers) {
        if (now - p.lastSeen > 6000) {
          peers.delete(pid);
          h.onPeerLeave(pid);
        }
      }
    }, 2000);
    const bye = () => post({ kind: 'bye' });
    addEventListener('pagehide', bye);
    return {
      id,
      kind: 'local',
      getIdToken: () => Promise.resolve(null),
      sendState: (s) => post({ kind: 'state', role: me.role, s }),
      sendEvent: (type, p) => post({ kind: 'event', type, p }),
      sendTransient: (type, p) => post({ kind: 'event', type, p }),
      sendWorld: (w) => post({ kind: 'world', w }),
      sendShared: (key, v) => post({ kind: 'shared', key, v }),
      close: () => {
        bye();
        clearInterval(helloTimer);
        removeEventListener('pagehide', bye);
        ch.close();
      }
    };
  }

  // ------------------------------------------------------------------ Firebase Realtime Database
  async function firebaseTransport(code, me, create, shared = false) {
    const [{ initializeApp, getApps }, authMod, db] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/database')
    ]);
    const app = getApps()[0] || initializeApp(FIREBASE_CONFIG);
    const auth = authMod.getAuth(app);
    if (!auth.currentUser) await authMod.signInAnonymously(auth);
    const uid = auth.currentUser.uid;
    const database = db.getDatabase(app);
    const roomRef = db.ref(database, `rooms/${code}`);

    const metaSnap = await db.get(db.child(roomRef, 'meta'));
    if (shared) {
      // permanent shared room: open to anyone with the code; the first visitor brings it into being
      if (!metaSnap.exists()) await db.set(db.child(roomRef, 'meta'), { host: uid, createdAt: db.serverTimestamp() });
    } else if (create) {
      if (metaSnap.exists()) throw new Error('That room code is taken — try again');
      await db.set(db.child(roomRef, 'meta'), { host: uid, createdAt: db.serverTimestamp() });
    } else if (!metaSnap.exists()) {
      throw new Error('No room with that code');
    }
    const host = metaSnap.exists() ? metaSnap.val().host : uid;

    const playersRef = db.child(roomRef, 'players');
    const meRef = db.child(playersRef, uid);
    const eventsRef = db.child(roomRef, 'events');
    const sharedRef = db.child(roomRef, 'shared');
    const quiet = () => {};
    const playersSnap = await db.get(playersRef);
    // all times are the server's: two computers rarely agree on theirs
    let serverOffset = 0;
    db.onValue(db.ref(database, '.info/serverTimeOffset'), (snap) => (serverOffset = Number(snap.val()) || 0), { onlyOnce: true });
    const serverNow = () => Date.now() + serverOffset;
    const others = playersSnap.exists() ? Object.keys(playersSnap.val()).filter((k) => k !== uid) : [];
    if (!create || shared) {
      // two visitors max (stale slots from a crashed tab don't count)
      const fresh = others.filter((k) => serverNow() - (playersSnap.val()[k].t || 0) < 15000);
      if (fresh.length >= 2) throw new Error('This garden already has two visitors');
    }
    let lastState = [0, 0, 0, 0, 0, 0];
    let sentState = [];
    let sentAt = -Infinity;
    let unanswered = 0;
    let closed = false;
    let attempt = 0;
    let restoring = false;
    let online = true;
    let unsubs = [];
    let lastEventAt = 0;
    const seenEvents = new Set();
    const presence = () => ({ role: me.role, s: lastState, t: db.serverTimestamp() });
    async function enter() {
      // not awaited: when the connection drops again, its answer never comes
      db.onDisconnect(meRef).remove().catch(quiet);
      await db.set(meRef, presence());
    }

    function listen() {
      unsubs.forEach((off) => off());
      // The server ends these for good when it thinks this player is gone, so they are opened again after every drop
      const since = attempt;
      const cut = () => setTimeout(() => since === attempt && restore(), 2000); // all of them end together: one return is enough
      const onShared = (snap) => {
        const v = snap.val();
        if (v && (v.from !== uid || snap.key === 'chatLog')) h.onShared(snap.key, v.v, v.from);
      };
      unsubs = [
        db.onValue(
          playersRef,
          (snap) => {
            const all = snap.val() || {};
            for (const id of [...peers.keys()]) if (!all[id]) peerAway(id);
            for (const [id, v] of Object.entries(all)) {
              if (id === uid || !v) continue;
              peerHere(id, v.role);
              const peer = peers.get(id);
              if (v.s && peer && v.t !== peer.t) {
                peer.t = v.t;
                stateIn(id, v.s);
              }
            }
            // an old connection of this player timed out just now and took the seat with it
            if (!all[uid]) restore();
          },
          cut
        ),
        db.onChildAdded(
          db.query(eventsRef, db.orderByChild('t'), db.startAt(lastEventAt || serverNow() - 2000)),
          (snap) => {
            const e = snap.val();
            if (!e || e.from === uid || seenEvents.has(snap.key)) return;
            seenEvents.add(snap.key);
            if (seenEvents.size > 300) seenEvents.delete(seenEvents.values().next().value);
            lastEventAt = Math.max(lastEventAt, Math.min(Number(e.t) || 0, serverNow()));
            if (e.type === 'bye') saidBye.add(e.from);
            else h.onEvent(e.type, e.p, e.from);
          },
          cut
        ),
        db.onChildAdded(sharedRef, onShared, cut),
        db.onChildChanged(sharedRef, onShared, quiet),
        db.onValue(db.child(roomRef, 'world'), (snap) => snap.exists() && h.onWorld(snap.val()), quiet)
      ];
    }

    /** After a dropped connection: take the seat again and hear the others again */
    async function restore(newConnection = false) {
      if (closed || !online || (restoring && newConnection !== true)) return;
      const mine = ++attempt; // an attempt whose connection dropped may never end: the next one replaces it
      restoring = true;
      let again = false;
      try {
        await enter();
        if (closed || mine !== attempt) return;
        sentAt = -Infinity;
        unanswered = 0;
        listen();
        h.onBack();
      } catch {
        // the room itself was tidied away meanwhile
        if (mine === attempt) await db.set(db.child(roomRef, 'meta'), { host, createdAt: db.serverTimestamp() }).catch(quiet);
        again = true;
      } finally {
        if (mine === attempt) {
          restoring = false;
          if (again && !closed) setTimeout(restore, 3000);
        }
      }
    }

    await enter();
    listen();
    let first = true;
    let downTimer = null;
    let toldDown = false;
    const offConnected = db.onValue(db.ref(database, '.info/connected'), (snap) => {
      online = snap.val() === true;
      if (first) {
        first = false;
        if (online) return;
      }
      clearTimeout(downTimer);
      if (online) {
        if (toldDown) h.onLink(true);
        toldDown = false;
        restore(true);
      } else {
        downTimer = setTimeout(() => {
          toldDown = true;
          h.onLink(false);
        }, 3000);
      }
    });

    // host keeps the event log short
    let pruneTimer = null;
    if (host === uid || shared) {
      pruneTimer = setInterval(async () => {
        if (!online) return;
        const old = await db.get(db.query(eventsRef, db.orderByChild('t'), db.endAt(serverNow() - 60000))).catch(() => null);
        if (old?.exists()) {
          const upd = {};
          Object.keys(old.val()).forEach((k) => (upd[k] = null));
          db.update(eventsRef, upd).catch(quiet);
        }
      }, 30000);
    }

    const transient = new Set();
    const dropTransient = (ref) => {
      if (!transient.delete(ref)) return null;
      return db.remove(ref).catch(() => {});
    };

    return {
      id: uid,
      kind: 'firebase',
      isHostId: host,
      getIdToken: () => auth.currentUser?.getIdToken() || Promise.resolve(null),
      sendState: (s) => {
        lastState = s;
        const now = performance.now();
        const same = s.every((v, i) => v === sentState[i]);
        // on a slow connection positions would queue up in front of the chat: wait for some answers first
        if (!online || restoring || unanswered > 7 || (same && now - sentAt < STILL_MS)) return;
        sentState = s;
        sentAt = now;
        unanswered++;
        const sentIn = attempt;
        const answered = () => sentIn === attempt && unanswered > 0 && unanswered--;
        db.update(meRef, presence()).then(answered, answered);
      },
      sendEvent: (type, p) => db.set(db.push(eventsRef), { from: uid, type, p: p ?? null, t: db.serverTimestamp() }).catch(quiet),
      sendTransient: (type, p, ttl = 20000) => {
        const ref = db.push(eventsRef);
        transient.add(ref);
        db.set(ref, { from: uid, type, p: p ?? null, t: db.serverTimestamp() }).catch(() => transient.delete(ref));
        setTimeout(() => dropTransient(ref), ttl);
      },
      sendWorld: (w) => db.set(db.child(roomRef, 'world'), w).catch(quiet),
      sendShared: (key, v) => db.set(db.child(sharedRef, key), { from: uid, v }).catch(quiet),
      close: async () => {
        closed = true;
        // Remove pending transient signaling events BEFORE removing players/{uid}, while rules still permit it
        await Promise.all([...transient].map(dropTransient));
        offConnected();
        unsubs.forEach((u) => u());
        clearInterval(pruneTimer);
        clearTimeout(downTimer);
        await db.set(db.push(eventsRef), { from: uid, type: 'bye', t: db.serverTimestamp() }).catch(quiet);
        await db.remove(meRef).catch(() => {});
        db.onDisconnect(meRef).cancel().catch(quiet);
        if (host === uid && !shared) {
          // last one out tidies the room
          const left = await db.get(playersRef).catch(() => null);
          if (!left || !left.exists()) db.remove(roomRef).catch(() => {});
        }
      }
    };
  }

  return {
    get connected() {
      return !!transport;
    },
    get roomCode() {
      return roomCode;
    },
    get isHost() {
      // a shared room has no owner: whoever is present with the lowest id simulates the world
      if (sharedRoom && transport && transport.kind === 'firebase') {
        for (const id of peers.keys()) if (id < myId) return false;
        return true;
      }
      return isHost;
    },
    get isSharedRoom() {
      return sharedRoom;
    },
    get myId() {
      return myId;
    },
    get mode() {
      return transport?.kind || null;
    },
    get peerCount() {
      return peers.size;
    },
    /**
     * @param {string} code room code
     * @param {{ role: string }} me
     * @param {{ create?: boolean, local?: boolean }} opts
     */
    async connect(code, me, { create = false, local = false } = {}) {
      if (transport) await this.disconnect();
      roomCode = normalizeRoomCode(code);
      sharedRoom = SHARED_ROOMS.includes(roomCode);
      if (sharedRoom) create = false;
      const useLocal = local || !onlineAvailable();
      h.onStatus(useLocal ? 'Opening a local room…' : 'Connecting to the garden…');
      transport = useLocal ? localTransport(roomCode, me) : await firebaseTransport(roomCode, me, create, sharedRoom);
      myId = transport.id;
      isHost = useLocal ? create : transport.isHostId === myId;
      h.onStatus(`Room ${roomCode} · ${isHost ? 'host' : 'guest'}${useLocal ? ' (this browser)' : ''}`);
      return { id: myId, isHost, mode: transport.kind };
    },
    async disconnect() {
      if (!transport) return;
      const t = transport;
      transport = null;
      for (const id of [...peers.keys()]) peerGone(id);
      await Promise.race([t.close(), new Promise((done) => setTimeout(done, 4000))]); // offline: do not wait
      roomCode = null;
      h.onStatus('Playing solo');
    },
    /** throttled ~10 Hz */
    sendState(s, now = performance.now()) {
      if (!transport || now - lastStateSent < 100) return;
      lastStateSent = now;
      transport.sendState(s);
    },
    sendEvent(type, p) {
      transport?.sendEvent(type, p);
    },
    sendTransient(type, p, ttl) {
      transport?.sendTransient?.(type, p, ttl);
    },
    async getIdToken() {
      if (!transport?.getIdToken) return null;
      try {
        return await transport.getIdToken();
      } catch {
        return null;
      }
    },
    sendWorld(w) {
      if (transport && isHost) transport.sendWorld(w);
    },
    /** overwrite-style shared value (e.g. host's enemy snapshot), throttle at the call site */
    sendShared(key, v) {
      transport?.sendShared(key, v);
    }
  };
}
