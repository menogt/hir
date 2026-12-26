// Free public STUN servers: they only tell a browser its own public address. No audio passes through them.
export const ICE_SERVERS = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
// Phase 3 only: address of the service that hands out short-lived relay access. Empty = no relay.
export const RELAY_ENDPOINT = '';
