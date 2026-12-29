# 2DL-002 · The Sprite Workshop

Open **Sprite Workshop** in the lab header or use [#workshop](https://qsolkcb.github.io/2DLab/#workshop). The same editor runs in the standalone HTML. Edits live in the tab. Use **Save project** to keep a local copy before closing or reloading.

## Make a running loop

1. Start with the Relay Courier. Select a frame in the timeline and press **D** to duplicate it. Set the new frame to **160 ms** to give that pose more weight.
2. Move a boot or redraw the scarf. The cyan onion skin shows the previous frame and pink shows the next. The neighbours wrap around the loop. Two frames give one ghost and a single frame gives none.
3. Select a red swatch, click **Swap colours** and choose another swatch. The two RGBA values trade places across every frame. Presets recolour the whole palette while keeping each slot’s alpha. Index zero always erases.
4. Watch the loop against Skyline or the checkerboard. Pause the preview and select a thumbnail to inspect a single pose. Add, duplicate, reorder or remove frames on the timeline.
5. Choose **Play in Skyline** to start a fresh run with a copy of the animation. Use **Edit sprite** to refine it and **Play in Skyline** again to replace the copy. **Restore courier** brings back the original actor.

Skyline draws the loop at 32 × 32 pixels, centred horizontally and aligned to the lowest visible row across all poses. This keeps the pivot still when the feet lift. The v1 project has no pivot field. The loop follows simulation time and facing direction. Its artwork never changes the hitbox, jump rules or movement. Shared settings links exclude the sprite.

## Drawing shortcuts

| Action | Input |
| --- | --- |
| Draw, erase, flood fill, sample | B, E, F, I. Right-drag also erases. |
| Pan after zooming | H and drag, or middle-drag |
| Move and apply a tool on the focused canvas | Arrow keys and Space |
| Toggle grid or duplicate the selected frame | G or D |
| Cancel a stroke or pending colour swap | Escape |
| Undo or redo | Ctrl or Cmd + Z, with Shift to redo |

A drag counts as one edit. The last 32 edits can be undone, including **New** and **Open**. The flip and clear buttons affect the selected frame only. Palette changes affect the entire loop.

## Exchange files

**New** includes a blank grid, two lab sprites and the seven VANILLAJS generators. A seed and symmetry option control generation. A blank project starts from a cleared character recipe. New blank and generated projects start with `OWNER-LOCAL-ONLY`. The two lab sprites use `Apache-2.0`. Opening a project keeps its licence.

| File | Contents |
| --- | --- |
| **Save project** · `.sprite.json` | Editable `qsol.vanillajs.sprite.v1` with name, licence, recipe, RGBA palette, frame durations and indexed pixels. Use **Open** here or import in VANILLAJS Sprite Foundry. |
| **Frame PNG** | Selected frame at source resolution with transparency. |
| **Sheet PNG** | Frames in timeline order. Defaults to four columns with one transparent pixel of padding. Choose 1–16 columns and 0–8 px padding. |
| **Atlas JSON** | Matching `qsol.vanillajs.sprite-atlas.v1` rectangles, durations, bounds and masks. Alpha values of 128 and above count as solid in the masks. |

Use the project for editing. The PNGs and atlas omit editor guides. **Open** validates the file before replacing your work. V1 accepts 8, 16, 32 or 64 pixels per side, 1–16 frames, 40–2,000 ms per frame and 2–16 palette entries. The UTF-8 project limit is 256 KiB.

## Check the exchange

Run `bun test` for the local checks. For a two-way browser test, point the following command at a local [VANILLAJS checkout](https://github.com/QSOLKCB/VANILLAJS/tree/b0aac97725e16e6797a2ff85a87ab716f3684cbd) at `b0aac97725e16e6797a2ff85a87ab716f3684cbd`.

The exchange test opens fresh tabs for each project. Append `--continuous` to exercise repeated imports and downloads in one session. See the [R009 qualification report](r009/README.md) for the observed timeout.

```sh
CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/exchange.py ../VANILLAJS
```

The test runs both editors on loopback. It exports all seven Sprite Foundry examples and compares the unchanged workshop saves byte for byte. It then duplicates a frame, sets its duration to 187 ms, applies Arctic and sends the result back through Sprite Foundry. The test compares the re-exported project bytes and the complete parsed atlas metadata.

## Compare timing in Skyline

The preview shows milliseconds elapsed and left in the visible cel. **Foot line & body** overlays the common baseline and the 8 × 24 Skyline guide on the preview and the common foot line on the timeline. Foot y is measured in source pixels. Use the existing onion skin on the drawing grid to compare adjacent poses. Pause and select a thumbnail to start at its first millisecond.

Choose **Play in Skyline**, then **Inspect jump**. The **40 vs 160 ms holds** comparison temporarily gives every cel the indicated duration. Both sides use the same movement log and show the next landing. A single-cel project cannot show a differing cel. The original holds and Sprite v1 file remain unchanged. Return to the paused game or choose **Edit sprite** after closing the comparison.

## Animation Foundry

1. Set the first hold to 217 ms and the fourth to 41 ms. The strip below the thumbnails shows relative duration. Drag the slider or use arrow keys for millisecond selection. **First tick** and **Last tick** pause at the selected cel's first and last 60 Hz samples in the first loop. T0 is time zero. Playback resumes from the displayed time.
2. Turn on **Foot line & body**. Onion opacity affects the drawing grid and thumbnails. The white mark is the horizontal centre. All poses share the lowest visible row boundary. Shifting the lowest pose can move that line for the whole loop. **Shift pose** moves one source pixel per edit and refuses to crop any nonzero index, even transparent ink. **Copy hold to all** uses the selected frame's duration. Both operations support undo and redo.
3. Expand **Skyline poses**. Set Rise to 4 and Fall to 6, then **Play in Skyline → Inspect jump** before moving. At tick 33 the accepted jump uses cel 4 while the falling runner uses cel 6. Idle applies when grounded at rest. Running uses the global loop. The independent 40 vs 160 ms comparison deliberately uses timed loops without overrides.
4. **Save project** preserves the Sprite v1 project. Pose choices are tab-local and follow one-based slots when you reorder. New and Open clear them. Deleting the last available slot clears a choice outside the new range. Export packing controls also stay outside the project. Keep them unchanged between Sheet PNG and Atlas JSON. Columns are capped by frame count. Sheet and atlas downloads are disabled above 1024 px on either side. Use four columns or zero padding to fit. The SDK animation example accepts the editable project.

[Verification and captures](r002/README.md)
