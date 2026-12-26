# 2D Lab roadmap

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

## Next after the Turntable merge · 2DL-SDK-001

The next pull request will introduce the **2D Lab SDK and public API**. The proposed first release will give other games a versioned JavaScript entry point for the reusable lab modules, format readers, API documentation and small examples that work offline. Start with an example that loads a Turntable atlas, selects a facing and draws it at its pivot. Check compatibility with existing project files and exercise the public imports from outside the lab UI.

## Other proposed experiments

| Mission | Experiment | Evidence to collect |
| --- | --- | --- |
| 2DL-009 · Field command | Compare per-unit paths and shared flow fields with scouts, harvesters and opponents. | Track searches, blocked ticks, group arrival time and fog visibility over the same order log. |

These are proposals. Cross-repository formats need a round-trip test before a compatibility claim.
