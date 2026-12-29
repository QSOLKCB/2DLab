# 2DL-R006 · The Pixel Lighting Engine

PR #19 established baseline `0126a4346c38c8c1eb49cbc6e4349b5b1a0a77e7`. Implementation through `9fc4505e4d30ac1d4db66254a766abf3abba8830` extends [Prism Hollow](../LIGHTING.md#pixel-lighting-engine) and the [SDK](../SDK.md#pixel-lighting-engine). No games, sprite files or existing project formats changed.

## Where did the light go?

The original lamp shaded the sprite while the painted pools stayed fixed. The feet had contact patches, but the silhouette could not interrupt a light path across the cavern. The old timer measured the edited view alone. It also retained a measurement after seeking to a different frame.

At Lumen 06 frame 000, pin the original settings and enable **Radiance** in B. The two coloured sources issue 18,432 direct queries. The sprite blocks 8,923. Its original colours identify 58 bright source cells. Select **Blockers B** to inspect the silhouette, then toggle **Sprite occlusion** to see the contribution from the hidden light.

![Original left and Radiance right at tick zero with the field and paired measurement](comparison.png)

Moving the lamp changes which parts of the background receive both colours. In this capture the lamp moved by pointer and keyboard. The cel, normal map and glow source count stayed fixed.

![Edited scene and two-colour field with the lamp at the left wall](lamp.png)

## Model and trade-offs

- [The engine](../../src/radiance.mjs) samples the current cel and lift at the centres of 128 × 72 field cells. Each covers 4 × 4 scene pixels. Alpha at least 128 blocks direct rays. Surface shading still runs on native sprite texels with original alpha. This keeps work independent of viewport size.
- The lamp travels by a rounded sine offset about its dragged position, clipped at the left and right boundaries. Integer tick modulo 360 determines phase. The same coordinate feeds normal lighting, rim, contact shadows and the field. The crystal stays at (422,146).
- A ray crosses cell boundaries at odd multiples of half a cell divided by the absolute axis displacement. Comparing the cross products orders these crossings without floating-point division. Equal times cross both axes. A corner graze alone leaves the ray clear. Either covered endpoint blocks light, including a lamp placed inside the silhouette.
- For squared field distance r², direct intensity is 0.58 × power fraction / (1 + r² / 420). The lights add independently. A blocked warm source leaves a blue shadow where only the crystal reaches. The renderer darkens the existing background and screen-blends the field. Painted light, decorative lamp glow and contact shadows are separate layers.
- Crystal response uses the positive normal dot light and a highlight around the light/view half vector. Gloss g in [0,1] increases the exponent from 6 to 48 and reduces diffuse weight from 0.7 to 0.3. Bright albedo texels add self-light after ramp and rim. Two distance sweeps propagate local glow from sampled emitters. Its weight falls as max(0, 1 − distance / 14)² using Manhattan distance. This is an artistic model in display RGB. It does not simulate indirect bounces.
- A coarse field can miss a thin emitter or a narrow opening. Glow crosses blockers. The sprite is the only occluder. A useful next experiment would compare coverage sampling and shadow cost at two field resolutions on mobile hardware.

## Before and after

Local Linux host with AMD Ryzen 9 5950X, 32 logical processors, Bun 1.4.5, Playwright 1.62.0, headless Chromium 161.0.8219.4 with GPU disabled. The [profiler](../../tests/lighting_profile.py) loads baseline and current modules in one browser at 1366 × 960 DPR 1. Each row uses a 512 × 288 Canvas 2D context with frequent reads enabled. Lumen 06, frame zero, default settings except the indicated switches, 40 warm-ups and 200 full render calls per row in order. Median averages ranks 100 and 101. P95 is rank 190.

| CPU submission, ms | Median | p95 | Worst |
| --- | ---: | ---: | ---: |
| Merged R005 | 0.4 | 0.7 | 43.8 |
| Radiance off | 0.4 | 0.7 | 53.5 |
| Radiance without occlusion | 1.3 | 1.6 | 87.4 |
| Radiance with occlusion | 4.0 | 4.6 | 107.0 |

An earlier development run measured 2.2 ms median for the occluded pass and 0.4 ms disabled. Results vary. Every row had outliers above 16.67 ms. No smooth-playback or speedup claim follows. These are synchronous render calls excluding readback and presentation. The screenshot uses the workshop's separate 120-pair protocol, with pass timers enabled. The display device, GPU and browser scheduler can affect actual frame time.

| Local build | Baseline bytes | R006 bytes |
| --- | ---: | ---: |
| Standalone HTML | 858661 | 872796 |
| SDK ZIP | 181865 | 188183 |
| SDK examples HTML | 281195 | 292619 |

## Checks and reproduction

- Baseline 157 Bun tests. R006 passed 164 with 292,687 expectations. [Geometry tests](../../tests/radiance.test.mjs) use seed 601 and compare 1,000 rays in both directions against independent segment/rectangle intersections. Deliberately changing the mask invalidates the comparison. Additional cases cover isolated colour channels, corner contact, zero lighting, alpha 127/128, distance propagation, malformed settings, material response, every miner cel and long-loop rewind.
- All 1,000 disabled scene pairs matched the merged source pixel for pixel with varied light positions, powers, heights, cels and pass combinations. The extracted kit rendered a one-texel emitter without any browser APIs.
- [Browser checks](../../tests/radiance_browser.py) passed on the local Pages prefix and network-disabled standalone file, at 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2 with reduced motion. They check pinning, reset, animation, paint undo, imported poses, diagnostic PNGs, timing statistics and cancellation. A fresh offline file session decoded the paired PNG and matched each half to the corresponding full scene. No unexpected HTTP requests or browser errors were observed.
- Physical touch, cross-browser rasterisation, actual GPU presentation, heap allocation and a deployed Pages smoke test remain unverified.

Run from the repository root. Set CAPTURE=1 on the radiance browser command to refresh screenshots.

```sh
bun test
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
export CHROME=/usr/bin/chromium
for name in radiance_browser browser sdk_browser relay_browser foundry_browser collision_browser particle_browser architect_browser
do
  uv run --no-project --with playwright==1.62.0 python tests/$name.py
done
base=$(mktemp -d)
git archive 0126a4346c38c8c1eb49cbc6e4349b5b1a0a77e7 | tar -x -C "$base"
uv run --no-project --with playwright==1.62.0 python tests/lighting_profile.py "$base"
```
