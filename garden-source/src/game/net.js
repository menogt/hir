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
 * @param {object} handlers { onPeerJoin(peer), onPeerLeave(id), onPeerState(id, s), onEvent(type, p, from), onWorld(world), onStatus(text) }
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
    ...handlers
  };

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
    const playersSnap = await db.get(playersRef);
    const others = playersSnap.exists() ? Object.keys(playersSnap.val()).filter((k) => k !== uid) : [];
    if (!create || shared) {
      // two visitors max (stale slots from a crashed tab don't count)
      const fresh = others.filter((k) => Date.now() - (playersSnap.val()[k].t || 0) < 15000);
      if (fresh.length >= 2) throw new Error('This garden already has two visitors');
    }
    let lastState = [0, 0, 0, 0, 0, 0];
    let closed = false;
    let everConnected = false;
    await db.onDisconnect(meRef).remove();
    await db.set(meRef, { role: me.role, t: Date.now(), s: lastState });

    const joinedAt = Date.now();
    const unsubs = [];
    // Re-arm onDisconnect and restore players/{uid} (with role) after any brief network drop (A6 #10)
    unsubs.push(
      db.onValue(db.ref(database, '.info/connected'), (snap) => {
        if (closed || snap.val() !== true) return;
        db.onDisconnect(meRef).remove().catch(() => {});
        if (everConnected) {
          db.update(meRef, { role: me.role, s: lastState, t: Date.now() }).catch(() => {});
        }
        everConnected = true;
      })
    );
    unsubs.push(
      db.onChildAdded(playersRef, (snap) => {
        if (snap.key === uid) return;
        const v = snap.val() || {};
        peers.set(snap.key, { role: v.role });
        h.onPeerJoin({ id: snap.key, role: v.role });
        if (v.s) h.onPeerState(snap.key, v.s);
      })
    );
    unsubs.push(
      db.onChildChanged(playersRef, (snap) => {
        if (snap.key === uid) return;
        const v = snap.val() || {};
        if (v.s) h.onPeerState(snap.key, v.s);
      })
    );
    unsubs.push(
      db.onChildRemoved(playersRef, (snap) => {
        if (snap.key === uid) return;
        peers.delete(snap.key);
        h.onPeerLeave(snap.key);
      })
    );
    const eventsRef = db.child(roomRef, 'events');
    const recentEvents = db.query(eventsRef, db.orderByChild('t'), db.startAt(joinedAt - 2000));
    unsubs.push(
      db.onChildAdded(recentEvents, (snap) => {
        const e = snap.val();
        if (!e || e.from === uid) return;
        h.onEvent(e.type, e.p, e.from);
      })
    );
    const sharedRef = db.child(roomRef, 'shared');
    const onShared = (snap) => {
      const v = snap.val();
      if (v && (v.from !== uid || snap.key === 'chatLog')) h.onShared(snap.key, v.v, v.from);
    };
    unsubs.push(db.onChildAdded(sharedRef, onShared));
    unsubs.push(db.onChildChanged(sharedRef, onShared));
    unsubs.push(
      db.onValue(db.child(roomRef, 'world'), (snap) => {
        if (snap.exists()) h.onWorld(snap.val());
      })
    );

    // host keeps the event log short
    let pruneTimer = null;
    if (host === uid || shared) {
      pruneTimer = setInterval(async () => {
        const old = await db.get(db.query(eventsRef, db.orderByChild('t'), db.endAt(Date.now() - 60000)));
        if (old.exists()) {
          const upd = {};
          Object.keys(old.val()).forEach((k) => (upd[k] = null));
          db.update(eventsRef, upd);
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
        return db.update(meRef, { role: me.role, s, t: Date.now() });
      },
      sendEvent: (type, p) => db.push(eventsRef, { from: uid, type, p: p ?? null, t: Date.now() }),
      sendTransient: (type, p, ttl = 20000) => {
        const ref = db.push(eventsRef);
        transient.add(ref);
        db.set(ref, { from: uid, type, p: p ?? null, t: Date.now() }).catch(() => transient.delete(ref));
        setTimeout(() => dropTransient(ref), ttl);
      },
      sendWorld: (w) => db.set(db.child(roomRef, 'world'), w),
      sendShared: (key, v) => db.set(db.child(sharedRef, key), { from: uid, v }),
      close: async () => {
        closed = true;
        // Remove pending transient signaling events BEFORE removing players/{uid}, while rules still permit it
        await Promise.all([...transient].map(dropTransient));
        unsubs.forEach((u) => u());
        clearInterval(pruneTimer);
        await db.remove(meRef).catch(() => {});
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
      for (const id of peers.keys()) h.onPeerLeave(id);
      peers.clear();
      await t.close();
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
