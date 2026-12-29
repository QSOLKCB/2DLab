# 2DL-006 · The Light & Colour Workshop

[Open Prism Hollow](https://qsolkcb.github.io/2DLab/#lighting) or select **Light & Colour Workshop** in the portable lab. The scene runs entirely in Canvas 2D. Lumen 06 is an 80 × 80 mining robot with 12 animated cels.

## Try a controlled comparison

1. Rewind to frame 000. Choose **Pin A**. This saves the current controls and painted map on the left.
2. Drag the lamp from one side of the helmet to the other. Move the divider below the scene to inspect the two highlights. The small blue and purple **Normal** image stays the same.
3. Under **Ramps**, choose **Glacier** and raise **Ramp mix** to 100%. Try changing the middle swatch. Then raise **Sprite lift** under **Shadows**.
4. **Save pair** downloads one 1024 × 288 PNG. Its left and right halves are the complete 512 × 288 views A and B, regardless of the divider position. The camera button saves B alone.

Before the first pin, A uses the unlit sprite with all passes off. Both views use the same source animation, tick and background. Use **Compare** to hide or show the split. Pin again to replace A. The map previews always show B.

## Six experiments

| Experiment | What to change | What to look for |
| --- | --- | --- |
| Painted | Pick a brush colour and radius. Select **Paint** or **Erase** and drag. **Move** returns to the lamp. | The light stays fixed in the scene as the actor moves. The transparent map includes the starting crystal glow and lamp pools. Adjust opacity or clear the entire layer. |
| Normals | Drag anywhere in the scene. Adjust lamp colour, power and distance in front of the sprite. | The renderer shades each visible texel using its surface direction and the direction to the lamp. A low lamp depth makes a sharper change across the curved panels. |
| Ramps | Pick Furnace, Glacier, Orchid or Jade. Edit any of the five stops, dark to light. | At full mix, luminance selects one of five RGB colours. Disable rim light and painted light to see just the ramp. A zero mix restores the previous pass. |
| Rim light | Set the colour, width in native sprite pixels and strength. Move the lamp. | A second light catches silhouette edges facing away from the lamp, including holes. It leaves transparent pixels untouched. |
| Shadows | Raise the actor, adjust density and softness, then disable shadows at the same height. | Adjacent columns near the foot line form separate supports. As lift increases, each patch spreads, fades and shifts away from the lamp. These are local contact shadows. |
| Radiance | Enable the pass, then change crystal colour and lamp travel. | The two lights cast different shadows behind the sprite. Inspect each field in the panel below the scene. |

Each tab has an independent **Enabled** switch. **Reset** restores the selected experiment. Resetting the painted layer restores the starting light map. Undo and redo cover up to 24 map edits, including clear and reset. Escape cancels a drag.

With the stage focused, arrows move the lamp one scene pixel and Shift + arrows move ten. Space plays or pauses. Comma and period step back and forward. Playback runs at 60 Hz and starts paused when the browser requests reduced motion.

The cavern repeats every six seconds. Each imported animation follows its own cel durations. The frame counter wraps when both loops return to the start together. For example, an eight-second sprite and the cavern repeat together after 24 seconds. For longer combined loops, the scrubber shows the current minute. Play or step past either end to change minutes, or rewind to return to frame 000.

## Pixel Lighting Engine

1. Rewind Lumen 06, choose **Pin A** and enable **Radiance**. A retains the original five passes. B combines them with the light field. Drag the lamp to the left of the robot and toggle **Sprite occlusion**. Where the sprite blocks warm light, the blue crystal can still reach the background.
2. Set **Lamp travel** to 120 px and press Play. The lamp sweeps horizontally around the dragged position every six seconds. It stops at the scene edges. Step to frame 090 for the rightmost position and 270 for the leftmost. Lamp travel only applies when Radiance is enabled.
3. **Normals** controls the lamp colour, power and depth. Its switch controls the original normal shading. Radiance separately uses the same lamp for the background and the current normal map for crystal highlights. Adjust **Surface gloss** to concentrate those highlights. Set **Crystal power** to zero to isolate the primary lamp and sprite glow.
4. **Emission threshold** selects bright texels from the original artwork, before shading. Lower it for a dim imported sprite. **Sprite emission** adds their own colours back to the surface and spreads a crystal-coloured glow nearby. At zero, both contributions stop.
5. Choose **Light field B**, **Blockers B** or **Glow distance B**. The first shows the light before compositing. White in Blockers marks sampled sprite coverage. In Glow distance white marks sources and brightness falls with grid distance. **Save map** downloads the selected diagnostic as a 128 × 72 PNG. The three native sprite previews remain separate.

The field samples one point per 4 × 4 scene pixels. A covered lamp cell blocks that lamp’s direct field, including when the sprite moves over it. Fine gaps and small lights may disappear at this resolution. A ray is blocked if either endpoint is covered. Local glow is an artistic approximation that spreads through the silhouette. Crystal and lamp light use direct visibility. Background art and painted light do not block either source. Disable Radiance to restore the original rendering.

[SDK contract](SDK.md#pixel-lighting-engine) · [Measurements and captures](r006/README.md)

## Relight a Sprite Workshop animation

Edit or import a project in [Sprite Workshop](WORKSHOP.md). Come back and select **Use workshop sprite**. This takes a snapshot for both views, using the Relay Courier if the editor has never opened. Repeat after further edits. The reset icon beside this button restores Lumen 06.

Lumen’s parts supply their own height fields. Imported sprites use an estimated bevel based on distance to the transparent silhouette plus a small brightness contribution. Dark markings can therefore read as indentations. Each cel gets its own normal map. The original palette, timing and alpha remain intact. A common baseline across the animation keeps the feet from snapping to a different height on each frame.

Select a preview to save that cel at its native resolution.

- **Albedo** contains the original colours and alpha.
- **Normal** maps signed XYZ to RGB. Positive X points right, positive Y down and positive Z towards the viewer. A flat surface is approximately RGB (128, 128, 255). Invert green for a renderer that expects Y up.
- **Lit sprite** includes the normal lighting, palette ramp, rim and optional Radiance material response, with the original coverage. Scene paint, the lamp and floor shadows stay in the scene PNG.

The workshop keeps changes in memory while switching labs. PNG exports are snapshots. The timing report records measurements. Neither file restores a paint session.

## Measure one frame

Choose **Pin A**, change B, then **Measure**. Playback pauses. Each full view gets eight warm-ups and 120 samples at the same frame on separate canvases. The order alternates within each pair. The bars show mean B pass times. The summary gives median, p95 and worst full-render times for A and B in milliseconds. Enter a device label and choose **Save JSON** for the settings, frame, sprite name, viewport, DPR, browser, pass means and raw full-render samples. A new pin, another frame, playback or a lighting, paint or source change invalidates the report.

Full-render samples include Canvas submission, sprite upload and timing overhead. Pass means cover the named work only. Radiance includes the field upload and scene blend. The original five pass keys remain present with zero for disabled passes. The extra radiance key appears only when enabled for that view. The timer excludes scene construction, normal generation, UI, display and GPU completion. Very small values can fall below clock resolution. Use repeated runs on one device for comparisons.

For a concrete example, the [sample timing report](prism-timing.json) was exported from the portable build in headless Chromium 151.0.7922.34 on a Debian 13 x86-64 sandbox reporting an Intel Xeon Platinum 8573C. Frame 000 used Lumen 06 and the default controls. Normal lighting averaged about 0.41 ms and palette mapping about 0.17 ms over 120 samples in that run. The other three passes each averaged under 0.06 ms. These figures describe one run on that host.

[Lighting math](../src/lighting.mjs) · [Robot artwork](../src/miner.mjs) · [Scene and passes](../src/hollow.mjs) · [Controls](../src/light-workshop.mjs) · [Bun checks](../tests/lighting.test.mjs) · [Browser checks](../tests/light_browser.py)
