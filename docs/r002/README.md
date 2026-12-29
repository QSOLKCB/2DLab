# 2DL-R002 · The Animation Foundry

Baseline main after PR #15 was `271b0f1d7bd1f051cd83b57dab7267ec71bd7c35`. Initial implementation through `d977d35ad064d872985e366b33b5f861e00a024b`. The [workshop guide](../WORKSHOP.md#animation-foundry) describes the controls. The [SDK guide](../SDK.md) documents the portable sampler.

## Reading a stride

The previous timeline showed individual holds but gave no common foot marker or exact sample range. The example used the cell centre as a pivot, while Skyline used the lowest occupied row. Both now derive the anchor from the entire project, including pixels with partial alpha. The centre of the source width and the boundary below the last non-transparent row form the shared pivot. An empty loop has a foot line at zero. The footprint is independent of the atlas mask threshold.

![First cel on its final sample with 217 and 41 ms holds](timeline.png)

The first hold lasts 217 ms. Frame 13 is at 216⅔ ms, leaving ⅓ ms. The preview rounds elapsed down and remaining up to whole milliseconds. At frame 14 the next cel is already visible. The 41 ms fourth hold covers frames 24–26. Its neighbour starts on 27.

![Workshop foot line and physical guide](preview.png)

At 60 Hz the tick interval for a cel covering [a,b) milliseconds starts at ceil(3a/50) and ends at ceil(3b/50) − 1 inclusive. These thumbnail ticks describe the **first loop**. Rounding each loop to a fixed number of ticks would drift. For example a loop of 847 ms takes 51 initial samples, while 51 ticks occupy 850 ms. After 100 such blocks the correct position is 300 ms into the loop. A test at 50 blocks initially missed this error because 150 ms still fell inside the same 217 ms hold. The regression now checks the later divergence. The independent test oracle counts integer thirds of milliseconds.

## Motion transitions

![Same frame, different vertical velocities and chosen poses](poses.png)

Choose Rise 4 and Fall 6 and start the last-grace comparison. On tick 33, A moves upward and B is still dropping. Body velocity selects artwork after movement. A fixed pose lasts until the phase changes. A grounded runner resumes the global loop, including its fractional time. No extra simulation state is recorded. The 40 vs 160 ms diagnostic explicitly tests normal loops.

A pose shift that would drop a nonzero palette index is refused, even when the colour is invisible. Undo restores the whole hold-copy operation. Thumbnails have separate drawing surfaces so ghosts and guides cannot enter the original frame export. Tint images are cached per clip and reused when selecting and scrubbing. Atlas layout choices use the same builder for PNG and JSON.

## Verification

- Baseline 136 Bun tests. Final 141 tests including 1,000 seeded eight-cel projects sampled against the integer oracle, round trips, fractional loop seams, shortest and longest project lengths, state changes, invalid inputs, atlas rows, and reversible edits.
- Chromium 161.0.8219.4 headless, desktop 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2. The dedicated check edits the stride on the /2DLab/ prefix and tests undo, redo, opacity toggling, a three-column atlas with two pixels of padding, and the first and last sample of every cel. Skyline uses its inspection replay from tick 1. Time zero is covered by Workshop and SDK. A fresh network-disabled lab reopens and exports identical Sprite v1 bytes. The offline SDK example samples those bytes. The extracted module also compares every edge with the atlas selector outside the checkout.
- The two-way VANILLAJS check used local revision ce4dbdf87586abd0bf74005e687de9568bb7d53a. Seven Foundry examples and the Turntable import passed. Sprite v1 and atlas v1 formats are unchanged.
- The pose selectors use one-based labels and zero-based internal values. A browser fixture initially selected a label instead of its intended slot. It now selects the explicit option index, including the leading Loop option.
- PR review identified an oversized layout. Sixteen 64 × 64 frames at 1 px padding in one column or row require 1056 px. The builder refuses anything above 1024. The workshop now explains the limit and disables both atlas downloads. Desktop and emulated touch tests check both invalid layouts and successful 1024 × 64 PNG and JSON export with zero padding.

| Local build | Baseline bytes | R002 bytes |
| --- | ---: | ---: |
| Standalone lab | 786428 | 798394 |
| SDK kit ZIP | 160396 | 164031 |
| SDK examples HTML | 246477 | 252099 |

For a separate rendering check, one headless Chromium run with GPU disabled on a Linux Ryzen 9 5950X host used 1366 × 960 DPR 1, offline HTML, the default 8-cel courier and paused playback. After 60 warm-up selections, 300 synchronous thumbnail clicks measured median / nearest-rank p95 / worst of 0.8 / 1.0 / 2.6 ms on main and 0.5 / 0.6 / 2.0 ms on R002. This includes selection, layout reads and drawing submissions. It excludes compositor presentation. Shared load and timer resolution limit comparisons. No GPU or simulation performance claim follows.

## Reproduce

Use Bun and an installed Chromium executable. The last two commands require local inputs. Build the baseline HTML separately from the pinned main revision.

```sh
bun test
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
export CHROME=/path/to/chrome
for test in browser relay_browser sdk_browser foundry_browser
do
  uv run --no-project --with playwright==1.62.0 python tests/$test.py
done
uv run --no-project --with playwright==1.62.0 python tests/exchange.py ../VANILLAJS
uv run --no-project --with playwright==1.62.0 python tests/foundry_profile.py /path/to/baseline.html build/2DLab.html
```

Set CAPTURE=1 for the Foundry browser pass to refresh the three images. Physical touch, hardware display timing, deployed GitHub Pages and non-Chromium browsers remain unverified. Pose choices follow slot numbers and live only in the current tab. Saved state graphs, authored pivots and animation blending need separate format decisions. R003–R009 remain future missions.
