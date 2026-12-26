import {test,expect} from 'bun:test'
import {
  W,H,period,strip,offset,mod,defaults,coast,pierMap,tileCount,cols,rows,
  tileId,tilePhase,tileBytes,tile,sea,deck,deckWidth,waterShift,channel,spriteSource,framePixels
} from '../src/graphics.mjs'
import {sampleSprite,newSprite} from '../src/sprites.mjs'
import {starter,paint} from '../src/terrain.mjs'
import {rgbaFrame} from '../vendor/sprite2d.mjs'

test('camera addresses wrap both ways, clamp at the far edge and snap at half pixels',()=>{
  expect(mod(-1,period)).toBe(period-1)
  expect(mod(period,period)).toBe(0)
  expect(offset(1,.5,defaults)).toBe(1)
  expect(offset(1,.125,{...defaults,snap:false})).toBe(.125)
  expect(offset(strip-1,1,defaults)).toBe(strip-1)
  expect(offset(strip,1,defaults)).toBe(0)
  expect(offset(-1,1,defaults)).toBe(strip-1)
  expect(offset(period,1,{...defaults,wrap:false})).toBe(strip-W)
  expect(offset(-3,1,{...defaults,wrap:false})).toBe(0)
  for(const name of ['hills','quay','pier','near']) expect(offset(period,defaults[name],defaults)).toBe(0)
  expect(offset(period,defaults.clouds,defaults)%W).toBe(0)
})

test('south-facing terrain profile retains channels, height and the visible material',()=>{
  const m=starter('blank',7,6)
  const before=coast(m)
  expect(before[0]).toBeNull()
  expect(before[6]).toBeNull()
  expect(before[2].y).toBe(4)
  const plateau=paint(m,2,4,'H')
  expect(coast(plateau)[2].height).toBe(before[2].height+10)
  let inlet=paint(plateau,2,4,'#')
  expect(coast(inlet)[2].y).toBe(3)
  for(let y=1;y<4;y++) inlet=paint(inlet,2,y,'~')
  expect(coast(inlet)[2]).toBeNull()
  expect(coast(paint(inlet,2,2,'*'))[2].t).toBe('*')
  expect(coast(m)).toEqual(before)
})

test('all atlas tiles are addressed and only the first four animate',()=>{
  const ids=pierMap(),sizes=tileBytes()
  expect(ids).toBeInstanceOf(Uint8Array)
  expect(cols*tile).toBe(strip)
  expect(deck+tile*(rows-2)).toBe(H)
  expect(new Set(ids).size).toBe(tileCount)
  expect(Math.max(...ids)).toBe(tileCount-1)
  expect(sizes.indices).toBe(ids.byteLength)
  expect(sizes.atlas+sizes.indices).toBe(16768)
  expect(sizes.flat).toBe(393216)
  expect([0,7,8,16,24,31,32].map(f=>tilePhase(f,true))).toEqual([0,0,1,2,3,3,0])
  expect(tilePhase(24,false)).toBe(0)
  for(let phase=0;phase<4;phase++) {
    for(let i=0;i<tileCount;i++) expect(tileId(i,phase)).toBe(i<4?(i+phase)%4:i)
  }
})

test('8-bit indexed and RGBA paths agree with Sprite Foundry on every frame',()=>{
  for(const example of ['ship','courier']) {
    const project=sampleSprite(example)
    const source=spriteSource(project)
    expect(source.bytes.indexed).toBe(source.indexed.length*32*32+4*project.recipe.palette.length)
    expect(source.bytes.rgba).toBe(source.rgba.length*32*32*4)
    for(let i=0;i<project.frames.length;i++) {
      const indexed=framePixels(source,i,defaults)
      const raw=framePixels(source,i,{...defaults,encoding:'rgba'})
      expect(indexed).toEqual(raw)
      expect(Array.from(raw)).toEqual(Array.from(rgbaFrame(project,i)))
    }
  }
})

test('cycling and colour reduction keep transparency and source edits intact',()=>{
  const project=newSprite({name:'Glass',kind:'blank',size:8,seed:0,symmetry:false,frameCount:2,license:'CC0-1.0'})
  project.recipe.palette=[[0,0,0,0],[120,41,22,36],[42,20,120,240]]
  project.frames[0].pixels[1]=1
  project.frames[0].pixels[2]=2
  project.frames[0].durationMs=40
  const before=JSON.stringify(project)
  const source=spriteSource(project)
  expect(source.clock.at(39)).toBe(0)
  expect(source.clock.at(40)).toBe(1)
  const rotated=framePixels(source,0,{...defaults,cycle:true},1)
  expect(Array.from(rotated.slice(0,12))).toEqual([0,0,0,0,42,20,120,36,120,41,22,240])
  const reduced=framePixels(source,0,{...defaults,bits:1,dither:true,cycle:true},3)
  expect([reduced[3],reduced[7],reduced[11]]).toEqual([0,36,240])
  expect(JSON.stringify(project)).toBe(before)
})

test('ordered dithering spreads intermediate tones without changing black or white',()=>{
  const tone=(value,bits)=>Array.from({length:16},(_,i)=>channel(value,bits,true,i%4,Math.floor(i/4)))
  expect(tone(128,1).filter(Boolean)).toHaveLength(8)
  expect(new Set(tone(126,2))).toEqual(new Set([85,170]))
  for(let bits=1;bits<=8;bits++) {
    expect(tone(0,bits)).toEqual(Array(16).fill(0))
    expect(tone(255,bits)).toEqual(Array(16).fill(255))
  }
  expect(tone(171,8)).toEqual(Array(16).fill(171))
})

test('water displacement and perspective are deterministic per scanline',()=>{
  const flat={...defaults,amplitude:0},off={...defaults,reflect:false}
  for(let i=0;i<deck-sea;i++) {
    expect(waterShift(i,106,flat)).toBeCloseTo(0)
    expect(waterShift(i,106,off)).toBe(0)
    expect(waterShift(i,106,defaults)).toBe(waterShift(i,234,defaults))
  }
  let span=W
  for(let y=0;y<tile;y++) {
    expect(deckWidth(y,defaults)).toBe(W)
    const next=deckWidth(y,{...defaults,depth:100})
    expect(next).toBeLessThanOrEqual(span)
    span=next
  }
  expect(span).toBe(W/2)
})
