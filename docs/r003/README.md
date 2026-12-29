# 2DL-R003 · The Collision Laboratory

Merged baseline `335fab4db39b0bd05d37d206c62ca470eeb0b798`. Implementation through `8b0507805c65044ac2e2972ad0e018638e349c46`. [Editor controls](../ACTIONS.md#inspect-collisions) · [SDK contract](../SDK.md#collision-laboratory--collision-and-actions)

## Why the same jab can score 0 or 32

At **Action Editor → Inspect collisions → Fast jab**, step from tick 5 to 6. On tick 5 the six-pixel-wide attack covers [5,11). On tick 6 it covers [53,59). The defender occupies [29,51). Neither endpoint overlaps. At fraction t the attack spans [5+48t,11+48t). The vertical intervals already overlap. Positive horizontal overlap requires 18/48 < t < 46/48, about 37.5% to 95.83%.

![Two combat outcomes for the same jab](crossing.png)

The reference spends no contact and reports a miss on the final live frame, tick 7. K on 8 and L on 18 are denied. The experiment accepts the crossing on tick 6 for six damage. The hit-confirm permits K on 8, the cross lands on 14 and permits L on 18, and the uppercut lands on 25. Total damage is 6 + 10 + 16. The experiment can also turn a swept strike into a block against guard. A blocked jab cannot use the hit-only cancel.

This demonstrates a rules difference. **End-box contact remains authoritative.** The comparison observes eligible poses after command processing and before pushback, interruption or throw capture. It adds contacts only in a second replay. Both branches keep the same input order, hit limits and P1 priority. Motion is inferred between adjacent live rectangles. Discontinuous artwork may have no physical trajectory between poses. No action project schema or game rules changed.

## Contact mathematics and filtering

Each moving edge is a linear function of time. For each axis both opposing penetrations must be positive. Intersect these four open conditions with the tick interval. A zero-width interval misses, including an exact corner graze. The reported enter and exit are boundary fractions. The inspector compares the actual end boxes separately. For each continuing attack, both boxes may translate and resize. New active boxes only use the end sample. Throw locks have no attack checks. The side-switch case lands on tick 27 and a fresh reversed jab hits on 46.

The broad phase places the union bounds of both endpoints into uniform cells, using floor on lower edges and exclusive ceil on upper edges, including negative coordinates. Pairs shared by multiple buckets are tested once. Reciprocal category bits discard unrelated pairs. The narrow phase solves the exact interval for each remaining pair. Each inspected tick also runs an unpartitioned scan and verifies identical sorted hits. The SDK enforces grid and body limits before allocating unbounded cell lists.

![Simultaneous jabs, eight-pixel grid and art masks](priority.png)

With both jabs live on tick 5, four rectangles yield six unordered pairs. The table records counts for this one fixture. The last two candidates are geometrically valid, but P1 interrupts P2.

| Cell px | Occupied cells | Entries | Candidate pairs | After category mask | Contacts awarded |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 8 | 51 | 66 | 3 | 2 | 1 |
| 16 | 15 | 23 | 4 | 2 | 1 |
| 32 | 6 | 14 | 6 | 2 | 1 |
| 64 | 2 | 5 | 6 | 2 | 1 |

The separate art mask renders the target at native resolution inside its hurtbox. It counts opaque pixels also covered by the end attack. It excludes the stage, guide colours and hit sparks. The SDK accepts binary Sprite v1 masks regardless of the artwork source. No sampled artwork affects combat.

## Verification and failures

- Baseline 141 Bun tests. R003 adds eight tests. The independent geometric oracle checks 1,000 seeded moving pairs in both orders. It sorts all edge crossings and tests centres and half-extents at interval midpoints. Endpoint-only detection misses a one-pixel square moving from x=0 to x=4 through a stationary square at x=2. Overlap lasts from ¼ to ¾.
- The first floating-point oracle failed at seed 832. A moves from [-13,-4,16,7] to [-17,39,17,11]. B moves from [33,-21,20,17] to [-31,27,26,12]. A's top equals B's bottom throughout. Independently rounded centres suggested a false overlap. Integer-scaled rational midpoints now preserve the exact equality. This was an oracle defect. The production rule did not need a tolerance.
- Another 1,000 seeded scenes compare grid and all-pairs detection. A further 1,000 edited action sets test both replay branches across JSON and different grid sizes. A separate run against the extracted baseline compared 1,000 fights × 180 ticks. The reference matched every tick. The swept experiment diverged in 90 fights under that input generator. This is a fixture result, not an estimate for player inputs.
- The complete browser suite passed over the Pages prefix and offline, including 1,000 matched harbour frames. SDK, Relay and Foundry browser checks passed. The extracted SDK kit verified 14 files and a headless consumer exercising the fast jab and Sprite v1 mask.
- Dedicated Chromium checks cover both project-relative HTTP and network-disabled file URLs at 1366 × 960 DPR 1 and touch-emulated 390 × 960 DPR 2, with a resize to 360 px. They exercise pinning, stepping, playback, report download, mirrored editing, event jumps, undo, redo, keyboard dismissal and fresh offline reopening. The examples leave the original action file byte-identical.

## Measurements

Linux x86-64 Ryzen 9 5950X host. Single runs under shared load. Median / nearest-rank p95 / worst. Bun 1.4.5 used 40 warm-up and 200 measured batches of 20 starter replays or five comparisons. Values are batch means per complete 180-tick run. The optional comparison computes both combat logs and both spatial searches. No performance gain is claimed.

| Operation | Baseline | R003 |
| --- | --- | --- |
| Ordinary SDK replay, µs | 55.74 / 160.71 / 362.35 | 75.44 / 209.55 / 542.03 |
| Full comparison, µs | — | 440.56 / 801.89 / 2012.25 |
| Normal combo scrub, ms | 0.2 / 0.3 / 10.7 | 0.2 / 0.3 / 9.2 |
| Two-pane scrub, ms | — | 0.2 / 0.3 / 15.7 |
| Standalone HTML bytes | 798394 | 825382 |
| SDK ZIP bytes | 164031 | 171998 |
| SDK examples HTML bytes | 252099 | 265083 |

Headless Chromium 161.0.8219.4 with GPU disabled, 1366 × 960 DPR 1, offline. Each scrub measurement uses 60 warm-up and 300 timed input events cycling ticks 1–30. Timings include synchronous UI updates and drawing submission, excluding presentation. The optional grid and art readback were off. The higher ordinary replay sample deserves repeated profiling before drawing conclusions. For two fighters, the grid demonstrates filtering rather than an established speed benefit.

## Reproduce

Build an independent source copy in a fresh temporary directory. Use a Chromium executable installed locally.

```sh
base=$(mktemp -d)
git archive 335fab4db39b0bd05d37d206c62ca470eeb0b798 | tar -x -C "$base"
bun test
bun tests/collision_baseline.mjs "$base"
cp tests/collision_profile.mjs "$base/tests/"
bun "$base/tests/collision_profile.mjs"
bun tests/collision_profile.mjs
uv run --no-project python "$base/tools/standalone.py"
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
export CHROME=/path/to/chrome
for test in browser sdk_browser relay_browser foundry_browser collision_browser
do
  uv run --no-project --with playwright==1.62.0 python tests/$test.py
done
uv run --no-project --with playwright==1.62.0 python tests/collision_profile.py "$base/build/2DLab.html" build/2DLab.html
```

Set CAPTURE=1 for collision_browser.py to regenerate the images. Outstanding checks include physical touch and keyboards, Firefox, Safari, GPU presentation and deployed Pages. The diagnostic omits rotated geometry, fractional-time impulse resolution and continuous pixel masks. Those would require separate gameplay evidence. The next planned mission remains R004.
