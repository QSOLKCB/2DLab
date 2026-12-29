# 2DL-R009 · The Final Qualification

**Automated checks passed for the tested configurations.** This is an unpublished candidate. Baseline `f200b1688db19c5a5916f3474f1197c35c9ca642` (merged PR #22). Implementation through `a8922e8cd37a7cdf50c6dee189ee24ed76099241`.

![Offline launcher with lab and SDK entry points](start.png)

## Findings and fixes

1. **Lost pointer capture could trigger a jump.** Pause Skyline Relay, press Jump, release capture before pointer-up, move off the control, release and step. The baseline reported one air frame. The control looked released but its edge was still pending. Capture loss now clears held and pending input for that pointer. A completed tap transfers the edge before capture ends. The regression checks zero air frames on interruption and one on a completed tap.
2. **Firefox encoded identical pixels differently.** Opening the SDK examples in separate contexts produced unequal PNG strings for all four captures. Independent decoded pixel comparisons reported zero changed pixels. The Firefox and WebKit checks now compare every RGBA byte directly. Chromium retains the original PNG equality assertion.
3. **WebKit offline mode blocked the local document itself.** Playwright’s Linux WebKit returned an internal navigation error on file URLs. Its local-file tests now abort HTTP and HTTPS through context routing and reject attempted web requests. Chromium and Firefox use the browser offline switch.
4. **Sprite Foundry timed out twice in a shared session.** The seventh fixture reached its atlas download, the 21st Foundry download in the tab, without a download event within 30 seconds. All seven fixtures and the Turntable transfer passed using fresh editor pairs. The cause remains unconfirmed. Use `tests/exchange.py PATH --continuous` to reproduce the original sequence. The comparison still checks exact project bytes and atlas JSON.
5. **The animation stress test exceeded Bun’s default timeout.** The first GitHub run took 5.58 seconds for the 1,000 seeded clips. The test now has the same 30-second allowance as the seeded replay test. All cases, loop seam checks and integer comparisons remain intact.

## Coverage

The baseline passed 174 Bun tests. The candidate passed **176 tests with 341,823 assertions**. No simulation rules, SDK exports, licences or file versions changed. The [baseline comparison](../../tests/refinery_profile.mjs) retained 129 exported names and types and matched 1,647 sample states.

| Area | Evidence and limits |
| --- | --- |
| Six playable scenes | Compared each recorded step with direct playback at simulated 24, 30, 60, 90, 120 and 144 Hz, including pauses and reverse seeks. Real displays were not measured. |
| [Frame Perfect](../r001/README.md) and [Animation Foundry](../r002/README.md) | Chromium comparison, grace and buffer boundaries, held cel timing, focus and touch interruption, plus the lost-capture regression. |
| [Collision](../r003/README.md) and [Particles](../r004/README.md) | Geometry, contact order, atlas masks, seeded pool behaviour and 1,000 matched harbour frames. Experimental sweeps remain optional. |
| [Terrain](../r005/README.md) and [Lighting](../r006/README.md) | Editing, projection, undo, route diagnostics, Level-Edit compilation, field export and rendering comparisons. |
| [Intelligence](../r007/README.md) | Field log replay, forecasts and tactical undo. Base soak completed 1,000 matches in 509,647 ticks with one ceasefire at match 923. Tactical soak completed 1,000 matches in 31,927 orders. |
| [SDK](../r008/README.md) | Verified the extracted kit manifest, exported API shape, all five guide programs, inspector, branches and Field logs. The new seed 9009 test rejected 1,000 damaged projects including missing formats, invalid values and broken UTF-8. |
| Provenance | SHA-256 values of the three unmodified VANILLAJS modules matched the [software index](../INDEX.md). Exchange used VANILLAJS b0aac97 and Level-Edit 846be8f from read-only local inputs. |

### Browser matrix

All runs were headless on Linux x86-64. The common lab test uses 1366 × 900 DPR 1 and 390 × 900 DPR 2 with emulated touch, then resizes to 360 × 740. The SDK check uses 1366 × 840 and 390 × 840 at default DPR 1. Both use reduced motion. Each local column includes desktop and mobile.

| Playwright 1.62.0 engine | HTTP /2DLab/ | Extracted lab | SDK HTTP and file | Deployed main |
| --- | --- | --- | --- | --- |
| Chromium 161.0.8219.4 | Pass | Pass | Pass | Pass |
| Firefox 153.0 | Pass | Pass | Pass | Unchecked |
| WebKit 26.5 | Pass | Pass | Pass | Unchecked |

The common path restarts and single-steps all six scenes, inspects a recorded jump, visits all seven workshops and editors plus three strategy games, checks layout and compares five initial project exports. It exercises sprite undo and redo, Turntable ZIP integrity, an economy forecast and a tactical preview. It opens both links from an extracted launcher in a temporary directory. The SDK test exercises all four examples, including invalid imports, scrubbing and replay editing. The full main browser suite and individual R001–R007 browser suites ran in Chromium. The live site check covered the deployed main URL before this PR. It does not qualify a future deployment.

![Tactical preview during the Chromium desktop run](tactical.png)

## Measured cost

Ryzen 9 5950X, Linux x86-64, Bun 1.4.5. Each sample averages simulation work over the specified input prefix through the first result or end of recording. The timer starts after scene creation. Each build and scene had 20 warm-ups and 100 samples. Entries are nearest-rank **median / p95 / worst** in microseconds per tick. The worst number is a batch mean. These small timings vary with scheduling and JIT compilation. No speedup is claimed.

| Scene | Ticks | Baseline | R009 |
| --- | ---: | ---: | ---: |
| Skyline Relay | 447 | 0.189 / 0.484 / 0.729 | 0.190 / 0.225 / 0.241 |
| Tidewatch | 240 | 0.901 / 2.554 / 6.015 | 0.874 / 2.438 / 4.889 |
| Ashfall Pass | 193 | 0.565 / 1.984 / 3.043 | 0.579 / 2.128 / 3.177 |
| Dock Nine | 240 | 0.409 / 0.713 / 2.614 | 0.414 / 0.720 / 9.981 |
| Sunset Circuit | 240 | 0.327 / 0.730 / 5.024 | 0.228 / 0.703 / 13.423 |
| Starwake | 240 | 1.645 / 3.056 / 13.664 | 1.994 / 2.927 / 11.775 |

Chromium with GPU disabled, 1366 × 860 DPR 1, standalone Skyline, D held. Timed synchronous step button calls including simulation, UI updates and canvas submission. After 60 warm-ups, 300 samples gave 0.4 / 5.3 / 5.8 ms on the baseline and 0.4 / 5.2 / 5.6 ms on R009. Both submitted 1,200 drawImage calls on the main canvas. After forced garbage collection, used JS heap before and after five further restarts of 300 steps each was 3,500,792 → 3,662,380 bytes on the baseline and 3,501,224 → 3,662,228 on R009. Two snapshots cannot measure allocation rate or establish whether a leak exists.

## Candidate and reproduction

Local standalone HTML changed from 897,338 to 897,254 bytes. The 212,478-byte SDK ZIP and 336,293-byte SDK examples retained their sizes. Two complete builds produced identical 658,733-byte candidate ZIPs with SHA-256 `200d1b08ca2bf198bb4d4aec1cf49f3bb22824769773c8d0591f3009d8cfea7b`. Toolchain versions can affect ZIP bytes. Use each artifact’s own checksum. The build checks all members against fresh inputs, including licence and notices. Fault fixtures cover truncation, altered content, an unexpected path, stale content with a consistent manifest and a missing notice.

Run from the checkout root. Set CHROME to the executable if needed. Playwright browsers and Linux dependencies are test-only prerequisites. This machine used temporary Ubuntu libraries for WebKit (libevent, libmanette and libhidapi-hidraw). No browser dependencies are required to build the candidate.

```sh
set -e
bun test
bun tests/base_soak.mjs
bun tests/tactical_soak.mjs
uv run --offline --no-project python tests/candidate_faults.py
uv run --offline --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
for engine in chromium firefox webkit; do
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
  ENGINE="$engine" uv run --no-project --with playwright==1.62.0 python tests/sdk_browser.py
done
for suite in browser relay_browser foundry_browser collision_browser particle_browser architect_browser radiance_browser intelligence_browser; do
  uv run --no-project --with playwright==1.62.0 python "tests/$suite.py"
done
baseline=$(mktemp -d)
git archive f200b1688db19c5a5916f3474f1197c35c9ca642 | tar -x -C "$baseline"
(cd "$baseline" && uv run --offline --no-project python tools/standalone.py)
bun tests/refinery_profile.mjs "$baseline"
bun tests/qualification_profile.mjs "$baseline"
uv run --no-project --with playwright==1.62.0 python tests/qualification_profile.py "$baseline/build/2DLab.html" build/2DLab.html
```

For the deployed site add `--pages` to the Chromium qualification command. Use `--capture docs/r009` on the local Chromium run for the screenshots. See [Sprite Foundry](../WORKSHOP.md#check-the-exchange) and [Level-Edit](../TERRAIN.md#check-the-exchange) for optional upstream checks.

## Before any public release

- Repeat the live checks after merge. Confirm the deployed revision and the selected candidate’s checksums.
- Test physical keyboards, simultaneous fingers, lost focus, OS interruptions and Safari on Apple devices. Linux WebKit is a separate target.
- Profile presentation on real GPUs and allocation trends in longer sessions. Investigate the repeated download timeout.
- Review release notes, version, licences and artifact provenance with the maintainer. No tag, merge, release or publication is performed by the candidate tool.
