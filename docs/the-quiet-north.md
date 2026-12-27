# The Quiet North

A first-person horror game hidden in [Quasar β](../src/components/ui/CosmicQuasars.astro). A bedroom opens onto a frozen valley. A second set of footprints leads to Hôtel Boréal, where three residents carry the keys to the north gate.

## Local preview

Use Node.js 26 and the pnpm version in [package.json](../package.json). Start the secure preview from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run check:build
pnpm run preview:secure
```

Open [the portfolio](http://127.0.0.1:4354/en/) and select β, or go straight to [the title screen](http://127.0.0.1:4354/en/quiet-north/). The [game page](../src/pages/%5Blang%5D/quiet-north.astro) serves the same British English game under `en`, `es`, `de`, `ru` and `ja`. Leaving or finishing returns the visitor to their original portfolio language.

The game needs a desktop browser with WebGL 2, a mouse and a keyboard. **Start walking** loads the player and requests audio and pointer lock. On touch devices the page offers a link back to the portfolio. The world, audio and films stay unloaded.

## Controls

| Input                      | Action                                           |
| -------------------------- | ------------------------------------------------ |
| Mouse, WASD                | Look and walk                                    |
| Shift, C, Ctrl             | Run, toggle crouch, hold crouch                  |
| E                          | Interact, grip the cable or pull out of the lake |
| Left click or Enter        | Read the marked book in focus                    |
| L                          | Toggle the torch once collected                  |
| Right mouse, left mouse, R | Aim, fire, reload                                |
| Space                      | Skip a scene or fire during combat               |
| Esc                        | Close a panel, pause or resume                   |
| F                          | Wake up or start the ending at the summit        |

## Protagonist voice

**Casting.** A man around 27 with a compact low baritone, a warm chest resonance and a slight grain at the ends of words. His diction is clear and youthful. Keep the vowels relaxed, with a light Greater Manchester inflection. Avoid nasal pressure, an artificially lowered pitch or a theatrical growl.

**Performance.** He is observant, solitary and worn down by loss. He speaks quietly to himself, close to the microphone. His breathing is steady until something breaks his concentration. Give him a small pause to process what he sees. Let the ends of sentences fall. A fright can interrupt his breath. Save the words for what he understands afterwards.

Use the existing protagonist voice in the private Sound library. For a new take, give the acting direction separately from the spoken text. For a quiet observation, try this direction.

> Close, dry, isolated speech. You’re alone and trying to make sense of something impossible. Keep your voice low and level. Think for a beat, then say it under your breath. Let the last few words trail down. Leave the room silent.

Use these takes in the [English script](../src/games/quiet-north/locales/en.json) as performance references.

| Cue                                                  | Delivery                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `onePath`                                            | Quiet resignation. He has already made the decision to keep walking.                 |
| `horrorGames` → `actuallyHere`                       | A trace of dry humour gives way to disbelief. Leave a beat between the thoughts.     |
| `blindedAgain`                                       | Anger through clenched teeth as he realises the gun is gone.                         |
| `survived`                                           | Breathless relief. Give the avalanche time to die away and start directly on “Fuck”. |
| `recognise` → `neutronStars` → `whyHere` → `whereTo` | Recognition turns to awe, then quiet dread. The final question hangs over the fade.  |

### Adding or replacing a line

1. Use the same cue ID in `lines` in [en.json](../src/games/quiet-north/locales/en.json), [dialogue.json](../src/games/quiet-north/data/dialogue.json) and [timing.json](../src/games/quiet-north/data/timing.json). Bracketed sound descriptions use `w.caption` separately.
2. Edit the dry mono master at 48 kHz. Match the neighbouring lines by ear and loudness, including quiet consonants and breaths. Export the affected `voice-*.m4a` as mono AAC at 96 kb/s with fast start. Keep private recordings, voice identifiers and editing sessions outside the repository.
3. In `dialogue.json`, each pair is `[start, duration]` in **milliseconds**. Leave at least 250 ms before the first take and between takes. Check every subsequent offset after a trim. In `timing.json`, use **seconds** and allow the longer of the full take or the text at 18 characters per second.
4. Use [`w.say`](../src/games/quiet-north/world.js) for a one-time observation and [`w.play`](../src/games/quiet-north/player.js) for repeatable speech. Check the queue and `continuesInto` when a line crosses a scene boundary. The [summit timeline](../src/games/quiet-north/timeline.js) drives both the film and the live ending.
5. Listen in context with subtitles on and off. Then mute voice and check that text still appears. Verify the cue through a skip, a pause and a retry.

For example, `whereTo` starts 10.95 seconds into the ending. The pair `[60463, 2020]` selects 2.02 seconds of audio from 60.463 seconds into `voice-ridge.m4a`. The subtitle stays up for 2.1 seconds.

## Sound and playback

[Dialogue](../src/games/quiet-north/dialogue.js) streams 65 spoken lines across four banks. The room bank stays available for ten physical reactions and five bedroom effects. A late breath cannot interrupt speech. The [lake cough and kilonova](../src/games/quiet-north/data/aftermath.json) have their own effects bank.

| Bank              | Spoken lines | Loading point                  |
| ----------------- | -----------: | ------------------------------ |
| `voice-room.m4a`  |            8 | Start walking                  |
| `voice-trail.m4a` |           18 | Bedroom exit                   |
| `voice-hotel.m4a` |           19 | Hotel approach                 |
| `voice-ridge.m4a` |           20 | Third key or mountain approach |

The [default mix](../src/games/quiet-north/mix.js) is 51% music, 52% ambience, 68% effects and 67% voice. Mouse sensitivity starts at 1.00. The menu restores each saved slider independently, including muted channels. The [audio graph](../src/games/quiet-north/audio.js) applies a shared 4/3 gain before compression. Speech briefly lowers the background, with a deeper dip in combat. Adjust individual surfaces and encounters in `mix.js`. Check music, effects, ambience and voice in isolation before listening to the full mix.

[Threat music](../src/games/quiet-north/threat.js) continues from each reveal into live play. [Resident voices](../src/games/quiet-north/resident-voice.js) follow their heads. Impacts stay at the point of contact. The phone foreshadows the brake under the cable car. The Passenger’s pursuit track carries through the handoff until the avalanche.

## Route and encounter checks

- **Bedroom and bridge.** The wardrobe top and the seat under the window stay clear. The couple’s photograph is decorative. Esc closes a book or the winch without pausing. Check the figure before the winch and during the crossing, continuous snow under the footprints and the hotel foundation from the bridge.
- **Lake.** Test the shore route and the [ice rescue](../src/games/quiet-north/ice-rescue.js). The first grip breaks through. The second pulls the walker onto rock. Listen for the cough before his line.
- **Hôtel Boréal.** The guest register shows Cristian Arando in three rows. Looking at the signatures triggers no dialogue or subtitles. Each [resident](../src/games/quiet-north/pursuit.js) commits to a direction before striking. **Assist** gives the player more time and increases damage. It also helps on the bridge, in the lake and during the chase.

| Resident                         | Warning and response                                                                                                                                                                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I · The Photographer, reception  | The raised reflector precedes the [flash](../src/games/quiet-north/photograph.js). A direct hit holds white for one second and fades over two. Look away, take cover or hit his wrist. Sidestep the diagonal sprint once he plants his heel. |
| II · The Lost Second, music room | Two taps and a break in the piano signal the leap. Hit the supporting glove or sidestep once the direction locks.                                                                                                                            |
| III · The Well, Room 13          | Listen for the second knock. Its timing changes as the shell breaks. Hit a stilt early or evade the slam and fire into the exposed lining.                                                                                                   |

- **[North gate](../src/games/quiet-north/north-exit.js).** The Photographer returns behind the walker and throws the pistol onto a table inside the lobby. Listen for wood and metal. The negative clears before the grille falls. With **Reduced flashes** the shutter stays audible and the walker describes the theft. Skipping also leaves him outside and unarmed.
- **[Mountain](../src/games/quiet-north/chase.js).** Test both answering and ignoring the telephone. The protagonist should recognise the brake only if he heard it on the call. Run uphill, follow the red markers left and shelter under the roof through both waves. A capture restarts the chase. Burial restarts at the warning post.
- **[Summit](../src/games/quiet-north/summit.js).** Press F and check all four lines against the kilonova. Pause and resume, then verify the return language after the fade.

## Rendering and delivery

[The player](../src/games/quiet-north/player.js) simulates at 60 Hz. Graphics quality and display rate are independent. The first run uses Low at 30 FPS. [The renderer](../src/games/quiet-north/stage.js) adjusts resolution under load. Outdoor sections, hotel geometry and audio banks are released as their retry points pass.

[Projection](../src/games/quiet-north/projection.js) uses one muted video element for 16 cuts and 11 torch-off variants. Export fast-start H.264 at 1920 × 1080 and 30 fps. The game clock drives sound and captions. A missing or stalled film falls back to live rendering. **Reduced motion** and **Reduced flashes** use the live path. Save-Data starts with films disabled.

## Local verification

Run `pnpm test`, `pnpm run lint` and `pnpm run check`, then build and run `pnpm run check:build`. The [build checks](../scripts/check-build.mjs) enforce the asset inventory and shared exports. [Cast](../tests/quiet-north-cast.test.mjs) and [delivery](../tests/quiet-north-delivery.test.mjs) tests own geometry, film and reading budgets. [Immersion](../tests/quiet-north-immersion.test.mjs) and [dialogue](../tests/quiet-north-dialogue.test.mjs) tests cover timing, missing audio and interruptions.

For a manual pass, start from a non-English homepage. Check the route above with films enabled, repeat the transitions with reduced effects and block one film to exercise recovery. Check the torch on both staircases and listen for attack warnings under the music.

## Art, audio and engine notices

The three hotel residents and the Passenger are original designs. The hotel meshes and rigs come from a private Blender project. The Passenger is built in code. Character textures include AI-assisted artwork. The cover, photograph and hand references use OpenAI image generation. Snow, slate and bark maps are procedural. The films are rendered from game scenes.

The game uses AI-assisted book art and effects, original English passages inspired by literary works, and a procedural Web Audio score. OpenAI Sound supplies the protagonist’s voice, effects, ambience, bowed bass and original music. The [Three.js MIT notice](../src/games/quiet-north/data/three-license.txt), [portfolio licence](../LICENSE) and dependency notices apply.
