# 2DL-R008 · The SDK Refinery

Baseline `45d0162cda0915184f5ed92dde47af213e22e355` (merged PR #21). Implementation `63220fc0592ebffb7b7431f0b99431af3d13dd95`. [Public API](../SDK.md#scene-replay) · [Example source](../../examples/sdk/trace.mjs)

## One sample changes a run

Build the kit and open `build/2DLab-SDK-Examples.html`. Choose **Scene replay**, leave Skyline Relay at sample 14 and select **Mute sample**. Press End on the slider. The amber path shows the original run. The branch drops both horizontal input and the jump for one sample. All later inputs retain their original positions. The break in the path marks a respawn.

![At sample 447 the edited route has seven shards and one fall](branch.png)

Use **Undo mute**. At the same sample the original reaches the relay with eight shards and no falls. **Save replay** writes the currently displayed version. Reopen the file to play it independently. The example retains one undo in memory. The SDK supports any number of independent branches within the sample limit.

![At sample 447 the original route reaches the relay](original.png)

## Design decisions

The six live scene instances already supported stepping. Individual workshops also had their own recordings. A generic client still needed to decide how to store inputs, restore earlier positions and validate project files. The new [replay module](../../sdk/v1/replay.mjs) shares the scene settings and tick functions. No canvas, storage, clock, file access, random source or network is needed for playback. The client owns all presentation and transport.

A recording stores complete initial settings and an ordered array of inputs. For position n, apply the first n samples to a fresh scene. Neutral input before the first action leaves the simulation at tick zero. After a result the state freezes while the sample position can advance. For example the tactics preset reaches its result before sample 240. Using simulation ticks as input offsets would lose this distinction.

On the first forward pass the player caches a private copy of state every 120 samples. For a previously visited position n the checkpoint at 120 × floor(n / 120) leaves at most 119 samples to apply. At the 2,400-sample limit there are at most 21 cached states including the start. Snapshot returns are separate copies. A branch constructs a new checked project from the prefix and replacement suffix. No uploaded state or checkpoint can override the rules.

The global project reader checks bytes and encoding before dispatch. Scene validation checks every sample, including any suffix following a result. The existing Field reader retains its own 64 KiB limit, order validation and 4 Hz clock. Both planners run without a page. Direct imports of terrain and assignment helpers keep the Field simulation independent of the SDK entry point. The inspector reports ten versus nine deliveries for the R007 line example.

## Verification

- The baseline passed 169 Bun tests. R008 passed 174 tests and 317,626 assertions. Seed 8008 generated 1,000 recordings with varied settings. Tests compared live steps, serialised playback, seeks across checkpoint boundaries and reconstructed suffixes. Separate cases exercised corrupt inputs, sparse arrays, invalid settings and orders, invalid terminal suffixes, empty recordings, mutable caller data and interrupted jumps.
- Against the merged source, all 119 previously exported names checked retained their types. The six example input sequences matched at all 1,647 sampled states. This is a compatibility check for these fixtures. Future engine revisions can change results.
- The clean-directory SDK check verified 15 files against the kit manifest, all five executable guide snippets, both CLI success and rejection, the six scene branches and Field v2 playback. An initial comparison relied on the ES module namespace tag. Bun emits ordinary objects for bundled namespaces. The revised check compares names and types on both sides in separate processes.
- Headless Chromium 161.0.8219.4 on Linux, 1366 × 840 mouse and keyboard and 390 × 840 emulated touch, default DPR 1, reduced motion. Compared canvas output on the HTTP project subpath and network-disabled file builds. Verified timeline targeting, step, rewind, mute, undo, download, reload, rejected replacement and re-export. All six presets returned to the same end frame after a back and forward step.

## Measurements

Bun 1.4.5 on Linux x86-64, AMD Ryzen 9 5950X. Ten warm-ups per row followed by 100 wall-clock samples. Nearest-rank times in milliseconds. The direct rows include scene creation and 1,647 input calls. The player row includes project validation, checkpoint creation and a final snapshot for each scene. The Skyline file is 4,246 UTF-8 bytes for 447 samples.

| Work | Median | p95 | Worst |
| --- | ---: | ---: | ---: |
| Six direct runs, merged baseline | 1.125 | 2.352 | 4.172 |
| Six direct runs, R008 | 1.177 | 2.721 | 4.936 |
| Six players created and advanced to end | 1.341 | 2.047 | 2.562 |
| Read Skyline JSON | 0.064 | 0.095 | 0.546 |
| Warm Skyline seeks to 447, 14, 247 and 0 | 0.066 | 0.131 | 0.149 |

JIT, scheduling and garbage collection affect these short measurements. No speedup or graphics performance claim follows.

| Artifact in bytes | Merged baseline | R008 |
| --- | ---: | ---: |
| Standalone lab | 889,769 | 897,338 |
| SDK ZIP | 191,297 | 212,478 |
| Embedded SDK examples | 297,955 | 336,293 |

## Reproduce

Run from the repository root. Set CHROME if the browser is installed outside Playwright’s default location. Add CAPTURE=1 to the final command to refresh the screenshots.

```sh
baseline=$(mktemp -d)
git archive 45d0162cda0915184f5ed92dde47af213e22e355 | tar -x -C "$baseline"
bun tests/refinery_profile.mjs "$baseline"
bun test
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
uv run --no-project --with playwright==1.62.0 python tests/sdk_browser.py
```

## Limits and next checks

The path is a diagnostic projection. Board scenes follow the first scout’s occupied cells, without between-cell interpolation. Samples beyond the 428-pixel input strip can share a display pixel. Use the arrow keys for exact positions. The example demonstrates fixed settings for up to 40 seconds at 60 Hz. Longer recordings and setting changes would need a separate format decision. Keep the matching SDK build with each recording. Physical devices, non-Chromium engines, deployed Pages, heap use and hardware rendering remain for qualification.
