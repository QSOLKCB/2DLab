# 2DL-R014 · The Effects Foundry

Baseline `83dbbce608b823129fa88869c776f88bfabdbdca` (PR #27). Implementation through `e66bc60ed100b2adebc8e161447a41c663f29bf2`. The [Graphics Workshop](../GRAPHICS.md#effects) can now layer two emitters, weather and a breakable crate over the same harbour. All additions start off.

![Clear reference on the left, storm with fragments at tick 124 on the right](storm.png)

[Storm on a narrow screen](storm-touch.png) · [Snow and intact crate at tick 111](snow.png) · [Snow on a narrow screen](snow-touch.png)

## Replay and impacts

The original particle sampler has one effect and one clock. Each side of the wipe now gets an independent mix. The first emitter retains its original seed and timing. The second has its own pool and starts on a configurable tick. This keeps a busy first emitter from starving the second. The existing rain emitter continues past the water. Choose **Weather → Rain** for water contacts.

At 60 Hz a weather particle travels from y = −8 to 188 in 28 ticks for rain or 80 for snow. Birth tick, index and seed determine horizontal position. Wind adds a quarter pixel per setting step per tick. The first implementation allocated up to 640 weather records per sample. The sampler now reuses these records. Clone borrowed views before sampling again. See the [SDK contract](../SDK.md#effects-foundry--effects).

The crate splits into a 4 × 4 grid. With downward-positive launch velocity v (negative at launch), the centre of each fragment follows y(t) = y₀ + vt + 0.12t². Round the positive quadratic root for y = 188 up to the next integer tick, including exact equality. At that tick the fragment disappears and deposits an impulse at its wrapped horizontal position.

The periodic surface starts at rest before tick zero. Each cell spans four pixels. First compute all new velocities from the old heights, then update heights. Positive displacement points up.

```text
v' = 0.94v + 0.25(left + right − 2h) − 0.025h + impulses
h' = h + v'
```

Impulses in px/tick are 0.6 for rain, 0.12 for snow, 5 for the initial break and 1.7 per fragment. A cold seek integrates from tick zero. Rewinding restores both arrays from a checkpoint and advances at most 63 ticks inside the previously visited range. At most 64 checkpoints × 128 cells × 2 arrays × 8 bytes = 131,072 bytes per active surface for saved numeric data. This excludes live arrays, objects and emitter pools.

## Verification

- Bun 1.4.5 passed 197 baseline tests and 202 current tests (384,170 assertions). Across 1,000 seeded mixes, an integer search checked fragment landing times and a two-height recurrence checked all 128 cells at a sampled tick. Reverse seeks matched a forward run through tick 4095, including checkpoint boundaries.
- 151 baseline SDK names and types remained available. All 1,647 sampled gameplay steps matched. The extracted SDK ran the mix inspector and nine documentation examples. Five damaged candidate fixtures were rejected. Two local builds produced identical candidate bytes.
- The Chromium profile compared every pixel of 1,000 effects-off frames to the merged checkout while varying graphics settings.
- Playwright 1.62.0 exercised the workshop under a local /2DLab/ prefix and offline HTML in headless Chromium 161.0.8219.4, Firefox 153 and WebKit 26.5. Desktop used 1366 × 960 DPR 1 and emulated touch used 390 × 960 DPR 2. Cases include wipe isolation, backwards seeking, wrap, keyboard stepping, valid and invalid loads, byte-identical re-export and a delayed read interrupted by seeking.

## Observed costs

Linux, Ryzen 9 5950X, headless Chromium with GPU disabled, 1366 × 960 DPR 1. Each row times 300 scene renders after 60 warm-ups on a 512 × 288 Canvas at tick 124 with the starter assets. The snow row uses Storm with eight flakes per tick. CPU submission excludes readback, UI and presentation. Other tests ran concurrently. The variation precludes speedup claims.

| Configuration | Median ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: |
| Merged default | 1.3 | 2.2 | 15.4 |
| Current default | 1.2 | 2.2 | 15.6 |
| Storm | 2.0 | 9.5 | 12.1 |
| Dense snow | 1.7 | 9.3 | 12.7 |

| Local artifact | Before (bytes) | After (bytes) |
| --- | ---: | ---: |
| Standalone HTML | 980523 | 997438 |
| SDK ZIP | 235509 | 242161 |
| SDK examples HTML | 376057 | 387269 |
| Candidate ZIP | 724410 | 741775 |

## Reproduce

Use the browser setup in the [project guide](../../README.md). Choose an empty directory for the baseline.

```sh
base=$(mktemp -d)
git archive 83dbbce608b823129fa88869c776f88bfabdbdca | tar -x -C "$base"
bun test
bun tests/refinery_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
uv run --no-project --with playwright==1.62.0 python tests/particle_profile.py "$base"
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/effects_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

## Limits

Only weather and the crate drive this one-dimensional surface. The contact plane stays fixed and there is no buoyancy, volume flow, arbitrary fracture or damage to gameplay objects. Mix files omit the pinned side, scene art and unrelated graphics controls. Physical GPU and display timing, heap profiling, physical touch, native Safari and deployed Pages checks remain open. Measure advancing playback and cold seeks on target devices before expanding the emitter count.
