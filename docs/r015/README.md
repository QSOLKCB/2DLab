# 2DL-R015 · The Artificial Intelligence Engine

Baseline `dffed6db42446792229c6c4a837474e78d8549d0` (PR #28). Implementation through `6aa2e914ed3771b27628222d8fe251710dec96b5`. Two optional previews use the existing simulations. No new game, network dependency, project format or live opponent policy.

## Can the scouts reach their assigned slots together?

[Field Command](../FIELD.md#cooperative-routes) already assigns distinct destinations. A minimum sum of walking distances says nothing about who gets the bridge at a particular tick. For Line at tick 1, the independent shortest paths produce **nine pair conflicts**. Planning in time and space clears all nine and settles the last scout at step 14. The starting positions come from the selected run. These figures exclude other traffic.

![Independent routes colliding at step three](traffic.png)

[Touch layout](traffic-touch.png)

Each search state is a cell and an elapsed step. Breadth-first search expands outgoing edges followed by a wait. Reject a transition if an earlier route occupies the destination next step or traverses the reverse edge. Accept a goal only if it can stay occupied through the horizon. This permits following a scout into a vacated tile. Rotate priority if a search fails. The first complete schedule wins. Memory for the parent table for one search is 4 × cells × (horizon + 1) bytes, excluding the queue and route arrays.

**Failed approach.** Both priority orders missed one of 426 feasible cases in the first 1,000 seeded trials. Reproduce with adjacency lists `[[3,5],[5],[0,4],[0,5],[],[0,1,3]]`, starts [1,0], goals [5,1] and eight steps. The first scout can move 1 → 5 → 3 → 5 while the second moves 0 → 0 → 5 → 1. Reserving 5 permanently on first arrival blocks the second scout. The fallback searches pairs of positions and allows temporary departures. It runs only for two agents on up to 64 cells (4,096 possible ordered pairs before exclusions). Larger problems remain heuristic.

## What happens after the opening order?

[Tactical Command](../TACTICAL.md#squad-planner) traces a selector through knockout, uplink defence and attack. Sequences discard proposed actions on failure. The chosen branch narrows the opening set or changes the doctrine. The search uses the actual move, shot, reaction, watch and end-turn rules on copies of the board. Up to 20 lines receive a material and objective score after the first enemy reply. Stable ties retain candidate order. Only the opening is previewed for confirmation. A fresh search follows each live order.

![Kestrel previews E6 before shooting at G2](planner.png)

[Touch layout](planner-touch.png) · [SDK contract](../SDK.md#ai-planning--ai)

## Evidence

- Bun 1.4.5 passed 202 baseline tests and 207 final tests (429,148 assertions). The independent joint reachability check agreed on all 1,000 seeded small directed graphs with two agents. It found 426 feasible cases. Deliberately corrupted schedules exposed shared cells and head-on swaps.
- Across 1,000 tactical positions 10,725 candidate lines replayed legally with matching enemy replies and results. A separate 1,000-match soak executed 31,927 orders. These checks establish legality and reproducibility. They do not establish strategic strength.
- Loading Tactical Command first exposed a circular import through the SDK barrel. Running the full suite alone masked it. A direct terrain module import fixed it and a fresh Bun process now checks that entry point.
- 3,614 strategy comparisons against the baseline matched. All 157 prior SDK exports retained their names and types and 1,647 sampled gameplay steps matched. The extracted SDK ran the planner, route sample and ten documentation examples. Two candidate builds matched, the checksum passed and five damaged fixtures were rejected.
- Playwright 1.62.0 exercised both planners in Chromium 161.0.8219.4, Firefox 153 and WebKit 26.5 on a local /2DLab/ HTTP path and offline HTML. Desktop 1366 × 960 DPR 1 and emulated touch 390 × 960 DPR 2 covered collision markers, scrubbing, log preservation, order preview, keyboard confirmation, undo and switching boards and enemy policies.

## Measurements

Linux, Ryzen 9 5950X, Bun 1.4.5. Ten warm-ups, then 100 samples per operation using the 50th, 95th and 100th ordered values. Headless calculations exclude rendering and input. Concurrent browser tests add scheduling noise. No speedup claim.

| Operation | p50 ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: |
| Baseline opening advice | 0.076 | 0.156 | 0.670 |
| Current opening advice | 0.074 | 0.153 | 0.806 |
| Squad planner, Sunset Array opening | 1.272 | 2.146 | 2.904 |
| Line schedule from tick 1 | 0.702 | 1.039 | 1.951 |

| Local build | Before (bytes) | After (bytes) |
| --- | ---: | ---: |
| Standalone HTML | 997438 | 1015035 |
| SDK ZIP | 242161 | 258749 |
| SDK examples HTML | 387269 | 416141 |
| Candidate ZIP | 741775 | 774318 |

## Reproduce

Use the root README browser setup. Set CAPTURE=1 for screenshots.

```sh
base=$(mktemp -d)
git archive dffed6db42446792229c6c4a837474e78d8549d0 | tar -x -C "$base"
bun test
bun tests/tactical_soak.mjs
bun tests/intelligence_profile.mjs "$base"
bun tests/refinery_profile.mjs "$base"
uv run --no-project python tests/candidate_faults.py
uv run --no-project python tools/candidate.py
(cd build && sha256sum -c 2DLab-candidate.zip.sha256)
for engine in chromium firefox webkit; do
  ENGINE=$engine uv run --no-project --with playwright==1.62.0 python tests/ai_browser.py
  uv run --no-project --with playwright==1.62.0 python tests/qualification_browser.py --engine "$engine"
done
```

## Limits

Only scouts reserve space in this static preview. The live simulation still reacts to haulers, enemies and combat. No simultaneous arrival or shortest overall schedule guarantee. The tree has no persistent running state. Longer tactical combinations and enemy follow-ups can change the outcome. Test adaptive traffic and deeper search against fixed budgets before considering live integration. Physical touch, native Safari, GPU presentation, heap profiling and deployed Pages checks remain outstanding.
