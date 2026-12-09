# Contributing

Thanks for helping grow the garden. This guide covers the workflow, the conventions the code relies on,
and how to check a change before it ships.

## Workflow

1. Work in `garden-source/` — never edit the built files at the repository root by hand.
2. Run `npm run dev` and check the change in the browser (and with a second player, if it touches anything shared).
3. Run `npm run release` to audit the layout, build, and copy the bundle to the root.
4. Commit source **and** the regenerated root bundle together, then push `main`. The host redeploys automatically.

### Branches

| Branch | Purpose | Deployed to |
| --- | --- | --- |
| `main` | Stable, what players see | Live site |
| `dev` | Work in progress, tested before release | Staging site (a second static site built from `dev`) |

Develop and commit on `dev` (or a feature branch merged into it), check the result on staging, then merge
`dev` into `main` to release. CI builds every push and pull request on both branches.

### Commit messages

Use the imperative mood and describe the player-facing result, e.g.
`Add Moon Island campfire with marshmallow roasting`. Keep the subject under ~72 characters and
explain the *why* in the body when it isn't obvious. Update [CHANGELOG.md](CHANGELOG.md) under **Unreleased**.

### Releases

Bump `version` in `garden-source/package.json`, move the **Unreleased** notes into a new version section in the
changelog, and tag the commit: `git tag -a v1.8.0 -m "v1.8.0" && git push --tags`.

## Conventions

### World layout

- [`garden-source/layout.js`](garden-source/layout.js) is the **single source of truth** for coordinates: paths,
  water signed-distance fields, terrain and deck heights, colliders, keep-out zones and hero sites.
  New landmarks get a keep-out zone there (nested clearings use `parent`) instead of hard-coded positions elsewhere.
- Props are placed through `canPlace` / `registerPlacement` / `findFree`, so nothing overlaps.
- The audit must stay clean: `npm run check:layout` in Node, and
  `window.gardenState().layoutAudit.overlapCount === 0` in the running game.

### Performance

- No allocations inside per-frame `update()` / `frame()` code — reuse vectors, colors and arrays.
- Prefer `InstancedMesh`, merged static geometry (`batchStaticGroup`) and shared materials over many meshes.
  Set `frustumCulled = false` on instanced meshes whose instances move or start empty.
- Real lights are pooled: add a *virtual light* object (`{ x, y, z, color, intensity, distance, decay }`) to the
  nearest-light pool instead of creating `PointLight`s, so shader programs don't change at runtime.
- Keep downloads small; optimize any new glTF model before adding it.
- Small dynamic effects (particles, gameplay props) go on render layer 1, like the existing game objects.

### Multiplayer

Two channels exist in [`src/game/net.js`](garden-source/src/game/net.js):

- `net.sendEvent(type, payload)` — one-off actions (rang a bell, opened a gift, emote). Handle them in the module's
  `handleNetEvent` and return `true` when consumed.
- `net.sendShared(key, value)` — the latest state of something both players see (boat position, campfire, festival
  progress). Apply it with an idempotent `applyShared`; merge rather than overwrite when both players can change it.

The player who acts is authoritative for that action and broadcasts the result.
Anything a player can trigger should look right on **both** screens.

### Gameplay design

New features should connect to the systems that already exist rather than stand alone: interaction prompts (`E`),
XP and daily challenges (`progress.track`), the Hangout tab, minimap markers, co-op bonuses and the partner's view.
Keep the public garden friendly and cozy.

### Code style

- Plain ES modules, 2-space indentation, single quotes, semicolons (see [.editorconfig](.editorconfig)).
- One system per module under `src/game/` or `src/art/`, created with a `createX({...deps})` factory that returns
  `update(dt, t)` plus whatever the orchestrator ([`game.js`](garden-source/src/game/game.js)) needs.
- User-facing text goes through `textContent`, never `innerHTML` with player input.

## Testing checklist

There is no unit-test suite; verify changes in a real browser.

- [ ] `npm run release` passes (layout audit + build).
- [ ] No errors in the browser console.
- [ ] Screenshots/visual check in daylight **and** twilight (`window.setGardenMood('twilight')`).
- [ ] Two-player check for anything shared: open the site in two separate browser profiles, create and join a room.
- [ ] Mobile width (≈390 px) still usable.

Useful debug hooks in the console: `gardenState()`, `gardenGame()`, `teleportPlayer(x, z, yaw)`,
`setCameraAngles(yaw, pitch)`, `setGardenMood(key)`, `setQualityPreset(level)`; `?festival=1` / `?festival=0`
forces the Winter Festival on or off.
