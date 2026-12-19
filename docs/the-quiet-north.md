# The Quiet North

Quasar β opens an optional first-person horror game from the portfolio homepage. Use a desktop browser with a keyboard and mouse. The site serves the game in the same tab. Visitors can return to their language’s homepage from the title, the pause menu or the ending.

## Run the production preview

Use the Node and pnpm versions pinned in the repository. From the root, run these commands.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run check:build
pnpm run preview:secure
```

Open [the local homepage](http://127.0.0.1:4354/en/) and click the small quasar above the chat button on the right. The [direct game URL](http://127.0.0.1:4354/en/quiet-north/) is useful for visual review. HTTP is required for modules and media streaming. The secure preview binds to loopback, sends the site's security headers, serves `Cache-Control: no-store`, supports media byte ranges and stubs the analytics script locally. In production, [the Vercel configuration](../vercel.json) serves hashed `/_astro/(.*)` assets with `Cache-Control: public, max-age=31536000, immutable` alongside the site CSP (`default-src 'self'`).

The game runs in a desktop browser without a Blender installation, game installer, account or API key. The source art remains outside the web repository. The [game directory](../src/games/quiet-north/) contains about 80.86 MB of source code, exported assets and films. The player loads assets in stages.

## Entry and language

- [CosmicQuasars.astro](../src/components/ui/CosmicQuasars.astro) links the active homepage to `/{lang}/quiet-north/`. The desktop trigger uses a fine pointer, hover and a viewport at least 64rem wide. It disappears while the other quasar's experience is open. There is no game link in the navigation or sitemap.
- Clicking the star starts a full-page navigation. Astro prefetch is disabled. Hovering or focusing the star preloads zero game resources. A direct visit on a phone or coarse-pointer device hides `#enter` and `#options` and shows a desktop-only notice with a link back.
- [The route](../src/pages/%5Blang%5D/quiet-north.astro) preserves the five portfolio entry URLs (`en`, `es`, `de`, `ru`, `ja`) so returning via **Back to portfolio** or **Leave** restores the visitor's active portfolio language, while serving one canonical British English dictionary (`en-GB`, `<html lang="en">`) in an inert template with zero cross-locale transfers.
- Menus, prompts, 47 timed subtitle cues (`C. Arando`), the bridge notes (`#winch04`) and the 18 spines use British English, with accessible state in `#cap` (`aria-live="polite"`), `#pause` (`role="dialog"`, `aria-modal="true"`) and `#live-note`. Four marked books open individually (`#folio04`) with original public-domain-inspired English excerpts. See [the edition records](../src/games/quiet-north/data/books.json).
- [The menu](../src/games/quiet-north/menu.js) loads [player.js](../src/games/quiet-north/player.js) after **Start walking**. It requests pointer lock and audio in the click gesture. With pointer lock unavailable, moving to a screen edge continues turning. Pressing **Esc** opens settings. Losing focus pauses the action.
- **F** away from the summit fades back to the portfolio. At the summit it clears any active screening overlay and plays the black-hole ending before returning. Use **Leave** in the pause menu to exit directly. A fresh visit starts a fresh session.

## Controls

| Input                               | Action                                                  |
| ----------------------------------- | ------------------------------------------------------- |
| WASD, mouse                         | Walk and look around                                    |
| Shift, C, Ctrl                      | Run, toggle crouch, hold crouch                         |
| E                                   | Interact, grip a cable or pull yourself out of the lake |
| Left click on a marked spine, Enter | Read the book in focus                                  |
| L                                   | Switch the torch after picking it up (350 ms debounce)  |
| Right mouse, left mouse, R          | Aim, fire, reload                                       |
| Space                               | Skip the current cutscene or fire during combat         |
| Esc                                 | Pause, resume or close the active panel                 |
| F                                   | Wake up                                                 |

The flashlight stays in the lower left and follows the beam. Only its grip is hidden. Other gestures retain hands, including drawing the curtains, opening the door, recovering on the ice, holding the cable, aiming and reloading.

## Rendering, lifecycle and media

The [player](../src/games/quiet-north/player.js) advances the world in fixed 1/60-second steps and applies refresh-rate-aware display pacing (**Frame rate**: `30` / `60` / `Max`, default **`30`**, skipping throttling on 60–75 Hz monitors when set to `60` so 74/75 Hz is never halved to 37 fps). [Stage](../src/games/quiet-north/stage.js) renders the world in WebGL 2 via Three.js with three **Graphics** presets persisted in `localStorage` (`qn:quality`, `qn:fpsCap`): **Low** default (`1280px` / `921,600 px²`, no shadows or extra post effects, `55%` snow, `postMode: 0`), **Balanced** (`1600px` / `1,440,000 px²`, `512×512` 5-tap PCF torch shadows, 3-tap SSAO, bloom and volumetric beam scatter, `80%` snow, `powerPreference: "default"`), and **High** (`2048px` / `2,621,440 px²`, `768×768` 9-tap PCF shadows, 5-pair SSAO, lake reflections, `100%` snow, `powerPreference: "high-performance"`). Weak/integrated GPUs (`Intel UHD/HD Graphics`, `SwiftShader`, `llvmpipe`, `Basic Render`) and `Save-Data` stay in **Low** unless the user manually selects another preset.

Inside the hotel ([hall.js](../src/games/quiet-north/hall.js), [wings.js](../src/games/quiet-north/wings.js), [mezzanine.js](../src/games/quiet-north/mezzanine.js), [keepers.js](../src/games/quiet-north/keepers.js)), exterior terrain/relief respect `hall.sealed`, `hall.gate` and `inWing` (`Math.abs(camera.position.x - QN.hallX) > 4.1`, forcing `enclosed = true` inside the West and East wings). When looking straight through the closed north grille, `northPeepOnly` restricts [pass.js](../src/games/quiet-north/pass.js) to sectors `12–13`, near bins `13–14`, `p.y >= 211.2 && Math.abs(p.x - QN.hallX) <= 13`, `maxD2 = 820`, and distant pine LOD `5` past `d2 > 220`. In **Low** (`lowDetail`), `pass.js` drops sector radius from `4` to `3`, cuts `maxD2` from `3190` to `2000 * (1 - 0.33 * storm)`, tightens near/mid pine LOD thresholds (`113 / 552 → 64 / 320`), and returns early before building new sectors when `hidden` is true (tracked via `lastLow`). Rigid geometry uses `FrontSide` (keeping a shared `DoubleSide` `clothMat` for curtains, bedding, banners and `outer`), and four world-space portals gate west/east wing meshes, glows, ammunition and guards. Flashlight shadows use a `FrontSide` depth caster with dirty checking (bypassed during live cutaways so parting curtains update cleanly). [Inhabitants](../src/games/quiet-north/inhabitants.js) uses inline scalar math in `fittings()` and skips CPU skinning/buffer uploads for sleeping guards (`!active && !death && !reel && published`); [body.js](../src/games/quiet-north/body.js) hoists scratch math objects to cut per-frame allocations; and HUD style writes in [player.js](../src/games/quiet-north/player.js) are dirty-checked (with `filter: drop-shadow` removed from `#reticle`). Adaptive scaling uses cap-aware thresholds (`30 FPS` targets never trigger false resolution drops). The optional [WebGPU lens pass](../src/games/quiet-north/lens.js) (`winterLens`) is opt-in only via `?gpu=on` to avoid duplicating the WebGL 2 `localLens` pass and its `+165 MB` GPU-process memory overhead.

To lower RAM and VRAM peak usage, `skyMap` and `fleece` disable mipmap generation (`generateMipmaps = false`, `THREE.LinearFilter`), `loadNorth` clears the temporary `results` array immediately after destructuring (`results.length = 0`), and static canvas textures ([prologue.js](../src/games/quiet-north/prologue.js) whiteboard `2304×1396 → 1024×620`, [wings.js](../src/games/quiet-north/wings.js) print atlas `2048×1536 → 1536×1152`, [library.js](../src/games/quiet-north/library.js) spines, [hall.js](../src/games/quiet-north/hall.js) boot stamps, and [funicular.js](../src/games/quiet-north/funicular.js) enamel/glass canvases) release their CPU backing stores right after GPU upload (`renderer.initTexture`). [Funicular](../src/games/quiet-north/funicular.js) initializes lazily past `y > 196`, and passed acts dispose progressively when outside live cutaways (Bedroom + `roomLight` replaced by a `1×1×1` placeholder past `y > 42`, Field past `y > 75`, Timber past `y > 125`, Hotel past `y > 305`, and [NorthRelief](../src/games/quiet-north/alpine.js) via `release()` past `y > 355`, preserving all `retry()` checkpoints).

Leaving or finishing disposes every deduplicated GPU geometry, material, texture and `ShaderMaterial` uniform in [stage.js](../src/games/quiet-north/stage.js), tears down overlays and panel resources ([library.js](../src/games/quiet-north/library.js), [bridge.js](../src/games/quiet-north/bridge.js), [prologue.js](../src/games/quiet-north/prologue.js)), prunes finished Web Audio nodes, dirty-checks listener transforms and clears active voices on transitions ([audio.js](../src/games/quiet-north/audio.js), [score.js](../src/games/quiet-north/score.js)). Dialogue runs as timed British English subtitles; silent subtitle cues duck background levels gently (`0.78` / `0.82` / `0.92`). Recorded English voice tracks are pending.

| What loads | When                                                                                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Portfolio  | The quasar uses inline SVG. Hover and focus request zero game resources.                                                                                                                                   |
| Title      | One locale, controls, credits and a 223,120-byte WebP (`cover.webp`) captured in the game. The engine and media remain idle.                                                                               |
| Play       | Shared code, five packed binary streams (`room.bin`, `hand.bin`, `cast.bin`, `range.bin`, `occlusion.bin`), material maps and `foley.m4a`. The 705,884-byte `books.webp` atlas loads on demand.            |
| Cutscenes  | One reusable, muted `<video>` loads the requested view or the next likely cut via HTTP 206 byte ranges. Full-screen opaque frames suppress the extra scene draw; afterward the decoder source is released. |

The [cut list](../src/games/quiet-north/cuts.js) defines 15 sequences. Eleven have alternate lighting when the lamp is off. Together the 26 silent H.264 exports (`avc1.640029`, fast start) take 73,977,840 bytes (70.55 MiB) and contain 4,856 frames at 1920 × 1080 and 30 fps. The 15 main versions total 47.45 MB. Actual traffic depends on the route, lighting toggles, cache and film settings. All portfolio languages share these files.

[Playback](../src/games/quiet-north/projection.js) probes `avc1.640029` support before requesting video and keeps sound, subtitles and simulation decoupled. If a clip fails (`media 4`), is aborted, misses its codec check, hits the `0.65`-second play-start stall deadline (`stall` or `deadline` without permanently blacklisting future reels) or differs in duration, playback seamlessly continues live in WebGL 2. **Reduced motion** freezes eye sway across [World](../src/games/quiet-north/world.js) and keeps gameplay camera motion restrained while **Reduced flashes** and **Reduced motion** select live scenes with `data-reduced` CSS sync. **Save-Data** starts in low power with films off.

## Gameplay and geometry fixes verified in audit

- The [hotel simulation](../src/games/quiet-north/hotel.js) blocks movement and sight lines through the closed East Service Grille. The upper mezzanine stair ends at `12.395`. Pendulum's sidestep maintains more than 0.72 m of player clearance, and its vitality (`roster[2][4]`) is raised from `218` to **`390`** so it survives a full 7-round magazine of headshots (`7 × 53 = 371 < 390`), falling on the 8th headshot (or 9–10 mixed shots). Lying Figure (`178`) and Missionary (`234`) remain unchanged. The west salon guard uses a straight charge. The previous checks for hand poses, knock timing and lake recovery still apply.
- **Winch, lodge and wing geometry ([bridge.js](../src/games/quiet-north/bridge.js), [lodge.js](../src/games/quiet-north/lodge.js), [wings.js](../src/games/quiet-north/wings.js), [mezzanine.js](../src/games/quiet-north/mezzanine.js), [timber.js](../src/games/quiet-north/timber.js), [funicular.js](../src/games/quiet-north/funicular.js))**: Fixed reversed winding normals, overlapping shed/gable/plank faces and duplicate boards on the lodge, aligned West wing `ink` shader lighting/fog, adjusted mezzanine carpet widths, corrected `funicular.js` glove material tagging, restored timber squall fog, and added keyboard focus recovery and yaw-aware `A`/`D` handling in the `#winch04` puzzle. Note that historical review scripts referencing `#bridge04` are outdated; the panel element ID is `#winch04`.

### West salon and key II

The second guard is [Missionary](https://skfb.ly/oNKyF) by deankagura. The source GLB has three surfaces, two colour maps and no animation. The private Blender project adds a 19-bone rig, skin weights and a hanging brass key. The bind pose is 1.875 m tall with +Z up and −Y forward. Keep the authoring project, source GLBs and review captures outside the public site.

- The exporter writes [cast.bin](../src/games/quiet-north/assets/cast.bin) in the order Lying Figure, Missionary, Pendulum. The stream stores bind points, joint pivots, skin weights, UV splits and attachment points. Materials share one mesh per guard. [missionary.webp](../src/games/quiet-north/assets/missionary.webp) packs the two 512 px images side by side with 8 px replicated borders. The weapons share the limb map and retain a separate steel shading flag.
- [The renderer](../src/games/quiet-north/inhabitants.js) uses the same deformed triangles for light, shadows and bullet hits. The hood, coat, legs and arms have distinct damage zones. A blade hit counts as an arm hit. Three chest points anchor key II. Identical poses reuse the existing vertex buffers. [The simulation](../src/games/quiet-north/hotel.js) estimates the moving target when the rendered mesh is unavailable.
- The piano leads into a low shot of both blades. The camera follows the guard up to the key and hood. [The movie](../src/games/quiet-north/films/salon.mp4) contains 108 frames over 3.6 seconds. It was captured from the web scene at 2560 × 1440 with two shutter samples per frame and resampled to 1080p. Dialogue, sound cues and the return to play use the existing game clock.
- The combined geometry and replacement map use 518,645 bytes, down 43,303 bytes from the previous pair. The new film adds 46,551 bytes. The other 25 films and both other character exports are unchanged. The older GPU measurements below describe their original revisions.

To check the packed rig, run `node --test tests/quiet-north-cast.test.mjs`. For visual review, enter the west salon after the first bell, first with cinematics enabled and then with films disabled. Verify that the two blades rise and fall with the wrists, the key moves with the chest and control returns in the west wing. Aim at the hood during a charge, then check the breaker after the second bell.

### Missionary playback checks

Chrome 159 on an RTX 3050 Laptop GPU completed the route from Quasar β to the summit and back to the English homepage. At 1920 × 1080 the test took the dry path across the lake and played all 15 films. Chrome reported one dropped frame in the salon while capturing screenshots. A repeat without screenshots played all 108 frames without a drop. At 1280 × 720 with Save-Data, the player fell through the ice and climbed back out. WebGL 2 rendered all 15 sequences without an MP4 request. Each run cleared the three guards and opened the exit without console or page errors.

In Edge 159 on Intel UHD, a local test substituted an invalid video response for the salon. The live camera took over for that cut. The other seven films in the hotel test played successfully. In a second Edge run with Save-Data, all eight sequences ran live. Both tests cleared the three guards and returned control on the ascent.

The following measurements cover movement and combat inside the hotel. The test recorded browser frame intervals when the renderer submitted a new frame, excluding films, live cutscenes, menus and pauses. The Edge runs began at the hotel approach after the wake-up sequence. The standard Edge run overlapped with a Chrome test, while the Save-Data run was isolated. These timings describe local play and cannot isolate the effect of the model swap.

| Browser and GPU         | Mode      | Render width | Average FPS | Frame time p50 / p95 |
| ----------------------- | --------- | ------------ | ----------: | -------------------: |
| Chrome, RTX 3050 Laptop | Standard  | 1920 px      |        74.1 |       13.3 / 13.5 ms |
| Chrome, RTX 3050 Laptop | Save-Data | 1280 px      |        74.9 |       13.3 / 13.5 ms |
| Edge, Intel UHD         | Standard  | 1344 px      |        16.0 |       66.6 / 93.4 ms |
| Edge, Intel UHD         | Save-Data | 845–1184 px  |        41.0 |       26.6 / 40.0 ms |

During the fight with Missionary, Edge with Save-Data averaged 41.4 fps at a render width of 966 px. The standard Edge run averaged 16.9 fps at 1344 px. The game adjusts the canvas resolution under load.

A separate close-range rehearsal let Missionary land the first strike. Health dropped from 100 to 49. One coat hit followed by four hood hits defeated the guard and advanced the key count to two. The private rehearsal and Blender files remain outside the site.

### Independent playback and cross-GPU measurements

All benchmarks below were measured directly against the live production preview (`node scripts/preview-secure.mjs`, `http://127.0.0.1:4354/en/`) comparing the initial pre-audit build against the post-audit codebase on Windows (`NVIDIA GeForce RTX 3050 Laptop GPU` + `Intel(R) UHD Graphics` integrated GPU, plus `Chromium SwiftShader`). Note that RTX 3050 frame rates saturate at the display's `75 Hz` VSync ceiling.

| Profile                                  | Scene checkpoint | Before FPS (pre-audit) | After FPS (post-audit) | After p50 / p95 (ms) | After Calls / Tris | After Resolution / `softPost`               |
| ---------------------------------------- | ---------------- | ---------------------: | ---------------------: | -------------------: | -----------------: | ------------------------------------------- |
| RTX 3050 Chrome (`WebGL 2 + WebGPU`)     | `Bedroom-closed` |                   75.4 |                   75.0 |          13.3 / 13.4 |       16 / 264,311 | 1920x1080 (`scale=1`, `false`)              |
| RTX 3050 Chrome (`WebGL 2 + WebGPU`)     | `Lake-135m`      |                   75.4 |                   75.0 |          13.3 / 13.5 |       43 / 308,049 | 1920x1080 (`scale=1`, `false`)              |
| RTX 3050 Chrome (`WebGL 2 + WebGPU`)     | `Hotel-195m`     |                   75.2 |                   75.0 |          13.3 / 13.5 |       43 / 410,905 | 1920x1080 (`scale=1`, `false`)              |
| RTX 3050 Chrome (`WebGL 2 + WebGPU`)     | `Ascent-280m`    |                   75.1 |                   75.0 |          13.3 / 13.5 |       15 / 182,928 | 1920x1080 (`scale=1`, `false`)              |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Bedroom-closed` |                   15.9 |                   20.0 |          53.3 / 66.8 |       16 / 264,311 | 1632x918 (`scale=0.85`, `false`)            |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Bedroom-open`   |                   15.0 |                   20.3 |          53.3 / 53.5 |       36 / 523,015 | 1488x837 (`scale=0.775`, `true`)            |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Forest-35m`     |                   19.7 |                   28.9 |          39.9 / 40.1 |       35 / 330,962 | 1344x756 (`scale=0.7`, `true`)              |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Bridge-90m`     |                   20.0 |                   29.7 |          39.9 / 40.1 |       72 / 400,277 | 1344x756 (`scale=0.7`, `true`)              |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Lake-135m`      |                   18.0 |                   27.8 |          40.0 / 40.2 |       40 / 308,043 | 1344x756 (`scale=0.7`, `true`)              |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Hotel-195m`     |                   10.3 |                   22.6 |          40.1 / 53.5 |       40 / 410,685 | 1344x756 (`scale=0.7`, `true`)              |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Ascent-280m`    |                   21.9 |                   48.0 |          26.5 / 26.8 |       12 / 182,922 | 1344x756 (`scale=0.7`, `true`)              |
| Intel UHD Edge (`WebGL 2`, Standard)     | `Summit-405m`    |                   18.8 |                   33.5 |          26.7 / 40.1 |       67 / 523,472 | 1344x756 (`scale=0.7`, `true`)              |
| Intel UHD Edge (`?gpu=off`)              | `Hotel-195m`     |                   12.2 |                   22.6 |          40.0 / 53.5 |       40 / 410,685 | —                                           |
| Intel UHD Edge (`Save-Data`, `1280x720`) | `Hotel-195m`     |                   24.6 |                   37.5 |          26.7 / 26.8 |       40 / 410,899 | 1280x720 (`scale=1`, `false`)               |
| Intel UHD Edge (`Save-Data`, `1280x720`) | `Summit-405m`    |                   58.5 |                   74.1 |                    — |                  — | 1280x720 (`scale=1`, `false`)               |
| Chromium SwiftShader (`?gpu=off`)        | All 8 viewpoints |                      — |                0.0–1.7 |                    — |                  — | `1110x624` (unsupported for real-time play) |

Boot times (title -> interactive) improved from `2,946 ms` to `2,790 ms` on RTX 3050 Chrome and from `5,310 ms` to `2,956 ms` on Intel UHD Edge Standard (`2,605 ms` -> `2,510 ms` under `?gpu=off`).

- **5-cycle enter/exit memory lifecycle (CDP)**: Entering and exiting via **Leave** across five consecutive cycles stabilized in-game JS heap at `26.52–26.91 MB` (`373` DOM nodes, `60` listeners) compared to `57.1–83.0 MB` pre-audit, and returning to `/en/` restored `1.87–1.88 MB` heap with constant `3,795` DOM nodes and `627` event listeners.
- **Complete unattended browser walkthroughs (`127.0.0.1:4354`, RTX 3050)**:
  - **Cinematics ON (`1920 × 1080`)**: Completed all `15/15` MP4 films with `0` fallbacks (`16` MP4 requests including lookahead preload), dry lake detour, all 3 hotel enemies defeated, closed East Service Grille obstruction verified, Escape pause checked during black-hole collapse, `0` console/page errors, clean return to `/en/`.
  - **Cinematics OFF (`Save-Data`, `1280 × 720`)**: Transferred `0` MP4s (`0` started, `15` live-rendered fallbacks with `reason: "settings"`), underwater lake break-in and 2-grab shoreline recovery verified, `0` errors, clean return to `/en/`.
- **Media headers and fault injection**: `wake.DrK1in6c.mp4` returned `HTTP 206` with `Accept-Ranges: bytes` (`Content-Range: bytes 0-1023/1915249` on targeted range requests). Aborted downloads (`reason: "media 4"`), corrupted MP4 payloads (`reason: "media 4"`) and `250 KB/s` + `2.5 s` delayed responses (`reason: "deadline"`) all fell back cleanly to live rendering without stalling progression.

### Hotel graphics, thermal and memory optimization (pre-optimization → balanced pass)

Measured on the same Windows laptop (`11th Gen Intel i5-11260H`, `15.73 GB` RAM, `NVIDIA GeForce RTX 3050 Laptop GPU` `4 GB` @ `75 Hz`, `Intel(R) UHD Graphics`) against `node scripts/preview-secure.mjs` (`http://127.0.0.1:4354/en/quiet-north/`, cinema OFF, `1920×1080`). `Chrome-Balanced-60` keeps the RTX 3050 on `powerPreference: "default"`, and `Edge-Default-Auto` automatically selects **Low · 60 FPS** on Intel UHD.

| Profile (baseline → optimized)       | Hotel spot        | FPS (`Before → After`) | Tris (`Before → After`) | Calls / Shadow |            Power / Temp (`RTX`) | VRAM (`MiB`) | RAM WS / Priv (`MB`)                      |
| ------------------------------------ | ----------------- | ---------------------: | ----------------------: | -------------: | ------------------------------: | -----------: | ----------------------------------------- |
| Chrome Default (`Balanced · 60 FPS`) | `Lobby+LyingFig`  |            73.2 → 75.0 |       475,269 → 272,491 |       51 / `1` |     72.4 W → 62.2 W (`73.3 °C`) |  1,030 → 840 | 1,420.9 / 1,704.9 → **1,311.6 / 1,282.2** |
| Chrome Default (`Balanced · 60 FPS`) | `West+Missionary` |            75.4 → 75.0 |     195,718 → 420,040\* |      103 / `1` |     60.8 W → 62.3 W (`75.5 °C`) |  1,027 → 827 | 1,342.5 / 1,463.9 → **1,325.0 / 1,280.2** |
| Chrome Default (`Balanced · 60 FPS`) | `Mezzanine`       |            75.1 → 75.0 |       445,719 → 174,196 |       52 / `1` | 65.5 W → **35.6 W** (`71.5 °C`) |  1,018 → 820 | 1,343.5 / 1,465.4 → **1,319.9 / 1,268.7** |
| Chrome `Balanced · 30 FPS`           | `Lobby+LyingFig`  |                   29.9 |                 390,581 |       79 / `1` |          **22.8 W** (`68.8 °C`) |          801 | **1,217.0 / 1,140.6**                     |
| Chrome `Balanced · 30 FPS`           | `Mezzanine`       |                   30.0 |                 174,196 |       52 / `1` |          **18.7 W** (`67.3 °C`) |          815 | **1,200.5 / 1,108.7**                     |
| Chrome `Low · 60 FPS`                | `Mezzanine`       |                   75.0 |                 108,870 |       34 / `0` |          **21.5 W** (`68.0 °C`) |          793 | **1,255.8 / 1,150.8**                     |
| Chrome `Low · 30 FPS`                | `Lobby+LyingFig`  |                   30.1 |                 272,485 |       48 / `0` |          **16.1 W** (`66.8 °C`) |        1,040 | **1,215.6 / 1,276.8**                     |
| Chrome `Low · 30 FPS`                | `Mezzanine`       |                   30.0 |                 108,870 |       34 / `0` |          **12.3 W** (`64.8 °C`) |          792 | **1,222.7 / 1,111.3**                     |
| Chrome `High · Max`                  | `Lobby+LyingFig`  |                   75.0 |                 390,581 |       79 / `2` |              70.8 W (`76.8 °C`) |        1,087 | **1,195.0 / 1,285.8**                     |
| Chrome `High · Max`                  | `Mezzanine`       |                   75.0 |                 174,196 |       52 / `2` |              62.0 W (`79.0 °C`) |          845 | **1,234.3 / 1,182.0**                     |
| Edge Intel UHD (Auto `Low · 60 FPS`) | `Lobby+LyingFig`  |         6.5 → **34.1** |       475,269 → 272,485 |       48 / `0` |                               — |            — | 1,595.1 / 1,296.7 → **1,374.5 / 1,084.2** |
| Edge Intel UHD (Auto `Low · 60 FPS`) | `West+Missionary` |        15.3 → **42.2** |                 298,306 |       68 / `0` |                               — |            — | **1,236.3 / 947.3**                       |
| Edge Intel UHD (Auto `Low · 60 FPS`) | `Mezzanine`       |        19.6 → **69.0** |       445,719 → 108,870 |       34 / `0` |                               — |            — | **1,230.1 / 935.4**                       |

\*The unobstructed `West+Missionary` camera position faces the active Missionary, organ pipes, switchboard and wing interior (the earlier baseline probe sat behind the staircase riser wall); live geometries dropped from `248` to `116` inside the hotel lobby after progressive Bedroom/Field/Timber disposal. On a `75 Hz` monitor, `30 FPS` draws every third `rAF` (`p50 ≈ 39.9 ms`). In the Chrome walkthrough (`Balanced · 60 FPS`), all checkpoints from Title/Settings through Bedroom, Forest, Lake, Hotel (north gate, West Wing Missionary, East Wing Pendulum, reception ledger, Mezzanine), Ascent (`y > 305` post-hotel release) and Summit completed with `0` console errors, `0` warnings and crisp post-release canvas textures.

### Default `Low · 30 FPS`, wing occlusion and `Low` LOD pass (final pass)

After live laptop playtesting, defaults moved to **`Low · 30 FPS`** across [world.js](../src/games/quiet-north/world.js), [quiet-north.astro](../src/pages/%5Blang%5D/quiet-north.astro), [menu.js](../src/games/quiet-north/menu.js) and [stage.js](../src/games/quiet-north/stage.js), paired with wing exterior occlusion (`inWing`), tighter `northPeepOnly`, `lowDetail` terrain radius/LOD, skipped sector builds while hidden, disabled `skyMap`/`fleece` mipmaps, `results.length = 0` and progressive `NorthRelief.release()`. Measured against the same `node scripts/preview-secure.mjs` endpoint (`http://127.0.0.1:4354/en/quiet-north/`, cinema OFF, `1920×1080`, `pendulumHp: 390`, `0` console errors):

| Profile                         | Hotel spot        |  FPS | p50 / p95 (ms) |  Calls / Tris | Geos / Texs | Resolution (`scale`) | Power / Temp / VRAM (`RTX`)  | RAM WS / Priv (`MB`) |
| ------------------------------- | ----------------- | ---: | -------------: | ------------: | ----------: | -------------------- | ---------------------------- | -------------------: |
| Chrome Default (`Low · 30 FPS`) | `Lobby+LyingFig`  | 30.1 |    26.8 / 40.1 |  45 / 247,142 |     44 / 19 | `1280×720` (`1`)     | 17.4 W / 62.0 °C / 819 MiB   |    1,284.4 / 1,253.1 |
| Chrome Default (`Low · 30 FPS`) | `West+Missionary` | 30.1 |    39.3 / 40.1 |  66 / 274,080 |     61 / 22 | `1184×666` (`0.925`) | 16.8 W / 61.8 °C / 783 MiB   |    1,278.6 / 1,248.1 |
| Chrome Default (`Low · 30 FPS`) | `Mezzanine`       | 30.0 |    39.8 / 40.1 |  34 / 108,870 |     62 / 22 | `1280×720` (`1`)     | 14.6 W / 61.8 °C / 769 MiB   |    1,266.0 / 1,187.9 |
| Chrome `Balanced · 60 FPS`      | `Lobby+LyingFig`  | 75.0 |    13.3 / 13.5 |  76 / 365,238 |     45 / 23 | `1600×900` (`1`)     | 61.3 W / 71.5 °C / 1,051 MiB |    1,267.6 / 1,345.1 |
| Chrome `Balanced · 60 FPS`      | `West+Missionary` | 75.0 |    13.3 / 13.5 | 101 / 395,814 |     62 / 26 | `1600×900` (`1`)     | 63.1 W / 73.8 °C / 808 MiB   |    1,251.8 / 1,168.7 |
| Chrome `Balanced · 60 FPS`      | `Mezzanine`       | 75.0 |    13.3 / 13.5 |  52 / 174,196 |     63 / 26 | `1600×900` (`1`)     | 33.6 W / 69.3 °C / 801 MiB   |    1,530.8 / 1,406.6 |
| Edge Default (`Low · 30 FPS`)   | `Lobby+LyingFig`  | 27.9 |    39.9 / 66.6 |  45 / 247,142 |     44 / 19 | `1184×666` (`0.925`) | —                            |      1,281.0 / 993.5 |
| Edge Default (`Low · 30 FPS`)   | `West+Missionary` | 30.1 |    39.9 / 40.1 |  66 / 274,080 |     61 / 22 | `1088×612` (`0.85`)  | —                            |      1,252.8 / 951.5 |
| Edge Default (`Low · 30 FPS`)   | `Mezzanine`       | 30.1 |    26.8 / 40.1 |  34 / 108,870 |     62 / 22 | `1280×720` (`1`)     | —                            |      1,255.2 / 953.5 |
| Edge `Low · 60 FPS`             | `Lobby+LyingFig`  | 32.0 |    26.7 / 40.1 |  45 / 247,142 |     44 / 19 | `1088×612` (`0.85`)  | —                            |      1,291.0 / 993.7 |
| Edge `Low · 60 FPS`             | `West+Missionary` | 40.5 |    26.7 / 40.1 |  66 / 274,080 |     61 / 22 | `896×504` (`0.7`)    | —                            |      1,268.5 / 958.9 |
| Edge `Low · 60 FPS`             | `Mezzanine`       | 63.0 |    13.4 / 26.7 |  34 / 108,870 |     62 / 22 | `1005×565` (`0.785`) | —                            |      1,260.1 / 950.5 |

Triangle counts dropped by another `~25k` across lobby/west views (`272,485 → 247,142` in `Lobby+LyingFig` on Low, `298,306 → 274,080` in `West+Missionary` on Low, and `420,040 → 395,814` in `West+Missionary` on Balanced).

## Audit checklist

Run the full repository validation suite (endpoint checks use local fixtures and mocked workers):

```sh
pnpm install --frozen-lockfile
pnpm run lint
pnpm run check:i18n
pnpm run check
pnpm test
pnpm run rag:eval
pnpm audit --audit-level=high
pnpm run build
pnpm run check:build
node scripts/check-portfolio-chat.mjs
node scripts/check-portfolio-chat-workers-ai.mjs
```

Run `pnpm test` for the portfolio and Quiet North suites. They cover all 120 plate permutations, the East Service Grille, sidestep clearance, the [salon rig and hit zones](../tests/quiet-north-cast.test.mjs), Web Audio cleanup, British English dialogue, MP4 headers, playback fallbacks and decoder release. Run `pnpm run check:build` after the production build to check the static files, shared game assets and the three model credits on every language route.

For manual review, verify the checkpoints below with the browser Network panel open:

1. Select a portfolio language differing from the browser locale. Hover and open β, confirming zero cross-locale requests and no preloads on hover.
2. Inspect the title screen before clicking Start: confirm `player.js`, Three.js, binary streams, audio and MP4s remain unloaded. Open Credits (`#cast`) and close via `Esc`.
3. Examine books (`#folio04`), draw curtains (`curtain`), pick up the flashlight (no visible gripping hand on the torch; hands preserved in non-torch gestures), and check forest print, fallen pine crouch, `#winch04` puzzle and cable grip.
4. Exercise both lake routes (dry detour and submerged 2-grab recovery), confirm the closed East Service Grille blocks entry before clearing East Wing, defeat all three hotel enemies, trigger breaker/telephone/cable car/avalanche shelter, and verify `F` collapse pause and same-language homepage return.
5. Repeat with `Save-Data` / films disabled and simulate aborted, corrupted or throttled MP4 responses to confirm seamless live camera continuity with zero console/CSP errors.

## Credits and notes

The start screen and pause menu both expose **Credits**. The [attribution records](../src/games/quiet-north/data/credits.json) list each model, creator, source and licence. The credits also describe changes to the models.

| Asset                                                              | Creator                    | Licence status                                            |
| ------------------------------------------------------------------ | -------------------------- | --------------------------------------------------------- |
| [Lying Figure](https://skfb.ly/oovrW)                              | ShaxerTakkuY               | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Missionary](https://skfb.ly/oNKyF)                                | deankagura                 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Pendulum](https://skfb.ly/oNyqo)                                  | deankagura                 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Materials (`Snow 02`, `Rock Face 03`, `Knotted Pine Bark`)         | Poly Haven                 | [CC0](https://polyhaven.com/license)                      |
| [Three.js notice](../src/games/quiet-north/data/three-license.txt) | mrdoob / contributors      | MIT                                                       |
| `foley.m4a`, `books.webp`                                          | Site author (AI-generated) | Original project assets                                   |

### Notes

- Third-party assets retain their respective licences and attributions listed above and in [credits.json](../src/games/quiet-north/data/credits.json).
- The four literary excerpts in [books.json](../src/games/quiet-north/data/books.json) are original English prose inspired by public-domain works.
- All five routes emit `noindex, nofollow` and stay outside the sitemap.
