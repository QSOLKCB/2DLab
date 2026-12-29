# 2DL-011 · Tactical Command

[Play the skirmish](https://qsolkcb.github.io/2DLab/#tactical) · [2D Lab](../README.md) · [SDK v1](SDK.md)

Aurora takes the first turn in cyan. Ember responds in red. Both squads have the same three units and see the whole deck. Wipe out your opponent or score three uplink points. At the end of each round, count vehicles on the five violet tiles. The side with more vehicles earns one point. Ties earn nothing. After eight rounds the higher score wins, with equal scores a draw.

## Try a covered shot

1. Start on **Sunset Array** against **Vanguard**. Tap the red Mantis at G2. The blue stack at D5 blocks Kestrel’s shot.
2. Select the upper-left violet tile at E6. The route takes four steps and costs one action point. Confirm with **Move** or tap the tile again.
3. Tap the same Mantis. Kestrel now has a clear shot for three damage. Confirm with **Fire**, then **Undo** to recover the point and restore the target.
4. Set all three units to **Overwatch** and choose **End turn**. Watch the Mantis pass through G3 on its way to F3. Kestrel fires at G3 and the barrier at G4 absorbs two of the three damage. Ember can still hit back.
5. Try **Night Freight** to see how a different stack layout changes available routes and firing lanes. Changing the map or enemy starts a fresh match.

## Command the squad

| Vehicle | HP | Move | Range | Damage | Role |
| --- | ---: | ---: | ---: | ---: | --- |
| Kestrel | 7 | 5 | 5 | 3 | Reach the uplink early or flank a barrier |
| Breaker | 11 | 3 | 5 | 4 | Hold contested ground |
| Mantis | 8 | 3 | 7 | 4 | Cover a long approach |

Each survivor starts its turn with two action points (AP). A move costs one AP, regardless of route length. Firing costs one AP and is limited to once per turn. Move twice, move and fire, or fire and withdraw. Overwatch spends all remaining AP and requires an unused shot. You may change units between orders. **End turn** discards any unspent AP and commits your choices.

| Control | Keyboard | Effect |
| --- | --- | --- |
| Squad cards or friendly vehicles | 1, 2, 3 | Select a vehicle |
| Next unit | N | Cycle through units with AP |
| Tap a tile or enemy | Arrow keys, then Enter | Preview the route, risk or shot |
| Tap again or choose Move / Fire | Enter again | Commit the preview |
| Right-click | Escape | Clear the preview |
| Movement / Sight lines | V | Switch the tile overlay |
| Overwatch | O | Reserve a reaction shot |
| Undo | U | Restore the last order and any resulting damage during your turn |
| End turn | E | Let the AI play |

**Skip animation** resolves the same orders immediately. The field guide pauses playback. Leaving the lab keeps the match in the tab. Reloading starts over.

## Read the grid

- **Movement** highlights all open squares reachable in one action. Units and both cargo types occupy squares. The highlighted route is the actual shortest path the vehicle will follow. Equal paths use north, east, south, west order in map coordinates. Arrow keys follow these grid axes, which appear diagonal on screen.
- **Sight lines** highlights tiles within straight-line range and clear of high stacks. Range includes its boundary. Aim from tile centre to tile centre. A ray touching a blue stack even at a corner is blocked. Other vehicles do not obstruct sight.
- **Cover** depends on the direction of the shot. An amber barrier immediately across the edge where the shot enters the target square absorbs two damage. At a corner either incoming face can protect the target. Two barriers still absorb only two. A barrier farther up the ray has no effect. All clear, in-range shots hit.
- **Overwatch** lasts until the start of the watcher’s next turn. Pink hatching shows tiles covered by an enemy watcher. Each watcher fires once, at the first visible step within range. A stationary unit does not trigger a reaction. When several watchers can fire on the same step, Kestrel resolves first, then Breaker, then Mantis. A lethal hit stops the move and preserves later reactions.
- **Preview** distinguishes immediate overwatch damage on the route from the number of enemies that could fire from their current positions at the destination. A survivor finishes the move. The shot preview shows damage after cover and whether the hit would destroy the target.

## Enemy decisions

Both commanders recompute their next order from the current position, shots and remaining AP. Vanguard values closing the distance and taking violet tiles. Warden gives more weight to cover, exposure and guarding approaches. Both prioritise knockouts, reject routes with lethal reaction damage and use the player’s movement and combat rules. They see the same watch zones you do.

## Tactical advice

Set **Tactical advice** to Vanguard or Warden for Aurora. This is independent of Ember’s commander. Preview any of the top three positive scores, inspect the route or target and confirm with Move, Fire or Overwatch. Previewing spends no AP. Undo works as for a manual order.

Scores express a doctrine’s priorities. A move starts with the change in position value, adds a potential follow-up shot and deducts expected reaction damage weighted by the doctrine and 0.2 per step. Lethal routes are excluded. The advisor considers each unit’s best shot, useful moves and available overwatch. Ties follow the AI’s original iteration order. An empty list suggests ending the turn. No future enemy turns are searched.

## Implementation and checks

The [simulation](../src/tactical.mjs) validates the maps with SDK terrain, builds the movement graph with [Field Command](../src/field-paths.mjs) and resolves shots with integer grid crossings. The [AI](../src/tactical-ai.mjs) shares the route and reaction calculations. The [stage](../src/tactical-stage.mjs) uses the SDK isometric projection, the [Base Command](../src/base-art.mjs) vehicle renderer and its SDK Turntable sprites. The [controller](../src/tactical-command.mjs) uses the SDK fixed clock to play back intermediate moves and reactions. Combat outcomes are independent of rendering speed.

```sh
bun test tests/tactical.test.mjs
bun tests/tactical_soak.mjs
uv run --offline --no-project python tools/standalone.py
```

The unit suite checks all open tile pairs against a separate segment–box intersection calculation, legal movement, cover, interrupted moves, scoring and repeatable outcomes. The optional soak uses seed 2011. It varies six starting positions across both maps and both AI doctrines, then checks occupancy, AP, health, watch commitments, termination and result conditions for 1,000 games. The [browser checks](../tests/tactical_browser.py) play out a five-round win and an uplink loss, exercise undo and switch maps. Open `build/2DLab.html` and choose **Tactical** to play offline.

## Squad planner

Select **Squad planner** in Tactical advice. On Sunset Array against Vanguard the top opening sends Kestrel to E6 and then fires at G2. Select the line to preview E6. Confirm with **Move** to spend one AP. The planner now reconsiders the second action. **Undo** restores the previous choices.

The first row shows which tests ran. A possible immediate knockout takes priority. Otherwise, having more vehicles on the uplink selects Warden’s defensive preferences. The remaining positions use Vanguard’s approach. The planner considers up to four positive opening orders and up to four continuations per opening, plus stopping after each opening. It ends the hypothetical turn and predicts the selected enemy AI’s first reply. The best three sequences appear as buttons. The line below shows the predicted reply for the selected sequence.

Scores compare Aurora’s board value to Ember’s after that reply. Each side counts 80 per score point, 20 per survivor, 12 per vehicle on the uplink, 3 per HP and 2 per watcher. A win scores 10,000, a loss −10,000 and a draw zero. This short search can miss a longer combination or a threat later in the enemy turn. Nothing plays automatically.
