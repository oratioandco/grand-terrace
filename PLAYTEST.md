# Local playtest 01

## Steam Deck

1. Get `Grand-Terrace-SteamDeck.tar.gz` and the matching `.sha256` file from the same build. Copy them together via USB or an existing trusted file transfer. Extract **on the Deck** to preserve Linux execute permissions.
2. In Desktop Mode, open the downloads folder in Dolphin. Right-click the background and open a terminal there. To check the copy run `sha256sum -c Grand-Terrace-SteamDeck.tar.gz.sha256`. Continue if it reports OK.
3. Extract the archive into a fresh folder under Home → Games. Keep the whole Grand-Terrace folder together. Right-click **Grand Terrace** inside it and choose **Add to Steam**. Alternatively use Steam → Games → Add a Non-Steam Game → Browse and show all files.
4. Choose **Gamepad with Joystick Trackpad** in Steam Input. Leave forced compatibility off for the Linux executable. Return to Gaming Mode, open Library → Non-Steam and launch Grand Terrace. Press a button to wake the gamepad. Start with **2P / Mini-Golf / Hot-Seat** if sharing a Deck.
5. For updates, quit the game, keep the old folder as a backup and extract the replacement to the same location so the Steam shortcut stays valid.

No developer mode, Steamworks account, Node install or changes to the immutable OS are needed on the Deck. The game runs offline. Keep the executable in a folder with all of its libraries, resources and licenses.

## Controls

| Action | Controller |
| --- | --- |
| Change setup | D-pad up/down to select a row, left/right to change it |
| Start or confirm | A |
| Summer course / ball | LB or RB / Y |
| Summer or winter | X on setup |
| Aim | Left stick or D-pad left/right for small adjustments |
| Shoot | Hold A for power and release |
| Cancel a charge | B before releasing A |
| Mid-roll hop | Tap A during a shot |
| Choose / trigger power | X before / during a shot |
| Overview | Y in play |
| Pause / controls / sound | Menu button, then D-pad up/down and A |
| Return | B closes the panel. On setup B focuses Quit, A confirms |

Use one controller per player for simultaneous play. For a first family test keep Hot-Seat on. See [PLAY.txt](game/desktop/PLAY.txt) for keyboard controls.

## If the shortcut fails

- Start the executable from its own folder in Desktop Mode with `"./Grand Terrace" --windowed`. Check the shortcut's Target and Start In fields and the executable permission on Grand Terrace and chrome_crashpad_handler. Use the internal drive for this test.
- If buttons move the mouse, check the per-game layout and controller order. Relaunch from Gaming Mode after changing layouts.
- If the Linux runtime is incompatible, extract the **Windows** zip separately. Add Grand Terrace.exe as a non-Steam game and enable Proton for that shortcut only. This is a fallback to test. No Proton test has been completed here.
- For a quick browser fallback open resources/app/game.html in a WebGL 2 browser. Avoid disabling sandboxing. Preserve any error message and note the SteamOS version and build checksum.

## First household session

Record the build, Deck model, SteamOS version, docked or handheld, controller count, approximate frame rate and the first action that required help.

- [ ] Start with Wi-Fi off, cancel a charged shot, hit a bank, hop once, trigger a power and switch camera views.
- [ ] Finish a hole with two players sharing the Deck. Check active player, scores and gamepad-only advance. Try a four-player simultaneous round with separate controllers if available.
- [ ] Switch to Alpine Lodge. Roll through white powder and orange tiles, then try the narrow gate. Restart from pause.
- [ ] On Morning Poolside, hit the balloon cart, then hop on the next shot. Then hit the red-tipped agave. Ask someone on the sofa what changed about the ball before explaining it.
- [ ] Watch whether a guest or swimmer ever feels unfair, or hides a ball. Note the hole and what happened.
- [ ] Suspend while aiming, resume, unplug and reconnect a controller, mute sound, return to setup and quit. Flag any accidental shots or lost inputs.
- [ ] Try a docked TV session. Watch for clipped text, frame pacing, fan noise and any moment when a ball becomes hard to track.
- [ ] Ask which destination they would play again. Record voluntary rematches separately from prompted rounds.

## Controller fallback

If Steam Input cannot expose a gamepad, try a keyboard-and-mouse layout with the right trackpad as mouse, R2 as left click, left/right mapped to A/D, the bottom face button to Space, the left face button to E, the top button to V and the right button to Escape. Use the trackpad for setup and a pull-back shot. This also helps distinguish a controller mapping problem from a game launch problem.
