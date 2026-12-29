# 2DL-R016 · The Sound Engine

Baseline `f8e967ab5819adc66f62ffa5c5ab0133cd8bba84` (PR #29). Implementation through `5e844f897686e7be7767073c94ab5020b01e8e53`. The six games share one optional sound panel. The [SDK](../SDK.md#sound-engine--sound) can reproduce the cues from existing Replay v1 files without a browser.

![Three muted shots in Starwake with the ship to the listener’s left](mix.png)

[Emulated touch layout](mix-touch.png)

## Try it

1. Open **Starwake** and expand **Sound Engine** below the game. Pause before firing. Focus the game, hold Space and press the period key 15 times. Release Space. Shots appear at simulation ticks 1, 8 and 15. The frame counter may include idle frames before the game started.
2. The green mark is the latest source. The white line is the listener. The bars show the latest cue’s left and right gains. Set **Listener X** to zero to put the shot to your right. Toggle **Spatial** off for equal gains with no distance loss.
3. **Enable sound** or use the speaker button. A short confirmation effect plays outside the event history. **Replay cues** pauses the game and plays the retained events from their first onset at normal speed. Volume and spatial edits stop playback. Replay again to hear the new mix.
4. **Save WAV** works while muted and even if Web Audio is unavailable. The panel retains at most 32 events within the 180 simulation ticks ending at the newest event. It displays the most recent six. Idle time after that event does not erase the clip. Restarting or changing games clears it. Audio preferences stay local to the page.

## Design decisions

The old browser oscillator read a single event string after each update. In the regression fixture a Starwake shot, kill and hull impact occur together. Only the impact survived. The optional event callback now records each source at resolution time. Existing consumers still see the final event string. Gameplay state and replay formats remain unchanged.

Skyline Relay subtracts camera X and captures falls before respawn. The island games project the ordered tile centre. Combat uses spark coordinates. Starwake uses the muzzle, enemy burst or hull position. All coordinates refer to the 480 × 270 screen. The SDK uses zero-based replay input indices, preserving initial silence. The live display counts active simulation ticks starting at one.

For source offset (dx, dy) from the listener, pan p is dx / 240 clamped to ±1. Distance gain is volume / (1 + (dx² + dy²) / 240²). Channel factors are √((1 − p) / 2) and √((1 + p) / 2). Their squared sum is one. The bars show these gains after distance and volume, independent of the signal envelope.

The six effects use the original pitch endpoints with a linear frequency sweep, triangle wave, fixed-seed noise, two-millisecond attack and squared decay. Each lasts 3,600 frames at 24 kHz. The six cached mono waves occupy 86,400 bytes of numeric data once built. The mixer reserves one eighth of full scale per voice and drops new requests above eight simultaneous voices. At 60 Hz, one tick is exactly 400 stereo frames. The example’s final shot begins at sample 5,600 and ends at 9,200 frames. This gives 36,844 bytes including the 44-byte WAV header.

A user gesture creates the audio context. Live playback schedules short buffers against its clock and adjusts onset spacing for simulation speed. Pausing, stepping again, muting, losing focus or changing games cancels outstanding sources. A finishing impact can ring out at match end. Live scheduling can drift or drop cues when the browser stalls. The SDK and WAV export use the event timeline directly.

## Verification

- Bun 1.4.5 passed 207 baseline tests and 214 final tests with 433,969 assertions. All 163 previous SDK names and types and 1,647 gameplay steps matched the merged baseline. The six example logs produced 74 cues.
- 1,000 seeded positions matched independent distance and channel symmetry checks. Tests cover simultaneous contacts, a fall before reset, initial silence, saturation, expiry, bounds, invalid data and a deliberately altered WAV sample.
- Playwright 1.62.0 ran 12 sound cases in Chromium 161.0.8219.4, Firefox 153 and WebKit 26.5 on local project-relative HTTP and offline HTML. Each used desktop 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2. Tests checked mute, live and replay buffer starts, blur cancellation, reset, channel balance and downloads. Desktop cases also removed AudioContext and exercised export.
- All 12 produced the same default three-shot WAV as Bun. SHA-256 was `07d5b48997668cdbcd3a9665ec52d597f2046b8d508c5c164e1e618c634160fa`. This comparison covers the file bytes before device resampling.
- All 12 browser qualification cases passed. Local candidate builds matched, the checksum passed, five damaged fixtures were rejected and the extracted SDK ran the sound consumer and eleven documentation examples.

## Observed costs

Linux on Ryzen 9 5950X, Bun 1.4.5, 20 warm-ups and 200 measured batches. Each batch covers all six example logs. The two scene rows measure the original state-only interface. Collection includes validation and simulation. Mixing and WAV use pre-collected cues. Browser regressions ran concurrently. These CPU observations do not establish a speedup or measure hardware latency.

| Operation | Median ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: |
| Baseline scenes | 1.656 | 3.128 | 7.374 |
| Current scenes | 1.549 | 3.484 | 8.105 |
| Validate and collect | 1.920 | 3.693 | 5.139 |
| Stereo mix | 1.210 | 2.978 | 4.401 |
| WAV including mix | 43.752 | 53.128 | 60.853 |

| Local artifact | Before bytes | After bytes |
| --- | ---: | ---: |
| Standalone HTML | 1015035 | 1028855 |
| SDK ZIP | 258749 | 264903 |
| SDK examples HTML | 416141 | 425893 |
| Candidate ZIP | 774318 | 789241 |

## Reproduce

Use the root README browser setup. Set CAPTURE=1 to refresh screenshots.

```sh
base=$(mktemp -d)
git archive f8e967ab5819adc66f62ffa5c5ab0133cd8bba84 | tar -x -C "$base"
bun test
bun tests/refinery_profile.mjs "$base"
bun tests/sound_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/sound_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

## Limits

This implementation models horizontal stereo placement and distance. It excludes occlusion, room acoustics, surround playback and music. Headless tests cannot qualify speaker or headphone balance, audible distortion, system interruptions or input-to-speaker latency. Physical touch, native Safari and deployed Pages checks remain open. Measure device latency and longer clip encoding before increasing the history limit.
