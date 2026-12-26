# 2DL-005 · The Action Editor

[Open Neon Dojo](https://qsolkcb.github.io/2DLab/#actions) or choose **Action Editor** in the portable lab. Both fighters use the same editable move set. The six playable labs retain their original rules.

## Try two branches

1. Choose **Combo test** and press **P**. The starter inputs are **J** at tick 1, **K** at 8 and **L** at 18. The jab, cross and uppercut land at ticks 5, 14 and 25 for 6 + 10 + 16 damage. Use the combat log to jump to a particular event.
2. Select **08 · P1 K** in Inputs, then press **I** or tap **Pivot throw**. The jab can cancel into a throw on contact. The throw catches P2 at tick 13, locks out the uppercut at 18 and lands at 27. The fighters have switched sides and P1 has dealt 24 damage.
3. Turn on **P2 guard**. The jab is blocked. The throw still works because its cancel accepts a block and a grab bypasses guard. Undo the guard edit and the input replacement to get the original combo back.

## Change one frame

Choose **Starter** and **Pin baseline**. The jab opens on frame 5. Turn off **Active here**. The first hit now arrives at tick 6. Choose **Tick 5** to inspect the first divergence, even though total damage is unchanged.

**Move editor** loops one move against an idle target. Its range check tests the selected pose in isolation. **Combo test** replays both fighters from their starting positions. A move can spend only one contact across all its active frames. Pushback or an interruption can change the next collision.

| Tool | Effect |
| --- | --- |
| Boxes | Red marks the attacking rectangle, amber a grab, cyan P1’s hurtbox and purple P2’s hurtbox. A dotted attack outline is inactive. Select Target to edit the shared idle hurtbox on P2. |
| Stage | Drag the selected box to move it, a corner to resize it, or draw from an empty spot. Escape cancels a drag. With the stage focused, arrows nudge and Shift + arrows change width or height. Mirror changes the view only. |
| Copy to active / Copy to all | Stamp the selected attack or hurtbox onto the applicable frames of this move. Each frame remains independent. |
| Move frames | Select a frame and toggle **Active here**, or Shift-click a frame. Gaps may separate active frames. The green underline shows cancel windows. Comma and period step, P plays or pauses. |
| Move | Edit the name, strike or throw type, length, damage, stun and push. Throw flight sets the lock duration. Setting first or last active fills one continuous range. Keep at least one active frame and move active frames and cancel windows inside the new length before shortening. |
| Cancels | Choose a follow-up move, an inclusive opening and closing frame, and a condition. Add multiple windows to branch. Duplicate a move to add another slot. Deleting a move removes its commands and incoming cancels and renumbers later slots. |
| Training | Change starting distance or P2’s idle guard. Scores show totals over all 180 ticks. In Combo test the panel above shows each fighter at the selected tick. |

Coordinates use sprite pixels relative to the fighter’s feet. Positive X points forward, negative Y points up. Each box is an upper-left corner, width and height in the unmirrored pose. A box stays within X −28 to 60 and Y −54 to 0, with at least 3 pixels per side. Two boxes need positive overlap on both axes. Edges touching alone miss.

## Record and compare

Select **P1** or **P2** in Inputs. Use a move button or its key, in slot order **J K L I U O N M**. Paused commands replace the selected fighter’s command on this tick. During playback they go on the next tick. **Erase tick** removes one fighter’s input. **Clear** clears both tracks. Click any recorded command to seek and select its fighter.

**Pin baseline** holds the moves, spacing and guard setting in memory. Both simulations use the current command list. The comparison checks fighter state and combat events after each tick, including the contact pose before pushback. A cosmetic rename or rectangle edit with no effect on the fight can leave every tick identical. Re-pin to replace the reference. Opening a file, restoring Starter or changing the number of moves clears it.

## Combat order

- A tick lasts 1/60 second. Frames and ticks start at 1. Advance existing moves, process inputs, then test collisions. A new move starts on its first frame. An input during another move needs an eligible cancel. Rejected commands are logged and discarded.
- **On hit** and **On block** require that result from an earlier tick of the current move. **On contact** accepts either. **Always** also permits a cancel before contact or on a miss. A missed move registers on its final active frame.
- P1 resolves first on simultaneous contact. Both attacking and defending poses use their current frame rectangles. A strike interrupts the defender, applies damage and pushback, and prevents input for the next configured number of ticks. A follow-up that hits while the opponent is still stunned continues the combo. Guard blocks strikes while P2 is idle and able to act, with up to three pixels of pushback.
- A grab interrupts the defender and freezes both move clocks. Both fighters are locked through the landing tick. Landing deals damage, applies stun, puts the defender 24 pixels plus push behind the thrower and reverses facing. Combo eligibility comes from the grab tick. The throw resumes in recovery after the final active frame.

## Keep a move set

**Save actions** downloads `Neon-Dojo.actions.json`. Open the file again to restore moves, training settings and commands. Edits persist while switching labs in this tab. Save before closing. Undo and redo retain up to 64 edits, including a successful import. Use Ctrl or Cmd + Z and add Shift to redo.

The local `qsol.2dlab.actions.v1` format holds 1–8 moves, 1–60 frames per move, up to 12 cancel windows per move and one input per fighter per tick over 180 ticks. Move IDs and fighter indices start at zero. Inputs are sorted by tick, then fighter. The editor checks UTF-8, the 128 KiB file limit, rectangle bounds, field types and references before replacing a project. History, playback position and the comparison pin stay out of the file.

[Combat and file validation](../src/actions.mjs) · [Stage and picking](../src/action-stage.mjs) · [Editor](../src/action-editor.mjs) · [Replay tests](../tests/actions.test.mjs) · [Browser tests](../tests/action_browser.py)
