# The Quiet North

The small Quasar β above the chat button opens a first-person horror game in the same tab. A pair of footsteps leads from a bedroom across a frozen lake to Hôtel Boréal. Each of the three residents holds a key to the north gate. A telephone rings on the climb above the hotel. The sound returns beneath a descending cable car. From there, outrun the Passenger, reach the avalanche gallery and climb to the summit.

## Local preview

Use Node.js 26 and the pnpm version in [package.json](../package.json). From the portfolio root, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run check:build
pnpm run preview:secure
```

Open [the homepage](http://127.0.0.1:4354/en/) and click β or visit [the title screen](http://127.0.0.1:4354/en/quiet-north/). The loopback preview serves the site's security headers, handles video byte ranges, disables caching and stubs analytics. A browser with WebGL 2, a keyboard and a mouse is sufficient. Blender and the private studio files are only needed for art production.

- [CosmicQuasars.astro](../src/components/ui/CosmicQuasars.astro) uses a normal page navigation with prefetch disabled. The star is visible with a fine pointer, hover and a viewport at least 64rem wide. A direct visit with a coarse pointer offers a link back to the portfolio.
- [The game page](../src/pages/%5Blang%5D/quiet-north.astro) generates five URLs under `en`, `es`, `de`, `ru` and `ja`. Every one embeds the same [British English dictionary](../src/games/quiet-north/locales/en.json) and preserves the visitor's original homepage for the return trip. The routes use `noindex, nofollow` and stay out of the sitemap.
- **Start walking** requests audio and pointer lock in the same gesture. If pointer lock is unavailable, holding the cursor near either edge keeps turning. Losing focus pauses play. **Leave** returns directly to the portfolio. Starting again opens a fresh game.

## Controls

| Input                                 | Action                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------ |
| Mouse and WASD                        | Look and walk                                                            |
| Shift, C, Ctrl                        | Run, toggle crouch, hold crouch                                          |
| E                                     | Interact, grip the bridge cable or pull out of the lake                  |
| Left click or Enter on a marked spine | Open the book in focus                                                   |
| L                                     | Toggle the torch after picking it up                                     |
| Right mouse, left mouse, R            | Aim, fire, reload                                                        |
| Space                                 | Skip a scene or fire during combat                                       |
| Esc                                   | Pause, resume or close a panel                                           |
| F                                     | Wake up. At the summit this plays the ending and returns to the homepage |

The shelf has 18 book spines and [four readable selections](../src/games/quiet-north/data/books.json). The torch sits low on the left with the grip out of frame. The hands still appear during the curtain, door, cable, ice and pistol actions.

## Hôtel Boréal

The three encounters share a rule. When the sound cue lands, the creature commits to the direction it is facing. A player can draw out the attack, move clear, then return fire during recovery. A raised pistol held on target can provoke a dodge even with an empty magazine. A shot cannot trigger a reflex dodge on the same frame.

| Key and room    | Resident             | What to watch for                                                                                                                                                      | Counterplay                                                                                                        |
| --------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| I · Reception   | **The Photographer** | A brass reflector lights the faces on his veil. He slips sideways under steady aim, steps back if rushed and closes in before attacking after two successful retreats. | Shoot the raised wrist during the wind-up or step across the carpet when the shutter clicks.                       |
| II · Music room | **The Lost Second**  | Two piano notes become two taps of the gloves. High aim makes the pianist duck. Low aim prompts a pivot. Repeated escapes on one side change the next approach.        | Watch for the feint. Strike a supporting glove before the leap or move as the piano cuts out.                      |
| III · Room 13   | **The Well**         | The shell turns edge-on, then steps into a retreat lane if the opposite side is open. The hand knocks twice. When wounded, it delays alternate second knocks.          | Hit a stilt early to interrupt. Otherwise wait for the second knock, evade the slam and shoot through the opening. |

| Resident         | Health | Aim held before dodge | Dodge cooldown | Direction fixed before launch | Recovery |
| ---------------- | -----: | --------------------: | -------------: | ----------------------------: | -------: |
| The Photographer |    230 |                0.40 s |         3.90 s |                        0.40 s |   0.95 s |
| The Lost Second  |    441 |                0.29 s |         3.32 s |                        0.48 s |   0.74 s |
| The Well         |    754 |                0.27 s |         4.28 s |                        0.60 s |   1.63 s |

These timings describe the opening exchange on standard difficulty. The pistol holds seven rounds. A reload takes 1.49 seconds. Perfect hits to the weakest point take five shots at reception, nine in the music room and at least twelve in Room 13. The surface, armour and attack phase determine the damage.

- The Photographer can buckle around half health. Move when the shutter snaps again. His next rush is faster.
- The Lost Second closes the distance during a reload. Once the leap begins, a glove hit can no longer interrupt it.
- When the shell of The Well splits, the timing of the second knock changes. A quick strike leaves 1.16 seconds to recover. The open lining takes more damage.

Each direct hit leaves a wound tied to the struck triangle. Each rig carries at most eight marks. The hotel retains twelve short-range spatters and pools in total. The landing sound and the larger pool follow the collapse of each body.

Reload behind cover. A sustained torch beam can stagger a creature before launch. **Assist** gives more time to hold a sight line before enemies evade, lengthens the wind-up and increases damage. It also helps at the bridge, in the water, during the chase and under the avalanche gallery.

### Implementation

- [pursuit.js](../src/games/quiet-north/pursuit.js) owns perception, evasion, commitment and recovery. It checks walls, the other residents and the player's clearance before displacing a body. [hotel.js](../src/games/quiet-north/hotel.js) manages routing, ammunition, stagger, the switchboard, doors, keys and retries.
- [hotel-rigs.js](../src/games/quiet-north/hotel-rigs.js) solves limb placement from the simulation clock. [inhabitants.js](../src/games/quiet-north/inhabitants.js) deforms each welded mesh once before splitting texture seams. Surface normals, the shadow pass, bullet intersections and hit marks use the same pose. Direct shots test the nearest visible triangle up to the first obstruction. Assist and headless simulation have an additional analytic hit test.
- [keepers.js](../src/games/quiet-north/keepers.js) checks the resident's **current** room at the doorway. Unchanged sleeping bodies skip skinning and buffer uploads. Hidden and dissolved bodies release their live ray targets.
- [cuts.js](../src/games/quiet-north/cuts.js) controls the filmed introductions and their live alternatives. [score.js](../src/games/quiet-north/score.js) supplies the shutter, piano, palms, metal and knock cues. The pianist and the hand share a 0.82-second interval. The line in Room 13 recalls the ice only if the player tapped it twice. Reduced motion has alternate lines for close-ups the player did not see.

## Above the hotel

1. Answer the telephone with **E** or walk past it. The line carries two breaths and a metal brake. The player only recognises that sound beneath the cable car if the relevant part of the call played.
2. The seats look empty. Six folded legs grip the underside of the car. The Passenger turns, lets go and lands among the trees. The car continues down the cable. Hold **Shift + W** as the camera turns uphill. Pressing **Space** skips to the same playable starting position.
3. Follow the red markers on the left. Run under the roof or wait there through two waves. Staying in the open risks burial. A capture returns to the start of the chase. Burial returns to the warning post. Held movement keys carry through either retry. With **Assist**, holding **W** along the trail guides a walker under the roof. The player can still steer with **A** and **D**.
4. At the far end a final slab catches the leap from the side. The scene returns control on the trail with the previous torch setting. Continue to the summit and press **F** to start the final collapse.

[Chase](../src/games/quiet-north/chase.js) shares its position marks across the films, live shots, checkpoints and pursuit. [The Passenger](../src/games/quiet-north/passenger.js) uses a procedural mesh with 28 joint transforms and a separate contact shadow. Six legs follow the terrain. The game creates the rig on the approach to the cable and releases it once the snow takes it. It needs no additional model or texture download.

## Light and sound

The torch, ceiling panel, laptop and hotel follow an irregular power cycle. Torch contact sounds follow the same voltage as the beam. **Reduced flashes** softens the interruptions. In the bedroom doorway, the hand lands at 1.243 seconds. A short impact interrupts the ambience before the protagonist reacts.

The door impact and the line “What the fuck was that?” are separate cues. At the far end of the gallery, the impact and the passing snow die down before “Fuck… I thought it had me.”

The [initial mix](../src/games/quiet-north/mix.js) uses 60% music, 52% ambience and 68% effects. Each resident has a musical cue, and the climb adds a pulse tied to the pursuer’s distance. A final compressor softens overlapping peaks. The browser generates the score on the simulation clock through pauses, skips, live rendering and silent video playback. Dialogue appears in English subtitles.

## Geometry and media budgets

| Resident         | Welded vertices | Vertices with UV seams |  Bones |  Triangles |
| ---------------- | --------------: | ---------------------: | -----: | ---------: |
| The Photographer |           4,355 |                  5,724 |     17 |      7,989 |
| The Lost Second  |           4,378 |                  5,738 |     17 |      8,062 |
| The Well         |           5,992 |                  7,751 |     34 |     10,769 |
| **Total**        |      **14,725** |             **19,213** | **68** | **26,820** |

The three bodies use one geometry stream (`cast.bin`, 300,074 bytes) and one 1,536 × 1,344 colour atlas (`boreal.webp`, 422,772 bytes). Together they use **722,846 bytes** of the 876,903-byte budget and 26,820 of 27,692 triangles. In the Blender playback study, all 162 poses per resident agreed with the compressed web meshes to within 0.08 mm at the vertices. These are compressed file sizes. GPU textures, vertex buffers and framebuffers require additional memory.

| Stage         | Files and request behaviour                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Portfolio     | Inline star. Hover and keyboard focus request zero game assets.                                                                                                                            |
| Title         | Cover, game stylesheet and menu script total 123,257 bytes in the audited build, excluding HTML and shared resources. The 111,502-byte cover is a capture of the world.                    |
| Start walking | The [menu](../src/games/quiet-north/menu.js) imports the player and Three.js. Five geometry and occlusion streams, maps and sound effects total 4,792,266 bytes before scripts and movies. |
| Reading       | The book atlas adds 705,884 bytes on demand.                                                                                                                                               |
| Films         | One muted video element selects the current cut or prepares the next likely cut. A full-screen film suppresses the duplicate scene draw. The decoder releases its source at handoff.       |

The 16 cuts have 11 torch-off alternatives. All 27 fast-start H.264 High Level 4.1 files are 1920 × 1080 at 30 fps. The library occupies 72,472,974 bytes. FFmpeg decoded all 5,336 frames during the private media check. The 16 default cuts total 48,738,278 bytes. Lighting, settings, byte ranges and caching affect actual network traffic. The 16 runtime assets plus all 27 movies occupy **78,082,626 bytes** on disk across all languages combined.

[Projection](../src/games/quiet-north/projection.js) switches to the live camera when a codec is missing, a film fails, its duration differs or playback stalls. A temporary stall allows subsequent films to play. **Reduced motion** and **Reduced flashes** force live rendering. Save-Data starts with films off. Sound effects and the [54 subtitle cues](../src/games/quiet-north/data/timing.json) run on the game timeline. Dialogue is currently text only.

## Rendering

[The player](../src/games/quiet-north/player.js) simulates the world at 60 Hz. Display pacing offers 30 FPS, 60 FPS and Max independently of the graphics setting. Frame deadlines carry the fractional remainder between monitor refreshes. This keeps the cap on 75 Hz displays and lets the first live frame draw immediately after a movie. Low at 30 FPS is the first-run default. The browser remembers the choices in `qn:quality` and `qn:fpsCap`. [The renderer](../src/games/quiet-north/stage.js) adjusts resolution under sustained load.

| Preset   | Maximum width | Pixel budget | Snow | Effects                                                |
| -------- | ------------: | -----------: | ---: | ------------------------------------------------------ |
| Low      |         1,280 |      921,600 |  55% | Shorter forest range, direct lighting                  |
| Balanced |         1,600 |    1,440,000 |  80% | Torch shadows, occlusion, bloom, beam scatter          |
| High     |         2,048 |    2,621,440 | 100% | Higher shadow and occlusion sampling, lake reflections |

Three.js renders the game in WebGL 2. The optional [WebGPU lens](../src/games/quiet-north/lens.js) requires `?gpu=on`. On hardware WebGL, the renderer uploads the shared material maps, the room light map and the colour lookup texture before it compiles the shaders. This reduces the work immediately after the waking scene. Hidden wings and outdoor sectors are culled. On Intel HD and UHD graphics and software rendering, the Low preset at 30 FPS lowers resolution as frame time rises. It waits at least nine seconds after a resize and requires 3.65 seconds of stable live frames to raise it. Pausing or playing a film does not count towards that window. The cable car defers building until leaving the hotel (`y > 212.5`) and releases after the final slab (`y > 386` once swept). The shattered quartz gallery cliffs share welded indexed vertices, the free-chase Passenger is frustum-culled behind the player and the summit spruces use the lighter LOD mesh on Low or before the final crest (`y < 372`). The bedroom, forest, fallen tree, bridge and lake, hotel, distant relief and cable car are released in stages after their retry points. Leaving disposes the renderer, GPU resources, overlays and audio graph.

### Modular layout

Shared runtime utilities live in [math.js](../src/games/quiet-north/math.js) (`clamp`, `mix`, `smooth`, `smoothRange`, `ramp`, `pulse`, `wrapAngle`, `lcg32`) and [dispose.js](../src/games/quiet-north/dispose.js) (`disposeTree`, `uploadAndReleaseCanvas`, `releaseCanvases`). Large subsystems are split by responsibility while keeping the original entry exports and bundle size unchanged (`player.*.js`: `556.1 KB` vs `556.2 KB` baseline):

- **Audio & cutscenes:** `score.js` delegates procedural effects to `score-fx-encounters.js` and `score-fx-world.js`; `cuts.js` dispatches timelines in `cuts-act1.js` and `cuts-act2.js`.
- **World & hotel:** `world.js` re-exports pure terrain curves from `geography.js` and delegates `Walker` to `walker.js`; `hotel.js` separates static layout, collision and navigation into `hotel-map.js`.
- **Rendering & scenes:** `stage-shaders.js`, `stage-post.js`, `body-shader.js`, `body-mesh.js`, `bridge-ui.js`, `bridge-shader.js`, `bridge-mesh.js`, `hall-shader.js`, `hall-lights.js`, `funicular-avalanche.js`, `wings-atlas.js` and `summit-shaders.js` isolate GLSL shaders, UI dialogs, atlases and heavy scene builders.

## Local verification

The production preview ran on loopback with scripted mouse and keyboard input in WebGL 2. All full walks started on the homepage. Hotel-only tests used a private checkpoint just outside the building. The private observer records submitted frames. The observer and checkpoint remain outside the web build.

| Browser and GPU           | Route and settings                                 | Render width in hotel | Hotel mean FPS | Hotel p95 interval | Film result                 |
| ------------------------- | -------------------------------------------------- | --------------------: | -------------: | -----------------: | --------------------------- |
| Chrome · RTX 3050 Laptop  | Shore route, Low at 30 FPS                         |              1,280 px |          29.94 |            40.1 ms | 16 played                   |
| Chrome · RTX 3050 Laptop  | Ice break and escape, Low at 30 FPS with Save-Data |              1,280 px |          29.96 |            40.1 ms | 16 live, zero film requests |
| Edge · Intel UHD Graphics | Shore route, Low at 30 FPS                         |          992–1,280 px |          29.22 |            40.2 ms | 16 played                   |
| Edge · Intel UHD Graphics | Hotel, Low at 30 FPS                               |          992–1,280 px |          29.29 |            40.1 ms | 8 played                    |
| Chrome · RTX 3050 Laptop  | Hotel, High at 60 FPS                              |              1,920 px |          59.75 |            26.7 ms | 8 played                    |
| Chrome · RTX 3050 Laptop  | Hotel with one invalid film, High at 60 FPS        |              1,920 px |          59.80 |            26.7 ms | 7 played, 1 live            |

The table measures intervals between submitted gameplay frames in the hotel. It excludes cutscenes, reading and pause. Mean FPS is the sample count divided by elapsed sampled time. At 75 Hz, a 30 FPS cap normally alternates between two and three refresh intervals. Both GPUs belong to the same laptop. The results describe that machine.

- **Shore route.** The walk took 6 min 9 s and averaged 29.96 FPS during play. Chrome reported 9 dropped video frames out of 3,236 observed. The 16 selected files totalled 47,066,112 source bytes. Both Edge tests and this Chrome pass ran without screenshot capture.
- **Integrated graphics.** Repeating the same hotel route after tuning the Low preset raised the mean from 27.56 to 29.29 FPS. Before the change, 239 of 2,282 frames took over 45 ms. Afterwards 71 of 2,417 did. Width changes went from 19 to 13. The minimum render width dropped from 1,088 to 992 pixels at peak load.
- **Full integrated run.** Using the same Low preset, Edge completed the walk in 6 min 8 s with a gameplay mean of 29.60 FPS. Its median frame interval was 39.9 ms. The 95th percentile was 40.1 ms. Edge reported 7 dropped video frames out of 3,236 observed.
- **Underwater route.** The walk took 6 min 12 s and averaged 29.97 FPS during play. The escape included both ledge grabs. All three full routes played the collapse to its last black frame and returned to the homepage.
- **Combat.** Across 9 scripted runs, the pistol fired 5–6 rounds at reception, 10–11 in the music room and 13–14 in Room 13. These counts include misses. Both later encounters required reloading a seven-round magazine. All three keys opened the north gate in every run.
- **Film failure.** The test browser substituted invalid bytes for the music-room film. The live camera continued the scene and the following films played. The source files remained intact.
- **Pursuit.** A separate run skipped the phone, approached with the torch off and paused during the descent. Holding Shift and W through capture and burial resumed the sprint at each checkpoint. An assisted walk with reduced motion and flashes reached cover with W alone. Both runs restored the torch state after the last slab and returned to the Spanish homepage on exit.

### Optimisation pass (post-`55f3c3f`)

Measured on the loopback production preview (`1920 × 1080`, `deviceScaleFactor: 1`, WebGL 2, zero console or page errors). The hotel uses two fewer textures (`19 → 17` on Low, `23 → 21` on Balanced) now that the cable car builds after the north gate.

| Scene and profile                    | Triangles (before → after) | Draw calls | Geometries / Textures |  Process private RAM | Result                                               |
| ------------------------------------ | -------------------------: | ---------: | --------------------: | -------------------: | ---------------------------------------------------- |
| Avalanche gallery · Chrome Low 30    |   857,737 → 531,106 (-38%) |  113 → 111 |               93 / 17 | 1,282.8 → 1,242.2 MB | 30.0 FPS at 1280 × 720 (scale 1.0, was 0.925)        |
| Avalanche gallery · Chrome Bal. 60   |   861,591 → 534,960 (-38%) |  117 → 115 |               98 / 19 |           1,253.8 MB | 60.2 FPS, GPU power 29.66 → 26.79 W                  |
| Avalanche gallery · Edge UHD Low 30  |   857,737 → 530,566 (-38%) |  113 → 111 |               93 / 17 |             934.1 MB | 30.1 FPS (p50 26.8 ms, p95 40.1 ms)                  |
| Free chase culled · Chrome Low 30    |   366,002 → 295,136 (-19%) |    74 → 72 |               82 / 17 |           1,297.0 MB | 29.8–30.2 FPS                                        |
| Summit post-release · Chrome Low 30  |   511,709 → 359,695 (-30%) |         67 |     78 / 17 → 70 / 15 | 1,163.8 → 1,069.4 MB | 30.1 FPS, JS heap 52.7 → 27.7 MB, VRAM 732 → 699 MiB |
| Summit post-release · Chrome Bal. 60 |                    511,715 |         70 |     80 / 19 → 73 / 17 | 1,192.6 → 1,107.7 MB | 60.3 FPS, JS heap 57.7 → 28.7 MB, VRAM 739 → 711 MiB |
| Summit post-release · Edge UHD Low   |   511,709 → 359,695 (-30%) |         67 |     78 / 17 → 70 / 15 |     925.7 → 871.9 MB | 30.3 FPS                                             |

Entering from `/en/`, playing the intro or a filmed cut (`moon.mp4`, HTTP `206`), returning to `/en/` and pressing browser Back produced zero post-return game requests, zero remaining `<canvas>`/`<video id="reel">`/WebGL/`AudioContext` instances and returned JS heap usage from ~64–84 MB active down to `2.78 MB` after GC (`2.44 MB` baseline).

Run the repository checks after editing.

```sh
pnpm test
pnpm run check:i18n
pnpm run check
pnpm run lint
pnpm run build
pnpm run check:build
```

The [chase tests](../tests/quiet-north-chase.test.mjs) exercise the optional call, skips, safe and exposed routes, retries, Assist, 30/60/120 Hz timing, folded limbs and roof clearance. The [cast tests](../tests/quiet-north-cast.test.mjs) check welded geometry, weight sums, rigid keys, ground contact, moving hit targets, interrupts and pose continuity. The [pursuit tests](../tests/quiet-north-pursuit.test.mjs) exercise feints, baited dodges, escape lanes, commitment and recovery at different tick rates. [Delivery tests](../tests/quiet-north-delivery.test.mjs) check frame pacing from 30 to 360 Hz, resolution recovery, the dictionary, cue ordering, MP4 headers, byte budgets, fallback and audio disposal. [Build checks](../scripts/check-build.mjs) validate the asset inventory, exported bytes, game entry points and the engine notice across the five routes.

For a manual audit, use these checkpoints.

1. Open β from a non-English homepage. Confirm that hovering and changing settings leave the 3D world unloaded.
2. Read each marked spine. Open the curtains, leave the bedroom, inspect the prints, crouch under the pine, solve the five-plate winch and hold the cable.
3. Stay near the shore on one run. On a second run, break through the ice, swim to the light and grab the edge twice. Vary whether you knock on the ice.
4. Bait a sidestep at reception. Watch the shutter after the first buckle. Lead the pianist through the doorway and try a low shot. Test a reload with the pianist close. Check the switchboard, stairs and east wing. Move away after the second knock, reload during recovery and take the three keys to the gate.
5. Answer the phone and listen for its brake noise as the car descends. Hold the sprint keys before control returns, shelter through both waves and watch the last slab. Reach the summit. Press F, pause and resume the collapse, then check the portfolio language after the fade.
6. Skip the call and verify that the protagonist makes no reference to hearing the brake on the line. Let the creature catch you, retry and risk the exposed slope. Confirm that a second retry starts at the warning post.
7. Repeat with films disabled. Block a single film in the browser, then confirm that the live sequence completes and the next film still plays.

## Art, audio and engine notices

The three residents and the Passenger are original designs for this project. The private Blender project contains the three hotel meshes, their armatures and a packed colour atlas. The game builds the Passenger from its articulated mesh. Character textures include AI-assisted artwork. The snow, slate and bark maps are generated from procedural fields. The cover and cinematics were rendered from the game scenes.

The project uses its existing AI-assisted book artwork and sound effects, original English passages inspired by literary works, and a procedural Web Audio score. The runtime preserves the [Three.js MIT notice](../src/games/quiet-north/data/three-license.txt). The portfolio's [licence](../LICENSE) and dependency notices remain in effect. Private studio sources and review videos stay outside the web build.
