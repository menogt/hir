# Architecture

The game is a single Vite app in `garden-source/`. `main.js` owns the scene and the main loop; the world is built
by modules in `src/art/`, and gameplay lives in `src/game/`, wired together by `src/game/game.js`.

```text
main.js ──────────────► renderer, EffectComposer (bloom → output → painterly grade), sky moods, camera, input,
   │                    minimap, HUD panels, light pool, window.gardenState() debug API
   ├─ layout.js ──────► coordinates, water SDFs, heights, colliders, keep-out zones, placement audit
   ├─ src/art/* ──────► terrain, trees, pond/lake water, architecture, landmarks, avatars, materials
   └─ src/game/game.js ► gameplay orchestrator (created once the world is built)
        ├─ net.js            rooms over Firebase RTDB (BroadcastChannel fallback)
        ├─ remote.js         partner avatar, name tag, chat bubble, emotes
        ├─ abilities.js      sprint, jump, glide, updrafts
        ├─ combat.js / fx.js snow sprites, skills, combos, particle effects
        ├─ collect.js        motes, sky crystals, letters
        ├─ coop.js           twin stones, paired lanterns, chest
        ├─ progress.js       XP & levels, quest line, daily challenges (localStorage)
        ├─ hangout.js        chat, emotes, Tea & Talk decks, mini-games
        ├─ swanBoat.js       two-seat boat, lotus lanterns, autopilot recall
        ├─ hotBalloon.js     two-seat balloon
        ├─ moonIsland.js     campfire, marshmallow roasting, boat bells
        ├─ christmas.js      Winter Festival (seasonal)
        ├─ secretFireworks.js sky celebration shows
        ├─ voiceChat.js      opt-in two-player WebRTC voice chat (voiceCore.js + TURN relay)
        └─ hud.js            adventure log, skill bar, quest tracker
```

## Frame loop

`main.js` runs one `requestAnimationFrame` loop: input → player movement (blocked by `isPlayerBlocked` against
water and colliders, height from `getWalkableHeight`) → `game.update(dt, t)` → animated props → light pool
assignment → camera → composer render. Each game module exposes `update(dt, t)` and is updated by `game.js`.

## World layout

`layout.js` is pure data and math (it only imports Three.js math), so it can also run in Node
(`npm run check:layout`). It defines:

- **Hero sites & keep-out zones** — reserved circles for buildings, landmarks, the lake island, festival plaza, etc.
  Nested clearings (e.g. the campfire inside Moon Island) declare a `parent` zone.
- **Paths** — Catmull-Rom curves with a guaranteed clear corridor.
- **Water** — signed-distance functions for the pond and Moonlight Swan Lake (negative = water).
- **Heights** — terrain, bridge arch, building decks and pier.
- **Placement registry** — `canPlace` / `registerPlacement`; `validateLayout()` reports overlaps.

## Rendering notes

- Stylized lighting is injected into standard materials with `onBeforeCompile` (rim light, cool shadows).
- Static props are merged by material (`batchStaticGroup`, `globalBatchStaticScene`) to keep draw calls low.
- Only 5 real point lights exist; virtual lights are scored by distance each frame and the nearest get the slots.
- Shaders are pre-compiled after the first frame to avoid hitches when new effects appear.

## Multiplayer model

Rooms live at `rooms/{CODE}/` in the Realtime Database (`meta`, `players`, `events`, `shared`, `world`),
secured by `database.rules.json`.

| Channel | Use | Example |
| --- | --- | --- |
| Player state | throttled position/rotation/ability flags | partner avatar movement |
| `sendEvent` | one-off actions | bell rung, gift opened, roast finished |
| `sendShared` | latest shared state, last writer wins | boat transform, campfire fuel, festival progress |

The host simulates snow sprites and mirrors snapshots to the guest; every other system is authoritative on the
client of the player who acted. Shared state that both players can change (e.g. festival progress) is
union-merged on receipt and re-published when the local copy knows more.

## Persistence

Per-player progress (XP, quest, dailies, wardrobe, festival progress, gifts) is stored in `localStorage`.
`src/profile.js` (imported first by `main.js`) switches every `localStorage` access to a prefixed save slot when
the page is opened with `?room=<shared code>`; shared rooms are listed in `SHARED_ROOMS`, are joinable by anyone
with the code, have no fixed host (the lowest present id simulates the world) and are never removed.
Room data in Firebase is temporary and removed when both players leave.
