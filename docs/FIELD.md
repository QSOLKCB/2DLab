# 2DL-009 · Field Command

[Play Copper Strait](https://qsolkcb.github.io/2DLab/#command) · [SDK v1](SDK.md)

Five scouts, two harvesters and a cyan depot start on the western island. Deliver **10 ore in 90 seconds**. A full hold carries one load. If both harvesters fall, the convoy is lost. A timeout ends the mission even with loaded harvesters still on the road.

## Try the crossing

1. Choose **Run example**. The five scouts rally immediately east of the large crystal deposit. The harvesters mine on their own.
2. Enable **Flow arrows**. The arrows point downhill through the first selected unit’s current distance field. Dotted routes show planned travel. A blocked cell may force a detour.
3. Pause and scrub to tick 14. Switch between **Individual** and **Flow field**. Both runs have received one identical order. Watch the positions diverge near the eastern end of the bridge.
4. Let the convoy finish. Choose **Finish individual run** if the other convoy still has time left. Try **4×** for the return journeys.
5. Rewind to the opening and change the rally point. Parking scouts in the loading bay can force the trucks to take a long detour. Try the northern crossing and compare the delivery times.

### Formation orders

Choose **Line** or **Wedge** before ordering at least two scouts. **Run example** uses that choice too. A line spreads north and south. A wedge trails the point opposite the east or west advance. Gold outlines under **Routes** show the latest assigned slots. Scouts can break formation while moving. A single survivor follows the ordinary rally rules.

**Convoy analysis** counts scouts on their own slots and shows the combined shortest walking distance at order time. Moving units can add delays. With raids on, try Line, wait for **First split** and jump to tick 13. Toggle planners to inspect the first friendly position difference. The first scout listed in ID order with a difference gets named if several units split together. Watch the loaded trucks and compare the [delivery results](r007/README.md).

Both planners pay for one reverse search per slot to price the assignments. Flow reuses those distances for navigation. Individual computes routes separately. Rally area keeps its original shared goals and remains the default.

### Controls

| Action | Mouse, touch or keyboard |
| --- | --- |
| Select | Tap a unit or drag a box. Shift toggles one unit or extends a box selection. The two squad buttons select living members. |
| Select by role | 1 selects scouts, 2 selects harvesters, A selects all. |
| Give an order | Tap a destination. Right-click forces an order on an occupied cell. Arrow keys move the cursor, Enter acts and Shift + Enter forces an order. |
| Move scouts | Tap open ground or a bridge. Scouts fire automatically. A group spreads over a small neighbourhood. A single scout targets one exact open tile. |
| Direct harvesters | Tap a gold seam to assign it or the cyan depot to recall the trucks. Loaded trucks deliver before switching mines. They resume work after returning home. |
| Inspect | P toggles play, period steps one tick, F expands the map. Opening the guide or leaving the lab pauses it. |
| Start again | Replay starts from tick zero with the same orders. R clears orders. Run example loads the escort and enables raids. Changing Enemy raids restarts the log. |

An order at the starting position starts play. During a pause later in the run, orders queue for the next tick. Scrubbing and then giving a new order discards the later branch. Save a log before experimenting if you want to keep both strategies.

## Rules and visibility

- The simulation advances at four ticks per second. Scouts can move one tile per tick. Harvesters and raiders move on alternate ticks. Trucks spend six mining ticks per load. The western seam supplies four loads, then trucks redirect to the eastern seam. The eastern supply covers the rest of the mission.
- Cliffs, water, structures and mine footprints block movement. Adjacent cells serve as loading bays. Trees on low ground are passable. The bridge decks allow travel along their length. The two centre lanes have no lateral edges.
- The map is surveyed in advance. Unseen ground is dark, explored ground stays dim, and enemies appear only in current sight. Scouts see five tiles, trucks three and the depot four. Sight uses Euclidean distance without terrain occlusion. The **Fog of war** switch is an observer view. It changes rendering only.
- Four hostile walkers patrol, then raid the western depot in staggered groups. They detect contacts within five tiles and pursue the last known tile after losing contact. At 30 and 50 seconds, each free reinforcement pad next to the red base supplies another walker.
- Scouts and walkers engage targets within three tiles, firing at most once per second. Shots resolve simultaneously. Scouts deal two damage, walkers one. Scouts have 13 health, harvesters six and walkers seven. Scouts follow movement orders while firing. Walkers stop to shoot.

## Reproduce the comparison

[The client](../src/field-command.mjs) drives two independent [simulation states](../src/field.mjs) with the same fixed clock and tick-indexed orders. Selecting a column changes the displayed state. A unit lost in one run can still receive an order in the other. A finished simulation freezes while its counterpart can continue.

Both planners use the [same four-neighbour graph](../src/field-paths.mjs). Every edge costs one step. Individual routing runs breadth-first search from each unit and stops at the first reachable goal. Shared routing floods backwards from all goal cells. Every member can descend the same distances, including alternate equally short exits. Returning trucks reuse fields for their destinations.

Each movement attempt reserves one free destination. Units closer to their goal move first, then lower unit IDs. Followers can enter vacated cells. Units cannot overlap or exchange cells head-on. A blocked unit retries around traffic after two failed attempts. Loaded harvesters wait an extra attempt so empty vehicles yield first. A shared order needs at most one new flood per tick. Planners account for their own units and detected enemies. Narrow passages can still jam if a unit is ordered to hold the only exit.

| Counter | Meaning |
| --- | --- |
| Searches | Friendly route searches or field builds, including reroutes and mining trips. AI searches are excluded. |
| Cells visited | Total dequeued cells in those searches. Building a field can visit more cells than a short individual path. |
| Blocked ticks | Unsuccessful friendly movement attempts summed over units. Mining, idle time and slower movement cadence do not count. |
| Squad arrival | Elapsed seconds from the latest scout order through the tick when all assigned scouts reach their goal region. A dash means no complete arrival, including casualties. |
| In sight | Percentage of all 345 cells currently visible, including water. |
| Ore delivered | Loads deposited, excluding cargo in transit. |

The included escort produced the following outcomes with raids enabled. These counts describe this order log. They do not measure CPU performance.

| Planner | Searches | Visited | Blocked | Arrival | 10th delivery |
| --- | ---: | ---: | ---: | ---: | ---: |
| Individual | 38 | 2,773 | 35 | 6.25 s | Tick 255 · 63.75 s |
| Flow field | 9 | 1,616 | 18 | 5.75 s | Tick 251 · 62.75 s |

## Order files

**Save log** writes a local JSON document. **Open log** validates it and returns to tick zero. The complete example is below.

```json
{"format":"qsol.2dlab.field.v1","raids":true,"orders":[{"tick":1,"ids":[0,1,2,3,4],"to":178}]}
```

Use integer ticks 1–360 in nondecreasing order. Orders on the same tick apply in array order. IDs 0–4 are scouts and 5–6 are harvesters. Each list is nonempty and has no duplicate IDs. A destination is a reachable ground cell, mine or base. The index is `y * 23 + x` from zero at the top left. The example targets column 17, row 7 in zero-based coordinates. Up to 512 orders and 64 KiB of UTF-8 JSON are accepted. The reader rejects extra fields. Invalid files leave the active orders intact.

For a headless comparison, pass the saved JSON text or bytes to [SDK replayField](SDK.md#field-command-logs). For example, `replayField(bytes,'individual',13)` returns the friendly positions after 13 ticks, together with delivered ore and navigation counters. Run `bun examples/inspect.mjs copper-strait.field.json` to inspect both planners through the end.

This is a Field Command replay format. Use its `parse` function for logs. It stores intent and the raid setting. It omits derived paths, hidden positions, selection, playback speed and view preferences. For exact replay across releases, keep the corresponding lab build with the log.

Orders that specify a shape save as `qsol.2dlab.field.v2`. In v2 a scout group order may add `"shape":"line"` or `"shape":"wedge"` with at least two scout IDs. All other limits stay the same. V1 exports remain unchanged for ordinary rallies. Keep an R007 or later reader for shaped logs. Reopening starts the next order selector at Rally area and preserves recorded shapes.

## Integration and checks

The simulation uses `terrain.validate` and `terrain.connects` from [the public SDK](../sdk/v1/index.mjs). Rendering uses `terrain.projection`, bakes the Kestrel, Breaker and Mantis through `turntable`, then uses `directionFrame` and `drawFrame` for each heading. The clock is the SDK’s `FixedClock`. All assets and logic run locally.

```sh
bun test tests/field.test.mjs
uv run --offline --no-project python tools/standalone.py
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/browser.py
```

The Bun tests compare 1,000 route and field pairs, check movement reservations, visibility, ore conservation, wins and losses, and replay recorded inputs with different render cadences. The browser pass exercises selection, scrubbing, branching, file round trips, view switching and replay on the Pages path and in the portable build.

## Cooperative routes

Choose **Line**, run the example and scrub to tick 1. Select **Plan routes** under Convoy analysis. The preview pauses the live game at the current positions. Use the second slider to advance just the proposed schedule. A step is one scout move or wait (¼ second). Colours and numbers identify scouts. Outlined squares show assigned goals.

At step 3, toggle **Independent paths**. A red exclamation mark shows where scouts would collide. The counts above the map cover the entire schedule. The readout below counts affected scouts at the selected step. Each S-number points to that scout’s arrival step. Switch back to see how the routes avoid sharing a tile or exchanging places head-on.

This is a scout-only forecast on static terrain. It ignores haulers, enemies, combat and future orders. Live play continues to use the selected flow or individual policy. Moving the main timeline clears the preview. You can plan again after either side of a replay comparison diverges. The 48-step search may miss a feasible schedule.
