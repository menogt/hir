# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Professional repository setup: README, contributing guide, architecture docs, CI build, editor and Git attribute settings.
- `npm run release`, `check:layout` and `publish:root` scripts for a safe, repeatable deploy.
- The choir organ is shared: notes your friend plays are heard on your side too (louder near the organ), so duets work.
- **Build a snowman** (Winter Festival): roll snowballs from the drifts, stack three together, then dress him — hat, scarf and face are shared live. He waves when you walk up.
- **Flower crowns**: pick five wildflowers to weave a crown; you can only place it on your friend's head.
- **Tea ceremony**: sit at the tea-house table and press E — whisk on the beat, pour to the line and sip together; the result brews a named tea and draws a Tea & Talk card.
- **Hide & Seek**: play in the garden, the palace or everywhere. The hider can turn into a bush, rock, stone lantern, jar, snowman or present (stand still!) and feels footsteps coming closer; the seeker has a hot / cold reading, three calls that make the hider giggle from their direction, and `E` to check a suspicious object. Running score, one-tap rematch with swapped roles, no fast travel during a round.
- **Christmas in the Winter mood**: snow on the ground, roofs, trees and mountains, thick snowfall with six-armed flakes, a violet dusk sky with a faint aurora, footprints that fill in again, and carols on the music box.
- The garden and the palace are decorated in Winter: pine garlands with bows and bells, lights and icicles under the eaves, silk lanterns, snowy firs, lit Christmas trees and presents.
- **Constellations**: lie on the stargazing blanket and connect real stars in the night sky. Both players draw into the same sketch; saved constellations stay in the sky for both.
- **Shared rooms with their own save**: a permanent room that anyone with the code can join. Progress inside starts from zero, is stored in a separate save slot (your normal garden is untouched) and is kept for the next visit; the room has no owner and is never deleted.
- Sky shows rebuilt on a new particle engine: rockets with trails, willow, ring, crackle and shaped bursts, glitter rain, a full dot-matrix alphabet, meteor showers and an aurora.
- **Bow** emote (`N`, also in the emote bar): hands folded in front, a slow bow from the waist and back up. Bow to each other within a few seconds while close and petals rise between you.
- **Two new playable characters**: a noblewoman herbalist (sage jeogori, coral chima, braided updo) and a seonbi scholar (navy durumagi, horsehair gat, bamboo flute). Pick them under Party & Games; your friend sees them too.
- **Pedal together** in the Swan Boat: the passenger's `W/A/S/D` now pedals and leans too, and pedalling at the same time is faster.
- **Reset the Swan Boat**: pedalling without moving offers `R` to put the boat back at the pier, and there is a Reset button under Party & Games. Riders keep their seats.
- **Close the chat**: the `✕` next to the chat field folds it into a small round button that counts unread messages. Click it or press `Enter` to open the chat again; the choice is kept for the next visit.
- **Weather & Sky and Graphics menus**: Winter, Afternoon and Twilight, and Low, Medium and High, are listed by name and picked directly (click, or `V` and a number key) instead of being stepped through.
- **Golden Hour**, a fourth choice under Weather & Sky: a low sun with long shadows, backlit blossom, haze that turns gold toward the sun, lit clouds and water that mirrors them, in natural colours. It draws as fast as Afternoon.
- **Clear Morning**, a fifth choice: the same natural light with cool blue air, a lavender horizon and a pale sun.
- **Voice chat**: talk with your friend while you play. Both players choose to join (Z), and either can mute or leave at any time.
- **Five activities**: grow flowers and fruit in a garden plot, fish from the deck, cook in the little kitchen, play yutnori and take pictures in photo mode. All of them work alone or with your friend; find them beside the paths or under Party & Games → Hangout.
- **Four new characters**: a royal maiden, a celestial maiden, a hwarang guard and a crown prince.

### Changed
- New trees, bushes, flowers, furniture, lake pavilion, stone bridge, waterfall, tiled palace roofs and throne room, all modelled for this garden.
- Faces have fuller cheeks, a tapered jaw and larger eyes.
- The camera's wall check looks only at the walls nearby and takes a small part of the time it used to.
- The garden opens much sooner on a first visit: the first view is prepared before the rest, which follows while you walk.
- Fonts are served from the garden itself instead of an outside service, and styles and code nothing used any more are gone.
- Removed textures and models the garden had stopped using.
- The Very High graphics choice is switched off for now.
- **Garden graphics upgrade**: new sakura and Korean pines, azalea bushes, bevelled mossy granite, swaying grass and wildflowers, and path edges that fade into the lawn.
- Tea house, pavilion and palace roofs have real tile sizes and upswept corners; beams are painted in muted dancheong colours and stonework is laid at one scale.
- The pond has a pebble shore, clear shallows and a thin foam line; the Afternoon mood has a new painted sky.
- Vehicles park themselves: leaving the balloon mid-air or the boat on open water flies/sails it home first, then you step out (`F` again cancels). After fast travel the empty vehicle returns on its own.

- The balloon can be landed and left on any open ground, waits there, and either player can hop in when it is close to the ground. Press `E` at the empty pad to call it back. When the pilot steps out, the passenger takes over.

### Fixed
- **Rooms stay together on a weak connection**: after a short drop both players keep seeing and hearing each other. Before, the one who dropped stopped receiving messages, and the other saw a nameless newcomer.
- Hide & Seek: a player who changed disguise during a drop no longer stays invisible.
- No more short black squares in the picture, most often seen in Winter.
- Choosing Low graphics no longer freezes the game for several seconds: the shadow-free shaders are now built in the background.
- The Swan Boat no longer freezes for good when it turns beside a shore: the hull now slides back into open water.
- An empty boat called from far away no longer gets caught behind an island.
- A friend's movement looks even instead of pulsing with every network update.
- Opening the chat or a panel while flying no longer drags the balloon back to its pad; it hovers in place.
- A button that was just clicked no longer reacts to `Enter` or `Space` again (for example "Land" when opening the chat).
- Travelling by map button from the balloon works again.
- Memories, seats, the daily letter, visitor and spirit no longer react while riding the balloon or boat, jumping or gliding; clicking a landmark from a vehicle no longer opens it.
- The boarding prompt always matches what `E` does near a vehicle.
- Skills can't be cast from vehicles (`Q` in the balloon only rises); sprites can't hit riders.
- `F` feeds the koi only at the pond's edge.
- Journal teleports and the guided tour step you out of a vehicle first.
- Wish lanterns released from the balloon start beside the basket.
- Pressing `E` while writing a gift no longer resets the message.
- Walking side by side is now a true leader/led link, so lag can no longer pull the pair apart.
- Two players can no longer sit on the same cushion or bench.
- Swan Boat with two riders: the passenger's keys did nothing, so the boat seemed stuck; boarding at the same moment put both players in the driver seat and each screen steered its own copy of the boat. One rider now gives way to the other seat (the balloon too), and the boat's position is re-sent whenever someone boards.
- Joining a room with a display name filled in no longer fails with "Room codes have 5 letters/numbers" (saving the name was clearing the code field before it was read); typed text now survives panel refreshes.

## [1.7.0] — 2026-12-09

### Added
- **Winter Festival** (Dec 1 – Jan 6): a decorated tree in the east meadow, 12 hidden ornaments to find and hang,
  a co-op star placement with a celebration, and a gift exchange with written messages delivered to the other player.
- **Moon Island campfire**: light and refuel the fire, two log benches, marshmallow roasting with a doneness meter,
  "S'mores for Two" and "Fireside Warmth" co-op bonuses.
- **Boat bells** at the pier and the island landing; the empty swan boat sails itself back around the island.
- New daily challenges for the campfire and marshmallows; minimap markers for the fire, tree and ornaments.

### Changed
- Moon Island is larger, with a clear campfire clearing and boat landing.
- "Visit Pier" brings the boat home if it was left elsewhere.
- One frost-sprite patch and one paired lantern moved clear of the festival plaza.

## [1.6.0] — 2026-12-07

### Added
- Flyable two-seat hot air balloon with a launch pad in the southwest meadow.
- Sky celebration shows, optional mouse lock (`P`), vertical camera pitch and scroll zoom.
- Grounded contact shadows for the rigged avatars.

### Fixed
- Swan boat seating flicker and tea house cushion sitting.
- West gravel path re-routed around the tea house plinth.

## [1.5.0] — 2026-12-06

### Added
- Online two-player rooms over Firebase Realtime Database with anonymous sign-in.
- Rigged 17-bone hanbok girl and prince avatars with shader-driven facial expressions.
- Visitable tea house and pavilion interiors with seating; Moonlight Swan Lake with a pier and a two-seat swan boat.
- Custom player names, chat bubbles, emotes and the Hangout activities (Tea & Talk decks, mini-games).

## [1.4.0] — 2026-12-05

### Added
- Two-player game layer: abilities (sprint, jump, glide, updrafts), light combat and combos, collectibles,
  co-op puzzles, quests, daily challenges and Bloom levels.
- Painterly post-process grade and a more detailed player character.

### Changed
- Shader pre-warming to remove first-use freezes.

### Fixed
- UI layering glitches around panels; Today panel issues.

## [1.3.0] — 2026-12-03

### Added
- Stylized art pass for models and sky; detailed animated player avatar.
- Living daily garden: daily letters and stamps, wardrobe, koi feeding, visitors and organ songs.

## [1.2.0] — 2026-11-29

### Added
- Traditional Korean spring garden rebuild with a zero-overlap layout system, procedural PBR textures and a reflecting pond.
- Winter snowfall, snow dusting and fairy lights.
- Memory Trail stations 11–13.

## [1.1.0] — 2026-11-20

### Added
- Koi pond, sky moods, interactive landmarks, postcard mode, saved photos and pooled lighting.
- Game-style HUD, blossom shrine, playable organ keyboard, wish lanterns, guided tour and daily greetings.

## [1.0.0] — 2026-11-10

### Added
- Walkable 3D garden built with Three.js and Vite, replacing the scrolling illustrated scene
  (preserved as `illustrated.html`). Memory Trail with 10 stations.

## [0.1.0] — 2026-11-03

### Added
- Initial illustrated garden site with discoverable interactions and a blossom finale.

[Unreleased]: https://github.com/menogt/hir/compare/v1.7.0...HEAD
[1.7.0]: https://github.com/menogt/hir/releases/tag/v1.7.0
