# 2D Lab roadmap

## 2DL-001 · First light

Six playable scenes, native pixel artwork, a shared clock, pause and frame advance, adjustable controls, copyable settings, frame and sprite exports, portable HTML and executable checks.

## 2DL-002 · The Sprite Workshop

[Edit an animation](docs/WORKSHOP.md), swap its palette, compare adjacent poses and play the loop in Skyline Relay. The exchange test checks project bytes and atlas metadata against VANILLAJS Sprite Foundry. Sprite v1 has no pivot field, so Skyline derives a common baseline from the whole loop and leaves the file format unchanged.

## Proposed experiments

| Mission | Experiment | Evidence to collect |
| --- | --- | --- |
| 2DL-003 · Terrain workshop | Paint coastlines, ramps, cliffs and bridges. Import a small Level-Edit plan and compare top-down and isometric views. | Verify walkability, tile picking, draw order and path costs on both views. |
| 2DL-004 · Field command | Compare per-unit paths and shared flow fields with scouts, harvesters and opponents. | Track searches, blocked ticks, group arrival time and fog visibility over the same order log. |
| 2DL-005 · The action editor | Draw hurtboxes, register active frames and branch into cancels or throws. | Replay recorded inputs and identify the first differing combat tick. |
| 2DL-006 · Light and colour | Compare painted light, normal-mapped sprites, palette ramps, rim light and contact shadows. | Export matched frames and record the cost of each pass on a named device. |
| 2DL-007 · Pattern workshop | Author projectile fans, spirals and safe corridors with a local data file. | Measure peak live shots, closest approach and a replayable route through each pattern. |
| 2DL-008 · Turntable | Bake original 3D models into directional sprites, with optional depth and normal layers. | Check pivots, atlas size and silhouette changes against the original views. |

These are proposals. Cross-repository formats need a round-trip test before a compatibility claim.
