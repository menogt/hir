// ============================================================================
// SAVE PROFILES — shared rooms with their own save slot.
// Opening the game with ?room=<SHARED CODE> switches every localStorage read/write to a
// separate, prefixed slot, so progress inside that room starts from zero and is kept apart
// from (and never overwrites) the normal single-player progress. Leaving the room reloads
// without the parameter and the normal progress is back.
// This module must be the very first import of main.js: it has to patch storage before any
// other module reads its saved state.
// ============================================================================
export const SHARED_ROOMS = ['DEMEN'];

function profileFromUrl() {
  const raw = new URLSearchParams(location.search).get('room') || '';
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  return SHARED_ROOMS.includes(code) ? code : null;
}

/** the shared room whose save slot is active, or null for the normal profile */
export const activeProfile = profileFromUrl();

/**
 * The memory texts open only inside this room; everywhere else the landmarks are just decoration.
 * Checked in the page only.
 */
export const MEMORIES_READABLE = activeProfile === 'DEMEN';

if (activeProfile) {
  try {
    const proto = Storage.prototype;
    const rawGet = proto.getItem;
    const rawSet = proto.setItem;
    const rawRemove = proto.removeItem;
    const prefix = `${activeProfile.toLowerCase()}::`;
    const local = window.localStorage;

    // First visit: the slot is empty except for who you are (name, character, outfit)
    if (!rawGet.call(local, `${prefix}__created`)) {
      try {
        const main = JSON.parse(rawGet.call(local, 'hir_garden_game_v1') || '{}');
        rawSet.call(local, `${prefix}hir_garden_game_v1`, JSON.stringify({ playerName: main.playerName || '', role: main.role || null }));
      } catch {
        // no previous identity to carry over
      }
      for (const key of ['hir_garden_wardrobe_v2', 'hir_garden_wardrobe_prince_v1']) {
        const v = rawGet.call(local, key);
        if (v !== null) rawSet.call(local, prefix + key, v);
      }
      rawSet.call(local, `${prefix}__created`, new Date().toISOString());
    }

    proto.getItem = function (key) {
      return rawGet.call(this, this === local ? prefix + key : key);
    };
    proto.setItem = function (key, value) {
      return rawSet.call(this, this === local ? prefix + key : key, value);
    };
    proto.removeItem = function (key) {
      return rawRemove.call(this, this === local ? prefix + key : key);
    };
  } catch {
    // storage unavailable: the room still works, progress simply is not kept
  }
}
