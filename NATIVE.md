# Grand Terrace on Apple devices and Steam Deck

## Recommendation

Build one Unity 6 LTS project in C# with the Universal Render Pipeline (URP) and Unity Input System. Start with **Morning Poolside on Windows and Steam Deck**, with iPad in landscape as the first Apple check. The current [local package](PLAYTEST.md) is the gameplay reference for this port. Touch and a paired gamepad on the same screen let a family compare aiming, hop timing and passing the controller without also changing the level or camera. Set a target of sustained 60 fps on the lowest supported device and measure it after a full play session.

Test Apple TV before producing a second native hole. If the team has time for only one co-op experiment, build the shared lift. It tests controller identity, shot pacing, readable ball positions and whether the camera can keep a group together. A solo run should need only one rider. In co-op, light one lamp per participating ball on the lift, wait for the last required ball to settle, then carry all riders. Plan for a disconnected controller and a ball falling off.

## Hardware checks

| Target | First hardware test | Design decision |
| --- | --- | --- |
| Windows | Run the first hole with a gamepad and mouse. | Establish a baseline for desktop rendering and recording reference shots. |
| iPadOS | Alternate touch and gamepad on one complete hole. Test slingshot cancellation, bank shots, hop and rescue. | Establish ball feel and the postcard look in landscape. |
| tvOS | From a sofa, start with one controller, then try two players together. Disconnect and reconnect a controller mid-round. Test focus navigation and TV remote behavior separately. | Tune shared framing, large text, active-player indication and TV-safe margins before finalizing multiplayer courses. |
| Steam Deck | Test a Linux x86-64 build with Vulkan on SteamOS at 1280 × 800. Play every menu and action without a mouse. Check sleep, resume, docked play and controller prompts. | Validate that the same controller flow works on a small handheld. Compare a Windows build under Proton if a Windows Steam release is planned. |
| iPhone | Test the smallest intended handset early. Finish layout tuning after the controller and camera behaviors are stable. | Share collision geometry and scoring. Use a closer portrait camera that follows the ball, holds steady while aiming and offers a one-tap overview. Try a bespoke portrait route only if players keep losing the next landing area. |

An iPhone and iPad build can share the iOS app target. Export a separate tvOS target. Use macOS with Xcode, signing and real Apple hardware for Apple testing and delivery. A Linux desktop export still requires testing on actual Deck hardware.

## What carries forward

- Import the current hole data, preserving metres, par, block order and obstacle links. Normalize the optional wing into the course on import. The existing browser demo remains the quick playtest build.
- Rebuild Three.js scenes with reusable Unity prefabs, meshes and URP shaders. Keep the warm limestone, saturated shadows, tiled water, restrained grain and sunburst inlays. Bake static lighting and reflections where possible. Let each platform scale render resolution and shadow cost independently.
- Port simulation and mode rules as separate C# modules. Start with Unity 3D physics plus custom surface drag and kinematic platforms. Run shot prediction through the same simulation in an isolated physics scene. Compare recorded bank, portal, rescue and hop cases with the browser prototype. Switching from Rapier will require tuning. Keep outcome tolerances and avoid assuming identical physics across builds.
- Bind touch, sticks and buttons to shared actions. Keep platform services, haptics, store accounts and save synchronization outside the rules. Start with local multiplayer and local saves.
- Bring over the sound event names and timings. Sound layers for sea, club ambience, impacts and music can then be mixed separately on television speakers, headphones and mobile devices.

## References

[Unity 6.3 LTS platform requirements](https://docs.unity3d.com/6000.3/Documentation/Manual/system-requirements.html) lists iOS/iPadOS, tvOS and Linux player requirements. [Valve's compatibility guidance](https://partner.steamgames.com/doc/steamdeck/compat) covers input, readability, resolution and Proton. These are engineering targets. Native builds and hardware tests are still ahead.
