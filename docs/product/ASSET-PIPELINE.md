# Characters and objects: ActionMesh V2? (issue #4)

**Verdict: no.** Do not use it, or anything it outputs, for Grand Terrace, even as a prototype or placeholder: the licence allows noncommercial research only, and this is a game we plan to sell. Output that slipped into a prototype could end up in the release.

## Why
- **Licence blocks it (verified 2026-12-24).** ActionMeshV2 is under the *FAIR Noncommercial Research License v1* ([LICENSE.txt](https://huggingface.co/facebook/ActionMeshV2/blob/main/LICENSE.txt)). Section 1.b.i: you may not use the models "or any outputs or results" in connection with commercial uses. Grand Terrace plans Steam (STEAM.md), so every mesh it produced would be unusable in the release. The licence also survives into derivative works.
- **Input rights.** The idea is to find videos of people and objects. Those videos belong to someone else, and likenesses of real people are a privacy and rights problem for a family game. GTM.md already lists rights as a release gate.
- **It is not a character pipeline.** Per the model card it animates an existing mesh (or one generated from the first video frame by TripoSG) so it follows the video's motion. The result is per-frame deformation of 128 nodes, not a rigged character with idle, walk and cheer clips that a game can blend. It needs an NVIDIA GPU; the Acer session has none (`nvidia-smi` missing).
- **Wrong fit for the art.** Guests are small, stylised figures that must stay diverse and stereotype-free, seen from a sofa at tiny size. Scanned-from-video realism is not the target. Silhouette and colour legibility matter more than fidelity.
- **Not the bottleneck.** The open product question is controller play, framing and rematches, not asset supply.

## Better routes if we want generated 3D
1. Keep the code-built guests that exist in this repo: `game/engine/guests.ts` (flat-colour figures from a `looks` table, clothing kept off the four player colours). They are our own work and carry no third-party licence. A Unity port would have to rebuild them; nothing for that is in this repo yet (NATIVE.md is only a plan).
2. For hand-made or generated props: a commercially licensed image-to-3D service, with its terms read first, then a standard rig and a few shared animation clips. Needs owner approval for any spend.
3. Re-check ActionMesh only if Meta publishes a commercial licence.

## Next falsifiable question
Do first-time family players recognise each guest by silhouette and colour at sofa distance (about 3 m, 1080p TV) in under 2 seconds? If yes, the code-built guests are enough and no new pipeline is needed. Not tested yet; needs the hardware playtest in PLAYTEST.md.

## GTM
Using noncommercial-licensed output in a Steam build is a clear rights risk. Any future generated asset needs a recorded licence next to it.
