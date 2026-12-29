import {test,expect} from 'bun:test'
import * as sdk from '../sdk/v1/index.mjs'
// Independent inputs from the pinned Level-Edit example and the workshop ZIP writer.
import plan from '../vendor/cinder.mjs'
import {bundle} from '../src/turn-files.mjs'

const {sprites,terrain,lighting,actions,patterns,scenes,motion,graphics,turntable,
  readProject,readAtlas,readTurntableZip,directionFrame,animationFrame,drawFrame}=sdk
const encode=value=>new TextEncoder().encode(JSON.stringify(value))
const mesh=turntable.model('Kestrel VTOL')
const baked=turntable.bake(mesh,{count:4,size:32})
const atlas=turntable.atlas(baked,{padding:0}).metadata

test('v1 entry runs six independent simulations without a page or a wall clock',()=>{
  expect(sdk.VERSION).toBe('1.0.0')
  expect(scenes.ids).toEqual(['platformer','rts','tactics','brawler','fighter','shooter'])
  for(const id of scenes.ids) {
    const a=scenes.create(id),b=scenes.create(id)
    expect(a.step().tick).toBe(0)
    expect(a.step({a:true}).tick).toBe(1)
    expect(b.state.tick).toBe(0)
    expect(a.reset()).toEqual(b.state)
    expect(a.stats()).toEqual(b.stats())
  }
  const game=scenes.create('shooter',{spread:3}),clock=new sdk.FixedClock({step:1/60})
  clock.advance(1/30,()=>game.step({fire:true}))
  expect(game.state.tick).toBe(2)
  expect(game.settings.spread).toBe(3)
  expect(()=>scenes.create('unknown')).toThrow()
  for(const bad of [{speed:0},{speed:2.2},{fog:0},{missing:true}])
    expect(()=>scenes.create('rts',bad)).toThrow()
  const body=motion.createBody2D()
  expect(motion.stepBody2D(body,{x:1}).x).toBeGreaterThan(body.x)
  expect(motion.MOTION2D_SCALE).toBe(256)
})

test('detect all eight exported formats and retain source format on terrain conversion',()=>{
  const sprite=sprites.sample(),map=terrain.starter()
  for(const [kind,project] of [
    ['sprite',sprite],['terrain',map],['terrain',terrain.toLevel(map).map],['terrain',plan],
    ['actions',actions.starter()],['pattern',patterns.starter()],
    ['sprite-atlas',sprites.atlas(sprite).metadata],['directional-atlas',atlas]
  ]) {
    const result=readProject(encode(project).buffer)
    expect(result.kind).toBe(kind)
    expect(result.format).toBe(project.format)
    if(kind==='terrain') {
      expect(result.data.format).toBe(map.format)
      expect(terrain.analyse(result.data).report.ok).toBe(true)
    } else expect(result.data).toEqual(project)
  }
  expect(readProject('\uFEFF'+sprites.serialize(sprite)).data).toEqual(sprite)
})

test('bound input and dispatch to workshop validation before consuming a project',()=>{
  const sprite=sprites.sample()
  sprite.frames[0].pixels[0]=255
  for(const bad of [null,'null','{}','[]','{"format":"unknown"}','{"format":"le/1"}',
    ' '.repeat(sdk.MAX_JSON_BYTES+1),'é'.repeat(sdk.MAX_JSON_BYTES/2+1),new Uint8Array([0xff]),
    new ArrayBuffer(sdk.MAX_JSON_BYTES+1),encode(sprite),encode({...actions.starter(),distance:0}),
    JSON.stringify(patterns.starter())+' '.repeat(32768)])
    expect(()=>readProject(bad)).toThrow()
  expect(()=>readAtlas(encode(patterns.starter()))).toThrow()
  const pattern=patterns.starter('Helix')
  pattern.spiral.interval=0
  expect(()=>patterns.compile(pattern)).toThrow()
})

test('select 1,000 facings, wrapping at the half-step, and draw around a scaled pivot',()=>{
  const meta=readAtlas(encode(turntable.atlas(turntable.bake(mesh,{count:32,size:32}),
    {columns:7,pivot:{x:4,y:32}}).metadata))
  for(let i=-500;i<500;i++) {
    const yaw=i*11.25+5.625
    expect(directionFrame(meta,yaw).index).toBe((i+1+512)%32)
  }
  const f=directionFrame(meta,-90)
  let args
  const ctx={imageSmoothingEnabled:true,drawImage(...a){args=a;expect(this.imageSmoothingEnabled).toBe(false)}}
  const sheet={width:meta.width,height:meta.height}
  drawFrame(ctx,sheet,f,100,70,{scale:2})
  expect(args).toEqual([sheet,f.x,f.y,32,32,92,6,64,64])
  expect(ctx.imageSmoothingEnabled).toBe(true)
  expect(()=>drawFrame(ctx,{width:32,height:32},f,0,0)).toThrow()
  expect(()=>directionFrame(meta,Infinity)).toThrow()
  ctx.drawImage=()=>{throw Error('decode failed')}
  expect(()=>drawFrame(ctx,sheet,f,0,0)).toThrow('decode failed')
  expect(ctx.imageSmoothingEnabled).toBe(true)
})

test('preserve durations past six seconds and every frame boundary, including the wrap',()=>{
  const project=sprites.sample()
  project.frames.forEach((f,i)=>f.durationMs=1000+i)
  const clip=sprites.compile(project)
  const meta=readAtlas(encode(sprites.atlas(project).metadata))
  let t=0
  for(const [i,f] of project.frames.entries()) {
    expect(clip.at(t)).toBe(i)
    expect(animationFrame(meta,t).index).toBe(i)
    t+=f.durationMs
    expect(animationFrame(meta,t-.01).index).toBe(i)
  }
  expect(clip.durationMs).toBe(t)
  expect(animationFrame(meta,t).index).toBe(0)
  expect(()=>animationFrame(meta,-1)).toThrow()
  expect(()=>directionFrame(meta,2)).toThrow()
  expect(readProject(turntable.indexedSprite(baked)).kind).toBe('sprite')
})

test('reject malformed grids, timing, coverage, projection, angles, paths and pivots',()=>{
  const animated=sprites.atlas(sprites.sample()).metadata
  for(const [source,mutations] of [
    [atlas,[m=>m.files.normal='../normal.png',m=>delete m.files.depth,m=>m.frames[2].pivot.x++,
      m=>m.frames[1].angle=45,m=>m.projection.pixelsPerUnit=1,m=>m.rows++,
      m=>m.frames[0].pivot.y=-1,m=>m.frames[2].bounds.width=999]],
    [animated,[m=>m.frames[2].mask.pop(),m=>m.frames[0].mask[0]=2,m=>m.frames[0].bounds=null,
      m=>m.frames[1].durationMs=0,m=>m.frames[3].index=0,m=>m.frames[0].pivot={x:0,y:0}]]
  ]) {
    for(const edit of [...mutations,m=>m.frames[0].x++,m=>m.columns++,m=>m.width=Infinity]) {
      const copy=structuredClone(source)
      edit(copy)
      expect(()=>readAtlas(encode(copy))).toThrow()
    }
  }
})

test('Turntable stored ZIP verifies directories, projected layers, CRC and PNG dimensions',async()=>{
  // A transparent 128 × 32 RGBA PNG matches the 4 × 32px strip.
  const png=Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAIAAAAAgCAYAAADaInAlAAAAJ0lEQVR4nO3BMQEAAADCoPVPbQ0PoAAAAAAAAAAAAAAAAAAAAIB3A0AgAAEfd/QVAAAAAElFTkSuQmCC')
  const files={'colour.png':png,'depth.png':png,'normal.png':png,'atlas.json':encode(atlas)}
  const raw=new Uint8Array(await bundle(files).arrayBuffer())
  const padded=new Uint8Array(raw.length+14)
  padded.set(raw,7)
  const loaded=readTurntableZip(padded.subarray(7,-7))
  expect(loaded.metadata).toEqual(atlas)
  expect(sdk.engine.open(padded.subarray(7,-7)).summary()).toEqual(sdk.engine.open(encode(atlas)).summary())
  expect(loaded.images.normal).toEqual(png)
  for(const i of [0,8,30,48,raw.length-24,raw.length-5]) {
    const altered=raw.slice()
    altered[i]^=1
    expect(()=>readTurntableZip(altered)).toThrow()
    expect(()=>sdk.engine.open(altered)).toThrow()
  }
  const badSize=png.slice()
  badSize[19]++
  for(const change of [{'colour.png':badSize},{'depth.png':new Uint8Array(10)},
    {'atlas.json':encode({...atlas,format:'unknown'})},{'../a.png':png}]) {
    const zip=await bundle({...files,...change}).arrayBuffer()
    expect(()=>readTurntableZip(zip)).toThrow()
  }
  const {['depth.png']:missing,...partial}=files
  const bytes=await bundle(partial).arrayBuffer()
  expect(()=>readTurntableZip(bytes)).toThrow()
  const colour=turntable.atlas(turntable.bake(mesh,{count:4,size:32,normal:false,depth:false}),{padding:0})
  const one=await bundle({'colour.png':png,'atlas.json':encode(colour.metadata)}).arrayBuffer()
  expect(Object.keys(readTurntableZip(one).images)).toEqual(['colour'])
})

test('compose terrain, graphics, lighting and combat without mutating the inputs',()=>{
  const map=terrain.starter(),grid=terrain.projection(map,true)
  expect(grid.pick(...grid.cell(2,2).point())).toBe(grid.cell(2,2))
  expect(graphics.coast(map)).toHaveLength(map.rows[0].length)
  const clip=sprites.compile(sprites.sample())
  const frame=lighting.surface(clip.size,clip.frames[0])
  const lit=lighting.shade(frame)
  expect(lit).not.toEqual(frame.rgba)
  expect(frame.rgba).toEqual(clip.frames[0])
  const run=patterns.compile(patterns.starter('Helix'))
  expect(run.stats.first).toBe(0)
  expect(run.frames).toHaveLength(601)
  const log=actions.replay(actions.starter())
  expect(log.filter(t=>t.contact).map(t=>t.tick)).toEqual([5,14,25])
  expect(actions.firstDifference(log,actions.replay(actions.starter()))).toBe(0)
})
