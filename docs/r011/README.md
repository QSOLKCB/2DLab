# 2DL-R011 · The Animation Director

Baseline `8e52235610d686fb0b7700fedbe75758a1deea69` (PR #24), implementation through `2e68d9424046937f2a03fee271909617a6584a5c`. The [Sprite Workshop](../WORKSHOP.md#animate-a-two-link-rig) animates a rigid two-link carrier. The current sprite stays upright on its end platform. The [SDK](../SDK.md#direct-a-two-link-animation) exposes the same graph and joint solver without a browser.

![Default smooth transition from A to B at tick 35](blend.png)

## Timing and geometry

Every pose owns a positive hold and one outgoing edge. Compilation walks from the chosen start to the first repeated node. Keep the prefix once, then reduce later ticks modulo the cycle length. This handles disconnected poses, self-links and cuts without stepping through earlier frames. In the default cycle each state spends 18 ticks holding and 36 transitioning, for 216 ticks per lap. A cut enters the next pose immediately after the last hold tick.

The k-th of n intermediate ticks has weight k/(n+1), optionally eased with 3u²−2u³. The two endpoints belong to their respective holds. The default blend begins at tick 18 and ends at 53. B owns tick 54. The sprite samples the original variable-duration loop at absolute tick time, preserving its pivot and its own animation phase across graph cycles.

With upper length a, lower length b and target distance r, clamp r to [|a−b|, a+b] to get d. The elbow angle is ±acos((d²−a²−b²)/(2ab)). Subtract the angle of (a+b cos elbow, b sin elbow) from the target bearing to find the shoulder. At zero distance choose the positive x axis. Equal folded links use a zero shoulder. Interpolate the shortest shoulder turn and the local elbow angle, then reconstruct the joint and tip with forward kinematics. This preserves segment lengths through each transition. Only drawing rounds coordinates.

![Target outside the reach of the arm](limit.png)

## Findings and verification

* A touch test at 90% width and 28% height in the 390 px viewport reported y = −59 instead of approximately −72. The status text wrapped, the modal moved and pointer-up used the new rectangle. Reserving readout space and retaining the pointer-down mapping fixed the offset. The browser regression allows 3 source pixels for device rounding. See [mobile blend](blend-touch.png) and [mobile limit](limit-touch.png).
* Baseline 183 Bun tests. Current 188 passed with 356,006 assertions. 1,000 seeded rigs checked both segment lengths, elbow direction and independent radial projection. Another 1,000 generated graphs compared random seeks with an independent tick walker. Separate cases cover folded links, short turns across the angle wrap, malformed nodes, disconnected poses, self-links, cuts, input mutation and maximum uint32 tick.
* The Director passed 12 Playwright configurations in Chromium 161.0.8219.4, Firefox 153.0 and WebKit 26.5 on Linux. Each ran at 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2, under /2DLab/ and from disk. Chromium and Firefox used offline mode for local files. WebKit blocked web requests via routing. Checks include reverse seeks, playback interruption, a synthetic cancel during a real pointer gesture, target coordinates, graph history, rejected imports, exact export round trips and unchanged Sprite v1 bytes.
* Compared 133 existing SDK exports by name and type and 1,647 scene steps against the baseline. The isolated kit exercised graph reading, compilation and the CLI inspector. Five damaged candidate fixtures were rejected. The candidate built twice with matching output and its checksum verified.

## Costs

Linux Ryzen 9 5950X, Bun 1.4.5. Headless Chromium with GPU disabled, 1366 × 960 DPR 1, local HTML, 60 warmups then 300 samples per row. The profile measures synchronous calls including drawing commands. It excludes subsequent layout, compositing and display latency. Other checks ran concurrently. No speedup is claimed.

| Operation | Median ms | p95 ms | Maximum ms |
| --- | ---: | ---: | ---: |
| Paused thumbnail selection before | 0.4 | 0.6 | 0.9 |
| Paused thumbnail selection after | 0.4 | 0.6 | 0.6 |
| Director seek and draw | 0.3 | 0.7 | 10.2 |

Standalone HTML grew from 916,945 to 937,218 bytes, SDK ZIP from 221,002 to 226,176 and candidate ZIP from 680,059 to 695,055.

## Reproduction

Use the three Playwright engines. Set CHROME for a custom Chromium binary. Set CAPTURE=1 on the Chromium Director test to regenerate the images.

```sh
base=$(mktemp -d)
git archive 8e52235610d686fb0b7700fedbe75758a1deea69 | tar -x -C "$base"
uv run --no-project python "$base/tools/standalone.py"
bun test
bun tests/refinery_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
uv run --no-project --with playwright==1.62.0 python tests/foundry_profile.py "$base/build/2DLab.html" build/2DLab.html
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/director_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

## Limits

The workshop edits four targets and previews ticks 0–4095. Very long routes can exceed that preview. The SDK accepts 1–32 poses. Transitions are timed, with no conditional branches. The skeleton drives an attachment without deforming the artwork. Graphs are saved separately, have no unload warning and do not drive gameplay. Multi-chain IK, mesh skinning and baking remain future work. Physical touch, native Safari, GPU timing and deployed Pages for this branch remain unverified.
