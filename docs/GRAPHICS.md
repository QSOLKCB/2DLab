# 2DL-004 · The Graphics Workshop

Open [Ember Harbour](https://qsolkcb.github.io/2DLab/#graphics) in the lab or choose **Graphics Workshop** in the portable HTML. The scene starts with Relay Courier running along the pier and Beacon Narrows on the far shore.

## Compare one change

1. Pause and scrub to a frame where the buoy is clear of the lamp posts. Frame 124 works with the original settings.
2. Choose **Vectors**, turn off **Wave motion** and set **Buoy scale** to 2×. Select **Pin A**.
3. Change **Scene buoy** to **Bitmap**. Drag the divider across the buoy. The left side keeps the vector drawing. The right side uses the raster copy.
4. Play, step or reverse the sequence. Both sides advance together. **Compare** hides or restores the split. **Pin A** replaces the reference with the current controls.
5. **Save PNG** exports the visible 512 × 288 pixels. The divider and A/B labels stay out of the file.

The six experiment tabs apply to one scene. Switching tabs keeps all edits. **Reset** restores the active tab’s controls. The player starts at half speed, or paused if the browser requests reduced motion. Playback pauses when you leave the workshop or switch away from the window.

| Control | Action |
| --- | --- |
| Space on the focused harbour | Play or pause |
| Left and right arrows on the harbour | Pause and step by one frame |
| Timeline | Seek to any frame from 0 through 4,095 |
| Speed menu | Play at ¼×, ½×, 1× or 2×, or reverse at −1× |
| Divider | Drag, tap or use the arrow keys on the focused slider |

The clock uses 60 simulation ticks per second at 1×. The camera advances one world pixel per tick. The timeline repeats from the beginning after frame 4,095. Imported animation periods can differ from the timeline length.

## Six experiments

### Parallax

Set every layer to 1× and follow the cranes. Then reduce the hills to 0.25× and increase the foreground to 1.5×. The offset display reports the source pixel at the left edge. Wrapping repeats each 1,024-pixel layer. Turning wrapping off clamps the view to its last complete 512-pixel window. Pixel snapping rounds the offset before drawing. Step through a slow layer with snapping off to see fractional sampling.

### Bitmaps

The courier uses the Sprite Workshop’s palette, frame durations and indexed pixels. Select **Indexed** or **RGBA** at eight bits per channel. The colour values agree when cycling is off. Tap the enlarged sprite to pause and inspect one pixel. Set two bits per colour channel and compare rounding with a 4 × 4 Bayer dither. **Cycle palette** rotates the colour lookup every eight frames while preserving each pixel’s alpha. Smooth scaling affects the scene. The inspector always shows source pixels with nearest-neighbour sampling.

For the eight 32 × 32 starter frames, the indexed source uses 8,192 one-byte indices plus 56 palette bytes. The RGBA source uses 32,768 bytes. The bit-depth control quantises the RGB output in both paths. It leaves the buffer layout unchanged.

### Tilemaps

The pier uses 64 columns and six rows of 16 × 16 tiles. Turn on **Show tile IDs** to inspect hexadecimal indices 0 through F. The first four tiles animate water glints every eight frames. Switch to **Full bitmap** at the same frame to see a preassembled copy of that phase.

The atlas uses 16,384 RGBA bytes and the map uses 384 index bytes. One 1,024 × 96 flat image uses 393,216 RGBA bytes. The renderer caches four flat phases for comparison. All byte counts describe raw source representations. They exclude browser memory overhead, working canvases, caches, encoded PNGs and JSON metadata.

### Vectors

The buoy uses a filled Bézier silhouette, curved lamp, stripe and base. Both renderings use the same geometry and pivot. One draws paths at the requested size. The other rotates and scales a 24 × 32 bitmap using nearest-neighbour sampling. Compare the edges in the paired inspector.

### Scanlines

Each reflected water row samples the upper harbour at a horizontal offset. Change displacement and wavelength, or turn off the reflection. The cyan trace shows the offsets magnified four times. The amber trace shows the source span of the pier surface. **Pier perspective** stretches a progressively narrower slice across each lower row. **CRT lines** darkens alternating rows of the final image.

### Particles

Pause at frame 124 and select **Particles**. Leave **Effect** off, press **Pin A**, then select **Water spray**. Move the divider across the buoy. B has 128 live particles at seed 42 and has dropped 156 requests since tick zero. Step back one tick and forward again to recover exactly that pattern.

- **Seed** (0–9,999 in the workshop) changes the pattern. **Wind** adds a quarter pixel of horizontal travel per tick for each step. Negative wind blows left.
- **Emission rate** multiplies an effect's batch size. **Particle limit** caps concurrent particles. At zero capacity every request drops. At zero rate there are no requests. Edits replay the entire sequence with the new values, while A keeps its settings until you pin again.
- Sparks and smoke rise from the buoy. Dust and trails follow the courier. Rain covers the scene. Explosions repeat every 56 ticks. The [SDK guide](SDK.md#particle-engine--particles) lists emission schedules.
- Select **Measure A/B** to pause and time the full pinned and edited scenes, even with the divider hidden. A starts at the original settings. Each side gets eight warm-ups and 60 timed renders, alternating which side runs first. The display reports CPU time for one render in milliseconds. The 16.67 ms interval at 60 Hz also has to cover other work. GPU presentation, the divider, scope and interface are outside this sample.
- **Save JSON** exports both settings, source names, counts, environment and raw samples. Save before changing frames, settings or sources. The export is a measurement record and contains no sprite or terrain project data. **Save PNG** still captures the visible wipe.

See the [R004 report](r004/README.md) for captures, measurements and verification commands.

## Use your own edits

The source names below the player link to the other two workshops. Paint a new pose or cut a channel. Come back and choose **Use workshop edits**. The renderer takes both current projects at that moment, including unsaved edits. A workshop you have not opened contributes its starter. The reset button beside **Use workshop edits** restores the harbour’s original sources.

The coastal profile looks north from the water. The southernmost dry tile in each column supplies the material. The number of land cells and exposed cliffs affect height. Empty columns form gaps in the rock shelf. Cranes, boats, houses and lighthouses are separate scenery. Both sides of a comparison use the same source snapshot. The original projects remain editable, and their own save buttons preserve them beyond the current tab.

## Check the rendering

Run the [verification commands](../README.md#verify-and-extend). The [Bun checks](../tests/graphics.test.mjs) cover layer offsets, terrain profiles, atlas addresses, byte counts, alpha preservation, dithering, perspective and the Sprite Foundry RGBA reference.

The [browser check](../tests/graphics_browser.py) renders 1,000 deterministic frame pairs in a single Chromium session. It compares every pixel in the indexed-sprite and tilemap path with an RGBA sprite and the full bitmap. Both paths use the same effects and keep palette cycling off. This checks equivalence within the tested browser. Other browsers may rasterise antialiased curves differently.
