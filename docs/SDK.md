# 2D Lab SDK 1.0.0 · Public API

Use **`sdk/v1/index.mjs`** to run simulations, load workshop exports or draw sprites in your own game. Imports have no DOM, storage, network, audio, event loop or package installation requirements. The caller owns input, time, file access and rendering. The examples use Canvas 2D. The same module runs without a browser in Bun.

## Start offline

In the **extracted SDK kit**, open `index.html` directly. All four examples, artwork, licence and API guide are embedded. Try the following experiments.

1. Open a Turntable ZIP. Drag the ship to turn it, then switch from colour to normals. The green dot stays on the same pivot. See [facing.mjs](../examples/sdk/facing.mjs).
2. Select **Sprite animation** and try **Held stride**. Step across two cels with different holds or open a Sprite Workshop project. See [animation.mjs](../examples/sdk/animation.mjs).
3. Select **Dodge replay**, choose Helix and scrub the flight. Open a saved Pattern Workshop route to compare peak density and first contact. See [replay.mjs](../examples/sdk/replay.mjs).
4. Choose **Scene replay**. Mute sample 14 in Skyline Relay, seek to the end and compare the blue path with the amber original. Undo or save the branch. See [trace.mjs](../examples/sdk/trace.mjs).

Focus the canvas to step with the arrow keys or toggle playback with Space. Dropping the network connection does not affect any example. Selected files stay in memory in the current tab.

To integrate the SDK, copy the kit's **single bundled** [index.mjs](../sdk/v1/index.mjs) into your project, keep the Apache 2.0 [licence](../LICENSE) and [notices](../NOTICE) with it, and adjust import paths as needed. Assets retain their own licences. The source checkout uses the same import path but also needs its sibling modules, `src/` and `vendor/`. See **Building from source** below to make the copyable version.

## Project inspector and engine sessions

Open **Project inspector** below the four examples in the SDK page. The starter shows Skyline Relay’s first jump at pulse 700 alongside the courier sprite. Choose **Open JSON or ZIP** to replace the tracks together. Use the slider, arrow keys or ±1/60 s controls. In Scene replay, **Inspect current replay** takes a snapshot of the current branch alongside the starter courier. **Save sample** exports a diagnostic report. Project inputs remain unchanged.

```js
import {engine, replay, sprites} from './sdk/v1/index.mjs'
const run = replay.serialize(replay.record('platformer', [{a:true}, {}]))
const sprite = sprites.serialize(sprites.sample())
const pair = engine.compose([run, sprite])
const frame = pair.seek(50)
console.log(frame.tracks[0].data.cues, frame.tracks[1].position)
```

`engine.open(input)` accepts any JSON text or byte input supported by readProject, plus Turntable ZIP bytes. Binary input beginning with PK goes to the existing ZIP reader. All existing size limits and validation errors apply. The session exposes kind, format, hz, last, position, seek(index), step() and summary(). Position starts at zero. Seek returns a detached {kind, format, hz, position, data} observation. Summary returns the single-file CLI fields without sdk and leaves the cursor unchanged. Static projects have hz and last equal to zero.

| Kind | Native clock | Observation |
| --- | --- | --- |
| replay | 60 Hz, 0 through input count | Scene, simulation tick, result, stats and cues for the preceding input. Zero is the initial state. |
| field | 4 Hz, 0–360 | Flow and individual observations. Each planner holds its terminal state. |
| actions | 60 Hz, 0–180 | Empty events at zero, then the corresponding one-based combat row |
| pattern | 60 Hz, 0–600 | Pilot coordinates, shot count and clearance in pixels. Null denotes no measured gap. |
| effects | 60 Hz, 0–4095 | Frame, live emitter count, weather count, crate status and fragment count. Summary uses the saved frame. |
| director | 60 Hz | Native pose through the prefix and one loop, ending at loop + period − 1 |
| sprite and sprite-atlas | 1,000 Hz | Cel index, elapsed and remaining milliseconds through one pass, ending at durationMs − 1 |
| terrain, world, directional-atlas | static | Map analysis or atlas metadata summary |

`engine.compose(inputs)` accepts an array of one to four encoded projects. It validates the entire set before returning a session. Use hz, last, position, seek(pulse) and step(). The return value of seek or step is {hz, position, tracks} with observations in input order. The shared rate `engine.hz` is 3,000 pulses per second. A step advances one pulse. Each native position is floor(pulse × native rate / 3000), capped at that track’s last index. The overall last pulse is the largest final sample timestamp. Shorter tracks hold their final sample. No interpolation or implicit looping occurs.

Both session types accept integer seeks from zero through last inclusive. A step at the end stays there. Invalid positions or track counts throw RangeError. Invalid files propagate the reader error. Sessions use no ambient clock, storage, network, DOM or audio device. Use the specialised modules for complete editable data, drawing or playback.

## Load a Turntable export

This browser function takes a File selected by your user. Call it once per asset and reuse the decoded sheet. Frame selection and drawing are synchronous.

```js
import {MAX_ZIP_BYTES, readTurntableZip, directionFrame, drawFrame} from './sdk/v1/index.mjs'

async function loadShip(file) {
  if (file.size > MAX_ZIP_BYTES) throw Error('Atlas exceeds 12 MiB')
  const {metadata, images} = readTurntableZip(await file.arrayBuffer())
  const image = await createImageBitmap(new Blob([images.colour], {type: 'image/png'}))
  return {
    draw(ctx, heading, x, y) {
      const frame = directionFrame(metadata, heading)
      drawFrame(ctx, image, frame, x, y, {scale: 2})
    },
    dispose() { image.close() }
  }
}
```

For a loose JSON manifest, call `readAtlas(await file.arrayBuffer())` and supply the matching sheet yourself. Angles are degrees around +Y, from +Z toward +X. Source rectangles use top-left pixels with positive Y down. Pivots and bounds are relative to the frame. The same rectangle works for every layer.

| Function | Contract |
| --- | --- |
| `directionFrame(atlas, degrees)` | Nearest directional frame. Finite degrees wrap through zero. Halfway ties advance to the next facing. |
| `animationFrame(atlas, elapsedMs)` | Animated atlas frame. Non-negative time loops over all holds. At an exact boundary the next cel starts. |
| `drawFrame(ctx, image, frame, x, y, options?)` | Draw the full cell at the destination pivot using Canvas 2D. Positive scale defaults to 1. Pass `{pivot:{x,y}}` in source pixels to override the frame pivot. Sprite v1 defaults to top-left. Restores smoothing even if drawing throws. |

Selectors return existing frame records. Treat metadata as read-only after validation. Do not parse, bake, unpack or create images in a drawing loop.

## Format readers

`readProject(input)` accepts JSON text, a UTF-8 Uint8Array or an ArrayBuffer and returns `{kind, format, data}`. It checks the declared format and validates the content before returning. `format` always identifies the input. `readAtlas(input)` accepts either atlas and returns its metadata directly. The global JSON ceiling is `MAX_JSON_BYTES` (256 KiB). The workshop parsers apply smaller limits where listed.

| Input format | kind | data |
| --- | --- | --- |
| `qsol.vanillajs.sprite.v1` | sprite | Indexed sprite project with RGBA palette and timed cels |
| `qsol.vanillajs.sprite-atlas.v1` | sprite-atlas | Grid, source rectangles, durations, masks and checked opaque bounds |
| `qsol.2dlab.terrain.v1` | terrain | Terrain rows and markers, up to 100,000 bytes |
| `qsol.2dlab.effects.v1` | effects | Ember Harbour mix and playhead |
| `qsol.2dlab.world.v1` | world | Layered Terrain v1 with optional generator recipe |
| `le/1`, `plan/1` | terrain | Level-Edit level or plan compiled to native terrain, up to 100,000 bytes |
| `qsol.2dlab.replay.v1` | replay | Scene ID, complete settings and 0–2,400 sampled inputs |
| `qsol.2dlab.director.v1` | director | Validated two-link motion graph with 1–32 poses. Workshop imports require the four-pose rig and at most 16 KiB. |
| `qsol.2dlab.field.v1`, `qsol.2dlab.field.v2` | field | Validated Field Command log with raid flag and orders, up to 64 KiB |
| `qsol.2dlab.actions.v1` | actions | Move definitions, training settings and commands, up to 128 KiB |
| `qsol.2dlab.pattern.v1` | pattern | Four emitters and 601 route positions, up to 32 KiB |
| `qsol.2dlab.directional-atlas.v1` | directional-atlas | Projection, filenames, shared pivot, grid and ordered angles |

`readTurntableZip(bytes)` accepts Uint8Array or ArrayBuffer through `MAX_ZIP_BYTES` (12 MiB). It reads the stored ZIP layout written by the Turntable, checks directory and local headers, filenames, CRCs, manifest, PNG signatures and declared sheet dimensions. It returns `{metadata,images}`. Each of `images.colour`, optional `images.depth` and optional `images.normal` is a **view of encoded PNG bytes** in the input. Keep that buffer intact. Your image decoder checks the pixel stream. Recompressed archives, extra files, comments and arbitrary ZIP extensions are outside this reader's scope. Use the original export or its loose files.

Readers throw synchronously for invalid input. Catch errors at the file boundary, including decode failures, and keep the last good asset until a replacement is ready. Limit file sizes before loading them into memory. Never use an asset name as a trusted path or HTML string.

## Work with a project

```js
import {readProject, sprites, lighting} from './sdk/v1/index.mjs'

const input = sprites.serialize(sprites.sample('courier'))
const {kind, data} = readProject(input)
if (kind !== 'sprite') throw Error('Choose a sprite project')
const edited = sprites.setDuration(data, 0, 160)
const clip = sprites.compile(edited)
const rgba = clip.frames[clip.at(165)]
const surface = lighting.surface(clip.size, rgba)
const lit = lighting.shade(surface, {x: 12, y: 20, scale: 2}, {rim: false})
console.log(clip.durationMs, lit.length)
```

The following namespaces are named exports from the public entry point. Use the format readers for files. Low-level helpers expect validated workshop data, valid coordinates and compatible options. Indices start at zero unless noted.

### sprites

- `sample('courier' | 'ship')`, `generate(recipe, {name,license}?)`, `parse(text)` and `serialize(project)` create, read and write VANILLAJS sprite projects. Recipes contain kind, size, seed, symmetry, frameCount and palette. Use a sample's recipe as a starting point.
- `paint(p,frame,x,y,index)`, `fill(p,frame,x,y,index)`, `setPalette(p,rgbaColours)`, `setDuration(p,frame,ms)` and `duplicate(p,frame)` return edited copies. Use 1–16 square frames of 8, 16, 32 or 64 pixels. Holds range from 40 to 2,000 ms.
- `rgba(p,index)` returns RGBA8 pixels. `frameAt(p,integerMs)` returns a cel index. For repeated samples, `compile(p)` returns `{size,frames,durationMs,at(ms)}` with cached clamped RGBA arrays. Recompile after edits.
- `atlas(p,{columns,padding,alphaThreshold}?)` returns `{metadata,rgba}`. The defaults are 4 columns, 1 pixel of padding and threshold 128. The packed pixels are raw RGBA8, ready for ImageData after conversion to Uint8ClampedArray.

### turntable

- `names` lists built-in meshes for `model(name)`. `readOBJ(text)` reads local positions and convex faces up to 512 KiB. It ignores external materials and textures.
- `render(mesh,degrees,{size,elevation,depth,normal})` produces raw RGBA layers. `groundPivot(mesh,size,elevation)` returns the recommended anchor. `compareMasks(a,b)` compares two RGBA buffers and returns diff pixels and missing, extra and overlap counts.
- `bake(mesh,{size,count,elevation,depth,normal}?)` defaults to 64 px, 8 views, 30° elevation and both optional layers. Supported sizes are 32, 48, 64, 96 and 128. Choose 4, 8, 16 or 32 directions.
- `atlas(bake,{columns,padding,pivot}?)` returns `{metadata,images}` with **raw clamped RGBA8** sheets. Repack without rebaking. `indexedSprite(bake)` returns editable sprite JSON for 32 or 64 px and up to 16 views, with the owner-local licence.

### terrain

- `starter('narrows' | 'cinder' | 'blank',width?,height?)`, `parse(text)`, `validate(map)` and `fromLevel(level)` produce native maps. `at(map,x,y)` samples a tile. `paint(map,x,y,tool)` returns the updated map. Use a tile symbol, marker or `'remove'`. `connects(a,b,d)` checks tile symbols in direction 0–3 (north, east, south, west).
- `analyse(map)` returns `{report,path,world}`. Check `report.ok` and `report.steps`. `projection(map,isometric)` gives width, height, ordered cells, `cell(x,y)` and `pick(u,v)` in projected pixels.
- `toLevel(map)` returns `{map,scale}`. Some closed edges require doubled routes. Divide exported step counts by scale. Conversion preserves movement, while the native format retains editable terrain detail. Oversized expansions throw.

#### Terrain Architect

Use a validated native map and zero-based integer tile coordinates, including the fixed sea border. All four helpers are pure. For example, given `const m = terrain.starter()`, compare `terrain.navigation(m)` with `terrain.navigation(terrain.paint(m,8,6,'#'))`. The exit distance goes from 15 to −1 and 47 cells lose access.

- `edges(map,x,y)` returns integer bitmasks `links` (physical connection), `shore` (walkable tile facing sea) and `sand` (grass or pines facing sand). Bits 1, 2, 4 and 8 mean north, east, south and west. Markers do not alter physical edges.
- `fill(map,x,y,tile)` replaces the four-connected region of the original tile with one terrain symbol. Cells protected from painting stop expansion. The result shares unchanged data with the input. A no-op returns the input. Invalid coordinates in either helper or an invalid fill symbol raise RangeError.
- `navigation(map)` validates a 5–48 by 3–32 project and returns `{w,h,links,distance,count,steps}`. Index both typed arrays by `y*w+x`. Each Uint8 link mask matches `edges`. Each Int16 distance is the minimum number of cardinal moves from start across all relay states, or −1 if unreachable. Count is the number of distinct reached tiles and steps is the exit distance. Search stops at the exit on each branch and examines at most 6,144 states. A gate without its relay stays locked. Use `analyse(map).report.ok` to check objective validity and survey rules before export.
- `compareReach(before,after)` takes two navigation results of equal dimensions. Different sizes raise RangeError. It returns `lost` and `gained` arrays of row-major cell indices in increasing order and boolean `cut` and `restored` for exit reachability changes.

#### World Builder

```js
import {world,terrain} from './sdk/v1/index.mjs'
const island=world.generate({seed:42,sea:48,forest:40})
const grove=world.copy(island,'detail',3,3,2,3)
const edited=world.stamp(island,'detail',7,5,world.rotate(grove))
const map=world.flatten(edited)
console.log(terrain.analyse(map).report.steps)
```

- `world.create(map)` wraps a valid Terrain v1 map in a fresh world. `world.validate(doc)` validates both layers and returns a checked copy. A world has exactly `{format:world.format,base,detail,recipe}`. Base is Terrain v1 and owns markers, rooms and survey rules. Detail is an equal-sized array of terrain strings with a transparent border. An ASCII space inherits the underlying cell. All other terrain symbols, including sea, replace it. Neither base nor merged cells may bury objectives. `world.flatten(doc)` returns the merged Terrain v1 project. Check its route separately before exporting.
- `world.generate({seed,sea,forest},width=17,height=13)` returns a new two-layer island with a start, exit and cardinal route. All numbers are integers. Width is 5–48 cells and height 3–32. Seed is unsigned 32-bit. Sea is a smoothed height threshold from 0 to 100. Forest is a 0–100 percentage chance for pines on inland cells. The recipe is null for wrapped maps. For generated worlds it records the three inputs and survives edits. The rows are authoritative when reopening.
- `world.copy(doc,key,x,y,w,h)` returns a rectangular string array from `'base'` or `'detail'`. Coordinates are zero-based from the top left. Positive integer dimensions and the entire rectangle must fit inside the border. `world.rotate(rows)` returns a 90° clockwise copy including rotated bridge axes and ramp directions. It accepts rectangular 1–46 by 1–46 stamps to allow rotation of the widest strip. `world.stamp(doc,key,x,y,rows)` returns a new world, replacing the whole region at that top-left cell. A space erases detail and is invalid on base. No markers are copied.
- Inputs stay unchanged. Unexpected record fields or malformed records throw TypeError. Invalid ranges, symbols or rectangles throw RangeError. Terrain and Level-Edit validation errors propagate. `readProject` accepts JSON up to 256 KiB. Use `bun examples/inspect.mjs terrain.world.json` to check the merged route.

### actions and patterns

```js
import {actions, patterns} from './sdk/v1/index.mjs'

const log = actions.replay(actions.starter())
console.log(log.filter(t => t.contact).map(t => t.tick)) // [5, 14, 25]
const p = patterns.starter('Helix')
console.log(patterns.compile(p).stats.first) // 0 means clear
p.spiral.turn = 14
console.log(patterns.compile(p).stats.first) // 285
```

- `actions.parse(text)` and `actions.starter()` return combat projects. `replay(p)` validates and returns 180 states, each with tick, pair, held, events and contact. `firstDifference(a,b)` returns the first changed tick or 0. Ticks and move frames start at 1.
- `actions.phase(move,frame)`, `boxes(p,actor)`, `overlap(rectA,rectB)` and `canCancel(move,frame,result,to)` expose the same rules. Use an actor from a logged pair. Rectangles are [x,y,width,height].
- `patterns.names`, `starter(name)`, `parse(text)` and `compile(p)` supply presets and replay. `frames[t]` holds active shots, `route[t]` holds the pilot [x,y], and `position(shot,t)` locates a shot. The 512 × 288 field runs at `hz` (60) through `duration` (600) ticks. Index 0 is the initial pose.
- `stats` includes peak, peakTick, closest, closestTick, first, hits and trace. Clearance is signed pixels, positive for a miss and Infinity without shots. `hits` counts contact ticks. `move([x,y],dx,dy,focus?)` advances the pilot. `follow(corridor)` generates a route.

### graphics and lighting

- Start with `{...graphics.defaults}`. `offset(tick,speed,options)` computes parallax in pixels. `coast(map)` samples the terrain skyline. `pierMap()` returns a 64 × 6 tile grid in row order. `tilePhase(tick,waves)` and `tileId(id,phase)` animate it. `waterShift(row,tick,options)` gives scanline displacement. `channel(value,bits,dither,x,y)` quantises an 8-bit channel.
- `lighting.surface(size,rgba)` copies a square RGBA8 buffer (1–512 px) and estimates normals. `shade(frame,{x,y,scale}?,settings?)` returns fresh RGBA pixels. Override `lighting.defaults` fields such as lamp position x/y, depth, power, normals, palette, stops, mix, rim and intensity. Placement is top-left in scene pixels. The browser's painted background is a separate pass.
- `lighting.workshopFrames(sprite)` prepares all cels. `loopTicks(source)` aligns the clip and scene loop. `pose(source,tick,lift)` selects a workshop view. `contacts(view,settings)` returns shadow ellipses on the workshop floor at y = 230. Match the settings' lift to the pose.

#### Rendering Engine

```js
import {renderer,graphics} from './sdk/v1/index.mjs'
const ids=graphics.pierMap()
const frame=renderer.plan(ids,64,16,16,64)
console.log(frame.width,frame.height,frame.batches.length) // 1024 96 6
```

The SDK supplies portable calculations. The caller owns graphics contexts, shaders, drawing and time.

- `renderer.plan(ids,columns,tile,atlasCount,batchSize)` packs a full row-major grid of 1–65,536 Uint8Array entries. Columns must divide the count. Tile side is 1–256 pixels, the horizontal atlas holds 1–256 tiles and each ID is zero-based below atlasCount. Batch size is 1–65,536. All counts are positive integers. Grid and atlas extents must fit 65,535 pixels per axis.
- The fresh result contains width, height and tile in pixels, `instances` as a Uint16Array of triples (destination x, destination y, source x) from the top left, plus ordered `batches` of {offset,count}. Offset is in **bytes** from the first instance and count is the number of quads. A partial last batch is valid. The workshop uses a 6-byte stride, divisor one and four vertices per instance.
- `renderer.shade(data,palette)` returns fresh Uint8ClampedArray RGBA bytes. `renderer.palettes` lists original, cool (swap red and blue), violet (swap green and blue), and mono (maximum RGB in each channel). Alpha is unchanged.
- `renderer.compare(a,b,width)` checks two equal-length RGBA8 images in row order, including transparent pixels. Width is a positive integer in pixels dividing the pixel count. Returns {pixels,changed,maxDelta,first}. Changed counts unequal pixels and maxDelta is the largest absolute channel difference (0–255). First is null or {x,y,a,b} with zero-based coordinates and copied four-byte arrays.
- Both pixel functions accept Uint8Array or Uint8ClampedArray containing 1–4,194,304 complete RGBA pixels. All three APIs leave inputs untouched. Unexpected array types throw TypeError. Invalid dimensions, lengths, IDs or palette names throw RangeError.

#### Pixel Lighting Engine

`lighting.radiance` is a pure, optional namespace. The original `lighting.shade` and `lighting.defaults` are unchanged. For example, given the view from `lighting.pose(source,tick,0)`, use `lighting.radiance.render(view,{swing:96},undefined,tick)` to light the albedo. To layer over an existing shade, pass that RGBA buffer as the third argument.

- `render(view,options={},base=view.frame.rgba,tick=0)` accepts a lighting surface in `view.frame`, integer top-left scene coordinates x and y from −8192 through 8192 and integer scale 1–512. The optional base must be a matching square Uint8ClampedArray. The output uses the original alpha. Input buffers are read-only.
- `defaults` contains x 171 (0–511), y 76 (0–287), swing 0 (0–144 horizontal scene pixels), lamp #ffcd80, power 125 (0–200%), crystal #59caff, strength 110 (0–200%), depth 96 (24–240 scene pixels), gloss 70 and emission 75 (0–100%), threshold 200 (0–255 albedo luminance) and boolean occlusion true. Numbers must be integers. Colours are #RRGGBB. The crystal sits at (422,146). Unknown option keys, malformed colours, flags or buffers raise TypeError. Numeric range violations raise RangeError.
- `lampX(x,swing,tick)` gives the clamped lamp coordinate at a nonnegative safe integer tick, 60 Hz. The period is 360 ticks. Resolve the lamp this way before calling the original shade pass if it should follow the sweep too.
- The result contains fresh RGBA8 `pixels` at sprite size, plus opaque RGBA8 `field` at `width` 128 by `height` 72. Each field cell samples the centre of a 4 × 4 scene square. The row-major Uint8Arrays `mask` and `distance` hold binary coverage (alpha ≥128) and Manhattan distance in cells to the nearest active glow source (255 if none). Integer `emitters`, `rays` and `blocked` count glow source cells, direct lighting queries and rejected queries. Power zero skips the corresponding queries.
- `visible(mask,x,y,u,v)` tests between two field cell centres. A nonzero cell blocks any positive-length crossing, including occupied endpoints. A corner touch alone passes. Use a Uint8Array of 9,216 entries and integer coordinates inside the field. Invalid dimensions or types raise TypeError and invalid coordinates raise RangeError.

### Intelligence

`intelligence.assignSlots(edges, starts, goals)` assigns one distinct destination per agent on a directed, unit-cost graph. Pass an array of 1–1536 adjacency arrays with at most eight outgoing indices each. Both other arrays contain 1–8 distinct cell indices each, with equal lengths. Cells are zero-based integers. The two lists may overlap. Invalid input throws `RangeError`.

The result is `null` if a complete assignment is impossible. Otherwise `slots[i]` indexes the goal for agent i, `cost` counts total steps and ties favour the lexicographically first slot vector. For example, `assignSlots([[1],[]],[0,1],[1,0])` returns slots [1,0] at cost zero. Each `distances[j]` is a fresh Int16Array of steps to goal j from each cell (−1 unreachable). Follow a decreasing value along outgoing edges. `stats` counts reverse searches and total visited cells across them. Inputs stay unchanged. Occupancy, reservations and moving obstacles are the caller’s responsibility.

### Sound Engine · sound

```js
import {sound, replay} from './sdk/v1/index.mjs'
const log = replay.record('shooter', Array.from({length:15}, () => ({fire:true})))
const cues = sound.events(log)
const pcm = sound.mix(cues, {listener:240, volume:0.5})
const bytes = sound.wav(cues)
console.log(cues.length, pcm.dropped, bytes.length)
```

- `events(project)` validates a Replay v1 record and resimulates it from the beginning. It returns fresh `{at,kind,x,y}` records in resolution order. The integer at is the zero-based input index, including idle inputs. The same tick may have several cues. No cues repeat after a terminal state. x and y are finite screen pixels from the top left of the 480 × 270 scene. A fall may lie outside the visible rectangle. The frozen `kinds` list contains jump, gem, fall, shot, hit and guard.
- `position(x,y,options = {})` returns pan (−1 to +1) and linear left and right gains. Accepted settings are listener (horizontal pixels 0–480, default 240, fixed y = 135), volume (0–1, default 0.5) and spatial (boolean, default true). Pan clamps the horizontal offset divided by 240. Distance d in pixels scales volume by 1 / (1 + (d / 240)²). Equal-power gains multiply that result by the square roots of (1 ∓ pan) / 2. Disabling spatial sets both offsets to zero.
- `mix(cues,options = {})` returns fresh Float32Array channels left and right and a dropped count. Pass at most 19,200 records ordered by nondecreasing at in 0–2399. The output starts at tick zero and ends after the last requested cue’s tail, including silent gaps. Empty input yields zero frames. The exported constants are sampleRate = 24,000 Hz, framesPerTick = 400 and tail = 9 ticks. Eight voices can overlap. Expired voices free their slot before new requests. Excess cues drop in input order.
- `wav(cues,options = {})` renders the same mix into a fresh Uint8Array with a 44-byte RIFF/WAVE header and interleaved signed 16-bit little-endian stereo samples. Maximum length is 3,852,844 bytes. No Web Audio or device clock is required.
- Replay validation errors propagate. Invalid record shapes and unknown keys throw TypeError. Invalid values, list sizes and tick order throw RangeError.

### AI planning · ai

```js
import {ai} from './sdk/v1/index.mjs'
const schedule = ai.convoy([[2],[2],[3,4],[],[]], [0,1], [3,4])
const state = ai.battle(0)
const report = ai.plan(state, 'Vanguard')
const preview = ai.after(state, report.lines[0].orders[0])
console.log(schedule.paths, report.intent, preview.units[0].at)
```

- `convoy(edges, starts, goals, horizon = 48)` uses the graph limits above. Each goal is already paired with the start at the same index. Horizon is an integer from 0 to 96 inclusive. Invalid inputs throw RangeError. One step is a move along one edge or a wait. The caller defines the tick rate.
- Results contain zero-based cell lists from step zero. `paths` pad shorter routes through `duration` (the last arrival step). `arrivals` gives each final settling step. `independent` holds unpadded shortest paths. `conflicts` counts unordered pairs sharing a cell or swapping across an edge per step on those independent paths, holding each goal after arrival.
- `first` is the first agent index in the successful cyclic priority order. A null index means the two-agent fallback succeeded. A null **result** means no schedule found within the horizon. Only the two-agent search on at most 64 cells has an exhaustive fallback. Cost and duration need not be optimal.
- `behaviour(root, facts)` evaluates a synchronous tree of up to 128 nodes and depth 16 including the root. Each record has one key. A sequence requires all children, a selector takes the first success. Both take nonempty arrays. A test names an own boolean property in facts. An action emits a name and succeeds. Use nonempty strings for names. Invalid trees or missing test facts throw TypeError even in skipped branches. The return value contains boolean `ok`, ordered `actions` from successful branches and visited `trace` entries with test name and boolean pass. Failed sequences retract their actions.
- `battle(board = 0)` creates a Tactical Command state on Sunset Array (0) or Night Freight (1). Other indices throw Error. Treat states as opaque and pass only states from battle or after. `after(state, order)` returns a new state. Legal orders have a kind of move, fire, watch or end. Use zero-based unit id for all except end and destination index to = 13 × row + column for move or fire. Playable rows and columns run from 1 to 11. Illegal orders throw RangeError.
- `plan(state, enemy = 'Vanguard')` accepts Vanguard or Warden for the opposing reply, otherwise throws RangeError. Returns null at match end or without a positive opening. Otherwise returns intent, behaviour trace and up to 20 lines sorted by descending heuristic score. Each line contains one or two orders, the opponent's first reply after ending the turn (null if terminal), score and result string (empty while live). Scores measure relative board value, using 80 per point, 20 per survivor, 12 per uplink occupant, 3 per HP and 2 per watcher. Terminal scores are ±10000 or zero for a draw. Only apply the selected opening and replan. No live state changes during search.


## Direct a two-link animation

Import `{director}` from `sdk/v1/index.mjs`. The example below moves the tip from (110,0) to (0,110), then stays there.

```js
import {director} from './sdk/v1/index.mjs'
const graph={format:director.format,upper:62,lower:48,bend:1,nodes:[
  {x:110,y:0,next:1,hold:12,blend:23,ease:'smooth'},
  {x:0,y:110,next:1,hold:1,blend:0,ease:'linear'}
]}
const run=director.compile(graph)
console.log(run.sample(23).tip)
```

* Use exactly these fields. Format is `qsol.2dlab.director.v1`. Numeric inputs are integers. Upper and lower lengths are 1–1024 px, bend is +1 or −1 for the sign of the local elbow angle. Supply 1–32 nodes. Targets x and y are −4096…4096 px from the fixed root, right and down positive. Next is a zero-based node index. Hold is 1–600 ticks, blend is 0–600 intermediate ticks and ease is linear or smooth.
* `director.compile(graph,start=0)` validates every node, including disconnected states, and copies the motion data. Missing or extra fields, wrong format and malformed records or node list throw TypeError. Invalid values, indices, counts and ticks throw RangeError. Each state has one timed outgoing edge. The result exposes `loop` (first repeated state's initial tick), `period` (cycle length in ticks) and `sample(tick)`. Sampling any unsigned 32-bit tick at `director.hz` (60) is independent of previous calls.
* Each fresh result has tick, source index, next, remaining ticks including this one until entry into next, eased weight, source target error in px, absolute shoulder and relative elbow angles in clockwise radians, and `joint` and `tip` points {x,y} relative to the root. The unreachable target projects radially to the nearer reach boundary. At the origin use +x, with equal links folded at shoulder angle zero.
* Held samples have zero weight. Blend sample k (1-based) uses k/(blend+1), optionally smoothed by 3u²−2u³. Zero blend cuts directly. Shoulder follows the shortest angular path and elbow stays on the chosen side. Forward kinematics preserves both lengths. The tip can follow a curved path. Sample sprite cels separately at the same absolute tick. No sprite or scene state is required.

## Simulate solid discs

Import `{physics}` from `sdk/v1/index.mjs`. Call `physics.create({bodies:[{x:32,y:48,radius:8,vx:60}]})` and use `sim.seek(60)` on the returned simulator to move one second. The centre reaches (92,48). No renderer, storage, clock or random source is required.

* World dimensions `width,height` are 32–4096 px (512 × 288 by default). Downward `gravity` is 0–1800 px/s² (0). Global `friction` and `restitution` are fractions 0–1 (0 and 1 respectively).
* Supply 1–8 non-overlapping `bodies` inside the rectangle. Each requires centre `x,y` from top left and `radius` from 4 to min(64,width/4,height/4) px. Mass `mass` is 0.25–10 kg (1). Initial `vx,vy` each allow ±1200 px/s, `spin` ±60 rad/s and `angle` ±2π rad (all default to zero, clockwise positive).
* One body may have an immovable `anchor:{x,y}` in pixels. Its initial centre distance sets rod length, at least one radius. The entire swing must fit. Radial velocity is removed even at tick zero. Spin is independent.
* Pass records with only the listed keys. Unexpected keys or malformed records throw TypeError. Invalid counts, non-finite or out-of-range numbers, overlaps and impossible rods throw RangeError.
* Read `sim.tick` or call `sim.seek(tick)` with an integer from 0 through `physics.limit` (4095), otherwise RangeError. `sim.step()` advances one tick at `physics.hz` (60) and holds at the limit. Both return detached snapshots. Seek zero resets. Checkpoints are local to the simulator.
* Snapshots contain tick, bodies (including derived anchor length and unwrapped angles), total momentum `px,py` in kg·px/s, `kinetic` including rotation and `potential` relative to each disc resting on the floor in kg·px²/s², `substeps` and `contacts` for that tick. Replay from initial options, since snapshots can exceed initial bounds.
* Each impulse record identifies zero-based body `a`, body `b` or null, `wall` (left/right/top/bottom or null), one-based substep, first closing speed in px/s and unit normal (nx,ny) from a towards b or the wall. Normal and signed tangent impulses in kg·px/s sum passes per contact per substep. They act on b along (nx,ny) and (−ny,nx), with opposite impulses on a. Touch without impulse produces no record.

Bounded discrete substeps approximate collisions. Very shallow grazes can be missed. Iterative contacts depend on body order and tightly packed groups may retain penetration. Expect floating-point differences across engines. This API does not change game collision rules.

## Drive a simulation

```js
import {VERSION, scenes, FixedClock} from './sdk/v1/index.mjs'

const game = scenes.create('shooter', {spread: 3})
const clock = new FixedClock({step: 1 / 60})
clock.advance(1 / 30, () => game.step({fire: true}))
console.log(VERSION, game.state.tick, game.stats()) // 1.0.0, 2, live counters
```

`scenes.ids` lists the six simulations. `create(id,overrides?)` validates settings and returns an isolated instance with id, title, frozen settings, state, step, stats and reset. `step(input?)` advances once after the first meaningful input, stopping on a result. It returns live mutable state. Use `structuredClone(game.state)` for a snapshot. `reset()` replaces state. Treat scene-specific internals and display strings as diagnostic data.

| Scene | Inputs per tick |
| --- | --- |
| platformer | dx and a for jump |
| rts, tactics | cx, cy for cursor motion, a to commit, b for select all in RTS. Direct orders use `{order:{tile:y*13+x}}` on the 13 × 10 grid. |
| brawler, fighter | dx, dy, a for light, b for heavy, guard. Fighter stays in one lane. |
| shooter | dx, dy, fire, guard for focus |

Axes use −1, 0 or 1 with positive Y down. Pass boolean actions and send one-shot commands on the press tick. `FixedClock` takes seconds, defaults to 1/120 and exposes `advance(seconds,update,timeScale?)`, `setPaused(on)` and `reset()`. Use 1/60 for lab scenes. Advance returns steps, interpolation alpha and dropped seconds.

For standalone motion use `motion.createBody2D(initial?)`, `stepBody2D(body,controls,options)` and `direction2D(heading)` (0–15). Bodies use integer subunits, **positive Y up**, and `MOTION2D_SCALE` = 256 per game unit. Choose a profile from `MOTION2D_PROFILES` (rts, shmup, platform, car). Step returns a new body. Supply x/y axes, jump, or steer/throttle as appropriate.

## Scene replay

Use `replay` for the six scene IDs. The recording contains input samples and settings. Rendering, timing and file access belong to the client. An initial idle sample counts toward the recording length even though the simulation waits for input. Once a result is reached, later samples still count and the state stays at the result.

```js
import {replay, readProject} from './sdk/v1/index.mjs'

const recording = replay.record('platformer', [{}, {dx:1}, {dx:1,a:true}])
const text = replay.serialize(recording)
const run = replay.player(readProject(text).data)
run.seek(2)
const alternate = replay.player(run.branch([{dx:1}]))
console.log(run.step().state.y, alternate.step().state.y)
```

- `replay.describe(scene)` returns a fresh object with scene ID, title, accepted control names and setting descriptors. Each setting has a key, label and default. Integer settings include inclusive min, max and unit. The others are booleans.
- `replay.record(scene, inputs, settings?)` copies inputs and fills omitted settings using the same defaults as `scenes.create`. One sample per 1/60 second, up to 2,400 samples (40 seconds). The constants are `replay.hz`, `replay.limit` and `replay.format`. Keep settings fixed during a recording.
- `replay.validate(project)` returns a checked copy. The four required fields are `format`, `scene`, complete `settings` and `inputs`. Use JSON-compatible plain objects. All samples are checked, even after a result. `replay.serialize(project)` validates and returns compact JSON. Use `readProject` for untrusted files. Unknown keys, wrong types, missing settings, invalid orders and out-of-range values throw synchronously.
- `replay.player(project)` validates and privately copies the project. Its `length` counts samples. `position` starts at zero. `seek(n)` consumes exactly the first n samples from the beginning, using private checkpoints. Integer n must be in [0, length] or the call throws RangeError without moving. `step()` advances by one and holds at the end. Both return detached `{position,state,stats}`. Use `state.tick` for elapsed simulation ticks. Playback requires structuredClone.
- `branch(extra)` returns a new project with the consumed prefix and an array of replacement samples. The old suffix is discarded on the new branch only. The combined length must fit the recording limit. Save that project to keep the edit. Checkpoints and transient simulation state never enter the file.

Use only the per-scene inputs listed above. All are optional. Fighter omits dy. Shooter also accepts a as a fire alias. Direct orders take priority over commit buttons. For RTS or tactics use `order:{tile:0}` through tile 129 inclusive. RTS also accepts `order:{all:true}` or `order:{box:[left,top,right,bottom]}` with ordered integer bounds in 0–480 by 0–270 scene pixels. Supply one order form at a time. An obstacle or unreachable destination remains a valid attempt. Keep the matching engine revision for exact playback.

### Field Command logs

`replayField(input, mode='flow', to=360)` accepts the same text or bytes as `readProject`, restricted to Field v1 or v2 JSON, up to 64 KiB and 512 orders. Use `flow` or `individual` and an integer tick 0–360 at **4 Hz**. The run starts at zero and stops at the requested tick or match result. Returns `{mode,tick,stock,result,positions,stats}`. Stock counts delivered ore, result is empty while live, and positions are friendly tile indices in ID order (null for casualties). Stats count friendly searches, visited cells and blocked movement attempts. Invalid logs, modes and ticks throw. Field orders keep their original timing and formation semantics.

## Tools and versioning

Run the [Bun inspector](../examples/inspect.mjs) from the checkout or extracted kit. It prints one JSON record on stdout, or an error on stderr with exit status 1. The default input is Relay Courier. ZIP detection uses the PK byte signature. Use --at with a shared pulse and one to four files for the same report as Save sample. A JSON null clearance represents a flight without any shots.

```sh
bun examples/inspect.mjs
bun examples/inspect.mjs my-ship.zip
bun examples/inspect.mjs flight.json
bun examples/inspect.mjs --at 700 original.json branch.json courier.json
```

### Building from source

Use Bun 1.3.6 and Python 3 with its standard library. Run these commands at the repository root.

```sh
bun test
uv run --offline --no-project python tools/sdk.py
uv run --offline --no-project python tests/sdk_kit.py
uv run --offline --no-project python -m http.server 8000 --bind 127.0.0.1
```

Visit [the local examples](http://127.0.0.1:8000/examples/sdk/). The build writes `build/2DLab-SDK-1.0.0.zip` and `build/2DLab-SDK-Examples.html`. In the extracted directory run `sha256sum -c SHA256SUMS` to verify the contents. The kit test checks those hashes and runs the inspector and a second consumer in a temporary directory. For an optional browser pass with installed Playwright and Chromium, run `CHROME=/usr/bin/chromium uv run --no-project --with playwright==1.62.0 python tests/sdk_browser.py`.

`VERSION` identifies the JavaScript API. Versioned asset formats remain independent. Pin a commit or retain the kit for reproducible behaviour. The documented exports at `sdk/v1/index.mjs` form the v1 contract. Additive exports can arrive within v1. Breaking changes belong under a new major path. Internal files and generated bundle symbol names are implementation details.

### Frame Perfect additions in SDK v1

Import `relay` and `sprites` from the same entry point. Use the kit built from this revision. Older 1.0.0 bundles lack these additive exports.

- `relay.replay(inputs, start?)` returns an array of after-tick records. Pass 0–600 sampled ticks, each `{dx,a,grace,buffer}` with integer axis −1 to 1, boolean jump edge and integer windows 0–12 ticks. Leading neutral entries count as active simulation ticks. Omit pre-start idle frames. Defaults to the initial Skyline state. The optional second argument must be a trusted complete platformer scene state, e.g. an earlier row's `state`. It is cloned, never mutated. Play stops at the result. Invalid commands encountered before the result throw RangeError. This is a low-level calculation, not a file reader. Do not pass unvalidated external snapshots.
- Each row includes `tick,input,state`, pre-input `late,queued`, attempted `x,y` before landing or respawn, `ax,ay` (net velocity changes, null on respawn), one-based `roof` or null, `landing`, roof `checks`, and diagnostic `sweep`. Positive Y points down. Use world pixels, ticks at 60 Hz and pixels per tick. `accepted` is ground, grace or null. `decision` describes a queue check and a press's optional `outcome` reports its resolution within the trace. Display strings are diagnostic. Use `relay.replay(rows.map(r=>r.input), start)` to regenerate a trace. A mid-queue snapshot cannot identify an earlier press outside the trace.
- `relay.crossing(x,y,endX,endY)` gives the earliest downward crossing by Skyline's horizontal foot segment with four-pixel half width. Returns `{roof,fraction,x}` with fraction in [0,1] and interpolated centre, or null. Ties keep roof order. Finite coordinates within ±1,000,000 px required, otherwise RangeError. Upward or flat segments give null. This does not resolve contacts.
- `sprites.timing(validatedProject)` caches holds, exposes `total` and `at(ms)` and adds `inspect(ms)` → `{index,elapsed,remaining}`. Pass finite non-negative milliseconds to inspect or get RangeError. Index starts at zero. Durations are milliseconds within the active cel. At a boundary elapsed resets to zero. Rebuild after edits. `sprites.footLine(validatedProject)` returns the first row boundary below all nonzero alpha, from 0 (transparent loop) through the source size. Both expect validated Sprite v1 data from the reader, with the same frame and size limits as above.

Foundry consumers can share hold and pivot calculations. GameTricks and existing games can use the sampled input and restore pattern. Level-Edit and RailShooterLab would need their own collision geometry. Skyline roofs and one-way contact conventions are scene-specific.

### Animation Foundry · sprites.sequence

Compile once with `const seq = sprites.sequence(project, {idle:0, rise:3, fall:5})` for a Sprite v1 project with at least six frames. Omit the mapping for ordinary loop playback. The function validates the project and copies the mapping. Keys are optional. An unknown name or a non-integer or out-of-range **zero-based** cel index throws. Recompile after edits.

- `seq.pivot` is the common source-pixel anchor at half width and the loop's foot line. Pass it to `drawFrame` as the pivot option. Atlas rectangles and the default Sprite v1 top-left anchor stay unchanged.
- `seq.clock` provides the timing API above. Each `seq.spans` record has `index`, inclusive `start` and exclusive `end` in milliseconds, and inclusive `first` and `last` sample ticks at 60 Hz on the first traversal. A 217 ms opening hold covers ticks 0–13. A loop need not end on a tick. Keep an absolute tick counter across loops.
- `seq.sample(tick, body?)` returns `{phase,index,elapsed,remaining}`. Tick 0 is the beginning of the animation. Supply an integer from 0 through 4,294,967,295. Invalid ticks throw RangeError. Without a body the phase is loop. When supplied, the body must have boolean grounded and finite vx and vy in px/tick, positive down, or sampling throws TypeError. Grounded speed above 0.2 in magnitude selects run, otherwise idle. In air, negative vy selects rise, otherwise fall. A mapped pose holds its index with both timing fields null. Unmapped phases and run use the current global loop with milliseconds elapsed and remaining. The body is read only.
- The SDK Sprite animation example uses this anchor and shows first-traversal ticks. Toggle Guides to compare adjacent atlas cels behind the current pose. Open the editable sprite JSON to carry durations and artwork between tools. Pose overrides are a caller option, outside the Sprite v1 document.

### Collision Laboratory · collision and actions

Import `collision` and `actions` from the SDK entry. These calculations need no renderer. A rectangle is an array [x,y,width,height] in world pixels. Use integers of absolute value at most 1,000,000 with positive dimensions. Invalid geometry or scan limits throw RangeError. Positive y points down. A tick is the normalized interval [0,1]. Interpolate each edge linearly, including changes of width or height. Only positive overlap on both axes counts.

- `collision.sweep(a0,a1,b0,b1)` returns null or `{enter,exit}` for the times of first and last overlap boundaries. Pass start and end rectangles for each body. Bounds are fractions. At a touching boundary the exact instant is a miss. The midpoint of a nonempty interval overlaps. Check the endpoint directly with `actions.overlap(a1,b1)` when needed.
- `collision.scan(bodies,cellSize=16)` takes up to 256 records `{from,to,layer?,mask?}`. A pair must pass both bitwise tests, A.layer & B.mask and B.layer & A.mask. Use unsigned 16-bit integers, defaults 1 and 65535. Specify an integer grid size 1–1024 px or 0 for all pairs. At most 65,536 total body-to-cell entries are allowed. On overflow increase cell size or use 0. The result contains total unordered `pairs`, unique spatial `candidates`, post-filter narrow-phase `checks`, occupied `cells`, grid `entries` and `hits`. Each hit has zero-based body indices i < j, enter and exit. Hits sort by enter then i then j. With size 0 cells and entries are zero. Masks here filter categories, independently of pixel coverage.
- `collision.maskContact(a,x,y,b,u,v)` compares two binary masks at integer top-left world positions. Pass Sprite v1 atlas frames or records with width and height 1–128 and a row-major array or Uint8Array of exactly width × height values (0 or 1). Returns `{count,first}` with intersecting pixel count and the first world [x,y] in row order or null. The test is discrete and unscaled. Apply flips to your mask first. Invalid dimensions, positions or mask data throw RangeError.
- `actions.compareCollisions(project,cellSize=16)` validates an actions.v1 project and returns `{reference,swept,first}`. Use 8, 16, 32 or 64 px cells. Errors propagate on invalid settings or project. First is the one-based first changed combat tick or 0. Each branch has a normal 180-entry `log` and aligned `samples`. A null sample means no eligible attack. Otherwise `attacks` records both eligible sides before priority. Each has side, move id, frame, dir, attack rectangles from → hit, defender rectangles target → hurt, linked flag, signed axis gaps (positive means separated), endpoint boolean and span or null. A span is a scan hit. An unlinked new box contributes a static pair to the counters but has no swept span. The sample's `grid` and `all` are scan results for alternating attack and target bodies in attacks order. The two hit lists must match. A disagreement throws.
- Only consecutive live frames of an unspent attack in the same direction can add an experimental contact. The original P1 priority still resolves simultaneous eligibility. Resolution is at the arriving tick. No change to `actions.replay`, saved projects or normal combat. A comparison computes both entire fights. Cache until a project or grid setting changes.

### Effects Foundry · effects

```js
import {effects} from './sdk/v1/index.mjs'
const mix = effects.create({effect:'spray', second:'sparks', delay:24,
  weather:'rain', ripples:true, smash:true})
const shot = structuredClone(mix.sample(124))
const project = effects.validate({format:effects.format, settings:mix.settings, frame:shot.frame})
console.log(project.frame, shot.fragments.length, shot.height.length)
```

`effects.create(options = {})` accepts a subset of the frozen `effects.defaults`. It returns frozen settings and a sampler. All numbers supplied are integers. Use 60 ticks/s, 512 × 288 pixels, positive Y down.

- The primary uses particle defaults below. Choose `effect` and `second` from `particles.effects` (both off). Share seed 0–9999, wind −8…8 in quarter pixels/tick, rate 0–16 and limit 0–512 per emitter. The second uses seed XOR 0x68bc21eb and starts at local zero on `delay` (default 0).
- `weather` is clear (default), rain or snow. `density` is 0–8 drops/tick (4). Boolean `ripples` and `smash` default to false. The crate breaks at `breakAt` (112) at `breakX` (16–496 px, default 238).
- `sample(frame)` accepts any tick from 0 through 4095 inclusive, as do delay and breakAt. Treat results as borrowed read-only views. Clone before resampling because emitter and weather records are reused.
- Results include frame, primary, secondary (null before delay), and summed live, spawned, dropped and droppedTotal for those emitters alone. Separate arrays hold drops (x, y, age in ticks and index within birth tick), flying fragments (id, x, y and absolute land tick) and hits (x and upward impulse strength in px/tick). Crate states are off, intact, breaking and sunk.
- `height` is null without ripples, otherwise a fresh Float64Array of 128 upward pixel displacements, one per four horizontal pixels. Contacts always use `effects.waterY` (188 px). Horizontal coordinates wrap. Weather and fragments drive waves in one direction only.

`validate({format,frame,settings})` requires `effects.format` and all settings, and returns a fresh checked record. Unknown enumerable string keys, invalid record shapes and wrong formats throw TypeError. Invalid ticks or setting values throw RangeError. Use `readProject` for encoded JSON. The workshop limits files to 16 KiB.

### Particle Engine · particles

Import the named namespace `particles` from `sdk/v1/index.mjs`. Try `const spray = particles.create({effect:'spray', seed:42})` then `spray.sample(124)`. Each call returns a **borrowed mutable view** of the same system. Treat it and its entries as read-only. Use `structuredClone` before sampling again if you need a snapshot.

`create(options = {})` returns frozen `settings` and a `sample(frame)` function. `particles.defaults` gives the defaults below. Unknown enumerable string keys, arrays, null and non-object options raise TypeError. Invalid field values and ticks raise RangeError. Numeric inputs are integers.

| Option | Default | Range and units |
| --- | --- | --- |
| effect | off | One entry from `particles.effects` as listed below |
| seed | 42 | 0…4,294,967,295 |
| limit | 128 | 0…512 live slots |
| rate | 4 | 0…16 emission multiplier |
| wind | 0 | −8…8 added horizontal velocity in quarter pixels per tick |

`sample(frame)` accepts 0 through `particles.duration - 1` (4,095), in any order, at 60 ticks per second. Frame zero includes the first emission. Expired slots become available before each batch. Excess requests drop in index order starting at the first unavailable slot. Off requests nothing. Multiply these counts by rate, counting from tick zero.

| Effect | Requests before multiplier |
| --- | --- |
| spray | 2 for the first 5 ticks of each 24, otherwise 1 |
| sparks | 2 for the first 8 ticks of each 32, otherwise 0 |
| rain, trail | 1 per tick |
| dust | 3 every 9 ticks |
| smoke | 1 every 3 ticks |
| explosion | 24 every 56 ticks |

The view includes `frame`, `live`, `requested`, `spawned`, `dropped` (this tick), `droppedTotal` (through this tick) and `items` in birth order. Identify an item by `born` tick and zero-based batch `index`. `age` and `life` are ticks, with age strictly below life. `x,y` are subpixel offsets from the emitter, right and down positive. `vx,vy` are instantaneous pixels per tick. `fade` is remaining life fraction in (0,1] and `variant` is a byte for styling. The host supplies anchors, wrapping and presentation. Explosion directions use JavaScript trigonometry, so allow floating-point tolerance across different engines.
