# 2DL-R010 · The Physics Engine

Baseline `267ee2b777409138fca8cfc1003e3cd4e4c1f02f` (PR #23), implementation `aec83691a60c1efdccfaf0a72e0931813a62c0ab`. This is an opt-in layer for [Ember Harbour](../GRAPHICS.md#physics) and a standalone [SDK module](../SDK.md#simulate-solid-discs). The six original games keep their rules.

## Where does the momentum go?

At tick 28 an orange spool moving right at 240 px/s reaches a stationary teal spool. With both masses at 1 kg and restitution 0.8, horizontal momentum stays at 240 kg·px/s. Orange leaves at 24 and teal at 216 px/s. Pin A, set B’s orange mass to 3 kg and compare. Now 3 × 132 + 324 = 720 kg·px/s. The two trials start with different energies. Compare before and after within the same trial to measure loss.

![Impact at tick 28 with different masses pinned](impact.png)

The pendulum transfers momentum through the rod to the fixed support too. The sum for the two spools alone can change. At default settings their first impact occurs at tick 19.

![Pendulum at first impact](swing.png)

## Mechanics and failure cases

* Each 1/60 s tick applies gravity before drift in at least four substeps. Travel per substep is limited using the smallest radius divided by four and a speed bound including gravity. The bound is recomputed after impacts. The rod projects velocity onto the tangent and advances along the circular arc.
* For closing speed c, normal impulse is (1 + e)c divided by summed directional inverse mass. A free body contributes 1/m, a fixed wall zero and a rod-constrained centre the squared projection onto the allowed tangent divided by mass. Below |normal.y| × gravity / 60 we use zero restitution to suppress resting bounce. Friction opposes slip up to μ times normal impulse. Solid-disc inertia is mr²/2.
* Four contact passes left a stack of eight 10 px radius, 1 kg discs at x = 100 visibly compressed under 600 px/s² with zero restitution. Start the bottom at y = 278 and space centres 20 px apart. The top should sit at y = 138. Repeating up to max(4, 2N²) passes per substep, with early exit, gave y = 138.000086 and downward speed 0.0204 px/s at tick 240. The regression allows 0.001 px and 0.03 px/s respectively.
* This is a discrete solver for up to eight discs and one rod. It can miss shallow grazes. Contact order, penetration correction and gravity integration can affect energy and resting position. Long cold seeks rebuild checkpoints synchronously. Exact cross-engine numerical identity, arbitrary shapes and joint networks remain unverified or unsupported.

## Evidence

Baseline 176 Bun tests. Current 183 passing, 346,970 assertions. The 1,000 seeded head-on trials compare outgoing velocities with reflection around the centre-of-mass velocity, and energy loss with the reduced-mass formula. Tests include a deliberately reversed velocity, high-speed oblique contact, rolling, corners, malformed inputs, mutated snapshots, reverse seeks and 4,095 sequential steps per preset.

The extracted SDK reproduced the impact without checkout imports. All 129 baseline exports retained their types and 1,647 scene steps matched. Five damaged candidate fixtures were rejected. Two builds matched and the archive checksum verified.

Playwright 1.62.0 on Linux exercised the Physics tab in Chromium 161.0.8219.4, Firefox 153.0 and WebKit 26.5. Each passed HTTP under /2DLab/ and local HTML at 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2. Checks cover first impacts, stepping, A/B isolation, JSON, reset, wrap and a no-impact case. WebKit blocks web traffic via routing for file URLs. The others use offline mode. Physical devices, native Safari, GPU timing and deployed Pages for this branch remain open.

## Measurements

Linux, Ryzen 9 5950X, Bun 1.4.5. Simulator columns are median / p95 / maximum of 100 batch averages in µs per tick after 10 warmups. Each batch creates a fresh world and seeks 600 ticks including checkpoints and one final snapshot. Render columns are ms per repeated draw at frame 124 on a 512 × 288 readback canvas, 60 warmups then 300 draws in headless Chromium with GPU disabled, 1366 × 960 DPR 1. This measures cached drawing separately from stepping. Other checks ran concurrently. Tail times were noisy, so no speedup is inferred.

| Case | Simulation µs/tick | Draw ms |
| --- | --- | --- |
| Baseline | — | 1.3 / 2.3 / 16.0 |
| Physics off | — | 1.2 / 2.1 / 16.5 |
| Impact | 1.707 / 3.534 / 6.681 | 1.2 / 8.8 / 15.0 |
| Pendulum | 2.144 / 4.435 / 6.023 | 1.3 / 9.1 / 13.8 |
| Slide | 1.436 / 2.226 / 4.700 | 1.1 / 8.7 / 13.2 |
| Drop | 0.994 / 1.984 / 4.967 | 1.8 / 12.8 / 16.1 |

With physics disabled all pixels matched in 1,000 paired frames. Standalone HTML grew from 897,254 to 916,945 bytes, SDK ZIP from 212,478 to 221,002 and candidate ZIP from 658,733 to 680,059.

## Reproduce

Run at repository root with the three Playwright engines installed. Set CHROME for a custom Chromium binary. Set CAPTURE=1 on the Chromium physics check to regenerate the two captures.

```sh
base=$(mktemp -d)
git archive 267ee2b777409138fca8cfc1003e3cd4e4c1f02f | tar -x -C "$base"
bun test
bun tests/refinery_profile.mjs "$base"
bun tests/physics_profile.mjs
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
uv run --no-project --with playwright==1.62.0 python tests/particle_profile.py "$base"
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/physics_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```
