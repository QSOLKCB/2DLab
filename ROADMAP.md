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

## 2DL-SDK-001 · The 2D Lab SDK and public API

[SDK v1](docs/SDK.md) exposes the six simulations and reusable workshop modules through one JavaScript import. The [examples](examples/sdk/) draw a Turntable atlas at its pivot, animate variable-duration cels and replay a recorded dodge route. The command-line inspector reads local workshop files. The kit test extracts a standalone module and runs two consumers outside the checkout. Browser checks compare all three examples on the Pages path and offline.

## 2DL-009 · Field Command

[Copper Strait](docs/FIELD.md) runs individual paths and shared flow fields against one order log. Five scouts escort two harvesters through a contested crossing. Raiders patrol, pursue contacts and call in reinforcements. Switch views to compare friendly searches, cells visited, blocked movement, squad arrival, current visibility and ore deliveries. Checks cover 1,000 route comparisons, legal moves, fog, convoy outcomes, replay and desktop and touch controls.

## 2DL-010 · Base Command

[Frostline](docs/BASE.md) adds an RTS economy and base building on SDK terrain. Place factories, reactors, refineries, relays, labs and turrets. Manage deliveries, power and reserved supply while researching production or siege upgrades. Fight Rush or Industry, or watch the two commanders spend their own ore and take over mid-match. Checks cover both winning openings, factory congestion, power loss, refunds and 1,000 seeded matches.

## 2DL-011 · Tactical Command

[Tactical Command](docs/TACTICAL.md) brings turn-based squad combat to two isometric docks. Preview movement, directional cover, sight lines and overwatch reactions before confirming an order. Fight Vanguard or Warden for the uplink or eliminate the opposing squad. Checks compare sight lines with an independent geometric calculation and exercise 1,000 seeded skirmishes.
