# Grand Terrace on Steam

## The promise

A family can start a round with one controller. The first shot makes sense to a child. By the second hole a returning player sees a risky shortcut. Every destination introduces a toy whose behavior is obvious in a short clip with the sound off. A still frame should make a good travel postcard.

Keep the sunlit miniature architecture, strong silhouettes and readable contact shadows. Let the surroundings fill the screen. When players spread out, widen the camera to keep everyone visible. Keep a one-button overview for planning. Give each destination a distinct musical theme, ambient bed and impact sounds.

## Decisions for the first release

- Target Windows and Steam Deck together. Test Windows through Proton against a Linux build and maintain the better supported option for Deck. Keep iPad and Apple TV in the native design and test them early. A local Steam shortcut is enough for the first family test.
- Start with solo progression, local party golf and a cooperative experiment. Hot-seat works with one controller. Simultaneous play needs separate inputs. Keep Terrace Bocce experimental. Test Remote Play Together before promoting it. Defer native online lobbies and cross-play until the local game works reliably.
- Use the web prototype for rapid changes. The first desktop build packages it with Electron. The proposed commercial stack is Unity 6 LTS, C#, URP and the Input System. [Native plan](NATIVE.md) covers the migration and hardware checks.
- Explore a premium purchase around USD 14.99. Test perceived value against the demo before setting price or content volume. Consider a soundtrack and destination packs once the base game stands on its own. Avoid consumables, advertising and paid gameplay advantages.

## Destinations and mechanics

| Destination | Toy | Question to test |
| --- | --- | --- |
| Riviera Beach Club | Beach ball | Can beginners discover that they can launch from water? |
| Grand Hotel | Classic golf ball | Can everyone organize a ride on a shared lift? |
| Botanical Gardens | Brass ball | Can momentum tip a seesaw for a partner? |
| Alpine Lodge | Snowball | Will a player deliberately shrink to take a shortcut? |
| Santorini | Ceramic ball | Can a fragile object make gentle landings rewarding? |
| Tokyo Rooftops | Pinball | Are magnets and bright bumpers readable in motion? |
| Scottish Highlands | Stone ball | Can wind and slopes reward a planned bank? |
| Tropical Lagoon | Coconut | Can an irregular roll stay predictable enough to aim? |

The current game contains Morning Poolside, High-Noon Cabana Terrace, Golden Botanical Court and the Alpine Lodge special. The table is a mix of playable mechanics and proposals. Six destinations with 36–54 holes is a scope to cost after measuring production time on the first three native holes.

## Milestones and decision points

1. **First Deck session.** Use the [local test card](PLAYTEST.md). Watch an adult and child discover aiming, cancellation, hopping and a second round. Record where they needed help. Resolve launch, readability and reconnect failures first.
2. **Native vertical slice.** Finish three holes in one destination, one memorable lift puzzle, original sound and a complete controller flow. Match the reference shots. Target sustained 60 fps at 1280 × 800 on actual hardware. Measure cold loading, frame times, power draw, resume and docked controllers. Time the cost of authoring a fourth hole.
3. **Steamworks setup.** Confirm the publisher identity, banking, tax details, rights to assets and licenses, content survey and any applicable AI disclosures. Budget the Steam Direct fee per product. Check current onboarding and review times in the partner dashboard before setting dates. Do not book a launch based only on minimum waiting periods.
4. **Coming Soon and controlled playtest.** Prepare capsule artwork, gameplay screenshots and a short trailer opening on the most legible physics surprise. Publish a reviewed Coming Soon page and use Steam Playtest for invited cohorts. Test installation through SteamPipe, controller order, overlay, offline startup, local saves and Remote Play Together over varied connections. Track completion, voluntary rematches and wishlist interest separately.
5. **Public demo.** Offer a polished short tour including one surprise and one cooperative moment. Reserve the game's single Next Fest opportunity for a strong demo with launch still ahead. Check edition-specific eligibility, registration and build-review deadlines.
6. **Launch.** Submit the store page and release build with review buffer. Validate save upgrades, controller prompts, accessibility, localization, hardware compatibility, support and rollback through private branches. Only advertise tested features. Pursue Deck Verified through Valve's process. Keep launch dates and pricing provisional until these checks pass.

## Valve references

[Steam Direct](https://partner.steamgames.com/steamdirect) · [App fee](https://partner.steamgames.com/doc/gettingstarted/appfee) · [Releasing](https://partner.steamgames.com/doc/store/releasing) · [Content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey) · [Steam Playtest](https://partner.steamgames.com/doc/features/playtest) · [Next Fest](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest) · [Remote Play](https://partner.steamgames.com/doc/features/remoteplay) · [Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat)
