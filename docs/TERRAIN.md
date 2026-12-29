# 2DL-003 · The Terrain Workshop

Open [Terrain Workshop](https://qsolkcb.github.io/2DLab/#terrain) from the header. The editor runs in the offline HTML too. **Save terrain** downloads your editable project. Keep a copy before reloading or closing the tab.

## Break the crossing

1. In Beacon Narrows, press **Play route**. The scout travels from the mint flag to the gold flag in 15 moves. Pause at the bridge, then switch to **Top-down**. The scout stays on the same tile.
2. Choose **Sea** and remove the middle plank at (8, 6). The exit is now unreachable. Choose **Bridge E–W** and replace it. Rotate the brush and repaint the same tile to try the other axis.
3. Undo until the route returns. Replace the east-facing ramp at (12, 4) with grass. The cliff blocks the scout. Point a ramp east and paint it back.
4. Scrub the route or advance one tile at a time. The counter shows how many walkable cells the scout can reach before the run ends. The route length counts cardinal moves. Both views use the same map and search.

## World Builder

Open **World Builder** below the Terrain brushes. The first visit copies the current terrain. The builder keeps its own working copy across visits. Choose **Use terrain** to take a fresh copy after editing the workshop map. This replaces the builder layers and can be undone.

### Break a bridge without losing the planks

1. In Beacon Narrows choose **Detail over base**, **Rectangle** and **Sea**. Tap the centre plank (8, 6). Base still has a 15-step route. Merged is blocked. Switch between isometric and top-down to inspect the crossing.
2. Choose **Base only** to inspect or edit the lower layer. Return to **Detail over base**, choose **Reveal base** and tap the same plank. The override disappears and the route returns. **Highlight detail** marks every override, including a replacement identical to its base tile.
3. Choose **Base only** and **Copy area**. Drag over the bridge. **Rotate stamp** turns the rectangle clockwise and changes the direction of ramps and bridges. Switch back to **Detail over base** and place the stamp by its top-left corner in map coordinates. Stamping copies tiles. Flags, gates, relays, rooms and survey rules stay with the base.

For a rectangle or copy, tap one tile or drag between two opposite corners. With the map focused, use arrows to move and Space to set each corner. A stamp takes one tap or Space. Escape cancels a selection. Transparent stamp cells clear detail. The entire edit must fit inside the fixed sea border. A stamp with transparency cannot be pasted onto the base. Neither layer may bury objectives under sea or magma. Rejected edits leave history intact.

### Generate an island

Choose **Generate** with width 17, height 13, seed 42, sea level 48 and pines 40%. The resulting island takes 20 steps to cross. Increase sea level to raise the threshold for dry land. A path always connects the flags. **Pines %** controls inland tree cover independently of the coastline. Sizes range from 5 × 3 to 48 × 32. The seed accepts integers from 0 through 4,294,967,295.

Generation replaces both layers. It puts beaches and pines on detail above a grass-and-sea base. Undo and redo cover the last 32 changes, including generation, imports and completed rectangle edits. The generator settings saved in a world describe its original generation. Editing the fields alone does not regenerate the map.

### Keep both layers

- **Save world** downloads `terrain.world.json` with the base, detail and recipe. **Open world** accepts this format up to 256 KiB. History, clipboard and view controls stay in the tab.
- **Apply merged terrain** copies the combined tiles to the workshop as one undoable change, even when viewing base only. This leaves the layered working copy in the builder. **Save terrain** writes the ordinary Terrain v1 project. Use **Export Level-Edit** there for a checked route. Blocked maps can still be edited and saved.
- Save the world separately before closing the tab. Terrain v1, Level-Edit and graphics snapshots do not contain the two original layers. Use the [SDK](SDK.md#world-builder) or `bun examples/inspect.mjs terrain.world.json` to inspect a saved world.

## Terrain Architect

Choose **Review stroke** before painting to hold each edit for inspection. Choose **Sea** and tap (8, 6). The counter drops from 98 to 51 reachable tiles. One plank disappears and 46 remaining tiles become unreachable. Switch projections to inspect the same draft. **Cancel** or Escape drops the preview without changing history. **Apply** commits it as one edit. With review off, releasing a drag commits immediately.

Use the two menus below **Route test**.

- **Reach changes** shows red for lost tiles and mint for newly reachable tiles. Yellow outlines mark the current edit. Orange identifies the stroke that first blocked the exit, even after subsequent edits. A stroke’s coordinates refer to its first changed tile. Its outline covers the entire edit.
- **Move costs** shows the fewest moves from the start. A cross marks unreachable terrain. Hide the route or zoom in to read labels. Point at a tile or use the arrow keys to read its distance. A route ends at the exit, even if more floor lies beyond it.
- **Tile links** marks physical connections in cyan and closed sides in red. Gates still need their relays. A missing relay makes a project invalid even if another path exists. Survey rules can also prevent export when a route is visible.
- **Overlay off** hides navigation diagnostics. The path and grid have separate switches.
- **Edit history** lists the current snapshot and up to 64 undo or redo transitions. Pick an earlier state to revisit it and select a later one to move forward again. Painting from an earlier state replaces the redo branch. New maps and imports start their own comparisons. History and overlays stay out of project files.

**Region fill** replaces adjacent tiles of the same material in four directions. The sea border stays fixed. When erasing, protected objectives stop the fill. Try Sea at (8, 6) with fill enabled to remove three connected planks in one edit. Grass and pines automatically pick up a sand fringe beside beaches. Cliff rims follow closed edges, including wrong-facing ramps. These transitions are drawn from neighbouring tiles and leave route costs unchanged.

The preview is temporary. Apply it before saving a project or switching workshops. PNG captures the visible map and enabled overlays. See the [engineering report](r005/README.md) for measurements and reproduction.

## Edit a map

**New** offers a blank island, Beacon Narrows and Cinder Exchange. Drag a brush with a mouse, pen or touch. A completed drag counts as one edit. The editor keeps 64 undo entries, including new maps and imports. Changing projection preserves the map, history and route step.

| Control | Action |
| --- | --- |
| Right-drag, or select Sea | Cut a coastline or erase land. The outside ring stays sea. |
| R | Rotate the ramp uphill direction or switch the bridge axis. |
| V and G | Switch projection and toggle the grid. |
| Zoom menu, H or middle-drag | Magnify the map and pan. Select a brush to resume painting. |
| Arrows and Space on the focused map | Move one tile in map coordinates and apply the brush. East increases X and south increases Y. |
| Escape | Cancel the current drag. |
| Ctrl or Cmd + Z, with Shift for redo | Undo or redo an edit. |
| Camera | Save a PNG of the current view with the chosen overlays and zoom. |

Grass, sand and pines are low ground. Sea and magma block the scout. Adjacent cliff tops connect at high elevation. A ramp has a low end and a high end. Bridges have two low ends. Both reject side entry. All legal edges cost one step.

Use **Objectives** to move the start or exit and place relays or gates. Move a flag before cutting its tile away. Clear other markers with **Clear relay / gate**. Collecting a relay opens all gates of its letter. The exit opens after every placed relay is active. The checker can revisit a tile after activating a relay.

## Exchange with Level-Edit

**Open** accepts UTF-8 JSON up to 100,000 bytes. The full grid, including the solid border, can measure 5–48 columns by 3–32 rows.

| File | What travels |
| --- | --- |
| `.terrain.json` · `qsol.2dlab.terrain.v1` | Name, terrain rows, objective tuples, room annotations and survey constraints. Use this format to resume painting. A blocked route can still be saved. |
| `plan/1` input | The Level-Edit compiler carves rooms and straight links, applies marks and keeps room labels and survey rules. Painting works on the resulting tiles. |
| `le/1` input or output | Walls correspond to sea, magma stays magma and floor corresponds to low grass. The map keeps the start, exit, relays, gates, annotated rooms and survey. |

The terrain alphabet uses `#` for sea, `.` for grass, `:` for sand, `*` for pines, `H` for cliff tops and `~` for magma. Arrows `^ > v <` give the uphill direction. `|` and `=` are north–south and east–west bridges. Markers use `[x, y, symbol]` with `S E a A b B`.

**Export Level-Edit** checks the route and survey before downloading a playable `.le.json`. The file is a compiled map. Keep the original plan for its construction history and the terrain project for artwork and elevations.

- When every adjacent pair of walkable tiles connects, the exported grid has the original dimensions and cost.
- A flat grid could create a shortcut between a cliff and low ground, or across the side of a bridge. In that case, the exporter places each interior tile at (2x − 1, 2y − 1) and inserts a floor only between connected neighbours. It rescales room rectangles, checkpoints, optional rooms and minimum steps. Each original move takes two steps. Beacon Narrows becomes 31 × 23 with a 30-step route.
- The expanded grid must still fit 48 × 32. Maps up to 25 × 17 always fit. On larger maps with closed edges, save the terrain project or adjust the layout. The panel explains why an export is unavailable.

## Check the exchange

Run `bun test` to exercise both projections, all ramp and bridge orientations, objectives, invalid files and 1,000 deterministic map edits. For a browser check using the original Level-Edit CLI, set `LEVEL_EDIT` to a local [checkout at 846be8f](https://github.com/QSOLKCB/Level-Edit/tree/846be8f420d2a3b78f202224595b42fc796b49ee).

```sh
uv run --no-project python tools/standalone.py
LEVEL_EDIT=../Level-Edit CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/browser.py
LEVEL_EDIT=../Level-Edit CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/architect_browser.py
```

The browser test passes actual downloads to `bun tools/check.cjs`. It compares Cinder Exchange with the original compiled plan and complete route report and checks Beacon Narrows after expansion. The Cinder example has 76 moves, 251 reachable cells and three passing survey checks.
