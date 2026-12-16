# Quasar Beta concept study

Status — exploration only. No concept has been selected for production.

Beta can have its own entry, setting and interaction. The common thread is the pleasure of discovering something hidden in the portfolio. A visitor should be able to see the payoff with one hand and the sound off, then return to the same spot on the page.

## Recommendation · The Last Gondola

An empty red gondola pulls alongside yours over a snowbound Andean city. Something on the other side of its window finishes the shape you drew in the frost.

The fixed route gives a small screen a sense of height without requiring steering. A visitor-made mark makes the encounter personal. An impossible aurora above a skyline inspired by La Paz and El Alto gives the scene a recognizable location. Keep the warm windows and the silhouette of the second cabin readable at low brightness.

| Beat             | Visitor action                                         | Response                                                                                                                    |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Board · 0–4 s    | Choose a small punched ticket near the credits.        | A frosted window frames a cable receding into fog.                                                                          |
| Draw · 4–10 s    | Trace a mark in the frost or choose a guided crescent. | Clear glass reveals amber windows down the hillside. Wait for input here.                                                   |
| Stop · 10–18 s   | Look along the cable.                                  | The cabin brakes. City lights go out in a wave. A mint aurora reveals a second cable.                                       |
| Reply · 18–28 s  | Watch another cabin pull alongside.                    | The empty cabin mirrors the mark with a short delay, then adds a stroke of its own. Hold the encounter until it is in view. |
| Return · 28–35 s | Stay, replay or leave.                                 | The opposite cabin slips into fog. Windows on the hillside light up in the shape of the mark.                               |

These are pacing estimates. Allow pausing or exiting throughout. For arbitrary gestures, extend the final stroke with a short curve. A guided crescent becomes a circle. A tap becomes a constellation. Store normalized coordinates in memory for one ride and discard them on exit. Separate drawing and looking into successive phases so a single drag always has one meaning.

A quieter alternate ending lets the city answer directly. A darker ending shows breath forming on the inside of the empty cabin. Test one ending at a time.

## Twenty directions

Effort is relative to a single short encounter. Low uses illustrated states and one control. Medium adds coordinated depth, motion or masking. High adds a freely navigable environment.

### A personal encounter

| #   | Idea               | Interaction and payoff                                                                                                           | Scope                                                 |
| --- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 01  | The Last Gondola   | Draw on the glass with a finger or mouse. The empty cabin opposite finishes your mark. A button offers a guided stroke.          | Medium · window masks and layered hills               |
| 02  | City Under the Ice | Drag down or use arrow keys. An inverted city hangs below an empty shoreline. A lit elevator rises to the ice beneath your feet. | Medium · paint the world below separately             |
| 03  | Ghost Frequency    | Slide a radio dial through three detents. Each lights a distant window. The radio replays your input and lights your own room.   | Low · a needle, three light masks and visual feedback |

### A city to explore

| #   | Idea                | Interaction and payoff                                                                                                                         | Scope                                               |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 04  | The Returning Block | Tap streetlights to walk or use WASD and mouse. After two corners, find your own footprints leading into a shop where snow is falling indoors. | High · one modular block with a hidden state change |
| 05  | The 03:17 Tram      | Throw a switch to choose a snowbound avenue or its submerged twin. The tram that took the other track is waiting at the end.                   | Medium · two lighting treatments of one street      |
| 06  | Blackout Shift      | Toggle power to two districts at a time. Turn both off to reveal an uncharted neighborhood.                                                    | Medium · isometric city with grouped lights         |
| 07  | Paper Rooftops      | Swipe to launch a paper plane and steer with taps or arrows. The plane unfolds into a century-old postcard of the roof it lands on.            | Medium · three flight lanes and assisted landings   |

### Quiet fear

| #   | Idea                | Interaction and payoff                                                                                                          | Scope                                         |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 08  | The Second Trail    | Hold to walk or tap for a step. Stop and watch a second set of footprints keep going. The shelter door shuts before you arrive. | Medium · a narrow trail and timed impressions |
| 09  | Fire Lookout        | Sweep a light with a finger, pointer or arrows. A tree advances each time the beam leaves the clearing.                         | Low · swap three silhouettes in darkness      |
| 10  | The Late Photograph | Tap a fictional shutter. The print shows a door opening seconds before it happens on the street.                                | Low · two painted states, no camera access    |
| 11  | Echo Room           | Tap a rhythm on a radiator. The third reply starts replaying the previous pattern before you finish.                            | Low · visible pulses and optional sound       |
| 12  | White Mile          | Swipe or tap the wipers. The mileage runs backward until you pass your own parked car at the starting point.                    | Medium · one curved road and recycled signs   |

### Playing the sky

| #   | Idea                         | Interaction and payoff                                                                                         | Scope                                                    |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 13  | Sky Conductor                | Play three curtains of light with a finger or number keys. The valley answers your phrase in canon.            | Low · curves with delayed light pulses                   |
| 14  | Observatory of the Invisible | Turn a polarizing filter by dragging. A shadow crosses the snow before a luminous whale emerges in the aurora. | Medium · articulated silhouette behind translucent bands |
| 15  | The Light Dam                | Raise a sluice gate. Water vanishing from the river reappears overhead as a flowing aurora.                    | Medium · reuse one flow path above and below             |
| 16  | Snow Negative                | Pick an exposure length. Snow trails on the developed plate reveal a vanished forest.                          | Low · three plates and a reveal mask                     |

### Beyond the winter setting

| #   | Idea                       | Interaction and payoff                                                                                          | Scope                                              |
| --- | -------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 17  | Elevator of Years          | Choose a floor to change the year. A city grows, empties and turns to forest around a single surviving antenna. | Medium · replace scenery behind closing doors      |
| 18  | The Moth and the Blueprint | Guide a moth to a drawn window. The paper folds into a house with the light inside.                             | Low · four folding panels and a shadow             |
| 19  | The Dark Museum            | Rotate a sculpture. Its shadow becomes a staircase that a tiny figure climbs to turn off the light.             | Medium · discrete angles and an illustrated shadow |
| 20  | The Last Reef              | Send a pulse through the water. The reef answers in light, then opens an eye.                                   | Medium · depth layers, points and a single eyelid  |

Choose 02 for an impossible landscape, 03 for a small object with a strong reaction, 04 for free exploration, 08 for suspense or 18 for the lightest production. A city you can walk through is a distinct scope decision from seeing it through a window.

## Visual and playable references

- **Hinterland, [The Long Dark](https://www.thelongdark.com/survival-mode/).** Follow the rails toward the cold light in the [aurora still](https://www.thelongdark.com/img/survival-mode-carousel-screenshot-comp-6.jpg). The cable can guide the eye in the same way. The [foggy settlement](https://www.thelongdark.com/img/03-tld-tftft-buried-echoes-vista-foggy-night-comp.jpg) and [empty garage](https://www.thelongdark.com/img/10-tld-tftft-buried-echoes-aurora-lights-comp.jpg) from [Tales from the Far Territory](https://www.thelongdark.com/expansion/) show how atmosphere separates distant shapes and how light implies an absent occupant.
- **Dominic Fox, [Interactive 3D Winter Scene](https://www.domfox.dev/projects/gameenv).** Walking and toggling the flashlight in the [demo](https://www.domfox.dev/projects/winter-scene) illustrated how a lit cabin can guide a visitor through sparse geometry. The opening instructions were partly clipped at 768 × 432. Keep the first hint short and in view.
- **Ben Gibbons, [WebGL Aurora Night](https://github.com/ben-gibbons-github/webgl-aurora-night).** Moving sideways in the [demo](https://bgibbonsweb.github.io/Aurora/Aurora) showed how differently the sky and its reflection can move. One noise texture returned 404 during the visit. The scene still rendered.
- **QkkooQ, [Rainy Konbini Corner](https://github.com/QkkooQ/rainy-konbini-webgl).** The [street corner](https://qkkooq.github.io/rainy-konbini-webgl/) earns its sense of place with a storefront, road markings, wires and reflections. Put the detail in the one place visitors can reach.
- **[Bruno Simon's portfolio](https://bruno-simon.com/).** The vehicle is a recognizable anchor. Give the red gondola a similarly legible outline.
- **Griffin Hampton, [PSX-Portfolio](https://github.com/griffinhampton/PSX-Portfolio).** The project notes describe touch controls and a night forest with a chase. Consider the mood for 08 and the control costs for 04.
- **[Neon Zenith](https://github.com/billpwchan/neon-zenith).** The documented facade detail tiers offer a reference for 04 if a full street becomes essential.

The visual research packet contains a separate original concept illustration, reference captures and two short recordings of public demos. The recordings use software-rendered Chromium frames with adjusted playback speed. They cannot establish a device performance baseline. Keep third-party art outside production assets.

## Portfolio fit

- **Entry.** [Beta's SVG](../src/components/ui/CosmicQuasars.astro) is hidden below the small breakpoint and ignores pointer input. Its [decorative parent](../src/components/ui/CosmicBackdrop.astro) is hidden from assistive technology. The existing [Alpha loader](../src/scripts/monolith/portal-loader.ts) excludes mobile devices. Give Beta an independent, focusable ticket near the credits with a proposed 44 × 44 CSS pixel minimum target. Allow an extra visual hint from the existing star on desktop.
- **Exit.** Keep a visible exit and Escape. Restore focus and scroll position as in the [existing dialog](../src/scripts/monolith/desktop-portal.ts). Stop sound and animation, release textures and ignore late loads. Pause on backgrounding. [Lagrange](../src/scripts/lagrange-simulation.ts) currently reacts to the monolith opening and closing. Coordinate a shared pause state and prevent overlapping experiences.
- **Presentation.** Follow [the motion and discoverability guidance](../DESIGN.md). On phones, use a small frost mask, layered artwork, two light bands and sparse snow. Reserve heavier WebGL for capable fine-pointer desktops. A 3D cabin and [instanced rooftops](https://threejs.org/docs/pages/InstancedMesh.html) should earn their cost in a side-by-side comparison. For 04, start with linked street views on touch devices. Revisit the design constraint before promising a freely navigable, heavy mobile scene.
- **Access.** Keep sound off by default. Pair every audio cue with a visible change. Provide a guided mark, keyboard operation and a three-still path with short descriptions for [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) and unavailable graphics acceleration. Localize entry, controls and descriptions. Keep the secret out of profile exports and the assistant corpus.
- **Delivery.** Host original assets on the same origin under the [current policy](../vercel.json). Avoid loading any scene assets before activation. Preserve the mark and cabin silhouette as quality drops. Lower snow density and internal sky resolution first, following [MDN's WebGL recommendations](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).

## Future validation

These are proposed gates for a later prototype. No Beta performance measurements exist yet.

1. Show five people a three-frame storyboard. If fewer than four recognize their own mark in the other window, enlarge the glass and simplify the reveal.
2. Compare layered art and 3D at low brightness without audio. Keep the cheaper treatment if both convey the encounter and the drop below the cabin.
3. Aim for at most 1.5 MB of additional cold transfer on mobile and 4 MB on desktop. Target an interactive first frame within two seconds at 10 Mbps and 100 ms latency by loading the window first.
4. Check 360 × 800, 390 × 844, 844 × 390, 768 × 1024 and 1440 × 900 in Playwright. Cover tap, drag, interrupted touch, rotation, keyboard, reduced motion, close during loading, backgrounding and return to the original page.
5. Profile real midrange Android and iPhone hardware with battery saver on and off. Target 30 fps on phones and 60 fps on desktop. Inspect 95th-percentile frame time over 30 seconds. Check five open/close cycles for retained resources, stray listeners, audio and interference with Alpha or Lagrange.
