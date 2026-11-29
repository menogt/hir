# Workspace Rules — A Little Place for Hirushi (`menogt/hir`)

Follow these rules on every edit to `garden-source/`. Always generate a short implementation plan before modifying `main.js`, `layout.js`, or `memories.js`.

## 1. Visual Art Direction (Traditional Korean Spring Garden)

Target the serene, naturalistic feel of **Hyangwonjeong Pavilion (Gyeongbokgung)** and **Changdeokgung Secret Garden**—never glossy neon, cartoonish low-poly blobs, or bright-red Chinese/Japanese clichés.

| Element | Required Palette & Material Direction |
| :--- | :--- |
| **Cherry Blossoms (*Beotkkot*)** | `#F6D6DD`, `#F1B3C8`, `#D98DA9` on crossed transparent `CanvasTexture` alpha-cards (`alphaTest: 0.45`, gentle GPU wind sway). |
| **Korean Roof Tiles (*Giwa*)** | Deep charcoal-slate `#343A40` to `#4A525A` with subtle fluted procedural bump/roughness maps and gently upturned eaves. |
| **Dancheong & Timber Trim** | Muted sage-jade green `#4F7965`, warm vermilion `#B44B3E`, warm ivory `#F2E5C9`, and dark aged timber `#4B3834`. |
| **Granite & Damjang Walls** | Weathered Korean granite `#8A8D8F` / `#6E7376` and warm clay-stone courtyard walls topped with dark *giwa* coping. |
| **Grass, Moss & Foliage** | Soft spring greens `#6E8465`, `#829675`, `#4E644C` with lotus pads, bank irises, and pink azalea accents. |
| **Lantern Glow & Sky** | Warm *hanji* lantern light `#FFD9A0`; soft golden-pink late-afternoon spring sky fading into hazy blue-lavender mountains (`#6C7D96` → `#9E93B0`). |

**Strict Aesthetic Bans:**
* No excessive neon bloom, harsh light beams, floating hearts, or full-screen text walls.
* Keep UI panels quiet, minimal, and translucent so the 3D garden remains visually dominant.

## 2. Zero-Overlap Layout Rule (`garden-source/layout.js`)

All world placement must flow through `garden-source/layout.js` as the single source of truth:

* **Pathway Corridor:** Define the outer flagstone walking loop as a `CatmullRomCurve3` with a guaranteed `2.6`-unit clear walking corridor.
* **Keep-Out Radii:** Every major zone—central pond, island pavilion (*jeongja*), bridge landings, north *damjang* gate, all 4 original discoveries, and all 10 Memory Trail landmarks—must declare an explicit `footprintRadius` (`3.0–5.0` units).
* **Placement Validator:** Every procedural tree, boulder, lantern, and bush must pass `canPlace(x, z, radius)` before instantiation; reject any coordinate overlapping the pond, path corridor, bridge, or another keep-out zone.
* **Bridge & Terrain Continuity:** Player height and camera collision must smoothly follow `getTerrainHeight(x, z)` and the bridge deck curve without clipping or trapping the player.

## 3. Architecture & Feature Preservation

* Keep `garden-source/memories.js` as the central data-driven source for all 4 original discoveries (`The Lantern Gate`, `The Firefly Pond`, `A Little Surprise`, `The Blossom Grove`) and all 10 Memory Trail landmarks.
* Never remove the tiny shy spirit character, Garden Map (`M`), Memory Journal (`J`), photo lightbox, audio mute toggle, or desktop (`WASD`/Arrows/mouse/`E`) and mobile (touch joystick/swipe) controls.
* Do not add heavy external libraries or external `.glb` dependencies unless explicitly requested; prefer procedural Three.js geometry + reusable `512×512` `CanvasTexture` PBR maps.

## 4. Performance & Draw-Call Budget

Target smooth frame rates on **Intel integrated graphics** and **mainstream Android phones**:

| Quality Preset | Max Draw Calls (`renderer.info.render.calls`) | Key Rules |
| :--- | :--- | :--- |
| **LOW** | ≤ 30 | Pixel ratio capped at `1.0`, simplified shadows, sky-gradient water shader, minimal particles, no post-processing. |
| **MEDIUM** | ≤ 45 | Pixel ratio capped at `1.5`, `PCFSoftShadowMap`, Fresnel water ripple shader, balanced petals/fireflies, no bloom. |
| **HIGH** | ≤ 65 | Pixel ratio capped at `2.0`, planar `Reflector` pond reflections, restrained `UnrealBloomPass` (high threshold, low strength). |

* Batch static repeated geometry with `mergeGeometries` per material and use `InstancedMesh` for blossoms, stones, lanterns, reeds, and grass.
* Use real `PointLight`s only on primary hero lanterns; use emissive *hanji* cores + additive glow sprites on secondary lanterns.

## 5. Mandatory Verification Before Finishing Any Task

1. Run `npm run build` inside `garden-source/` and verify zero build errors.
2. Open the local Vite server in Antigravity's browser and attach screenshot Artifacts of any changed viewpoints (plus a top-down debug screenshot whenever `layout.js` coordinates change).
3. Report `renderer.info.render.calls` and confirm desktop movement and landmark interaction (`E`) still work.
