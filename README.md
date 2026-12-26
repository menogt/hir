# A Little Place — The Memory Garden

[![CI](https://github.com/menogt/hir/actions/workflows/ci.yml/badge.svg)](https://github.com/menogt/hir/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/play-hir--wcl5.onrender.com-c99eff)](https://hir-wcl5.onrender.com/)
![Three.js](https://img.shields.io/badge/three.js-r180-black)
![Vite](https://img.shields.io/badge/vite-7-646cff)
![Firebase](https://img.shields.io/badge/firebase-realtime%20db-ffca28)

A cozy, stylized 3D garden that runs in the browser and is made to be explored **by two people together**.
Walk a traditional Korean spring garden, follow a trail of memories, cruise a moonlit lake in a swan boat,
fly a hot air balloon, roast marshmallows on an island campfire, and play small co-op games — each player
on their own device, connected by a 5-letter room code.

**▶ Play: <https://hir-wcl5.onrender.com/>**

| Moon Island campfire | Winter Festival | Playing together |
| :---: | :---: | :---: |
| ![Campfire at night](docs/images/moon-island-campfire.webp) | ![Decorated Christmas tree](docs/images/winter-festival.webp) | ![Two players at the fire](docs/images/two-player.webp) |

## Features

- **A hand-built world** — reflecting pond with koi, arched stone bridge, a visitable hanok tea house and
  pavilion, cherry blossoms, snowfall, sky moods (daylight · golden hour · twilight) and a painterly post-process grade.
- **Memory Trail** — 13 stations and 4 discoveries to find, with a journal (codex), map and guided tour.
- **Two-player online co-op** — create a room, share the code or invite link, and see each other move, emote and chat in real time.
- **Vehicles for two** — a pedal swan boat on Moonlight Swan Lake and a flyable hot air balloon, both with shared seats.
- **Moon Island campfire** — light the fire, keep it fed with firewood, and roast marshmallows to a perfect golden; bells on the pier and island call the boat back.
- **Light RPG layer** — character skills and combos, gentle snow-sprite encounters, co-op puzzles, a quest line, daily challenges, Bloom levels and unlockable umbrellas.
- **Hangout activities** — a tea ceremony rhythm game, hide & seek, drawing your own constellations in the night sky, flower crowns, Tea & Talk conversation decks, Starfall Catch, a sky-ring parkour race, a guardian trial and wish lanterns.
- **Seasonal events** — the Winter Festival (Dec 1 – Jan 6): an ornament hunt, a tree you decorate together, a co-op star and a gift exchange with written messages.

## Controls

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `W A S D` / arrows | Move (steer vehicles) | `E` | Interact · sit · board |
| `Shift` | Sprint | `F` | Leave a vehicle · feed koi |
| `Space` | Jump, press again to glide | `Tab` | Swap seats in a vehicle |
| `Q` / `R` / `X` · click | Skill / burst / basic attack | `B` | Adventure log (party, hangout, quests) |
| `M` / `J` / `G` | Map / codex / today panel | `L` | Release a wish lantern |
| `V` / `T` | Weather & sky menu / guided tour | `H` | Call or rest the garden spirit |
| `P` | Mouse lock (mouse-look camera) | `Enter` | Chat · `1`–`6` emotes · `N` bow |
| `Z` | Voice chat (join · mute / unmute) | | |

Touch devices get an on-screen joystick and buttons.

## Playing together

1. Both players open the site and enter a display name in **B → Party**.
2. One player chooses **Create a room** and shares the 5-letter code (or the invite link).
3. The other enters the code and joins. Progress such as the campfire, festival tree and boat position is shared.

Online rooms use Firebase Realtime Database with anonymous sign-in. Without a Firebase config, rooms still work
between two tabs of the same browser, which is handy for development.

## Tech stack

- [Three.js](https://threejs.org/) r180 — rendering, custom GLSL (stylized lighting, water, flames), instancing and static batching
- [Vite](https://vite.dev/) 7 — dev server and production build
- [Firebase](https://firebase.google.com/) — Realtime Database + Anonymous Auth for two-player rooms
- Plain ES modules; no UI framework

## Getting started

Requires **Node.js 20.19+**.

```bash
cd garden-source
npm install
npm run dev            # http://127.0.0.1:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build into `garden-source/dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run check:layout` | Static audit of the world layout (zones must not overlap or sit in water) |
| `npm run publish:root` | Copy the build to the repository root (what the host serves) |
| `npm run release` | `check:layout` + `build` + `publish:root` |

## Deployment

The live site is a **static deployment of the repository root** (`index.html` + `assets/`).
To ship a change:

```bash
cd garden-source
npm run release        # audit, build and copy the bundle to the repo root
git add -A && git commit
git push               # the host redeploys main automatically
```

`publish:root` removes only the previous hashed bundles (`assets/index-*.js`, `index-*.css`, `index.esm-*.js`,
`three-vendor-*.js`); models, textures, images and audio in `assets/` are never touched.

If you host the site on a new domain, add it to **Firebase Console → Authentication → Settings → Authorized domains**.
Database rules live in [`garden-source/database.rules.json`](garden-source/database.rules.json).

## Project structure

```text
.
├── index.html, assets/          # built site served in production (generated + static art assets)
├── illustrated.html             # the original illustrated edition, kept for reference
├── docs/                        # architecture, QA notes and design references
└── garden-source/               # all editable source
    ├── main.js                  # scene, renderer, camera, input, HUD wiring, main loop
    ├── layout.js                # single source of truth for coordinates, paths, water, heights, collisions
    ├── memories.js              # Memory Trail and discovery content
    ├── src/art/                 # world building: terrain, trees, pond & lake, architecture, avatars, materials
    ├── src/game/                # gameplay: networking, abilities, combat, co-op, vehicles, campfire, festival, HUD
    ├── public/assets/           # models and textures copied into the build
    └── scripts/                 # release tooling (layout audit, publish to root)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the systems fit together.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, coding conventions and the testing checklist.
Notable changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Credits & license

All 3D models, textures and artwork are original work for this project — see [assets/PROVENANCE.md](assets/PROVENANCE.md).
This is a personal project; no open-source license is granted.
