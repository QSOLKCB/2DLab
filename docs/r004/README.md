# 2DL-R004 · The Particle Engine

Baseline after PR #17 was `b602e2dd7936ea6a5876189b83f6115d1324bdcb`. The [engine](../../src/particles.mjs) and [workshop integration](../../src/graphics-workshop.mjs) are in `d8492e49770cc90cc68fa57cc600948125505557`. The existing harbour already had reversible integer time, a comparison wipe and native PNG export. It had no per-emitter capacity or way to observe a missed emission. All seven effects live in that workshop. No game rules or project formats changed.

## Read a frame

[Try the comparison](../GRAPHICS.md#particles) at frame 124. A is off. B uses spray at seed 42, rate 4, wind 0 and limit 128. Five slots have become available for eight requests. Three drop on this tick and the cumulative count reaches 156. The wipe cuts through the buoy. Numbers in the screenshot are a separate interactive measurement.

![Original harbour on the left, spray and pool usage on the right](spray.png)

Pin that spray as A. Set B to 32 slots, rate 12 and wind −5. All 24 new requests drop at frame 124. The pool still contains 32 older particles, some blowing across the divider. Each side counts its entire simulation, including particles hidden by the wipe.

![Two spray budgets with different wind and drop counts](limit.png)

## Time and storage

A mutable stream consumed only on successful births would change future motion when the pool fills. Instead each birth uses a 32-bit hash of the mixed seed XOR (512 × tick + batch index). The largest batch is 384. After removing expirations, admission takes the smaller of available capacity and requests. The rest contribute to the cumulative counter. Sampling tick 39 with one spray slot and seed 42 is a small boundary fixture. The tick-zero particle lives for 39 ticks, so a new birth must occupy its slot at 39.

The first seek computes admissions up through the requested tick. Later seeks reuse them. The engine scans at most the last 90 ticks for surviving births and calculates position as p₀ + v₀t + ½at² using integer age t. Wind contributes to horizontal velocity, the renderer rounds destinations, and the original timeline returns to its initial state after 4,095. No backward integration or per-frame particle snapshots are required.

Each active emitter reserves 32,768 + 2 × maximum lifetime bytes of typed-array payload for admissions, expirations and drops, plus up to 512 reusable objects, the live list and JS overhead. This is a storage calculation. No heap allocation rate was measured. Settings changes can rebuild an emitter. The [SDK contract](../SDK.md#particle-engine--particles) describes borrowed views and validation.

## Rendering measurements

Linux, AMD Ryzen 9 5950X, 32 logical processors, headless Chromium 161.0.8219.4 with GPU disabled, 1366 × 960 viewport at DPR 1. The profiler renders the starter scene to a 512 × 288 Canvas 2D context with frequent reads enabled. Frame 124, 60 warm-ups and 300 calls per row in order, default emitter settings. Times in milliseconds use performance.now around scene.render. The median averages the middle two samples, p95 uses rank 285. GPU presentation, readback, cold seeking and the UI are excluded.

| View | Live | Median | p95 | Worst |
| --- | ---: | ---: | ---: | ---: |
| R003 baseline | 0 | 1.1 | 1.6 | 11.6 |
| Off | 0 | 1.1 | 1.9 | 12.8 |
| Spray | 128 | 1.2 | 3.3 | 11.7 |
| Sparks | 64 | 1.1 | 9.1 | 11.0 |
| Smoke | 100 | 1.2 | 8.5 | 10.9 |
| Rain | 128 | 1.2 | 7.8 | 11.9 |
| Dust | 28 | 1.1 | 1.9 | 11.4 |
| Trail | 107 | 1.2 | 1.8 | 13.3 |
| Explosion | 96 | 1.2 | 8.1 | 13.2 |

One early comparison measured 1.0 / 1.5 / 10.7 ms for the baseline, 1.0 / 1.6 / 9.5 disabled and 1.1 / 3.2 / 8.7 for spray. A subsequent run overlapped browser regressions and reached 19.9, 20.4 and 18.6 ms worst respectively. Those exceed the entire 16.67 ms interval at 60 Hz. Repeated paused frames cannot establish smooth live playback or a speed improvement.

| Local build, Bun 1.4.5 | Baseline bytes | R004 bytes |
| --- | ---: | ---: |
| Standalone HTML | 825382 | 842561 |
| SDK ZIP | 171998 | 177959 |
| SDK examples HTML | 265083 | 274615 |

## Verification and reproduction

- Baseline 149 Bun tests. R004 passed 152 tests with 284,754 expectations. The [particle checks](../../tests/particles.test.mjs) compare 1,000 seeded direct, stepped and rewound states. A separate queue derives admission from uncapped birth lifetimes. It shares the birth generator, so it checks pooling independently of the counters but cannot catch every generator bug. Adding a false drop to each result made the comparison reject it.
- [Merged-source comparison](../../tests/particle_profile.py) matched every RGBA pixel for 1,000 disabled frame pairs with varied camera, colour, buoy and raster settings. This is separate from the existing indexed versus RGBA test.
- [Browser exercise](../../tests/particle_browser.py) passed on the local project path and network-disabled standalone file, at 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2. It checks seven distinct effects, reverse stepping, wrap, seek, slider edits, zero capacity, the wipe endpoints, PNG bytes, JSON statistics and stale report invalidation. No unexpected HTTP requests or browser errors were observed. The extracted SDK sampled tick 4,095 then recovered tick 124 outside the checkout.
- Physical touch, cross-engine pixel comparison, hardware presentation and a deployed Pages smoke test remain open. One effect is selected per side. A useful follow-up is profiling moving frames and first seeks on a low-power phone.

Run from the repository root with an installed Chromium executable. Set CAPTURE=1 for the particle browser command to refresh the two images.

```sh
bun test
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
export CHROME=/usr/bin/chromium
for name in browser sdk_browser relay_browser foundry_browser collision_browser particle_browser
do
  uv run --no-project --with playwright==1.62.0 python tests/$name.py
done
base=$(mktemp -d)
git archive b602e2dd7936ea6a5876189b83f6115d1324bdcb | tar -x -C "$base"
uv run --no-project --with playwright==1.62.0 python tests/particle_profile.py "$base"
```
