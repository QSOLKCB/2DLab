# 2DL-R007 · The Intelligence Upgrade

Baseline `021b5d3b526eb6f2024e55707b92234bb7f64c67` (PR #20). Implementation through `7aca795c2b89a277d5c1ee71be0db73c19814bd2`. Three existing games share an experiment in making decisions inspectable. All three keep their original opening rules.

## Why did the shorter plan take longer?

In [Field Command](../FIELD.md#formation-orders) choose a formation and **Run example** with raids enabled. The two runs take the same orders. **First split** seeks to the first differing friendly position. Toggle planners and follow the trucks past the crossing.

| Order | First split | Planned steps | Flow scout arrival | Flow blocked ticks | Flow finish | Individual finish |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Rally area | 14 | shared goals | 23 | 18 | 251 | 255 |
| Line | 13 | 65 | 15 | 11 | 251 | 360, timeout |
| Wedge | 13 | 57 | 32 | 52 | 339 | 360, timeout |

Ticks last 250 ms. Blocked ticks count failed friendly movement attempts throughout a run. Both individual formations delivered nine of ten ore. Wedge reduced initial walking distance by eight steps relative to Line. The extra blocking and later delivery illustrate why a static assignment alone cannot predict convoy time. These measurements do not isolate any one obstruction as the cause.

![Line at the first split, with assigned destinations and planner counters](formation.png)

The original group order permitted any scout to occupy any rally cell. Distinct slots make a line possible. Generate centre, north, south, then increasing ranks. For a wedge, move each rank one more column behind the point. Snap to unused connected ground by squared grid distance plus nine beside a mine or depot. Lowest cell index breaks ties. Occupancy and hidden enemies have no influence on that choice.

The [SDK solver](../SDK.md#intelligence) searches the reversed graph from each slot. For free slots S and next unit i, take the minimum of distance(i,j) + cost(S excluding j) over reachable j in S. The empty set costs zero. Process units by ID and slots in order. Equal scores retain the first candidate. With n agents this needs n breadth-first searches and at most n × 2ⁿ assignment trials. Greedy nearest placement fails even on the four-cell chain 0–1–2–3 with starts [1,0] and goals [0,3]. Taking slot 0 first costs four steps, swapping costs two. The two planners still use the existing movement reservations and detours. Flow can reuse each assigned slot’s distance field.

## Where did the ore go?

[Base Command](../BASE.md#economy-forecast) previously required playing out each spending policy. **Compare 30 s** clones the live match three times. Each branch executes the original simulation until 120 more ticks or match end. Existing construction, attacks and mining continue. Against Industry at the opening, Manual has 260 + 144 − 0 = 404 ore. Industry earns 296 and spends 520. Rush earns 144 and spends 335. Running a policy starts from the live state. A forecast assumes no further player intervention.

![Opening economy forecast with both spending policies](forecast.png)

## What makes E6 attractive?

In [Tactical Command](../TACTICAL.md#tactical-advice), select Vanguard on Sunset Array and preview the leading Kestrel move. The opening score is 55.2 position gain + 25 follow-up bonus − 0 reaction penalty − 0.8 travel = 79.4. Position includes uplink control, distance, exposure and enemy proximity. Scores share the live policy’s tie order. The list considers the best immediate shot per unit, overwatch and eligible moves. It excludes lethal routes and nonpositive scores. Undo remains available after confirmation.

![Vanguard movement preview and component scores](advisor.png)

## Measured cost

Linux x86-64, Ryzen 9 5950X, Bun 1.4.5. Each row has ten warm-ups followed by 100 sequential wall-clock samples, nearest-rank milliseconds. Field rows include setup and simulation to the result. Forecast and advice use opening states. Different tick counts, JIT and host load limit comparisons. These are headless calculations. No rendering speed or throughput improvement is claimed.

| Work | Median | p95 | Worst |
| --- | ---: | ---: | ---: |
| Flow, baseline rally | 4.607 | 6.485 | 7.390 |
| Flow, rally | 4.545 | 6.711 | 8.054 |
| Flow, line | 4.524 | 6.680 | 8.700 |
| Flow, wedge | 6.240 | 10.077 | 11.210 |
| Individual, baseline rally | 6.131 | 9.014 | 11.771 |
| Individual, rally | 5.035 | 8.307 | 10.427 |
| Individual, line | 8.505 | 12.362 | 15.341 |
| Individual, wedge | 6.731 | 10.940 | 13.710 |
| Three forecasts | 8.017 | 11.437 | 16.401 |
| Ranked advice | 0.153 | 0.207 | 2.206 |

Standalone HTML grew from 872,796 to 889,769 bytes, SDK ZIP from 188,183 to 191,297 and SDK examples HTML from 292,619 to 297,955.

## Repeat the checks

From the repository root with Bun, uv, Playwright and Chromium available, run the following. Set CHROME to a local executable if needed.

```sh
baseline=$(mktemp -d)
git archive 021b5d3b526eb6f2024e55707b92234bb7f64c67 | tar -x -C "$baseline"
bun tests/intelligence_profile.mjs "$baseline"
bun test
bun tests/base_soak.mjs
bun tests/tactical_soak.mjs
uv run --no-project python tools/standalone.py
uv run --no-project python tools/sdk.py
uv run --no-project python tests/sdk_kit.py
uv run --no-project --with playwright==1.62.0 python tests/intelligence_browser.py
```

- Baseline 164 tests. R007 passed 169 tests with 309,902 assertions. The new 1,000 seeded directed graphs use Floyd–Warshall and exhaustive permutations as independent references. Seed 7007 covers ties and impossible assignments.
- 3,614 comparisons matched the archived baseline. Compare both Field modes with raids on and off, idle and rally, both automatic Base duels and both Tactical maps with every doctrine pairing. Compare each simulated state and each tactical decision. This covers the selected scenarios only.
- Each soak ran 1,000 seeded matches. Base recorded 509,647 ticks with one ceasefire (match 923). Tactical issued 31,927 orders. The simulator recorded 218 reaction shots. The extracted SDK passed an external assignment call.
- Headless Chromium 161.0.8219.4, 1366 × 960 DPR 1 and 390 × 960 DPR 2 emulated touch, reduced motion. Checked mouse, keyboard, tap, v1 export, v2 download, rejected shape, reload and import, split seek, takeover and advice undo under HTTP /2DLab/ and offline file URLs. Set CAPTURE=1 for the desktop images.
- The wider mobile test exposed a stale cursor after reopening a log. On commit 4d0c545, seek the line example to tick 18, press ArrowDown on the map, seek back to 18 and compare pixels. The cursor survived. Clearing pointer state on seek fixes the exact pixel comparison. Typing R in the shape selector also now leaves the order log intact.

## Limits and follow-up

Older clients require v1 logs. Only explicit shaped orders need v2. The latest formation tracks original assignments, so a casualty can prevent full arrival. Cooperative time reservations and tactical lookahead remain experiments for future work. Physical touch, deployed Pages, non-Chromium engines, memory profiling and GPU presentation remain outstanding.
