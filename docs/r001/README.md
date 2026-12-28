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
