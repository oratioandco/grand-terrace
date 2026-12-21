# Grand Terrace

A miniature holiday, full of mischief. Aim a beach ball across a pool, bank a brass ball past a swaying palm or melt a rolling snowball just enough to squeeze through a slalom gate.

[Play the resort](https://oratioandco.github.io/grand-terrace/atmosphere/) · [Alpine Lodge](https://oratioandco.github.io/grand-terrace/atmosphere/?season=winter) · [Local playtest](PLAYTEST.md) · [Steam roadmap](STEAM.md) · [Native plan](NATIVE.md)

## Playtest 01

[Set up the development PC and build both archives](DEVELOPMENT.md)

The development source lives in [game](game). The local builds use Electron to run the same Three.js and Rapier game offline. They support Windows x64 and Linux x64, with a Steam Deck playtest as the first hardware target. These are unsigned development builds. There is no Steam account requirement, Steamworks integration or Deck compatibility badge.

With Git, Node.js 24 and curl on your development machine, run the following from the repository root.

```sh
cd game
npm ci
npm test
npm run deck
```

This produces `game/release/Grand-Terrace-SteamDeck.tar.gz` and a matching SHA-256 file. Windows can produce the Linux archive directly. Use `npm run windows` for the Windows zip. Run `npm run dev` for live editing. See the [developer guide](game/README.md) and [verification notes](game/CHECKS.md).

The original HTML in the repository root and both published versions on the gh-pages branch are kept separate from desktop development. Building locally does not deploy anything.

## Studio factory
Agent guide: [AGENTS.md](AGENTS.md). [Factory rules](docs/factory/FACTORY.md), [product](docs/product/PRODUCT.md), [go to market](docs/product/GTM.md). Check: `./scripts/check.sh` after `cd game && npm ci` with Node.js 24.
