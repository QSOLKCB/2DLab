# 2DL-R013 · The Rendering Engine

Baseline `a9d333ccc61c440c7023ca06a15bb9ef6ecddf00` (PR #26). Implementation through `0a2510407b2ca5e296da77dbbc07e4b5a91fb555`. The optional WebGL 2 path assembles Ember Harbour’s pier in the existing [Graphics Workshop](../GRAPHICS.md#renderer). The [SDK](../SDK.md#rendering-engine) supplies headless batch planning, palette transforms and pixel comparisons.

![Frame 124 with original Canvas tiles on the left and WebGL Lagoon on the right](comparison.png)

The visible wipe compares two different palettes. **Check B** uses the same Lagoon colours on both backends. That explains the zero pixel difference in the readout. See the [touch layout](comparison-touch.png).

## What changed

The original pier draws 64 × 6 tiles per pass. Each is a 16 px square from a horizontal atlas. Animated glints advance every eight frames through four phases. The WebGL path uploads the existing atlas once and caches four instance buffers. Each instance is three unsigned 16-bit pixel offsets, giving 384 × 6 = 2,304 bytes per phase, or 9,216 bytes for all four. The atlas contains 16,384 raw RGBA bytes. These figures exclude JS objects, drawing buffers, driver overhead and Canvas caches.

For tile i, destination x is 16 times (i modulo 64), destination y is 16 times floor(i / 64) and source x is 16 times the phased tile ID. A four-vertex triangle strip uses the vertex ID to select a corner. Integer texture fetches preserve atlas boundaries. The fragment shader permutes premultiplied channels or takes their maximum and preserves alpha. The independent Canvas path applies the corresponding transform to the small atlas and caches it.

For batch size b, the pier takes ceil(384 / b) instanced calls. The two wipe views share the same context and immutable artwork across source reloads. The original Canvas path still handles scrolling, perspective, overlays, actors, effects and final composition. WebGL setup is deferred until requested. A lost context invalidates the benchmark and redraws using Canvas. Restoration rebuilds the pipeline on demand.

## Evidence

- Baseline 193 Bun tests. Current 197 passed with 365,078 assertions. Tests reconstructed 1,000 seeded grids, including partial batches, rejected malformed layouts and detected deliberate colour and alpha corruption.
- In Chromium, 1,000 complete frames matched the original checkout with the default path. An additional 1,000 WebGL frames matched the Canvas tilemap in every RGBA byte across palettes, batches, waves, wrap, perspective, fractional scrolling, grids and scanlines. The comparison used direct 32-bit pixel reads independent of the report helper.
- Renderer checks passed on Linux Chromium 161.0.8219.4, Firefox 153.0 and WebKit 26.5 with Playwright 1.62.0. Each ran under /2DLab/ and from local HTML at 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2. The tests counted actual instanced calls and verified palette output, both sides sharing one context, source reload, cancellation, PNG and JSON downloads. Six further desktop cases simulated unavailable WebGL. Chromium also passed forced context loss and restoration on both paths. WebKit blocked HTTP(S) through routing in local sessions. Chromium and Firefox used offline mode.
- All 146 prior SDK exports retained their types. 1,647 scene states matched the baseline. The extracted kit checked the final byte offset and count for a 64-tile batch. Five corrupted candidate fixtures were rejected, repeated builds matched and checksum verification passed.

## Measurements

Linux Ryzen 9 5950X, Bun 1.4.5, headless Chromium, viewport 1366 × 960 DPR 1. Chromium identified its WebGL renderer as ANGLE Vulkan SwiftShader. These are software results. The table uses 20 warmup rounds then 100 samples per mode at frame 124, rotating mode order. Times include one complete 512 × 288 render and synchronous RGBA readback, excluding pixel comparison and presentation.

| Mode | Tiles per call | Pier assembly calls | Median ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Canvas tilemap | 1 | 384 | 1.50 | 2.10 | 2.70 |
| Cached bitmap | — | 0 | 0.70 | 1.10 | 2.70 |
| WebGL 2 | 1 | 384 | 6.00 | 6.50 | 7.00 |
| WebGL 2 | 16 | 24 | 5.65 | 6.00 | 6.20 |
| WebGL 2 | 64 | 6 | 5.70 | 6.10 | 11.00 |
| WebGL 2 | 384 | 1 | 5.60 | 6.10 | 7.90 |

**One draw still cost more than the Canvas reference here.** The measured path includes copying the strip into the Canvas compositor. The test does not isolate shader time or transfer time. Canvas remains the default. The interactive check uses a shorter four-pair warmup and 24 alternating pairs, so its figures can differ.

A separate GPU-disabled Chromium pass compared default Canvas drawing without timed readback. After 60 warmups, 300 samples gave median / p95 / worst of 1.2 / 2.3 / 14.3 ms before and 1.1 / 1.6 / 13.9 ms after. This single run cannot establish a speedup. Standalone HTML grew from 962,075 to 980,523 bytes, SDK ZIP from 231,749 to 235,509 and candidate ZIP from 711,551 to 724,410.

## Reproduce

Install the three Playwright engines. Set CHROME to override the Chromium executable. CAPTURE=1 on the Chromium renderer test regenerates the images. WebGL tests require an engine with working WebGL 2 and fail if only the fallback runs.

```sh
base=$(mktemp -d)
git archive a9d333ccc61c440c7023ca06a15bb9ef6ecddf00 | tar -x -C "$base"
bun test
bun tests/refinery_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
uv run --no-project --with playwright==1.62.0 python tests/particle_profile.py "$base"
uv run --no-project --with playwright==1.62.0 python tests/renderer_profile.py
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/renderer_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

## Limits

Only pier assembly uses WebGL. The timing report cannot determine physical GPU cost, frame pacing or input-to-display latency. Test those on real devices before changing defaults. Native Safari, physical touch, driver-specific context recovery and deployed Pages for this branch remain open. Future work could compare additional passes kept on the same graphics device to measure transfer overhead.
