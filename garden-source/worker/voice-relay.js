// Cloudflare Worker: issues short-lived Cloudflare Realtime TURN credentials
// only to signed-in Firebase users who currently belong to an active garden room.
// Secrets (set in Cloudflare Worker settings, never in Git):
//   TURN_KEY_ID, TURN_KEY_API_TOKEN
// Vars (non-secret):
//   DATABASE_URL

const ROOM_RE = /^[A-Z0-9]{5}$/;
const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;
const DEFAULT_TTL = 14400; // 4 hours (Cloudflare allows 60..172800)
const MAX_BODY_BYTES = 8192;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 6;

const rateBuckets = new Map();

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === 'https://hir-wcl5.onrender.com') return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const h = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin'
  };
  if (origin && isAllowedOrigin(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}

function jsonResp(body, status, origin, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), ...extraHeaders }
  });
}

function decodeJwtUid(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const json = atob(b64 + pad);
    const payload = JSON.parse(json);
    const uid = payload.user_id || payload.sub;
    if (typeof uid !== 'string' || !UID_RE.test(uid)) return null;
    if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now() - 30_000) return null;
    return uid;
  } catch {
    return null;
  }
}

function checkRateLimit(uid) {
  const now = Date.now();
  const prev = rateBuckets.get(uid) || [];
  const fresh = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX_REQ) {
    rateBuckets.set(uid, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(uid, fresh);
  // Keep memory bounded across long-lived isolates
  if (rateBuckets.size > 500) {
    for (const [k, list] of rateBuckets) {
      if (!list.length || now - list[list.length - 1] >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      if (!isAllowedOrigin(origin)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== 'POST') {
      return jsonResp({ error: 'method_not_allowed' }, 405, origin);
    }

    if (!isAllowedOrigin(origin)) {
      return jsonResp({ error: 'origin_not_allowed' }, 403, origin);
    }

    const contentLength = Number(request.headers.get('Content-Length') || '0');
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResp({ error: 'payload_too_large' }, 413, origin);
    }

    let raw;
    try {
      raw = await request.text();
      if (raw.length > MAX_BODY_BYTES) return jsonResp({ error: 'payload_too_large' }, 413, origin);
    } catch {
      return jsonResp({ error: 'bad_request' }, 400, origin);
    }

    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return jsonResp({ error: 'invalid_json' }, 400, origin);
    }

    const roomCode = typeof body?.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';

    if (!ROOM_RE.test(roomCode)) {
      return jsonResp({ error: 'invalid_room_code' }, 400, origin);
    }

    const uid = decodeJwtUid(idToken);
    if (!uid) {
      return jsonResp({ error: 'invalid_token' }, 401, origin);
    }

    if (!checkRateLimit(uid)) {
      console.log(JSON.stringify({ event: 'voice_relay_rate_limited', roomCode }));
      return jsonResp({ error: 'rate_limited' }, 429, origin, { 'Retry-After': '60' });
    }

    const dbBase = String(env.DATABASE_URL || '').replace(/\/+$/, '');
    if (!dbBase || !env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
      console.error(JSON.stringify({ event: 'voice_relay_misconfigured' }));
      return jsonResp({ error: 'server_not_configured' }, 503, origin);
    }

    // Confirm the player belongs to the room; Firebase verifies the ID token itself
    const fbUrl = `${dbBase}/rooms/${roomCode}/players/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(idToken)}`;
    let fbResp;
    try {
      fbResp = await fetch(fbUrl, { method: 'GET' });
    } catch (err) {
      console.error(JSON.stringify({ event: 'firebase_verify_network_error', error: String(err?.message || err) }));
      return jsonResp({ error: 'verify_failed' }, 502, origin);
    }

    if (!fbResp.ok) {
      return jsonResp({ error: 'unauthorized' }, 403, origin);
    }

    let playerRecord = null;
    try {
      playerRecord = await fbResp.json();
    } catch {
      return jsonResp({ error: 'unauthorized' }, 403, origin);
    }

    if (!playerRecord || typeof playerRecord !== 'object') {
      return jsonResp({ error: 'not_in_room' }, 403, origin);
    }

    // Mint short-lived Cloudflare Realtime TURN credentials
    const turnUrl = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`;
    let turnResp;
    try {
      turnResp = await fetch(turnUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ttl: DEFAULT_TTL })
      });
    } catch (err) {
      console.error(JSON.stringify({ event: 'turn_fetch_error', error: String(err?.message || err) }));
      return jsonResp({ error: 'relay_unavailable' }, 502, origin);
    }

    if (!turnResp.ok) {
      console.error(JSON.stringify({ event: 'turn_api_error', status: turnResp.status }));
      return jsonResp({ error: 'relay_unavailable' }, 502, origin);
    }

    let turnData;
    try {
      turnData = await turnResp.json();
    } catch {
      return jsonResp({ error: 'relay_bad_response' }, 502, origin);
    }

    const iceServers = Array.isArray(turnData?.iceServers)
      ? turnData.iceServers
      : turnData?.iceServers
        ? [turnData.iceServers]
        : [];

    if (!iceServers.length) {
      return jsonResp({ error: 'relay_empty' }, 502, origin);
    }

    console.log(JSON.stringify({ event: 'voice_relay_issued', roomCode, serverCount: iceServers.length }));
    return jsonResp({ iceServers, ttl: DEFAULT_TTL }, 200, origin);
  }
};
