# Grand Terrace

For the desktop build see [development setup](../DEVELOPMENT.md). For the standalone browser build, run `npm run offline` after installing dependencies. Open Grand-Terrace.html in a WebGL 2 browser to play offline. The offline and desktop packages share one build. The summer round starts at the selected hole, plays three holes and wraps from 03 to 01.

## Local development

Use Node 24. The TypeScript build runs strict checks before Vite bundles the game. Install with `npm ci`, `npm run dev`. Use `npm test` for the deterministic checks and `npm run offline` to rebuild both dist and the standalone page. For the browser smoke test, run the game on port 3000 and set CHROMIUM to a Chromium executable or install Playwright Chromium with `npx playwright install chromium`. Run `npm run browser`. URL can point to another running preview. Run `npm run test-offline` after building to exercise the standalone page with networking disabled. Set SHOT to a PNG path to save the mid-hop frame.

Rapier 3D Compat initializes via top-level `await RAPIER.init()` in the engine. Its inlined WebAssembly accounts for most of the roughly 5 MB standalone page. Vite reports a large chunk warning because the physics runtime is deliberately bundled. The page also embeds all fonts, shaders, and dependency licenses. No CDN is needed.

## Winter special

Select **Winter** on the menu, press the left gamepad face button during setup or open `/grand-terrace/atmosphere/?season=winter`. Alpine Lodge is a standalone par 4 for one to four players. **Summer** returns to the three-hole tour.

In Mini-Golf, roll over white powder to grow, orange heated tiles to melt and blue ice to glide. Hop to carry the current size over a surface. A small snowball launches faster and hops higher. A large one transfers more momentum in collisions. The solo and hot-seat HUD shows the current radius as a percentage of the starting size. Aim between the two red flags on the first barrier after crossing the orange tiles. Anchor can stop a long slide on ice.

The course lives in `winter.json`. The Rapier collider and mass change as the snowball rolls. Its radius ranges from 0.19 to 0.56 metres, starting at 0.31. Snowballs get Gust, like beach balls. Terrace Bocce keeps its standard ball and jack even on the winter course.

## Ball selection

In summer Mini-Golf, tap the ball name underneath the course title or press the top gamepad face button on the setup screen. The choice applies to everyone on that hole and lasts until the page reloads. Cycle between holes before starting to customize all three.

- Morning Poolside starts with a beach ball. It floats indefinitely in the pools. Take a normal shot from the water, hop, or choose Gust for a forward boost while moving. Landing out of bounds still costs a stroke.
- High-Noon Cabana Terrace uses the original golf ball. Floatie lets it skim the water for two seconds.
- Golden Botanical Court uses a brass ball with lower rebound, a shorter hop and less wind drift. It also has Floatie.
- Terrace Bocce keeps the original fixed ball physics and jack.

Each definition in holes.json supplies ballType. The profile values are in engine/balls.ts. Simulation and previews use the same collider size, gravity scale, surface damping and wind response. A floating ball rests partly submerged. A small visual bob is independent of resting detection so a turn can finish on the water.

## Obstacles and guests

- Palms, planters, loungers, umbrella poles, pool ladders and lifebuoys are solid. Collision comes from the same decor list that is drawn (engine/props.ts); scenery built in view.ts is listed under `solids`. A ball that ends up on top of something rolls back towards the last good spot on the deck.
- A red-tipped agave punctures a beach ball: slow, low, barely hops. The balloon cart fills it with helium: a sky-high hop. Both last for that shot and the next one. Other balls just bounce off. Values are in `fills` in engine/balls.ts.
- Guests (`"type": "guest"`, with `to`, `speed` and optional `swim`) walk or swim between two points. They are solid, but turn round before they reach a resting ball, so they never move a ball that waits for its next stroke.
- Steps are plain `stone` blocks at rising heights. Climbing costs speed, a slow ball rolls back, and anything over 0.3 m is a wall.

## Playing

- Drag away from your desired shot direction, then release. Drag back to your starting point to cancel. A/D or left/right turn the aim. Hold W or Space to charge and release to shoot.
- Tap or press Space mid-roll for a hop. Landing on a parasol refreshes it. Q or 1–3 selects a power before launch. Right-click, E or Shift activates it. Each shot grants one use. Pop pushes nearby balls, Anchor stops horizontal motion, Floatie gives two seconds of water travel.
- In simultaneous rounds, A/D, Space and E control the first active ball. Arrows, Enter and slash control the second. Use multitouch or gamepads for additional players. All active players must shoot for play to advance. Players on one mouse can also launch in sequence.
- On a standard gamepad, D-pad changes setup options, shoulders change courses and the bottom face button starts. Aim with the left stick. Hold and release the bottom button to launch or tap it to hop. The left face button cycles or fires a power. Press R to restart a hole or Escape to exit to the menu.
- Golf scores include a one-stroke water penalty with an eight-stroke cap. In Bocce, player one sends the gold jack out first. Each side then shoots three balls. Each ball closer than the closest opposing ball is worth one point. Solo Bocce is for practice and awards all three points.

## Source guide

- engine/toy.ts steps Rapier at 120 Hz in metres. Dynamic spheres use continuous collision detection. Rapier integrates gravity, contacts between balls and restitution at static walls. One-way surface logic handles balcony drops, the raft, the pivoting bridge, canopy impulses and Floatie skimming. Each course owns its world and event queue and frees both on disposal. Rendering and DOM input are independent. Obstacles and contacts advance in a stable order. Preview runs the same integration in a cloned toy for up to 144 ticks. It cannot predict later power uses or opponents' inputs.
- engine/view.ts builds and batches the static geometry and draws dynamic actors and shadows. engine/audio.ts synthesizes the ambience and effects. engine/input.ts maps pointers, keys and gamepads to intents.
- modes/round.ts owns play order, capture targets, penalties, ball allocation and scoring. main.ts manages the menu, HUD, course changes and the round scorecard.
- engine/course.ts validates course geometry and cabana references. holes.json uses [x, y, z] positions with Y up. Blocks use [surface, x, topY, z, width, depth]. Walls omit the surface name. The 16 by 12 base has an optional 10-metre seaward wing. The course loader merges this into a 26 by 12 deck, replaces sand, adds one to par and relocates the cup. Decor uses [kind, x, y, z, optionalSize]. Cabana pairs reference obstacle array indices and facing is [x, z]. The eight palette entries use the order in the specification. Adding a new obstacle requires geometry and simulation logic.

## Playtest scripts

All use the built Grand-Terrace.html, and CHROMIUM for the browser path.

- `node test/playtest.mjs` plays a full two-pad simultaneous round without mouse or keyboard, unplugs a pad in mid-charge, and starts a rematch.
- `node test/bots.mjs 12 [other game folder]` lets two noisy bots play each hole and prints strokes, holed balls, shot length and penalties. HOLE=3 limits it to one hole. Run it for both versions when you change a course.
- `node test/shots.mjs <page> <folder> [hole1 …]` captures the courses at 1280 × 800.

## Platform notes

This is a local web prototype. It does not include a native Apple or Steam distribution target. Retain the course files, tests and input intents as the compatibility contract for a future tvOS renderer and Game Controller adapter. Verify couch focus, safe areas, controller reconnect and the 1280 × 800 Steam Deck display on hardware before release.

## GitHub Pages

Run `npm run pages` to build `pages/index.html`. This single file includes the fonts, WebAssembly physics engine, scripts, styles and licenses. It can be served at a repository path without any server-side routing. The build also writes an empty `pages/.nojekyll` marker. Keep the project's root index.html for Vite development.

Run `node test/pages.mjs` to serve the generated document at /grand-terrace/ using a temporary local server. It checks loading and touch startup with gamepad permissions disabled, and asserts the game makes no extra HTTP requests.

## Atmosphere preview

The resort edition is served at /grand-terrace/atmosphere/. Publish only the generated pages/index.html at atmosphere/index.html on gh-pages. The original build at the root remains available for comparison.

The renderer bakes static contact shadows and an orthographic reflection once when each course loads. A procedural noise texture drives variations in the stone, pool lighting and surface ripples. The sea shader uses the generated rocks to place foam along the waterline. The shore is decorative and has no collision bodies. Moving props cast shadows, but only the fixed architecture and landscaping appear in the reflection. The rendering budget caps the main framebuffer around 3 megapixels on high-density screens.

The camera tracks the active players by default. Tap the map, the flag distance, V or the top gamepad face button for the full course. Tap the map again to return to the ball. Landscape and portrait share a layout. See [the native plan](../NATIVE.md) for the proposed native development plan. The remaining area shows the beach, water, hotel, gardens and jetty. The controls shorten the distance required for full power when a pull would otherwise extend beyond a screen edge.
