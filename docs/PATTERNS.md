# 2DL-007 · The Pattern Workshop

[Open Starveil](https://qsolkcb.github.io/2DLab/#patterns) or choose **Pattern Workshop** in the portable lab. The editor runs locally in Canvas 2D. Each preset pairs a projectile field with a ten-second dodge route.

## Can one degree close a gap?

1. Choose **Helix**. Click **Closest** to see the ship clear the nearest shot by 1.96 px at tick 383.
2. In **Spiral**, change **Turn per volley** from 13° to 14°. This keeps the flight path fixed.
3. Click **First hit** to jump to tick 285. Step back with comma and forward with period. The red ring marks contact. The line joins the two centres at their closest point within that tick.
4. Use **Undo** to recover the clear route, or fly a different route against the faster turn.

## Mix the four layers

Choose a tab to inspect it. A coloured dot marks an enabled layer. Switch it on or off, use **Solo** to disable the others, or move a slider to enable and edit it. Edits pause the preview and recalculate the complete route. Selecting a preset loads both the settings and its example flight. Undo and redo include preset changes, opening a file and recording a flight.

| Layer | Experiment |
| --- | --- |
| Fan | Aim the centre from vertical. Spread includes both limits. A single shot follows the centre. Sweep rocks the aim through a four-second sine wave. |
| Spiral | Distribute arms evenly around a circle. Set the starting angle, then add a turn after each volley. Reverse its sign to unwind the pattern. |
| Safe corridor | Fire rows from above. Set the horizontal spacing, lane width, side travel and sweep period. The dashed boundaries protect the ship’s centre from every layer at and below row 178. |
| Bullet hell | Fire rings with a repeating speed variation around each ring. Raise the petal count or reverse the turn. At zero variation every projectile in a ring travels at the same speed. |

Each layer has its own speed and interval. Tick 1 fires the first volley. Shots advance immediately and travel at constant velocity. The three radial layers start at (256, 86). The corridor centre moves sinusoidally about x = 256. The simulation removes a shot before its swept extent, including the pilot radius, can enter the moving lane. This can clear shots just outside the visible edges. Hiding **Guides** leaves the simulation unchanged.

Try **Crossfire** and change the corridor sweep period from 300 to 215 ticks. The saved route now drifts out of the lane. **Follow gap** replaces that flight with one along the new centre at y = 246. The maximum side travel and minimum period still permit the pilot to keep up.

## Fly and replay

Choose **Fly route**, then move with WASD, arrow keys or a drag on the scene. Press Play to start stationary. The purple ring follows your previous flight. Hold Shift or enable **Focus** to slow the ship. A drag steers towards the pointer at the same speed limit as the keyboard.

- **P** toggles playback. Space also works on the canvas. You can practise at ¼× or ½× speed.
- **Finish** holds the last position through tick 600. A full flight finishes automatically. **Escape** or **Cancel** restores the previous route. Switching workshops pauses a flight.
- **Replay** starts at tick 0 and stops on tick 600. Scrub with the slider or click a metric to jump. The thin line in the graph shows the current tick. Purple shows shot density and red marks contact ticks.
- **Save pattern** downloads `Starveil.pattern.json`. **Open** restores both the layers and the route. The last 32 undo steps stay in this tab.

### Reading the measurements

The 512 × 288 arena advances at 60 ticks per simulation second. Only the central 3 px radius of the ship can be hit. Shot radii are 3 px for fans and rows, 2.5 px for spirals and 2 px for rings. The glow and ship wings are cosmetic.

**Peak shots** counts the largest number of live projectiles at a tick. **Closest** is the minimum distance between centres minus both radii. For each tick the simulation minimises relative distance along the two moving segments, so two clear endpoints can still contain a hit. A value at or below zero counts as contact. **First hit** jumps to the first such tick. Multiple overlaps in one tick count once. Contacts leave the flight and projectile field running so two routes see the same volleys.

| Preset | Peak shots | Closest gap | Tick of closest pass |
| --- | ---: | ---: | ---: |
| Nova lattice | 299 | 31.24 px | 561 |
| Solar fan | 34 | 3.96 px | 371 |
| Helix | 105 | 1.96 px | 383 |
| Slalom | 97 | 31.48 px | 160 |
| Supernova | 122 | 2.38 px | 428 |
| Crossfire | 324 | 31.24 px | 561 |

## Local project format

The UTF-8 JSON object has a `format` of `qsol.2dlab.pattern.v1`, four settings objects (`fan`, `spiral`, `corridor`, `bloom`) and a `route`. Each settings object has an `on` boolean and the exact integer fields defined by [the slider ranges](../src/patterns.mjs). The file limit is 32 KiB. Projectiles and results are recomputed. Display guides, playback rate and undo history stay outside the file.

The route contains 601 [x, y] positions, starting at [256, 246]. Coordinates lie on a sixteenth-pixel grid within a 10 px margin. The ship moves up to 3 px per tick, or 1.25 px in focus mode, before rounding. The reader allows up to 3.045 px for rounding. Invalid files leave the current project and history intact.

Run `bun test tests/patterns.test.mjs` for geometry, contact, corridor and file checks. The suite saves and reopens 1,000 edits and compares tick counts, clearances and closest times. The [browser pass](../README.md#verify-and-extend) also records keyboard and touch flights and compares canvas frames after reopening.
