# 2D Lab roadmap

## Second development programme · After the refinement phase

PR #23 completed the R009 automated qualification work. The [physical checks and release decisions](docs/r009/README.md) remain open. A possible v1.1.0 still needs separate approval. Keep the six original simulations, existing workshops and offline formats as the foundation.

| Mission | Scope | Status |
| --- | --- | --- |
| 2DL-R010 · The Physics Engine | Rigid bodies, momentum, friction, restitution and constraints | [Implemented for solid discs and one fixed rod](docs/r010/README.md) in Ember Harbour and the SDK |
| 2DL-R011 · The Animation Director | Animation graphs, transitions, skeletal animation and inverse kinematics | [Implemented for timed graphs and two-link rigs](docs/r011/README.md) in the Sprite Workshop and SDK |
| 2DL-R012 · The World Builder | Layered terrain, procedural generation and advanced map editing | [Implemented for two layers, seeded islands and rectangular stamps](docs/r012/README.md) in the Terrain Workshop and SDK |
| 2DL-R013 · The Rendering Engine | GPU acceleration, batching, shaders and rendering comparisons | [Implemented for the Ember Harbour pier](docs/r013/README.md) with WebGL 2 instancing and a Canvas reference |
| 2DL-R014 · The Effects Foundry | Composable particles, weather, fluids and destruction | [Implemented in Ember Harbour and the SDK](docs/r014/README.md) for two emitters, rain, snow, surface waves and a breakable crate |
| 2DL-R015 · The Artificial Intelligence Engine | Cooperative navigation, behaviour trees and tactical planning | [Implemented for scout schedules and two-order tactical previews](docs/r015/README.md) in Field Command, Tactical Command and the SDK |
| 2DL-R016 · The Sound Engine | Spatial audio, procedural effects and deterministic sound events | [Implemented across all six simulations and the SDK](docs/r016/README.md) with stereo panning, cue replay and WAV export |
| 2DL-R017 · The SDK Evolution | Unified reusable engine architecture and portable tooling | [Implemented for all existing SDK project readers](docs/r017/README.md) with shared timeline sessions, an offline inspector and Bun reports |
| 2DL-R018 · The Second Qualification | Integration, compatibility, benchmarking and release preparation | [Automated qualification implemented](docs/r018/README.md) · physical checks and release approval open |

R010 keeps the physics layer off by default. Continuous collision guarantees, polygons, linked joints and exact solutions for simultaneous contacts remain outside this implementation. Physical touch, GPU and display timing checks remain open. Retain the unfinished priorities below.

R011 exposes four editable poses in the workshop and up to 32 through the SDK. Conditional transitions, multi-chain skeletons, mesh deformation and baking motion into cels remain open. Physical touchscreen and native Safari checks are outstanding.

R012 keeps editable layers in a separate world file. Terrain v1 and Level-Edit receive a merged map. Arbitrary layer stacks, larger maps, physical touch and native Safari qualification remain open.

R013 can submit all 384 pier tiles in one WebGL 2 draw. The rest of the scene stays on Canvas. Physical GPU timings, display latency, native Safari, physical touch and deployed Pages checks remain open. The measured SwiftShader path was slower than Canvas with readback.

R014 simulates a one-dimensional water surface. Weather and crate fragments land on a fixed plane. Volume flow, buoyancy, arbitrary fracture, physical touch, GPU timing, native Safari and deployed Pages verification remain open.

R015 adds scout-only cooperative previews and a synchronous behaviour tree. Live movement and opponent policies stay unchanged. Exhaustive fallback covers two agents on up to 64 cells. Larger formations can miss valid schedules. Dynamic traffic, full-turn search, physical touch, native Safari and deployed Pages checks remain open.

R016 keeps live sound optional. Spatial effects use screen coordinates and a horizontal listener control. Export uses the 60 Hz event timeline. Device output timing, physical speaker and headphone checks, native Safari, physical touch and deployed Pages verification remain open. The current scope excludes room acoustics, occlusion and surround output.

R017 aligns up to four local projects without changing native simulation rates or project formats. Reports are read-only observations. Shared editing, automatic retiming and playback of combined projects remain outside scope. See R018 for browser coverage.

### 2DL-R018 · The Second Qualification

The [qualification runner](tools/qualify.py) compares the extracted SDK with source, checks both layers of the offline ZIP and records the requested checks separately from the package. The [report](docs/r018/README.md) covers the first-import fix, six scenes, workshop handoffs, reproducibility and comparisons with R009. Deployed main passed smoke checks through R017. Repeat the Pages checks after this change deploys.

The rapid shared-tab Sprite Foundry exchange still timed out on download 21. Isolated and paced runs passed. Native Safari, physical multitouch and keyboard interruptions, GPU presentation, allocation profiling, speaker and headphone timing and a separate release decision remain open. No version change or publication is part of R018.

## The refinement phase · After v1.0.0

The first upgrade should let a player answer **“Why did that jump miss?”** from a single paused frame. Start with Skyline Relay. Reuse the same way of inspecting a tick in Neon Dojo and the workshops. The items in this section are proposals for the existing [scenes and tools](README.md).

### First · Trace a jump from input to landing

- [x] Extend the [jump-window tests](tests/labs.test.mjs) into two short replayable runs. Press jump one tick before, on and after the last allowed late jump. Repeat around the earliest buffered press before landing. Include a zero-length window.
- [x] Show the input edge, remaining grace and buffer ticks, feet position, vertical speed, contacted platform and reason the jump was accepted or discarded. Let the player step between the compared ticks.
- [x] Use the same inputs with a short and a long animation hold. The landing tick and collision body should agree even when different cels are visible. Test brushing a roof corner and landing at high downward speed.
- [x] Replay from the start, step manually and reload offline. Save the smallest failing input if the first contact or jump decision differs. Check keyboard release on blur and touch cancellation while paused.

A useful first review shows the last successful jump and first failed jump side by side, with the deciding value highlighted. Keep any change to movement tuning in a separate comparison.

### 2DL-R001 · Frame Perfect

Implemented for Skyline Relay and Sprite Workshop. [Engineering evidence and captures](docs/r001/README.md) cover the original movement rules, short comparisons, recent input recording, manual and offline replay, contact diagnostics and animation timing. The four checks above describe the tested scope. The first Starveil baseline run exposed a same-tick repaint race in browser verification. The pixel assertion remains in place.

Outstanding qualification includes physical keyboard and multitouch interruptions, Safari and Firefox, real GPU presentation times, heap allocation profiling and a deployed Pages smoke test. The browser checks use loopback under the Pages prefix and emulated devices. Only the latest two 120-tick blocks are kept. Exported reports are diagnostic JSON with no in-app importer. Live history uses current artwork and visual options. Sweeps do not change collision resolution. General-purpose replay remains open.

### 2DL-R002 · The Animation Foundry

[Sprite Workshop](docs/WORKSHOP.md#animation-foundry) now combines neighbouring poses, the loop foot line and per-cel hold times on one timeline. Edit alignment, inspect a hold's first and last 60 Hz ticks, configure atlas packing and try optional idle, rise and fall poses in Skyline. The [SDK](docs/SDK.md#animation-foundry--spritessequence) exposes the same spans and anchor. [Verification and captures](docs/r002/README.md) cover the held stride and airborne pose, first-loop tick boundaries, Sprite v1 interchange and offline playback.

Pose choices are tab-local and follow slot numbers. Animated transition blending, persisted state graphs and manual pivot fields remain outside Sprite v1. Physical devices, other browser engines, deployed Pages and GPU timing still need qualification. The remaining proposals below are future work.

### 2DL-R003 · The Collision Laboratory

[Neon Dojo](docs/ACTIONS.md#inspect-collisions) now compares the existing end-box rule with experimental continuous detection over adjacent live frames. Scrub the path and inspect first differences, damage, cancel decisions, throws, grid candidates, layer filters and art coverage. The [portable SDK](docs/SDK.md#collision-laboratory--collision-and-actions) exposes moving rectangles, spatial partitioning, pair filtering and binary masks. [Measurements, captures and reproduction](docs/r003/README.md) include the independent merged-source replay comparison.

The editor and games retain their original collision rules. Swept contact resolution at fractional times, rotated shapes and swept pixel masks remain outside this experiment. Physical devices, other browser engines, GPU presentation and deployed Pages still need qualification.

### 2DL-R004 · The Particle Engine

[Ember Harbour](docs/GRAPHICS.md#particles) now offers seeded spray, sparks, smoke, rain, dust, trails and explosions. Pin one view, edit the other, rewind, inspect pool occupancy and dropped requests, then measure both at one tick. The [SDK](docs/SDK.md#particle-engine--particles) provides bounded, seekable emitters. [Evidence and captures](docs/r004/README.md) include the disabled renderer comparison against the merged R003 source.

R004 supported one effect per side. R014 adds a second emitter and separate weather. Its CPU measurements exclude presentation and continuous playback costs. Physical touch and GPU measurements, heap profiling, Firefox, Safari and the deployed Pages URL still need qualification. JSON exports record measurements only. Gameplay and project formats are unchanged.

### 2DL-R005 · The Terrain Architect

[Terrain Workshop](docs/TERRAIN.md#terrain-architect) can hold a stroke for review, highlight lost and gained cells, identify the edit that first closed the current route and revisit history in either projection. Region fill and automatic beach and cliff transitions use the existing tile symbols. The [SDK](docs/SDK.md#terrain-architect) exposes edge masks, fill, move costs and reach comparisons. [Evidence and captures](docs/r005/README.md) cover Beacon Narrows, seeded edits and the Level-Edit CLI round trip.

History is local to the editing session. Transition masks use four neighbours. Distance labels can overlap at small scales. Zoom in or inspect one tile. Physical devices, other browser engines, GPU presentation and deployed Pages remain unverified.

### 2DL-R006 · The Pixel Lighting Engine

[Prism Hollow](docs/LIGHTING.md#pixel-lighting-engine) now offers a movable or sweeping lamp, coloured crystal light, normal-based gloss, sprite emission, glow propagation and silhouette shadows. Compare and time both views at a single tick. Inspect or export the field, blockers and glow distance. The [portable SDK](docs/SDK.md#pixel-lighting-engine) exposes the calculations. [R006 evidence](docs/r006/README.md) includes ray checks and disabled-frame comparisons with the merged source.

The optional pass samples sprite coverage on a 128 × 72 grid. Fine details can fall between samples. The scenery does not block rays. Local glow approximates scattering and can cross the silhouette. Physical devices, other browser engines, GPU presentation, heap profiling and deployed Pages remain open.

### 2DL-R007 · The Intelligence Upgrade

[Field Command](docs/FIELD.md#formation-orders) compares individual routing and flow fields with assigned lines and wedges. Jump to the first positional difference. [Base Command](docs/BASE.md#economy-forecast) forecasts both spending policies alongside manual orders. [Tactical Command](docs/TACTICAL.md#tactical-advice) ranks and explains previews. The [SDK](docs/SDK.md#intelligence) now assigns distinct goals on directed graphs.

[R007 evidence](docs/r007/README.md) records two timeouts with individual routes. Assignment minimises static walking distance. Traffic, simultaneous arrival, global tactical search and adaptive replanning remain open. Shaped orders require a v2 reader. Physical touch, other engines, GPU presentation, heap profiling and deployed Pages remain unverified.

### 2DL-R008 · The SDK Refinery

[SDK v1](docs/SDK.md#scene-replay) now records and validates inputs for all six scenes. Rewind a private simulation, branch at a sample and save the new inputs. [Scene replay](examples/sdk/) demonstrates the same public API in the checkout and extracted kit. The file reader and headless inspector also accept both [Field Command formats](docs/SDK.md#field-command-logs). [R008 evidence](docs/r008/README.md) covers seeded playback, merged-source equivalence, export compatibility and package cost.

Replay v1 uses fixed settings for up to 2,400 samples. Mid-run setting changes, cross-revision migrations, physical touch, GPU and heap measurements, other browser engines and deployed Pages remain open. The current source retains the SDK v1 version constant. Use the matching build for playback.

### 2DL-R009 · The Final Qualification

The [qualification report](docs/r009/README.md) records the automated checks for R001–R008, timing and heap observations, and an [offline candidate builder](tools/candidate.py). A control that loses pointer capture now discards its unsampled press. All six recordings matched through six simulated display rates. Chromium, Firefox and WebKit exercised the project path, the extracted candidate and SDK examples. The deployed Chromium run covered merged main before R009.

These results update the browser gaps in the earlier mission notes only for the tested paths. Physical multitouch and keyboard interruption, Safari on Apple hardware, GPU presentation, allocation profiling, long-running memory behaviour and post-merge Pages verification remain open. The Sprite Foundry exchange passed in isolated sessions. A repeated download timeout in the shared-session test remains under investigation. Release approval, versioning and publication are separate decisions.


### Next · Improve the tools that feed the scenes

| Where | Proposed edit | How to check it |
| --- | --- | --- |
| R002 delivered · [Sprite Workshop](docs/WORKSHOP.md) and [SDK animation](examples/sdk/animation.mjs) | Overlay neighbouring poses, the shared foot line and the cel duration on the same timeline. | Edit a held stride and an airborne pose. Compare the first and last tick of each cel in the editor, Skyline and the extracted SDK. Keep Sprite v1's existing pivot convention and byte-preserving exchange. |
| R003 delivered · [Neon Dojo](docs/ACTIONS.md) | Draw the swept path of a fast hitbox between two ticks as a diagnostic. | Compare edge contact, a one-pixel gap, a side switch and a throw. Pin the current rules before experimenting with swept hits. Explain any changed damage or cancel tick. |
| R005 delivered · [Terrain Workshop](docs/TERRAIN.md#terrain-architect) | Highlight which brush stroke first cut off the exit. Preview the changed reachable area before committing. | Break the Beacon Narrows bridge at (8, 6), undo it and restore the 15-move route. Repeat in both projections and reopen through Level-Edit. |
| R004 delivered · [Ember Harbour](docs/GRAPHICS.md#particles) | Try a seeded spray layer with a fixed particle limit, using the existing comparison wipe. | Count live and dropped particles and compare render times at the same frame. Rewind to the same spray pattern. With the effect disabled, reproduce the original pixels. |
| R006 delivered · [Prism Hollow](docs/LIGHTING.md#pixel-lighting-engine) | Compare light fields and animated sprite occlusion. | Rewind the sweep, inspect coloured shadows and time both views. With Radiance off, match the original pixels. |

### Before sharing a revision

Exercise each changed editor with a mouse and touch, undo a change and open its export in a fresh offline session. Keep the [SDK kit check](tests/sdk_kit.py) outside the checkout. Extend the relevant 1,000-case replay or image comparison with a failing seed when one is found. Report simulation differences separately from rendering cost, with the browser and device used.

The following milestones describe the v1.0.0 starting point.

## 2DL-001 · First light

Six playable scenes, native pixel artwork, a shared clock, pause and frame advance, adjustable controls, copyable settings, frame and sprite exports, portable HTML and executable checks.

## 2DL-002 · The Sprite Workshop

[Edit an animation](docs/WORKSHOP.md), swap its palette, compare adjacent poses and play the loop in Skyline Relay. The exchange test checks project bytes and atlas metadata against VANILLAJS Sprite Foundry. Sprite v1 has no pivot field, so Skyline derives a common baseline from the whole loop and leaves the file format unchanged.

## 2DL-003 · The Terrain Workshop

[Paint a coastal map](docs/TERRAIN.md), connect a plateau with a ramp and test a bridge in two projections. Inspect the shortest walk, then exchange a level with Level-Edit. The tests compare tile picking, route cost, relay order, room labels and survey results.

## 2DL-004 · The Graphics Workshop

[Ember Harbour](docs/GRAPHICS.md) uses the Sprite Workshop loop on the pier and a Terrain Workshop coastline across the water. Pin one set of controls and wipe between two renderings of the same frame.

| Experiment | Controls | What to compare |
| --- | --- | --- |
| Parallax scrolling | Set relative speeds, wrapping and pixel snapping for clouds, hills, docks, pier and foreground. | Freeze on a layer boundary and inspect seams and camera jitter. |
| Bitmap graphics | Compare indexed and RGBA pixels, palette cycling, dithering and nearest-neighbour scaling. | Inspect native pixels, transparency and source bytes at the same zoom. |
| Tilemaps and animated tiles | Rebuild the pier from repeating tiles and animate the water. | Compare the full bitmap with the tile atlas and tile indices. |
| Vector graphics | Draw a buoy with paths and curves next to its bitmap version. | Zoom and rotate both silhouettes to inspect edges and detail. |
| Scanline effects | Change horizontal offsets per row for water reflections and perspective ground scrolling. | Step through the distortion and switch back to the source frame. |

The Chromium test compares 1,000 frames from the indexed sprite and tilemap against RGBA and a full pier bitmap. The live byte counts describe source data. Any timing comparison needs the browser and device recorded alongside it.

## 2DL-005 · The Action Editor

[Neon Dojo](docs/ACTIONS.md) lets you position attack and defence boxes on every frame. Set when an attack connects, which moves it can cancel into and how a throw changes sides. Record commands for both fighters and pin the original rules to find the first changed tick over the same inputs. The replay test compares every tick before and after saving and reopening 1,000 edited action sets.

## 2DL-006 · The Light & Colour Workshop

[Prism Hollow](docs/LIGHTING.md) combines a paintable light map, per-frame sprite normals, editable palette ramps, rim lighting and contact shadows. Use the same animation in both views, export matched frames and record the mean call time for each enabled pass on a named device. Browser tests decode the paired PNG and compare each half with its full view.

## 2DL-007 · The Pattern Workshop

[Starveil](docs/PATTERNS.md) combines projectile fans, spirals, moving safe corridors and bullet hell rings. Fly or replay a route, tune one layer and jump to peak density, minimum clearance or first contact. Six presets include clear flights. A local JSON project preserves the pattern and route. The replay test compares all 600 ticks after each of 1,000 edits.

## 2DL-008 · The Turntable

[The Turntable](docs/TURNTABLE.md) bakes the three original meshes or a local OBJ into directional sprites. Compare source and sprite silhouettes, move a shared pivot, then export a colour atlas with optional depth and normals. The tests check 1,000 directional views and the placement of every exported layer.

## 2DL-SDK-001 · The 2D Lab SDK and public API

[SDK v1](docs/SDK.md) exposes the six simulations and reusable workshop modules through one JavaScript import. The [examples](examples/sdk/) draw a Turntable atlas at its pivot, animate variable-duration cels and replay a recorded dodge route. The command-line inspector reads local workshop files. The kit test extracts a standalone module and runs two consumers outside the checkout. Browser checks compare the original three examples and the R008 scene recording on the Pages path and offline.

## 2DL-009 · Field Command

[Copper Strait](docs/FIELD.md) runs individual paths and shared flow fields against one order log. Five scouts escort two harvesters through a contested crossing. Raiders patrol, pursue contacts and call in reinforcements. Switch views to compare friendly searches, cells visited, blocked movement, squad arrival, current visibility and ore deliveries. Checks cover 1,000 route comparisons, legal moves, fog, convoy outcomes, replay and desktop and touch controls.

## 2DL-010 · Base Command

[Frostline](docs/BASE.md) adds an RTS economy and base building on SDK terrain. Place factories, reactors, refineries, relays, labs and turrets. Manage deliveries, power and reserved supply while researching production or siege upgrades. Fight Rush or Industry, or watch the two commanders spend their own ore and take over mid-match. Checks cover both winning openings, factory congestion, power loss, refunds and 1,000 seeded matches.

## 2DL-011 · Tactical Command

[Tactical Command](docs/TACTICAL.md) brings turn-based squad combat to two isometric docks. Preview movement, directional cover, sight lines and overwatch reactions before confirming an order. Fight Vanguard or Warden for the uplink or eliminate the opposing squad. Checks compare sight lines with an independent geometric calculation and exercise 1,000 seeded skirmishes.
