# Setup review, 23 Dec 2026 (issue #5: "Why are we taking so long?")

Status: draft for Tobias. Measured = I ran it. Read = taken from repo files or factory memory. Untested = no hardware or account step done.

## Why it feels slow
- Measured: this repo has 4 commits in 3 days (19–21 Dec). It holds the web game and Electron packaging only. The Unity port (`native/*.cs`, Studio #70) lives on the Acer branch `studio/morning-poolside`, not here, so progress there cannot be seen from this repo or its issues.
- Read: Unity work is gated by a Mac build per iteration, and C# cannot be compiled on the Acer. One uncompiled scenario regressed the smoke test from 89/89 to 82/93 (cfe9a32). Whether it is fixed is unverified.
- Read: the web version is the visual reference, and Tobias judged Unity worse on 21–22 Dec. Two builds in parallel split the effort.
- Read: the Claude weekly quota ran out on 21 Dec, and dispatched sessions then died with no work done.

## What is good
- Web reference works: `./scripts/check.sh` (tests, typecheck, offline build) passes on the Mac in this worktree.
- Fast iteration loop for rules, level data (`game/holes.json`, `winter.json`) and controller input, with deterministic tests.
- Mac has Xcode, Unity 6000.7.1f1 and Apple Development and Distribution identities, so iOS builds are possible here.
- Media tools exist and are flat-cost: Alibaba Token Plan (`bl image|video|speech --config token-plan`), ElevenLabs for sound, Suno from January.

## Roadblocks and how to get past them
| Roadblock | Way out |
|---|---|
| Unity port invisible and compile-gated | Keep one tracked issue for it with the last report.json result; do C# in small steps on the Mac. |
| Two engines, no shared "done" | Decide by the date Tobias already set (28 Dec): one course in Unity that beats web, otherwise iOS ships from the web game. |
| Graphics and levels not moving | Data-driven: new holes go into `holes.json`; art from Alibaba image/video models. Higgsfield is not needed. |
| Audio | ElevenLabs for effects now. Suno music in January, with real listening before anything is kept. |
| No iOS target | See below. |
| Quota and re-dispatch loops | Fleet issue, not this repo. |

## iOS for the holidays (TestFlight)
Two routes. Both need an App Store Connect app record and bundle ID, which only Tobias creates.
- A, fast (hours): wrap `game/` offline build in a thin WKWebView or Capacitor shell, upload to TestFlight. Touch aiming and gamepad both work in a browser, so Tobias can play on iPhone and iPad this week. Cost: web performance, no tvOS.
- B, slow (days or more): export the Unity project to iOS. Blocked until a Unity iOS build exists and beats web.
- Untested: no iOS build, simulator run or upload has been done. No signing change, upload or account step was made by this session.

Recommendation: A for the holidays, B continues in parallel, judged on 28 Dec.

Decided by Tobias on PR #6 (23 Dec): route A, web for now because it is playable. The goal stays Unity parity with web within a day or two.

### Unity parity checklist (from the memory priorities, not yet measured)
1. Controller-only round from menu to rematch with no teleporting, score edits or forced rest.
2. Visual parity with `game/engine/pool.ts`, `view.ts`, `framing.ts`.
3. Hole overview at course start, player colours, simultaneous play.
4. Smoke report back to 89/89 after the cfe9a32 regression (unverified).
Parity is judged by side-by-side screenshots of the same hole, not by the smoke count.

## Domain critique (hypotheses, untested)
- Game design: a family rematch depends on a first shot a child understands and a visible shortcut by hole 2. Nothing measured yet, since PLAYTEST.md has no recorded session.
- Controller accessibility: touch plus gamepad on one screen is the first thing A would test. Menus must be fully controller-usable, still listed as a wishlist item.
- Synthetic walkthroughs: first-time family player and competitive player were not run. No disconnect or sofa-legibility test was done.

## Next falsifiable question
Do at least 2 of 3 household rounds on the iOS web build end with someone asking for a rematch unprompted, and does the first hole finish without help? If not, fix input and readability before adding levels.

## GTM
None before the first recorded playtest. Pricing, store listing and Steam stay owner decisions (STEAM.md).
