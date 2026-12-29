# 2DL-R005 · The Terrain Architect

The starting revision after PR #18 was `13790f5254d5388e9957e9325bfe0f50c2ad59cf`. Implementation through `d1ec4936b987df15c10fbd710ab83ebd42d58536` extends the existing [Terrain Workshop](../TERRAIN.md#terrain-architect) and [SDK v1](../SDK.md#terrain-architect). The games, terrain.v1 and Level-Edit formats are unchanged.

## Which edit closed the crossing?

The original editor checked solvability during a drag but only exposed the new totals. A later stroke could leave the exit blocked without showing where the break began. A gate without a relay also stopped the checker before it counted cells. The old panel displayed zero reached even with an open path around that gate.

In Beacon Narrows, select **Review stroke**, choose **Sea** and touch the middle plank (8, 6). Losing one tile changes the count from 98 of 98 to 51 of 97. The 47 lost cells include the removed plank and 46 still walkable cells on the far side. Compare projections before applying. Cancel leaves the committed project and redo branch alone.

![A one-tile preview cuts access to the eastern island](preview.png)

Apply, rename the project and inspect the edit history. The first cut stays highlighted until access returns. Undo the rename and the cut to recover all 15 moves. The flat Level-Edit export requires 30 steps to preserve the closed edges. Cyan links show why the bridge cannot be entered from the side.

![Restored top-down crossing with physical links and closed sides](links.png)

## Implementation and failure cases

- The [navigation field](../../src/terrain-navigation.mjs) uses four bits per tile for matching physical edges and separate masks for shore and sand. Grass and pines blend into sand. Cliff rims close against ramps whose high end faces away. Fill visits only matching cardinal neighbours and respects protected markers. Filling all three planks loses **48**, correcting an initial test prediction of 49. The eastern plank was already unreachable after the single cut.
- The movement search reuses Level-Edit's move rules. For N cells, queue key = cell + N × relay mask. Each of at most 4N states enters once. Breadth-first order gives the first arrival distance per cell. Reaching E ends that branch. Compare signs of distances to find lost and gained cells. The movement field can still describe a physically reachable exit when an incomplete gate configuration or a failed survey prevents export. The original validator controls export.
- The [journal](../../src/terrain-journal.mjs) associates diagnostics with committed snapshots. A transition from nonnegative exit distance to −1 records the edit label and changed cells. Further blocked snapshots inherit that label and footprint without retaining the full original map. New maps and imports start fresh comparisons. An imported blocked file has no inferred culprit. History is session-only and bounded to 64 transitions. A changed stroke is one event, without assigning blame to an individual interpolated sample.
- A first capture showed every edge closed. The renderer tested the entire link array as an integer. The smallest regression fixture in the suite places one bridge in a 7 × 7 grass map. The new test failed on that code, then passed with indexed mask access for both axes in both views. Browser checks also require pixels in both link colours.

## Measurements

Linux on AMD Ryzen 9 5950X, 32 logical processors, Bun 1.4.5, Playwright 1.62.0, headless Chromium 161.0.8219.4 with GPU disabled. The [paired profiler](../../tests/terrain_profile.py) loads the merged source and working modules into the same browser, 1366 × 960 viewport, DPR 1. Both render the isometric cut at (8, 6) with grid and a 1600 × 960 software canvas at 2×. The current render includes the reach-change overlay. Timings exclude projection construction, UI, export checks and presentation. The later link-only fix does not run in this overlay.

Each row has 20 warm-ups and 100 measured samples. Logic measures batches of 20 calls divided by 20. Baseline runs analyse. R005 adds navigation and a comparison with the cached original. Render samples each include one full landscape and overlay submission. Times are milliseconds.

| Work | Median | p95 | Worst |
| --- | ---: | ---: | ---: |
| Baseline logic | 0.025 | 0.040 | 0.050 |
| R005 logic | 0.070 | 0.075 | 0.080 |
| Baseline redraw | 2.3 | 33.3 | 34.0 |
| R005 redraw | 2.1 | 31.9 | 32.7 |

Both redraw tails exceed 16.67 ms. This single run cannot establish a speed improvement. Route playback reuses cached scenery. Testing dirty-tile redraw on large maps and profiling actual pointer latency on phones would be useful follow-ups.

| Local artefact | Baseline bytes | R005 bytes |
| --- | ---: | ---: |
| Standalone HTML | 842561 | 858661 |
| SDK ZIP | 177959 | 181865 |
| SDK examples HTML | 274615 | 281195 |

## Verification

- Baseline 152 Bun tests. R005 passed 157 tests with 290,584 expectations. [1,000 deterministic edits](../../tests/architect.test.mjs) from seed 501 compare every distance with a separate wall-grid search after Level-Edit conversion. Expanded moves count twice. The reference uses the exporter but has its own movement and inventory rules. It detects a deliberately incremented distance. Tests also check tile picking, undo branches, history eviction, invalid input and terminal exits.
- [Browser tests](../../tests/architect_browser.py) use the local Pages prefix and network-disabled file, desktop 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2. They exercise preview, keyboard cancellation, projection switching, history jumps, undo, redo, fill and export. The original Level-Edit CLI at `846be8f420d2a3b78f202224595b42fc796b49ee` compiled the downloaded level. A fresh offline page reopened that result and the native project and reproduced the same export. The extracted SDK exercised the new public API.
- Unverified areas include physical touch and pen, Firefox and Safari, deployed Pages, GPU timing and heap allocation. At high density, zoom or inspect one tile to read overlapping move labels.

Run from the repository root with a Chromium binary and the indicated Level-Edit checkout. Setting CAPTURE=1 on the architect browser command refreshes the screenshots.

```sh
bun test
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
export LEVEL_EDIT=../Level-Edit
export CHROME=/usr/bin/chromium
for name in architect_browser browser sdk_browser relay_browser foundry_browser collision_browser particle_browser
do
  uv run --no-project --with playwright==1.62.0 python tests/$name.py
done
base=$(mktemp -d)
git archive 13790f5254d5388e9957e9325bfe0f50c2ad59cf | tar -x -C "$base"
uv run --no-project --with playwright==1.62.0 python tests/terrain_profile.py "$base"
```
