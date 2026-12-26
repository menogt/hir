// Free public STUN servers: they only tell a browser its own public address. No audio passes through them.
export const ICE_SERVERS = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
// Short-lived Cloudflare TURN credential helper (no secrets live here; falls back to ICE_SERVERS on error).
export const RELAY_ENDPOINT = 'https://voice-relay.menopixels.studio';
