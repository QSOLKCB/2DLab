# 2DL-008 · The Turntable

[Open The Turntable](https://qsolkcb.github.io/2DLab/#turntable) or choose **Turntable** in the portable lab. Pick the Kestrel VTOL, Breaker tank or Mantis walker. Each is an original triangle mesh. You can also load your own local OBJ.

## How many directions do you need?

1. Choose **Kestrel VTOL**, press **Reset**, then select **Silhouette**. Reset stops the rotation and restores eight 64 px cells at 30° elevation.
2. Drag the left view to turn the mesh. For an exact comparison, focus the angle slider and press Home, then use the arrow keys in 0.25° steps. The right side selects the nearest direction. Orange shows source pixels missing from the sprite. Cyan shows extra pixels.
3. Compare eight and sixteen directions at the same angle. More directions cost texture space and can reduce the change in outline when the facing switches.
4. Click **Snap**. Both masks now use the same angle. Click a thumbnail or press left and right outside a form control to step between directions. **P** toggles spin.

The source preview renders at 256 × 256. The comparison rasterises the live angle again at the chosen cell resolution and compares that coverage with the baked cell. **Match** is the intersection divided by the union of the two masks. Empty masks have no score. This isolates the effect of direction snapping from differences in display resolution.

At 17° with the default Kestrel, 4 columns and 1 px padding, the measurements are as follows.

| Directions | Nearest facing | Missing | Extra | Match | Each PNG |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 8 | 0° | 198 | 154 | 60.4% | 264 × 132 |
| 16 | 22.5° | 80 | 89 | 79.5% | 264 × 264 |

## Bake and anchor

The [rasteriser](../src/turntable.mjs) uses an orthographic camera, double-sided flat shading and a depth buffer at pixel centres. Every direction shares the same bounding sphere and scale. **Elevation** goes from 0° at the horizon to 90° overhead. The model is Y-up with its front along +Z. At 0° yaw it faces the viewer, and increasing yaw turns its nose towards +X. On an overhead map, 0° faces down and 90° faces right.

- Choose 4, 8, 16 or 32 directions. Cell sizes are 32, 48, 64, 96 and 128 px. The bake updates when a setting changes.
- **Ground** projects the point directly below the model centre at the minimum model Y. It follows elevation and size. **Centre** uses half the width and height.
- Drag the right view or use X and Y for a custom anchor. A size change scales a custom pivot to the new cell, rounded to whole pixels. Selecting another model restores Ground.
- The pivot is shared across all directions. Moving it only changes the placement metadata. Guide marks, the platform and its shadow stay out of all images.

## Use the files

**Export atlas** creates a ZIP with `atlas.json`, `colour.png` and the enabled maps. Each PNG has the same dimensions, gutters and alpha coverage. The individual PNG button saves the inspected layer, using colour for the silhouette comparison. Selecting Depth or Normals turns on that export. To leave a map out, turn off its switch before exporting.

| File | Meaning |
| --- | --- |
| `colour.png` | Shaded RGB and binary alpha. Transparent cells and padding contain zeroes. |
| `depth.png` | Near surfaces are brighter. View-space depth from the mesh centre is `(R / 255 * 2 - 1) * projection.radius` in model units. |
| `normal.png` | Decode each RGB byte with `channel / 127.5 - 1`, then normalise the vector. X points right, Y down and Z towards the camera, matching the Light & Colour Workshop convention. |
| `atlas.json` | `qsol.2dlab.directional-atlas.v1`. Sheet size, grid, padding, filenames, camera, frame angles, source rectangles, local pivots and opaque bounds. |

Treat the depth and normal textures as linear data. Ignore transparent texels. Depth uses the same range for every direction. Colour already includes lighting.

Frames run left to right, then top to bottom. The stride is the cell size plus twice the padding. Frame x and y exclude padding. Bounds and pivots are measured from the top-left edge of the cell in untrimmed pixels, so a bottom-right pivot can equal the cell size. A fully transparent frame has null bounds.

With the JSON parsed as `atlas` and the colour PNG decoded into `image`, draw a facing at a world anchor like this.

```js
function drawFacing(ctx, image, atlas, angle, x, y, scale = 1) {
  const frames = atlas.frames
  const yaw = ((angle % 360) + 360) % 360
  const index = Math.round(yaw * frames.length / 360) % frames.length
  const f = frames[index]
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, f.x, f.y, f.width, f.height,
    x - scale * f.pivot.x, y - scale * f.pivot.y,
    scale * f.width, scale * f.height)
}
```

**Sprite Workshop project** is a separate editable copy. Choose 32 or 64 px and at most 16 directions. The exporter reduces all frames together to 15 opaque colours plus transparency and uses 120 ms per frame. Open `turntable.sprite.json` in the [Sprite Workshop](WORKSHOP.md) or VANILLAJS Sprite Foundry. Sprite v1 carries no pivots, camera, depth or normals. Keep the atlas ZIP for those. The indexed copy defaults to local use. Check your model’s licence before distributing assets.

## Local OBJ input

Use a UTF-8 Wavefront OBJ with `v` positions and `f` faces. Positive and relative negative indices refer to vertices already read. Triangulate complex faces before export. The reader accepts convex faces with 3–32 corners, up to 512 KiB, 8,192 vertices and 4,096 resulting triangles. A further limit on the total squared edge lengths relative to model radius bounds rasterisation work. Meshes with unusually dense overlapping faces may need simplification.

The importer centres the used geometry, applies a neutral material and computes face normals. Texture coordinates, authored normals, material files, animation and external references are ignored. The local mesh stays in this tab. Keep the original OBJ if you want to bake again later.

## Verify

Run `bun test tests/turntable.test.mjs` for occlusion, normals, angle wrap, silhouette comparisons, packing, pivot invariance and 1,000 directional views. The [browser checks](../README.md#verify-and-extend) unpack the ZIP, check its CRCs and compare each PNG rectangle with its thumbnail. The [Sprite Foundry exchange](WORKSHOP.md#check-the-exchange) also checks a full 16-direction project.
