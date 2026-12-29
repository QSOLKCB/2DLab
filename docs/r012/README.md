# 2DL-R012 · The World Builder

Baseline `e7851892376f830aa17d5cc5a0c5d558d5bea9d6` (PR #25). Implementation through `1c502d12818a8735311caaf78998807a9b6f7027`. The [Terrain Workshop](../TERRAIN.md#world-builder) and [headless SDK](../SDK.md#world-builder) share generation, composition, copy, rotation, stamping and validation.

![Seed 42 in isometric view](island.png)

## Two representations, one route

The base holds an ordinary Terrain v1 map including its objectives and survey metadata. Each non-space symbol on the detail layer replaces the corresponding base tile. Sea is a real override. A space reveals the base. Both surfaces must keep the fixed sea border and protect objectives. The builder computes the route on each surface using the existing checker. Blocked layouts remain editable.

On Beacon Narrows, cover (8,6) with sea. The base route remains 15 moves and the merged route closes. Reveal the plank and the merged route returns. Rotate a one-cell stamp of that same plank clockwise. Its axis changes from east–west to north–south. The rotation takes (x,y) to (height−1−y,x), advances each ramp one cardinal direction and swaps bridge axes. Copying the original rows before writing makes overlapping operations independent of traversal order.

**Save world** keeps both layers. **Apply merged terrain** creates a single workshop edit when the combined map differs. A size change starts a fresh route comparison while keeping undo. Level-Edit receives the existing checked conversion. The layered document remains in the builder until the tab closes. Use **Use terrain** to replace it with a copy of later workshop edits.

![Top-down view with detail highlighted](detail.png)

## Generation

Separate seeded 32-bit linear congruential streams drive heights, trail turns and forest cover. The height filter uses the outer product of [1,2,1] with itself divided by 16. Compare the weighted integer sum directly with 16 times the sea level. A west-to-east trail carves both cells at vertical turns to prevent diagonal gaps. A flood from the start omits disconnected land and stops expansion at the exit, matching the scout’s terminal rule. Shoreline sand and inland trees are walkable overrides. For 17 × 13, seed 42, sea 48 and forest 40, the result has a 20-move route and takes 707 bytes as exported JSON including the newline.

## Verification and findings

* Baseline 188 Bun tests. Current 193 passed with 363,048 assertions. For 1,000 seeded islands, independent cardinal breadth-first distances agreed with the terrain checker and the vendored Level-Edit checker. All land was reachable before or at the exit. Other cases exercise minimum and maximum dimensions, seed bounds, a deliberately blocked bridge, hidden edits, marker protection, rotated strips, corrupt layers and failed pastes.
* All 137 prior SDK exports retained their types. 1,647 original scene states matched the baseline. The isolated SDK kit generated and inspected the reference island. Five damaged candidate fixtures were rejected. Repeated builds matched and the candidate checksum verified.
* The World Builder and general candidate checks each passed 12 Playwright configurations. Linux Chromium 161.0.8219.4, Firefox 153.0 and WebKit 26.5 ran project-relative HTTP and local HTML at desktop 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2 for World Builder. The general gate uses 900 px height. WebKit file sessions block HTTP(S) by routing. Chromium and Firefox use offline mode. See [mobile island](island-touch.png) and [mobile detail](detail-touch.png).
* Browser checks include coordinate picking in both projections, mouse rectangle drag, keyboard selection, synthetic pointer cancellation, export and reload, corrupt imports, same-size and resized transfers, undo, and compilation of the generated Level-Edit export by the external CLI. One early offline Chromium run timed out awaiting a repeated download after undo. The cause was not established. The test now checks intermediate route labels directly and retains byte comparisons for the final undo, world round trips and rejected imports.

## Measurements

Linux Ryzen 9 5950X, Bun 1.4.5, Playwright 1.62.0, headless Chromium with GPU disabled, 1366 × 960 DPR 1. Each row uses 20 warmups and 100 samples. Logic averages 20 operations per sample and generation averages 10. Rendering measures one 1600 × 960 canvas draw with readback preference. The Beacon comparison includes the same cut, navigation and change overlay on both revisions. Generation includes flattening and route analysis. Other browser tests ran concurrently.

| Operation | Median ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: |
| Beacon logic before | 0.075 | 0.100 | 0.145 |
| Beacon logic after | 0.080 | 0.130 | 0.165 |
| Beacon render before | 2.50 | 34.10 | 43.70 |
| Beacon render after | 2.95 | 42.10 | 45.80 |
| Generate 17 × 13 | 0.185 | 0.270 | 0.350 |
| Generate 48 × 32 | 0.990 | 1.290 | 1.460 |

The second Beacon sample was slower. Both use unchanged rendering modules. High variation and concurrent workloads limit attribution. Standalone HTML grew from 937,218 to 962,075 bytes, SDK ZIP from 226,176 to 231,749 and candidate ZIP from 695,055 to 711,551.

## Reproduction and limits

Install the Playwright engines. Set CHROME for a custom Chromium and LEVEL_EDIT to a local Level-Edit checkout for the optional CLI check. CAPTURE=1 on the Chromium World Builder test regenerates the screenshots.

```sh
base=$(mktemp -d)
git archive e7851892376f830aa17d5cc5a0c5d558d5bea9d6 | tar -x -C "$base"
bun test
bun tests/refinery_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
uv run --no-project --with playwright==1.62.0 python tests/terrain_profile.py "$base"
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/world_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

The builder supports two layers up to 48 × 32 cells. Generation creates low islands. Add cliffs, ramps, bridges and hazards by hand. Subsequent editing can block routes. Existing Level-Edit expansion limits still apply. Physical touch, native Safari, GPU timings and deployed Pages for this branch remain open.
