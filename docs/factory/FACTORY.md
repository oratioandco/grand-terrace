# Grand Terrace factory
Standard: https://github.com/oratioandco/studio-factory/blob/main/README.md.

## Repo map
- game/: editable Three.js / Rapier / TypeScript reference and Electron packages.
- DEVELOPMENT.md, PLAYTEST.md: workstation and real-device playtest.
- ios/: thin iPhone and iPad shell around the offline web build (`ios/scripts/web.sh` builds and copies it). No game logic; the Unity port replaces it at parity.
- scripts/testflight.sh: internal TestFlight upload; `TESTFLIGHT_NO_UPLOAD=1` stops after an unsigned archive.
- NATIVE.md: Unity port plan; no Unity implementation is present yet.
- STEAM.md: release roadmap. Root HTML and gh-pages are separate published references.

## Loop and checks
Issue with acceptance criteria → isolated branch/worktree → `./scripts/check.sh` → PR with Closes #n → human merge.
Node.js 24 and `cd game && npm ci` are prerequisites. The check runs deterministic tests, typecheck and the offline build. Optional browser checks: `cd game && npm run test-offline` after installing Playwright Chromium; device checks remain PLAYTEST.md. Do not equate packaging with a passing Deck playtest.
Desktop builds, docs and long checks run on the Acer. Apple/Xcode checks get on:mac and go to the MacBook Pro; this repo is not assigned to the Mac mini. Hosted CI is not configured; use the same check in the Acer session and record the commit/result in the PR.

## Release
Internal TestFlight builds are the one exception to manual publishing: the hourly studio job (studio-factory `portfolio/testflight.mjs`) uploads them after merges to main. External testers and the App Store need Tobias's yes.

No other automatic publishing. Preserve the root and gh-pages references. Human approval before Pages deploy, Steamworks, signing, paid services or store submissions. Check controller-only menus, suspend/resume and sustained frame rate on actual hardware before claiming compatibility.
