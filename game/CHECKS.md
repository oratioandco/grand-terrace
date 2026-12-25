# Prototype verification

## Visuals

Rendered Morning Poolside, High-Noon Cabana Terrace and Golden Botanical Court in offline Chromium. Checked fixed orthographic framing, edge-to-edge beach and water coverage, soft directional lighting and baked contact shadows, directional shadow color, scalloped parasols, cabana stripes, palms, ball stripes and the 4.1% paper overlay. The mid-hop capture shows a smaller, feathered contact shadow centered below the ball. The four source images were unavailable, so these checks use the written art direction.

## Automated checks

| Area | Verification |
| --- | --- |
| Build | Strict TypeScript and Vite production build. Standalone page initialized the Rapier WASM module and rendered with network disabled. |
| Aiming | The simulated trajectory matches sampled positions after a bank. Chromium tested pointer cancellation, release, keyboard charging and restart. |
| Hop | Verified single use, vertical clearance, ground height sampling, canopy refresh and a two-parasol tee-to-cup route. |
| Powers | Checked Pop impulse on a jack, immediate Anchor stop, and Floatie protection followed by water reset. The visual effects use an expanding ring, a gold stop cue and a coral flotation ring. |
| Courses | Checked raft travel, portal speed and direction, canopy impulse, switch timing, bridge orientation, wind acceleration and cup speed threshold. |
| Pacing | At 120 Hz a splash resets after 54 ticks. A stopped shot advances turns after 30 rest ticks. |
| Rules | Simulated all three holes with four players for each mode and turn style. Separate cases exercise one-, two- and three-player play. Checked ball momentum transfer, stroke caps and Bocce scoring. |
| Audio | Tested mute and unmute on the running page. Rendered 18 individual sound events through Chromium OfflineAudioContext and checked peak signal levels. |

Run `npm test` for the simulation and camera cases. See README for the online and offline Chromium checks. Browser tests used headless Chromium and software WebGL. Physical gamepads, simultaneous human play, native Apple platforms and Steam Deck hardware remain untested.


## Expanded courses

All three 26 by 12 courses were checked in Chromium. A 390 × 844 phone viewport was used for the map toggle, drag, launch, hop and camera tracking. The 1280 × 800 view was checked in follow and overview modes. Mathematical camera checks cover 390 × 844, 844 × 390, 1280 × 800 and 1024 × 768 with widely separated balls.

Three scripted routes in test/toy.test.js beat par on the expanded courses. Morning Poolside reaches the far lane using Anchor. High-Noon Cabana Terrace chains two parasols, then hops to the last canopy. Golden Botanical Court uses the switch, bridge and tile causeway. Four-player rule tests run on the expanded holes. Individual physics fixtures retain the original layout for regression checks.

## Themed Mini-Golf balls

The first, second and third scripted routes now use the default beach, golf and brass balls respectively. The simulation tests include a beach-ball pool stop followed by a Gust shot back to shore, the classic 54-tick water rescue, relative wind response, four beach balls on every tee, and the original Bocce jack. The browser check cycles the course-specific selector, verifies the beach ball's third power, and captures the ball floating with a single stroke on the scoreboard.

## Alpine Lodge winter special

Verified the winter menu, opening aim and course overview in Chromium at desktop and portrait phone sizes. The offline test switches seasons, launches a snowball, checks that the radius indicator reaches 181% and then 61%, restarts the hole and returns to summer. The audio checks include snow impact, packing and melting.

Simulation tests verify floor contact, size limits, preview isolation, no size change at rest or during a hop, size-dependent hop strength and momentum transfer, gate clearance, a two-shot finish, independent sizes for four players in either turn style and an unchanged Bocce jack.

## Desktop playtest 01

A clean Linux x64 build ran all 38 tests, produced both desktop packages and reproduced the Linux tarball byte for byte. Checked both archive digests, the Windows zip integrity and its embedded HTML against the standalone game. Extracted the Linux archive and launched its bundled executable in a 1280 × 800 virtual display using software WebGL. The window reported 1279 × 799 CSS pixels. Captured the setup, tee, pause and winter screens. Simulated Gamepad API input exercised player selection, cancel, power selection, overview, charge, release, hop, pause, restart, return to menu, winter selection and controller exit.

The Windows package has not been run on Windows. The clean setup was rehearsed on Linux. Physical devices, physical controllers, Steam Input, Proton, suspend/resume, hardware performance and the Deck compatibility review remain open. See [the hardware test card](../PLAYTEST.md).

## Creative obstacles (issue 3)

Measured, on the Acer in software WebGL. No physical controller, Deck or TV was used and nobody but bots has played it.

| Check | Before | After |
| --- | --- | --- |
| Raft top speed | 1.98 m/s, no wake | 0.69 m/s, wake and slow bob |
| Hole 1, bots (par 4) | 1.17 strokes, 12/12 holed | 2.25 strokes, 24/24 holed |
| Hole 2, bots (par 4) | 3.67 strokes, 12/12 holed | 4.04 strokes, 24/24 holed |
| Hole 3, bots (par 5) | 4.39 strokes, 28/28 holed | 4.61 strokes, 27/28 holed |

The simulation tests drop a ball on a grid of about 350 points on every course and require that it settles within 20 seconds and can leave again. Parapets on the stepped bridge were tried and removed: with them bots holed only 23 of 28.

The aim preview costs about 1 ms more per calculation on the Acer (2.1–3.2 ms before, 3.7–3.8 ms after, four balls). Check the frame rate on the Deck.

## Punctured beach ball (issue 11)

Measured in the simulation on the Acer. Nobody but bots and scripts has played it, and no physical controller, Deck or TV was used.

| Check | Before | After |
| --- | --- | --- |
| Width at the puncture | 0.76 m to 0.68 m in one tick | 0.76 m to 0.86 m over 0.6 s |
| Height at the puncture | 0.76 m to 0.36 m in one tick | 0.76 m to 0.46 m over 0.6 s |
| Ball centre at the puncture | drops 9 cm in one tick | does not move |
| Back to full | one tick | 0.4 s |
| Drop on tile or sand | leaves the ground as fast as a full ball | leaves the ground an eighth as fast |

Five tests cover it: no step in width, height or position between two ticks and never in the ground; still there and refilled gradually after its last shot; the skin turns the way the ball travels; lower bounce and shorter roll than a full ball on the same shot; the aim line matches the shot and the ball drops into the cup. `test/puncture.mjs` takes the pictures in docs/playtest/issue-11.

## Partly deflated beach ball (issue 15)

Simulation and one browser capture on the Acer in software WebGL. Nobody but bots and scripts has played it; no physical controller, Deck or TV was used. Picture: [full and partly deflated](../docs/playtest/issue-15/full-and-partly-deflated.png).

- A puncture lets out 70% of the air (`softest` 0.3), not all of it. It hisses out over 0.6 s and is pumped back in 0.4 s after the next shot.
- Skin: a flat patch where it lies, a sagging top, and creases inward along the eight seams. The creases turn with the skin, the patch stays down. Nothing reaches beyond a full ball.
- Physics follow the air, so they change gradually as it leaks: ground drag 1.0 to 1.7 times, landing bounce 1.0 to 0.33 times of a full ball (before: a switch at the moment of the puncture).
- Five more tests: settles at 0.3 and refills; full ball drawn unchanged; patch, sag, creases and turning; no jump of more than 3% of the radius per tick while leaking; drag and rebound fall steadily with the air.
- Not covered: how it feels. The rolling-resistance and bounce factors are my estimates, not measured on a real ball.
