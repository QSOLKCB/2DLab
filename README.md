# 2D Lab v2.0.0 — The Game Making Laboratory

[![Release v2.0.0](https://img.shields.io/badge/release-v2.0.0-c3fa72?style=flat-square)](https://github.com/QSOLKCB/2DLab/releases/tag/v2.0.0)
[![Laboratory checks on main](https://github.com/QSOLKCB/2DLab/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/QSOLKCB/2DLab/actions/workflows/checks.yml?query=branch%3Amain)
[![Offline ZIP · 795 KiB](https://img.shields.io/badge/offline_ZIP-795_KiB-87def9?style=flat-square)](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-candidate.zip)
[![JavaScript SDK 1.0.0](https://img.shields.io/badge/SDK-1.0.0-bcabff?style=flat-square)](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-SDK-1.0.0.zip)
[![Apache 2.0 licence](https://img.shields.io/badge/licence-Apache_2.0-d1d5db?style=flat-square)](LICENSE)

**[Open 2D Lab](https://qsolkcb.github.io/2DLab/)** · **[Offline ZIP](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-candidate.zip)** · [Standalone HTML](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab.html) · [All downloads](#release-downloads) · [Release notes](https://github.com/QSOLKCB/2DLab/releases/tag/v2.0.0) · [Roadmap](ROADMAP.md)

**2D Lab** is QSOL-IMC’s browser-based laboratory for making 2D and 2.5D games. Play a scene, pause on a frame and change a rule. Use the [JavaScript SDK](docs/SDK.md) to bring a sprite, map or simulation into your own game.

![Six scenes in play, left to right. Skyline Relay rooftop jump, Tidewatch scouts, Ashfall Pass route, Dock Nine hitboxes, Sunset Circuit punch and Starwake projectile patterns.](docs/scenes.webp)

| [Animation Director](https://qsolkcb.github.io/2DLab/#workshop) | [Prism Hollow · Radiance](https://qsolkcb.github.io/2DLab/#lighting) | [Ember Harbour · Storm](https://qsolkcb.github.io/2DLab/#graphics) |
| --- | --- | --- |
| ![Two-link arm reaching between four marked poses above the rooftops](docs/animation-director.webp) | ![Split view of crystal lighting and glow on the robot in Prism Hollow](docs/prism-hollow.webp) | ![Clear and stormy views of the same pier at frame 124 with rain and crate debris](docs/ember-harbour.webp) |

## Explore v2.0.0

**Why did that jump miss?** Open [Skyline Relay](https://qsolkcb.github.io/2DLab/#platformer) and choose **Inspect jump**. Step through two attempts side by side. One press lands on the last tick of jump grace. The other comes just 1/60 of a second later. Watch the runner’s feet and the jump decision to see why only one attempt succeeds.

| Collection | Open in your browser |
| --- | --- |
| Six playable scenes | [Skyline Relay](https://qsolkcb.github.io/2DLab/#platformer) · [Tidewatch](https://qsolkcb.github.io/2DLab/#rts) · [Ashfall Pass](https://qsolkcb.github.io/2DLab/#tactics) · [Dock Nine](https://qsolkcb.github.io/2DLab/#brawler) · [Sunset Circuit](https://qsolkcb.github.io/2DLab/#fighter) · [Starwake](https://qsolkcb.github.io/2DLab/#shooter) |
| Seven creation tools | [Sprite](https://qsolkcb.github.io/2DLab/#workshop) · [Terrain](https://qsolkcb.github.io/2DLab/#terrain) · [Graphics](https://qsolkcb.github.io/2DLab/#graphics) · [Action Editor](https://qsolkcb.github.io/2DLab/#actions) · [Light & Colour](https://qsolkcb.github.io/2DLab/#lighting) · [Pattern](https://qsolkcb.github.io/2DLab/#patterns) · [Turntable](https://qsolkcb.github.io/2DLab/#turntable) |
| Three strategy games built with the SDK | [Field Command](https://qsolkcb.github.io/2DLab/#command) · [Base Command](https://qsolkcb.github.io/2DLab/#base) · [Tactical Command](https://qsolkcb.github.io/2DLab/#tactical) |

**Try a first edit.** Open the [Sprite Workshop](https://qsolkcb.github.io/2DLab/#workshop), change the Relay Courier’s scarf and choose **Play in Skyline**. Your edit appears on the rooftops. Save the project before closing the tab.

[SDK examples](https://qsolkcb.github.io/2DLab/examples/sdk/) · [API guide](docs/SDK.md) · [Software index and source pins](docs/INDEX.md) · [Apache 2.0](LICENSE) · [Credits](NOTICE)

## What’s new in v2.0.0

| Try this | What to look for |
| --- | --- |
| [Sprite Workshop](docs/WORKSHOP.md#animation-foundry) → Animation Foundry and Director | Line up the courier’s feet with onion skins, adjust cel timing and preview a two-link arm moving between poses. |
| [Action Editor](docs/ACTIONS.md#inspect-collisions) → Inspect collisions → Fast jab | Step from tick 5 to 6. The fist crosses the defender between frames. Compare the original result with the experimental swept contact. |
| [Terrain Workshop](docs/TERRAIN.md#terrain-architect) → Review stroke | Find the first edit that blocked a route. Generate a seeded island in World Builder and save both layers before exporting merged terrain. |
| [Graphics Workshop](docs/GRAPHICS.md) → Ember Harbour | Inspect an impact, compare Canvas and WebGL 2 pier rendering, or mix two particle emitters with weather and watch debris send waves across the water. |
| [Light & Colour](docs/LIGHTING.md#pixel-lighting-engine) → Radiance | Move the lamp behind the sprite, isolate the glow and export a map of the light blockers. |
| [Field](docs/FIELD.md), [Base](docs/BASE.md) and [Tactical Command](docs/TACTICAL.md) | Plan coordinated scout routes, forecast spending or preview two squad orders and the opponent’s likely reply. |
| Sound Engine below any of the six scenes | Replay sound cues, move the stereo listener and save a WAV. Sound starts muted. |
| [SDK examples](https://qsolkcb.github.io/2DLab/examples/sdk/) → Scene replay and Project inspector | Branch a scene replay and compare up to four saved projects on one timeline. Each keeps its own simulation rate. |

**Upgrading from v1.0.0?** The application is now v2.0.0. The [SDK](docs/SDK.md) remains at **1.0.0** with the same `sdk/v1/index.mjs` entry point. Sprite v1 and Terrain v1 still support exchange with VANILLAJS Sprite Foundry and Level-Edit. Save Director motion and layered worlds separately to keep them editable.

## Release downloads

Choose the **offline ZIP** for the complete lab or **2DLab.html** to play and edit in one file. Both open directly in a modern browser with ES modules and import maps. No server or installation is required.

| v2.0.0 file | Bytes | What you get |
| --- | ---: | --- |
| [2DLab-candidate.zip](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-candidate.zip) | 813,962 | Offline launcher, lab, SDK, examples, project inspector and internal checksums |
| [2DLab.html](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab.html) | 1,036,984 | Standalone lab with embedded code, artwork, styles, licence and notices |
| [2DLab-SDK-1.0.0.zip](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-SDK-1.0.0.zip) | 278,654 | JavaScript module, Bun CLI, example sources and API guide |
| [2DLab-SDK-Examples.html](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-SDK-Examples.html) | 449,776 | Four runnable examples and a project inspector that works offline |
| [qualification.json](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/qualification.json) | 1,914 | Tagged build revision, tool versions, checks and artifact digests |
| [2DLab-candidate.zip.sha256](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-candidate.zip.sha256) | 86 | Checksum for the offline ZIP alone |
| [SHA256SUMS](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/SHA256SUMS) | 517 | Checksums for all six files above |

The published ZIP retains the [tagged build](https://github.com/QSOLKCB/2DLab/actions/runs/52487007990) filename `2DLab-candidate.zip` so the original checksum and verification tools work unchanged. GitHub’s automatic source archives are separate.

## Run offline

1. Download the ZIP and its `.sha256` file into the same folder. On Linux, run `sha256sum --check 2DLab-candidate.zip.sha256` there and look for `OK`.
2. Extract the ZIP **into a new folder**. It contains its own `SHA256SUMS` for the unpacked files.
3. Open **`START-HERE.html`** and choose the lab or the SDK examples. Projects stay local. Shared links open the hosted edition.

If you downloaded all seven release files, run `sha256sum --check SHA256SUMS` in the download folder. Expect six `OK` results.

### Build from source

To rebuild locally, extract the [v2.0.0 source ZIP](https://github.com/QSOLKCB/2DLab/archive/refs/tags/v2.0.0.zip) and run these commands from the folder containing `tools/`. The standalone builder uses the Python standard library. The complete package also requires Bun.

```sh
# Standalone lab
uv run --no-project python tools/standalone.py

# Build the complete package twice and verify both ZIP layers
uv run --no-project python tools/candidate.py
uv run --no-project python tools/verify_candidate.py build/2DLab-candidate.zip
```

Open `build/2DLab.html` directly or extract `build/2DLab-candidate.zip` and use the launcher.

## 2DL-R018 · The Second Qualification

**Try the handoff.** In Graphics Workshop, choose **Effects → Storm** and save the mix. Load it in the SDK’s Project inspector and seek to pulse 6,200. At frame 124 you should see 168 drops and 16 crate fragments. The [four-project walkthrough](docs/r018/README.md#follow-four-projects-through-the-offline-package) adds a motion, an island and a convoy to that timeline.

The [release report](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/qualification.json) records the six checks run on [`c684563`](https://github.com/QSOLKCB/2DLab/commit/c68456334978c852c52258d2df84bbd3499beb19). Browser runs are marked `unrun` in that job. The [R018 report](docs/r018/README.md) records separate browser tests and local benchmarks. Use the published checksums above for release downloads.

Run `uv run --offline --no-project python tools/qualify.py` with Bun in a Git checkout to repeat the core checks and build the offline package.

## 2DL-R017 · The SDK Evolution

Open **Project inspector** in the [SDK examples](examples/sdk/). At pulse 700, compare Skyline Relay’s jump with the courier’s third cel. Select up to four local projects, move through their timelines together and save a JSON observation. A freshly extracted SDK kit includes the same inspector in its offline index.html.

The [engine API](docs/SDK.md#project-inspector-and-engine-sessions) and Bun inspector share one clock. Try `bun examples/inspect.mjs --at 700 original.json branch.json` with two saved replays. See the [R017 engineering report](docs/r017/README.md) for captures, costs and compatibility checks.

## 2DL-R016 · The Sound Engine

Open **Sound Engine** below any of the six games. Sound starts muted. In **Starwake**, hold Fire, pause, then move **Listener X** across the green source marker. Watch the left and right gains swap. Select **Enable sound** and **Replay cues** to hear the difference. Turn **Spatial** off for equal channels or select **Save WAV** to export the clip while muted.

[Controls, measurements and screenshots](docs/r016/README.md) · [SDK sound API](docs/SDK.md#sound-engine--sound)

## 2DL-R015 · The Artificial Intelligence Engine

In **Field Command**, choose **Line**, run the example and scrub to tick 1. Use **Plan routes** to compare independent paths with a conflict-free scout schedule. In **Tactical Command**, select **Squad planner** to preview two orders and the opponent’s likely reply. Both tools leave live play under your control.

[Cooperative routes](docs/FIELD.md#cooperative-routes) · [Squad planner](docs/TACTICAL.md#squad-planner) · [SDK](docs/SDK.md#ai-planning--ai) · [Engineering report](docs/r015/README.md)

## 2DL-R014 · The Effects Foundry

Open **Graphics Workshop → Effects**, select **Pin A** and try **Storm**. Step across **Break tick** to watch the crate split and the fragments send waves across Ember Harbour. Mix two timed emitters with rain or snow, compare the surface traces, then save the mix and playhead as JSON.

[Workshop guide](docs/GRAPHICS.md#effects) · [SDK](docs/SDK.md#effects-foundry--effects) · [Measurements and captures](docs/r014/README.md)

## 2DL-R013 · The Rendering Engine

Open **Graphics Workshop → Renderer**. Pause, pin the Canvas tilemap as A, then choose **WebGL 2** for B. Set **Tiles per draw** to 384 and select **Check B** to compare the complete frame with Canvas. Try **Lagoon** to see the shader on the pier. Canvas remains the default and fallback.

See the [renderer controls](docs/GRAPHICS.md#renderer), [SDK batch layout](docs/SDK.md#rendering-engine) and [pixel comparisons and timings](docs/r013/README.md).

## 2DL-R012 · The World Builder

Open **Terrain Workshop → World Builder** and press **Generate** to build a seeded island. Paint on two layers, rotate a copied region and compare routes in both projections. **Save world** keeps the layers. **Apply merged terrain** sends the result back to the workshop for Terrain v1 or Level-Edit export.

See the [editing guide](docs/TERRAIN.md#world-builder), [SDK contract](docs/SDK.md#world-builder) and [engineering report](docs/r012/README.md).

## 2DL-R011 · The Animation Director

Choose **Sprite Workshop → Director**. Drag the arm’s target, connect poses A–D and step through a transition with your current sprite. Save the motion separately and inspect it with `bun examples/inspect.mjs courier.director.json` using your downloaded filename.

See the [workshop guide](docs/WORKSHOP.md#animate-a-two-link-rig), [SDK contract](docs/SDK.md#direct-a-two-link-animation) and [verification report](docs/r011/README.md).

## 2DL-R010 · The Physics Engine

Open **Graphics Workshop → Physics → Impact** and select **First impact**. Step back one tick to see the approach. Pin A and increase the orange spool’s mass to compare momentum transfer. Try Pendulum, Slide and Drop to inspect constraints, friction and bounce. Physics starts off and leaves the games unchanged.

See the [controls](docs/GRAPHICS.md#physics), [headless SDK](docs/SDK.md#simulate-solid-discs) and [measurements and captures](docs/r010/README.md).

## 2DL-R009 · The Final Qualification

The [first qualification report](docs/r009/README.md) covers the six simulations, editors, strategy games, SDK and three headless browser engines. The [second qualification](docs/r018/README.md) adds cross-workshop checks and compares the extracted SDK with the source. See [Run offline](#run-offline) to reproduce the package.

## 2DL-R008 · The SDK Refinery

In [SDK examples](examples/sdk/), select **Scene replay**. Skyline Relay opens at sample 14. Mute it, seek to the end and compare the original amber path with the edited blue one. Undo the change or save the branch. Scene replay is the fourth SDK example in 2D Lab v2.0.0.

The [replay API](docs/SDK.md#scene-replay) records and branches any of the six original simulations. Open a Field Command log with `bun examples/inspect.mjs copper-strait.field.json` to compare both planners. See the [R008 report](docs/r008/README.md) for measurements, captures and compatibility checks.

## 2DL-R007 · The Intelligence Upgrade

Try **Line** in [Field Command](docs/FIELD.md#formation-orders), run the example and jump to the first time the planners disagree. Compare [30 seconds of spending](docs/BASE.md#economy-forecast) before handing Aurora to a commander. In [Tactical Command](docs/TACTICAL.md#tactical-advice), preview a ranked order and inspect its score before spending AP.

The [SDK assignment solver](docs/SDK.md#intelligence) and [R007 report](docs/r007/README.md) explain why fewer planned steps can still mean a slower convoy.

## 2DL-011 · Tactical Command

[Play Tactical Command](https://qsolkcb.github.io/2DLab/#tactical) · [Orders, cover and overwatch](docs/TACTICAL.md)

Bring three vehicles onto the docks at sunset or after dark. Capture the uplink for three points or destroy the opposing squad. Choose **Vanguard** for a race to the centre or **Warden** for a fight over firing positions.

Try **Sunset Array**. Select Kestrel, tap the upper-left violet tile and confirm the move to E6. Preview a shot at the red Mantis, then choose **Overwatch** instead. Watch what happens when the enemy crosses your line of fire. **Undo** lets you compare plans until you end your turn.

## 2DL-010 · Base Command

[Play Frostline](https://qsolkcb.github.io/2DLab/#base) · [Build orders, research and AI](docs/BASE.md)

Build a base on the ice, protect your harvesters and knock out Ember’s HQ within five minutes. Build a factory, add a reactor and put a refinery beside the northern crystals. Send Breaker tanks across the bridges or research Siege rigs to deploy long-range Mantis walkers.

Choose **Watch AI duel** to see Rush and Industry spend their own ore and build from the same starting position on opposite shores. **Take command** pauses the match and hands you Aurora’s existing base, army and queues. The battlefield stays visible so you can inspect the opponent’s decisions.

## 2DL-009 · Field Command

[Play Copper Strait](https://qsolkcb.github.io/2DLab/#command) · [Orders, navigation and replay](docs/FIELD.md)

Use five scouts to escort two harvesters across three bridges. Bring ten loads of ore home before the raiders break the convoy or the 90-second clock expires. The [SDK](docs/SDK.md) supplies terrain rules, timing and directional sprites for both sides.

Choose **Run example** and turn on **Flow arrows**. Pause at tick 14 and switch between **Individual** and **Flow field**. Both simulations have received the same rally order. Compare the paths and the search counts, then rewind and try your own destination. Save the orders as JSON to reproduce both runs offline.

## 2DL-SDK-001 · The 2D Lab SDK and public API

[Try the SDK examples](https://qsolkcb.github.io/2DLab/examples/sdk/) · [API guide and format reference](docs/SDK.md) · [Public module](sdk/v1/index.mjs)

**SDK 1.0.0** lets a game or headless tool reuse the six simulations, sprite tools, terrain, combat, lighting, graphics, patterns and directional baker. Open a Turntable ZIP in **Directional atlas** and step through the facings. Change layers to inspect depth and normals at the same pivot. The other examples play a Sprite Workshop project, replay a saved dodge route and inspect scene recordings.

```js
import {patterns, scenes} from './sdk/v1/index.mjs'

const game = scenes.create('shooter', {spread: 3})
game.step({fire: true})
const flight = patterns.compile(patterns.starter('Helix'))
console.log(game.stats(), flight.stats.closest)
```

To use the SDK in your own game, extract [2DLab-SDK-1.0.0.zip](https://github.com/QSOLKCB/2DLab/releases/download/v2.0.0/2DLab-SDK-1.0.0.zip) from the release or the portable bundle and copy `sdk/v1/index.mjs` with `LICENSE` and `NOTICE`. The kit bundles the SDK into one ES module and includes the example sources, documentation and checksums. The same path in a source checkout imports other lab modules.

To build and test the kit from source, use Bun 1.3.6 and Python’s standard library.

```sh
uv run --offline --no-project python tools/sdk.py
uv run --offline --no-project python tests/sdk_kit.py
bun examples/inspect.mjs
```

Open `build/2DLab-SDK-Examples.html` directly or extract `build/2DLab-SDK-1.0.0.zip` and open `index.html`. The inspector also accepts a project JSON file, atlas JSON file or Turntable ZIP as its first argument.

## 2DL-008 · The Turntable

[Open The Turntable](https://qsolkcb.github.io/2DLab/#turntable) · [Camera, pivots, atlas format and drawing example](docs/TURNTABLE.md)

Spin the Kestrel VTOL, Breaker tank or Mantis walker, or open a local OBJ. Bake 4 to 32 directions and compare the nearest sprite with the rotating mesh. Try **Silhouette**, switch from eight directions to sixteen, then **Snap** to align the two views.

Drag the sprite to set a common pivot. **Export atlas** saves the colour sheet, optional depth and normal maps, and JSON placement data in one ZIP. Use **Sprite Workshop project** for an editable indexed copy.

## 2DL-007 · The Pattern Workshop

[Open Pattern Workshop](https://qsolkcb.github.io/2DLab/#patterns) · [Starveil experiments, measurements and file format](docs/PATTERNS.md)

Combine projectile fans, spirals, safe corridors and bullet hell rings. Choose **Fly route** and dodge with WASD, arrows or a drag. **Replay** follows the same flight through every edit. Save the settings and route together in one local JSON file.

Try **Helix**. Raise **Turn per volley** from 13° to 14° and click **First hit**. The original route clears the nearest shot by 1.96 pixels. The extra degree puts it in contact at tick 285.

## 2DL-006 · The Light & Colour Workshop

[Open Light & Colour Workshop](https://qsolkcb.github.io/2DLab/#lighting) · [Prism Hollow experiments and measurements](docs/LIGHTING.md)

Drag the lamp around Lumen 06. Watch the highlights cross the helmet, then paint a pool of light on the ground and move the lamp again. Try a five-colour ramp, change the rim light and lift the robot off its contact shadows.

Choose **Pin A**, switch **Ramps** to **Glacier** and set **Ramp mix** to 100%. Slide between the two views or **Save pair** to export both at the same frame. **Use workshop sprite** brings your current animation into the scene. Select any of the three map previews to save the original colours, normal map or lit sprite as a transparent PNG.

For [The Pixel Lighting Engine](docs/LIGHTING.md#pixel-lighting-engine), rewind, pin A and enable **Radiance**. Set **Lamp travel** to 120 px and step through the coloured shadows. Inspect the blocker mask and glow, export the light field and measure both views. See the [R006 captures and verification](docs/r006/README.md).

## 2DL-005 · The Action Editor

[Open Action Editor](https://qsolkcb.github.io/2DLab/#actions) · [Neon Dojo controls and combat rules](docs/ACTIONS.md)

**[The Collision Laboratory](docs/ACTIONS.md#inspect-collisions)** compares the same fight under two contact rules. Choose **Inspect collisions → Fast jab** and scrub between ticks 5 and 6. The jab ends two pixels clear, yet crosses the target during the tick. Compare the tick 8 cancel and the final damage. Only the inspector runs the experiment.

Drag a hitbox or hurtbox, change active frames and try the result against a second fighter. Choose **Pin baseline** and turn off **Active here** on the opening jab’s fifth frame. Jump to **Tick 5** to see why the hit moved one tick later.

Choose **Starter**, then **Combo test**. The jab, cross and uppercut deal 32 damage across three hits. Select **08 · P1 K** and press **I** to branch into a throw. Both fighters lock until the landing, so the uppercut is rejected. **Save actions** keeps your moves, cancel windows, training settings and both input tracks in one editable file.

## 2DL-004 · The Graphics Workshop

[Open Graphics Workshop](https://qsolkcb.github.io/2DLab/#graphics) · [Harbour experiments and controls](docs/GRAPHICS.md)

Follow the Relay Courier across Ember Harbour. The same scrolling scene demonstrates parallax, indexed and RGBA bitmaps, animated tilemaps, vector curves and scanline effects. Pause, choose **Pin A**, add **CRT lines** under **Scanlines**, then drag the divider. Both sides use the same camera and animation frame. **Save PNG** captures the 512 × 288 result.

In [Particles](docs/GRAPHICS.md#particles), pin the original frame at 124 and switch on **Water spray**. Lower the limit, rewind and compare the live and dropped counts. **Measure A/B** times both views and **Save JSON** downloads the samples. The same [seeded SDK engine](docs/SDK.md#particle-engine--particles) drives sparks, smoke, rain, dust, trails and explosions. [See captures and performance measurements](docs/r004/README.md).

Edit a sprite or paint a shore in the other workshops. Return here and choose **Use workshop edits** to see both on the pier and across the water. No uploads or extra files are required.

## 2DL-003 · The Terrain Workshop

[Open Terrain Workshop](https://qsolkcb.github.io/2DLab/#terrain) · [Terrain tools and Level-Edit exchange](docs/TERRAIN.md)

Cut a channel through Beacon Narrows or raise a cliff, then reconnect the islands with bridges and ramps. Press **V** to compare the top-down and isometric views. Replay the scout’s route one tile at a time. Turn on **Review stroke** and cut the middle bridge tile at (8, 6). Inspect the 47 lost cells, apply the stroke and undo it to restore the 15-move route.

[Terrain Architect](docs/TERRAIN.md#terrain-architect) adds region fill, automatic terrain transitions, move costs, physical links and an edit history that identifies the blocking stroke. [See the comparison and exchange checks](docs/r005/README.md).

Use **New** for a blank island or Level-Edit’s Cinder Exchange. **Open** reads terrain projects, `plan/1` and `le/1` files. **Save terrain** keeps the editable artwork and objectives. **Export Level-Edit** produces a checked tile map. Where a flat grid would allow a shortcut, the exporter adds connector tiles and reports the new step count.

## 2DL-002 · The Sprite Workshop

[Open Sprite Workshop](https://qsolkcb.github.io/2DLab/#workshop) · [Tools, shortcuts and file formats](docs/WORKSHOP.md)

Give the Relay Courier a new running pose. Pick a frame, press **D** to duplicate it and draw against the cyan and pink onion skins. Change the duration, swap two colours across the loop and choose **Play in Skyline** to try it on the rooftops. The movement and collision rules stay the same.

**[The Animation Foundry](docs/WORKSHOP.md#animation-foundry)** adds first and last tick controls, one-pixel alignment, a shared foot line on the timeline and adjustable sheet packing. Assign optional idle, rising and falling poses in **Skyline poses** to compare them with the timed loop in **Inspect jump**.

You can also start with a blank grid, the Starwake Scout, seven seeded generators or a VANILLAJS Sprite Foundry project. **Save project** downloads an editable `.sprite.json` file. Save before closing the tab. The frame and sheet PNGs and companion atlas JSON are for use in games.

## 2DL-001 · First light

### Why did that jump miss?

In Skyline Relay select **Inspect jump**. Before playing, compare the last eligible grace tick with a press one tick later. Choose **Earliest buffer** and **Before / on limit** for a jump just before landing. Change Coyote time or Jump buffer in Lab controls to repeat with zero or longer windows.

During play the inspector pauses the game and opens your recent inputs. B shifts the last jump one tick later. Scrub with the slider or arrow keys on it, step ±1, replay from Start at quarter speed or go to First change. ↑ means a jump press, arrows show movement and · means neutral. Counters read before → after / configured ticks. The label above each run can show a later outcome of the press. The two views share one simulation tick. **Save report** downloads local diagnostic JSON. Closing keeps the game paused. Restart clears history.

See the [engineering report](docs/r001/README.md), [Sprite Workshop](docs/WORKSHOP.md#compare-timing-in-skyline) and [SDK](docs/SDK.md#frame-perfect-additions-in-sdk-v1).

How late can you jump after leaving a roof? Can two characters overlap on screen and still be too far apart to fight? Try a scene, pause on a frame and change one control. Each scene is a short experiment with a goal, a live readout and optional guides.

| Scene | How to play | Experiment |
| --- | --- | --- |
| [Skyline Relay · Platformer](https://qsolkcb.github.io/2DLab/#platformer) | A/D and Space. Reach the mast and try to collect eight shards. | Compare a late jump with a buffered landing. Set parallax to zero. |
| [Tidewatch · RTS](https://qsolkcb.github.io/2DLab/#rts) | Select a scout, then tap open ground at a flag’s base. Drag for a group. Q selects all. Hold three posts. | Change vision, watch paths split and redirect a moving squad. |
| [Ashfall Pass · Turn-based](https://qsolkcb.github.io/2DLab/#tactics) | Tap a reachable tile to spend a turn. Red crosses damage a scout landing there. Tap your scout to wait. | Show the following barrage and plan a route with fewer movement points. |
| [Dock Nine · Beat ’em up](https://qsolkcb.github.io/2DLab/#brawler) | WASD to move. J strikes, K hits hard, Shift guards. Clear the dock. | Pass behind an enemy, then vary the distance between your feet and theirs. |
| [Sunset Circuit · Fighting](https://qsolkcb.github.io/2DLab/#fighter?guides=1) | A/D to move. J, K and Shift as above. Counter the rival after a blocked attack. | Step through wind-up, active frames, recovery and hit stop. |
| [Starwake · Shoot ’em up](https://qsolkcb.github.io/2DLab/#shooter) | WASD, hold Space to fire and Shift for fine movement. Stop ten ships. | Change the vulnerable radius independently of the ship silhouette. |

Arrow keys also move. On the islands they move a grid cursor. Space confirms a selection or order. Touch controls appear on small screens and coarse pointers. The first input starts the action. Sound effects are optional and initially muted.

- **P** pauses, **period** steps one tick, **R** restarts, **F** expands the stage. Hold a key during a paused step to inspect movement. Leaving the window cancels input.
- **Reset** restores the scene controls. Restart keeps the current settings. **Copy link** opens a new run with those settings. It does not save play progress.
- **Save frame** exports the native 480 × 270 canvas. **Sprite sheet** exports a transparent 256 × 320 PNG with four samples per row. Rows contain the courier, two fighters, the player ship and an interceptor. Cells are 64 × 64. These are pose samples, so combat timing still belongs to the simulation.

## Run locally

To work on the source, serve the repository root and open [localhost](http://127.0.0.1:8000/). The site uses relative paths, native browser modules and Canvas 2D, with an optional WebGL 2 comparison in Ember Harbour. There are no runtime package installs, remote assets, analytics or network services.

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

## Verify and extend

The [R018 qualification report](docs/r018/README.md) records 218 passing Bun tests, 1,000 seeded matches each in Base Command and Tactical Command, and 1,647 simulation steps checked against the extracted SDK. The [earlier CI build of the same offline ZIP](https://github.com/QSOLKCB/2DLab/actions/runs/52486446713) passed the four-project handoff in headless Chromium, Firefox and WebKit on desktop and emulated touch. The report lists remaining physical-device checks and a timeout during rapid Sprite Foundry downloads.

```sh
bun test
uv run --no-project python tools/standalone.py
# Optional browser pass with an installed Chrome or Chromium binary
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/particle_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/physics_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/director_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/world_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/renderer_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/effects_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/ai_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/sound_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/architect_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/radiance_browser.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/intelligence_browser.py
```

The Bun suite checks 1,000 seeded particle queues, the six winning routes, movement and combat rules, 1,000 sprite edits, 1,000 terrain edits, the graphics calculations, 1,000 action replays through JSON, 1,000 lighting combinations, 1,000 pattern replays, 1,000 directional bakes, 1,000 Field Command route comparisons and 1,000 Base Command construction and refund cycles. Tactical Command checks every open sight line against an independent intersection test. Run `bun tests/base_soak.mjs` or `bun tests/tactical_soak.mjs` separately for 1,000 seeded matches in each game. The browser pass serves the project under `/2DLab/`, checks desktop and touch layouts, verifies downloads and opens the portable build offline. It compares 1,000 pairs of rendered harbour frames and both halves of the lighting export pixel by pixel. It also records keyboard and touch dodge routes and checks the reopened flight against the original frame. It unpacks Turntable exports and compares each atlas cell with its preview. Both [Sprite Foundry](docs/WORKSHOP.md#check-the-exchange) and [Level-Edit](docs/TERRAIN.md#check-the-exchange) have optional checks against local copies of the original tools.

Start in [the scene catalogue](src/labs.mjs). Each entry supplies a fresh state, one update, settings, controls and measurements. Keep the simulation independent of Canvas, add the renderer in [the browser entry point](src/app.mjs), then include a legal win and a failure or boundary case in [the tests](tests/labs.test.mjs).

The isometric boards use projected ground coordinates and depth sorting. Scouts can pass through one another. Fog is a visibility exercise. Tidewatch has no opponent economy. Ashfall checks damage on the landing tile. Dock Nine and Sunset Circuit use a ground lane and forward reach. Neon Dojo uses per-frame rectangles in its own simulation.

Original scenes and artwork by QSOL-IMC. VANILLAJS and Level-Edit sources are credited in [NOTICE](NOTICE).
