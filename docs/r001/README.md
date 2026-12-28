# 2DL-R001 · Frame Perfect

## Audit before implementation

Clean main and fetched main both at 56b7f14119566b44450d0b335613e75315adfeae. No AGENTS.md. Bun 1.4.5 passed 130 tests. Standalone and extracted kit built. SDK browser passed four configurations. Chromium 161 failed Starveil's frame equality after redo (tests/pattern_browser.py line 44). Reproduce with Helix, turn 14, first contact, back, forward, undo, redo and compare PNG at 285.

| Surface | Inspection and risk |
| --- | --- |
| Shared app | 60 Hz, elapsed capped at 100 ms and six steps. Slow frames can drop time. Presses survive keyup for short taps. Blur clears state but cancelling a captured Jump before a paused step leaves its edge in pressed. Set and array allocated on every update. |
| Skyline Relay | Display frames include pre-start idle, unlike simulation ticks. A single event can be overwritten by gem pickup. Walk right for 27 ticks to leave roof 1. Standing jump on tick 1 lands on 45. No history of the pre-decrement counters. |
| Tidewatch and Ashfall Pass | Shared projection and route search. Pointer coordinates use canvas bounds. Orders are single-slot between ticks. Tile movement and landing-only damage require different contact semantics from roofs. |
| Dock Nine and Sunset Circuit | Shared range and hit-stop rules, depth matters in free movement. Live enemy and spark filters allocate arrays. |
| Starwake | Point/radius checks and four filtered lists per update. Fast projectile sweeps would need separate evidence. |
| Sprite and Terrain | Draft strokes, undo/redo and validated file exchange. Sprite has onion skins and a shared lowest row but preview lacks elapsed hold and baseline. Terrain reachability belongs to R005. |
| Graphics and Light | Cached layers and bitmap comparisons, painted light history capped at 24. Keep pixel comparisons separate from timing. |
| Action and Pattern | Command logs and first differences, route drafts and 32-entry pattern history. Borrow paused seeking, keep project schemas separate. |
| Turntable | Pivot-based atlas export and mask comparisons. Reuse metadata, avoid baking in gameplay. |
| Field, Base and Tactical Command | Order replay, placement and supply constraints, queued turn actions with undo limited to the turn. Preserve their independent clocks and selection models. |
| SDK | Headless scene wrapper and asset readers. Reuse the scene tick and sprite timing table for diagnostics. Avoid duplicating jump eligibility in the view. |

This is source and regression coverage, not a physical device audit. No movement tuning proposed.

## What the player can inspect

Implementation d243504e3011facedc5aabccdb84d3be6a613ad3. The two panes replay snapshots without seeking or mutating the live game. Start with **Inspect jump** and default settings. The upper labels show eventual outcomes. Each lower counter reads before → after / configured. The history ends at the current sample. Switch to Before / on limit for the buffer capture.

![Last eligible edge and first late press](grace.png)

**Grace.** Starting at x = 58, accelerate right by 0.55 px/tick² up to 2.75. The first roof ends at 122. On tick 27 the centre reaches 126.75 and the left foot clears the edge. Walking off loads G grace ticks after collision, so the last press is 27 + G, including the last grounded decision when G = 0. Tick 33 consumes the last grace tick. Tick 34 enters a queue that expires on 40. Release right after tick 52 in both attempts. A lands on roof 2 on tick 70. In an earlier fixture holding right indefinitely carried even the accepted jump beyond that roof. Acceptance alone cannot guarantee a landing.

![Earliest buffered jump](buffer.png)

**Buffer.** A standing jump begins on tick 1. Without the speed cap binding, unimpeded height is 205 − 6.2t + 0.27t(t+1)/2. The feet first return through 205 at t = 45. Jump eligibility precedes integration. The first grounded check is 46. An edge loads B + 1 checks including the current check. Thus 46 − B is the earliest press. At B = 6, tick 39 expires on the landing tick and 40 succeeds on 46. At B = 0, pressing on 45 fails. Repeated edges replace the pending request.

![Same body at two animation speeds](holds.png)

**Animation.** Visual time is display frame × 1000/60 ms. Cel intervals are half-open. Inspection samples actual cels without interpolation. The native runner uses discrete poses, with idle and airborne states held by movement instead of a fixed duration. Workshop cels share a baseline across the loop and round the anchor only for rendering. The camera rounds separately. A lift within the art therefore stays visible. Changing holds leaves both traces identical through landing. Sprite v1 has no new fields.

**Contact.** The reference scans in roof order with oldY ≤ top ≤ attemptedY and left − 4 ≤ endX < right + 4. The 8 × 24 guide is illustrative above the feet. No ceiling or side walls exist here. The independent diagnostic substitutes x = oldX + (endX − oldX)(top − oldY)/(attemptedY − oldY) for downward motion and selects the earliest intersection. Minimal difference on roof 2 starts airborne at (239,172), vx 2.75, vy 10000, dx 1. Vertical speed caps at 9. At fraction 1/9 the centre is about 239.31, inside the expanded interval [163,240). End x is 241.75, outside. The game misses. A vertical fall at 163 lands and at 162 misses. No tuning or sweep resolution change. At legal horizontal speeds the expanded roofs do not overlap, so no simultaneous support exists. Synthetic long segments test diagnostic ordering only.

## Defects and verification

- Hold a touch on Jump while paused, cancel it before the next sample and step. Previously the cancelled press survived capture loss. Pending edges now track source until sampled or released. A completed tap still counts. The Playwright test dispatches touchStart and touchCancel through Chromium. Keyboard blur is a dispatched window event with key releases and a manual step.
- On the baseline both Chromium 151 and 161 failed the Starveil test above. A tick-only wait could observe the previous canvas after redo because tick 285 never changed. Waiting across a paint passed on 161 with the same PNG equality assertion and unchanged Starveil code.
- All 136 Bun tests passed, including 1,000 seeds × 96 active samples, restore at 48 through JSON, manual scene updates and an expanded-interval contact oracle. The oracle uses the observed attempted endpoint. It checks collision geometry independently of resolution, not integration. Isolated one-tick faults removing roof contact and inventing grace acceptance both tripped the detector. No failing production movement seed. All window lengths 0–12, repeated presses, opposing axes, reversals, clock schedules at 30/60/120/144 Hz and corrupt input checks are covered across the suites. Optional Base and Tactical soaks completed 1,000 matches each.
- Chromium 161.0.8219.4 passed the complete browser suite, including 1,000 harbour comparisons, editor undo and file checks. The dedicated pass used 1366 × 900 DPR 1 and emulated touch 390 × 900 DPR 2, resized to 360 × 740, on loopback /2DLab/ and offline file URLs. It checked both canvases, reload, report downloads, stepping, repeat restarts, the 241st tick across history rollover and the custom courier. No external request or console/page error was observed in that pass. Extracted kit checks verified 14 files and Bun consumers, plus four SDK browser configurations. Local VANILLAJS ce4dbdf87586abd0bf74005e687de9568bb7d53a passed seven sprite exchanges and Turntable import. No external repository edits.
- The report is a local export, not an import format. Two 120-tick blocks bound recording cost. Once full, rollover leaves 121–240 ticks. A last-tick jump adds one shared projected tick holding direction. A trace ending before resolution can still show a waiting input. B can diverge at the finish, where comparison stops at the shorter run. Current artwork and visual settings apply to both panes. Reports omit artwork. Closing stays paused. No automatic replay or new motion on opening.

## Measurements

Linux x86-64 host reporting AMD Ryzen 9 5950X, 32 logical processors. One run per revision under normal shared host load. Samples in median / nearest-rank p95 / maximum order. Bun 1.4.5 SDK steps, 100 warm-up routes then 500 samples of 600 ticks each. Each sample is a batch mean. Browser measurements use headless Chromium 161.0.8219.4 with GPU disabled, standalone HTML at 1366 × 860 DPR 1, right held, 60 warm-up and 300 measured manual steps, inspector closed. They include button dispatch, update, UI and Canvas submission. They exclude presentation and do not isolate rendering or measure display cadence.

| Metric | Starting revision | Implementation |
| --- | ---: | ---: |
| SDK µs per tick | 0.116 / 0.184 / 1.747 | 0.135 / 0.266 / 1.860 |
| Browser ms per step and draw | 0.4 / 5.3 / 6.1 | 0.4 / 5.5 / 6.7 |
| Last frame drawImage calls on stage | 4 | 4 |
| Standalone HTML bytes | 768863 | 786428 |
| SDK ZIP bytes including guide | 155091 | 160396 |
| SDK examples HTML bytes | 238565 | 246477 |

No speedup established. Higher batch and tail times warrant repeated controlled runs. The native actor uses primitives, so drawImage counts background layers only. Default 96-tick grace A/B runs performed 510/330 game roof tests, excluding diagnostic sweeps. Each input array took 3,840 UTF-8 JSON bytes. Full rows took 62,779 and 59,668 bytes, excluding the report envelope. These are serialized sizes, not heap usage. Live recording adds one input record per active tick and one state copy per block. Full snapshots and two extra scene drawings are inspection costs. Heap allocation, isolated rendering, real GPU and physical device timing remain unmeasured. Prioritise physical interruption tests and cross-engine canvas comparisons before extending to Neon Dojo.

## Reproduce

Run from the checkout with an installed Chromium binary. To measure the baseline, copy the two relay_profile scripts into a clean baseline checkout and build there. Keep the same browser and Bun versions. CAPTURE=1 on the dedicated pass refreshes the PNGs.

```sh
bun test
bun tests/base_soak.mjs
bun tests/tactical_soak.mjs
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
export CHROME=/path/to/chrome
for test in browser relay_browser sdk_browser relay_profile
do
  uv run --no-project --with playwright==1.62.0 python tests/$test.py
done
bun tests/relay_profile.mjs
uv run --no-project --with playwright==1.62.0 python tests/exchange.py ../VANILLAJS
```
