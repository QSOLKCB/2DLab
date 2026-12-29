# 2DL-R018 · The Second Qualification

**Decision.** The automated results support an offline candidate for review. Physical qualification and release approval remain open. This work keeps SDK 1.0.0, existing project formats and simulation rules.

- Merged R017 baseline `d8c6304b6272221000017ba1bf9581ad1904ee76` (PR #31)
- Implementation `41b9388f49e5abdef395aff58781e04577befc62`
- First qualification comparison `267ee2b777409138fca8cfc1003e3cd4e4c1f02f` (R009)

## Follow four projects through the offline package

[Start on desktop](start.png) · [Start on a phone-sized viewport](start-touch.png) · [Touch comparison](handoff-touch.png)

Open START-HERE.html from an extracted candidate. Save the initial Animation Director motion, generate and save Island 42, then open the Graphics Workshop. Inspect Transfer in Physics, choose Storm under Effects and save the mix. Switch to the renderer and back. The mix must still export identically. In Command, reserve routes for the line example at tick 1 and save. Return to the launcher, open the SDK and load the four files together in that order.

![Packaged SDK showing the four projects at pulse 6200](handoff.png)

At 3,000 pulses per second, pulse 6,200 is 2.0667 seconds. The motion and storm both reach floor(6200 / 50) = 124. The storm has 168 drops and 16 crate fragments. The static island stays at position zero with a 20-step path. The 4 Hz convoy reaches floor(6200 / 750) = 8. The [handoff check](../../tests/integration_browser.py) saves this observation, compares it with the CLI from the nested ZIP and steps back and forward. Floating samples are rounded to nine decimal places for cross-engine comparison. The same-browser return must match exactly.

**Defect found.** In Chromium the first immediate import sometimes showed only the two demo tracks. A queued details toggle started the demo while the four file reads were pending. The demo advanced the request revision and discarded the user selection. The inspector now initializes the fallback before assigning the first read its revision. The [regression](../../tests/sdk_browser.py) forces change, toggle and completion in that order. A separate touch harness race required waiting for the launcher navigation before setting the workshop hash.

## Evidence and limits

| Area | Observed |
| --- | --- |
| Bun baseline and implementation | 218 tests, 440,692 assertions each. Seeded soaks completed 1,000 base matches (509,647 ticks, one ceasefire) and 1,000 tactical matches (31,927 orders, 13 turn limits). |
| Compatibility | 129 R009 and 176 R017 export names and types retained. All six recorded runs agreed at every one of 1,647 steps with each baseline. Coverage is limited to these inputs. |
| Extracted SDK | The isolated consumer ran all 12 guide examples. [Source comparison](../../tests/kit_parity.mjs) matched every step, six WAV files, pier batches, tactical planning, 1,000 seeded mixed seeks and 1,000 contact cases. |
| Packaging | Two identical builds locally. Five existing damaged candidates, seven repacks and one stale sidecar rejected. Optimized Python was rejected with a failed report because it would disable assertions. |
| Browsers | Linux headless Chromium 161.0.8219.4, Firefox 153 and WebKit 26.5 via Playwright 1.62.0. Six scenes and ten tools on loopback under /2DLab/ and disk, 1366×900 DPR 1 and 390×900 DPR 2 with emulated touch. Packaged handoff used the same widths and DPRs at height 960. Chromium and Firefox used offline mode on disk. WebKit blocked HTTP(S) routes because offline mode blocks local navigation. |
| Programme | Physics, director, world, renderer, effects, AI, sound and SDK browser scripts passed across the three engines, HTTP and disk, desktop and touch. Renderer fallback ran on all three and context restoration on Chromium. The earlier workshop and scene browser suites ran on Chromium. The SDK and handoff checks ran again after fixing the import. |
| Deployment | Existing public Pages main passed the common desktop and touch checks in all three engines before this PR. Recheck the deployed revision after merge. |
| Exchange | Three unmodified VANILLAJS module hashes matched the [index](../INDEX.md). Level-Edit 846be8f compiled the terrain export. Seven isolated Sprite Foundry exchanges and the Turntable transfer passed with the local R009 VANILLAJS fixture. |

**Unresolved stress case.** With `tests/exchange.py PATH_TO_VANILLAJS --continuous`, the seventh example again reached Foundry download 21 and timed out after 30 seconds waiting for the atlas. Adding `--paced` inserts 1.1 seconds between examples in the same tabs. All seven and the Turntable transfer passed that way. Timing sensitivity alone does not establish the cause. Keep the unpaced case for diagnosis.

## Measurements

AMD Ryzen 9 5950X, Linux x86-64, Bun 1.4.5. Shared host with other work running. Values are median / p95 / worst, descriptive only. Each simulation sample is the mean µs per tick for the listed prefix, excluding creation, after 20 warm-ups with 100 measured runs. Both columns use the same recorded inputs.

| Scene | Ticks | R009 | R018 |
| --- | ---: | --- | --- |
| Skyline Relay | 447 | 0.227 / 0.326 / 0.373 | 0.195 / 0.716 / 1.263 |
| RTS | 240 | 1.563 / 5.232 / 10.307 | 1.458 / 4.805 / 14.442 |
| Tactics | 193 | 0.822 / 1.551 / 6.341 | 1.049 / 3.016 / 6.532 |
| Brawler | 240 | 0.510 / 0.749 / 3.436 | 0.547 / 1.085 / 10.141 |
| Fighter | 240 | 0.313 / 1.896 / 7.256 | 0.329 / 0.780 / 9.501 |
| Shooter | 240 | 2.070 / 4.653 / 10.131 | 2.431 / 4.887 / 8.019 |

- Chromium with GPU disabled, 1366×860 DPR 1, paused Skyline step and draw, 60 warm-ups then 300 clicks. R009 measured 0.4 / 5.5 / 5.9 ms and R018 0.4 / 5.5 / 6.0 ms. Both issued 1,200 drawImage calls. After five more 300-step restarts, post-GC JS heap went from 3,501,224 to 3,662,292 bytes and 3,597,632 to 3,761,596 respectively. This measures retention only.
- Headless Chromium, 1366×960 DPR 1. All 1,000 WebGL 2 and Canvas frame comparisons matched. Frame 124 readback after 20 warm-ups and 100 samples measured 1.7 / 2.4 / 2.8 ms for Canvas tiles and 5.9 / 6.7 / 7.8 ms for WebGL batches of 384. These include synchronous readback and cannot establish physical GPU frame times.
- Six replay sound exports per batch, 20 warm-ups and 200 samples. Cue collection took 1.578 / 2.793 / 3.778 ms and WAV generation including mixing took 32.564 / 38.552 / 47.331 ms. Device latency remains unmeasured.

| Local artifact in bytes | R017 | R018 |
| --- | ---: | ---: |
| Standalone lab | 1,036,984 | 1,036,984 |
| SDK ZIP | 277,057 | 277,126 |
| SDK examples HTML | 447,044 | 447,188 |
| Offline ZIP | 810,801 | 811,327 |

Local candidate SHA-256 `35d83ade8f3782ee8fd5acb07a9481e9735b07cbc294d065a7859590df9ff3c7`. Compare builds made with the same tools. CI pins Bun 1.3.6. Use the checksum supplied with each build.

## Reproduce

Use a clean Git checkout, Bun and Python via uv. Run from the root. The core command needs no browser or network. For the extended run, provision Playwright browsers and system libraries first. Set CHROME if using a separate Chromium binary.

```sh
uv run --offline --no-project python tools/qualify.py
uv run --no-project --with playwright==1.62.0 python tools/qualify.py \
  --engine chromium --engine firefox --engine webkit
uv run --offline --no-project python tools/verify_candidate.py build/2DLab-candidate.zip
```

The extended command repeats core and adds the common, SDK and packaged handoff scripts. CI runs core only. Inspect `build/qualification.json` for the revision, working tree flag, tool versions, requested commands, durations, statuses and artifact hashes. Only rely on a completed pass for the requested scope. Skipped engines are marked unrun. The report stays outside the reproducible archive.

The independent verifier expects an adjacent .sha256 file. It checks exact member lists, both manifests, SDK version banner, shared licence, notices and examples. It limits the archive and expanded contents at each level to 16 MiB. Checksums establish internal consistency. Use a trusted build or independently known digest before running any code.

Additional profiles and checks are separate. Set OLD to an absolute path to an extracted R009 Git archive with its standalone built using tools/standalone.py. Repeat the refinery comparison with the R017 archive. For Level-Edit set LEVEL_EDIT to its checkout. The public Pages command requires network access.

```sh
bun tests/refinery_profile.mjs "$OLD"
bun tests/qualification_profile.mjs "$OLD"
bun tests/sound_profile.mjs "$OLD"
browser_check() {
  uv run --no-project --with playwright==1.62.0 python "$@"
}
browser_check tests/qualification_profile.py "$OLD/build/2DLab.html" build/2DLab.html
browser_check tests/renderer_profile.py
for ENGINE in chromium firefox webkit; do
  export ENGINE
  for suite in physics director world renderer effects ai sound; do
    browser_check "tests/${suite}_browser.py" || exit 1
  done
  browser_check tests/qualification_browser.py --engine "$ENGINE" --pages || exit 1
done
```

## Before a release

Repeat the Pages smoke check after deployment. Test native Safari, interruptions on physical keyboards and multitouch screens, real GPU presentation, sustained allocation behaviour, speakers, headphones and audio latency. Investigate repeated downloads with browser diagnostics. Review the candidate digest and notices and obtain separate approval for versioning and publication.
