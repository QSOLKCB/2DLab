# 2DL-R017 · The SDK Evolution

Baseline `8d7a88d4d592d5c9fb847ef36a594bf59918e9fc` (PR #30). Implementation through `b3e1ec5750eb42d3899165a0565a420c200dcc7e`. The new [engine namespace](../SDK.md#project-inspector-and-engine-sessions) sits alongside the existing SDK v1 interfaces. It accepts the same local project formats and Turntable archives.

![At pulse 700 the jump and third sprite cel are visible together](inspector.png)

[Emulated touch view](inspector-touch.png)

## Compare two attempts

1. In **SDK examples → Scene replay**, save the original Skyline Relay recording. At sample 14 choose **Mute sample** and save the branch under a different name.
2. Choose **Inspect current replay** to see the edited replay alongside the starter courier. Open both saved JSON files together to compare the two recordings directly.
3. Enter pulse **699**, then advance the slider one pulse with the right arrow. At 700 the original reports a jump. The muted branch has no jump cue. **Save sample** exports the observations in track order. The source files and active example remain intact.
4. From the extracted kit, run `bun examples/inspect.mjs --at 700 original.json branch.json` using the same file order. Without --at, the CLI retains its one-file summary.

## How time and validation work

The old inspector owned a separate set of format-specific calculations. Now the browser and CLI use one dispatch path, with specialised modules still responsible for validation and simulation. The SDK recognises stored Turntable ZIPs by their PK prefix and checks them with the existing archive reader. A new session replaces the previous one only after every input loads successfully.

Treating every position as a 60 Hz tick would incorrectly advance Field Command fifteen times too fast. Repeatedly rounding a 60 Hz step to 17 ms would also drift by 20 ms per second. The least common multiple of 4, 60 and 1,000 is 3,000. One Field tick takes 750 pulses, a scene tick takes 50 and a sprite millisecond takes three. The shared cursor maps absolute pulse p to floor(p × native rate / 3000), capped at the track’s last sample. The starter’s sample 14 therefore aligns with millisecond 233. Shorter timelines hold the final observation. Static tracks stay at zero.

Replay observations include sound events from the just-completed input. The initial position has none. A sound event at input index 13 appears at position 14. Field sessions cache detached observations for both planners while the original single-query API keeps no history. The session returns copies, isolating future seeks from client changes. Effects summaries use the saved playhead. Timed samples start at zero even when a saved playhead is nonzero.

## Verification

- 214 baseline tests and 218 final Bun tests with 440,692 assertions. One thousand seeded and boundary seeks matched native replay, sprite, Field and director calculations. Tests cover terminal holds, tick zero, invalid input, caller mutation, corrupt archives and all six replay cue sequences.
- All 172 baseline SDK names and types remained available. The six example logs matched at 1,647 gameplay steps. The extracted kit ran all twelve documentation snippets and the multi-file CLI, including invalid file and pulse cases. Five deliberately damaged candidates were rejected. Two consecutive local builds produced identical bytes and the checksum passed.
- Playwright 1.62.0 exercised source under a local /2DLab/ path and the portable SDK HTML from disk with the network blocked. Chromium 161.0.8219.4, Firefox 153 and WebKit 26.5 each passed desktop and emulated touch at 1366 × 840 and 390 × 840 respectively, default DPR 1. All twelve runs compared parsed browser and CLI reports for an original replay, muted branch, workshop ZIP and sprite. A malformed replacement preserved the prior sample and the active replay.
- The first interface put the jump below the scrollable JSON viewport. A short track readout now exposes the cue and cel immediately. The pulse input allows precise seeks on narrow screens.

## Measurements

Linux, Ryzen 9 5950X, Bun 1.4.5, 10 warm-ups and 100 samples. Values are the 50th, 95th and 100th ordered times. The six-scene batch covers 1,647 inputs. The four-track fixture uses Skyline Relay, Relay Courier, a Field line order and rain with a breaking crate. Warm seeks visit pulses 22,350, 700, 12,350 and 0 after seeking to the last pulse. Browser tests ran concurrently. No speedup claim.

| Headless operation | p50 ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: |
| Baseline six scenes | 1.222 | 2.321 | 4.568 |
| Current six scenes | 1.215 | 2.585 | 4.189 |
| Open four tracks and seek to 700 | 1.646 | 2.782 | 3.436 |
| Four warm seeks as a batch | 0.164 | 0.197 | 0.216 |

| Local artifact | Before bytes | After bytes |
| --- | ---: | ---: |
| Standalone HTML | 1028855 | 1036984 |
| SDK ZIP | 264903 | 277057 |
| SDK examples HTML | 425893 | 447044 |
| Candidate ZIP | 789241 | 810801 |

## Reproduce

Use the browser setup in the root guide. Set CAPTURE_ENGINE=1 to refresh the inspector captures.

```sh
base=$(mktemp -d)
git archive 8d7a88d4d592d5c9fb847ef36a594bf59918e9fc | tar -x -C "$base"
bun test
bun tests/refinery_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/sdk_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

## Limits

The inspector samples projects independently. It does not edit, interpolate or combine them into a playable project. A sample report contains selected observations and cannot restore a session. The four-track cap bounds concurrent inputs. Each replay still makes a full pass to collect audio cues. Profile longer recordings before raising limits. Physical touch, native Safari, heap profiling and deployed Pages checks remain open. No version bump or release is included.
