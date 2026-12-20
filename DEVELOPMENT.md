# Development workstation

Use a normal user account on the development PC. Git, curl and Node.js 24 with npm are the only required build tools. Both archives are produced on Windows or Linux x64. No Steamworks key, game engine installation, signing key, Docker, WSL or local web server is required for playtest 01. Allow about 3 GB of free space for caches and artifacts.

## One-time setup

Clone into a new folder. If you already have a project with uncommitted changes, leave it in place and use a separate clone.

```sh
git clone https://github.com/oratioandco/grand-terrace.git grand-terrace-dev
cd grand-terrace-dev
node game/desktop/setup.mjs
```

Setup installs the locked project dependencies, runs the test suite, type-checks, builds the offline game once, downloads pinned Electron runtimes from the official releases, checks their SHA-256 digests and creates both archives and checksums under game/release. The script does not install system packages or contact a Deck.

On Windows, use an official Node.js 24 LTS x64 distribution and reopen the terminal if needed. If PowerShell blocks npm.ps1, use npm.cmd. The build runs curl.exe via Node and uses npm.cmd on Windows. Do not disable the system script policy.

## Everyday workflow

Open the repository root in your editor. Keep edits in game/ and use a feature branch for each change. From game/ run the following.

```sh
npm run dev -- --host 127.0.0.1
```

Open the loopback address printed by Vite. Try a physics change on the tee, write a deterministic test in test/toy.test.js, run npm test, then npm run deck. For a Windows build run npm run windows. The setup command can regenerate both in one pass. Keep the release and cache folders out of Git.

To smoke test the desktop executable, extract the archive to a new folder. Run from game/ with the appropriate path to the executable.

```sh
npm run test-desktop -- "/path/to/Grand-Terrace/Grand Terrace"
```

On Windows use npm.cmd and the full path ending in Grand Terrace.exe. The test opens and closes the application and injects controller states through the Gamepad API. It does not substitute for hardware checks. Set CAPTURE to an existing screenshot directory to save images. SOFTWARE_GL=1 is only for software rendering in an isolated test display. Use normal GPU settings to measure performance.

## Transfer

Move the Linux archive and its .sha256 file together via USB or an already configured connection. Use [the Deck instructions](PLAYTEST.md) to install and test. To avoid a broken shortcut, extract on the Deck and keep the game folder path stable between builds. Keep addresses, credentials and hardware identifiers out of the public repository.

## Single local assistant handoff

The following request can be used once in a coding assistant running locally on the development PC.

> Set up this computer for Grand Terrace development. Detect the OS and architecture. Use existing tools or install only missing Git, curl and Node.js 24 LTS with npm using official user-level packages. Preserve other projects, tool versions and local edits. Clone https://github.com/oratioandco/grand-terrace.git into a fresh user-owned folder. Read DEVELOPMENT.md and PLAYTEST.md. Run node game/desktop/setup.mjs from the repository root and verify both outputs. Extract the matching x64 desktop build locally, run the packaged smoke test described in DEVELOPMENT.md and launch the game normally for me. Leave the project ready for editing, with a shortcut to run the local dev server. Put the Steam Deck archive and its checksum together in a Grand Terrace folder in Downloads. If a trusted Deck transfer is already configured, copy those two files to a new folder in its Downloads. Otherwise leave them ready for USB. Do not change firewall, security settings, SSH configuration or Steam accounts. Report the source path, test results and transfer status.
