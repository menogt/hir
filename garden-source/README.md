# garden-source

Editable source for **A Little Place — The Memory Garden**. Project overview, controls and deployment are in the
[root README](../README.md); conventions and the testing checklist are in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Quick start

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run release    # layout audit → production build → copy to the repository root
```

## Layout

| Path | Contents |
| --- | --- |
| `main.js` | Scene, renderer & post-processing, sky moods, camera, input, minimap, main loop, debug API |
| `layout.js` | Coordinates, paths, water, heights, colliders, keep-out zones, placement audit |
| `memories.js` | Memory Trail and discovery content |
| `src/art/` | Terrain, trees, pond & lake, architecture, landmarks, avatars, materials, snowfall |
| `src/game/` | Networking, abilities, combat, co-op puzzles, progression, vehicles, campfire, festival, HUD |
| `public/assets/` | Models and textures copied into the build |
| `scripts/` | `check-layout.mjs`, `publish-root.mjs` |
| `database.rules.json` | Firebase Realtime Database security rules |

See [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) for how the systems connect.

## Firebase

Online rooms use Firebase Realtime Database with Anonymous Auth. The web config lives in
`src/game/firebaseConfig.js` (Firebase web config values are public identifiers; access is controlled by
`database.rules.json`). Without a config, rooms still work between two tabs of the same browser.
