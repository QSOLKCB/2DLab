import {test,expect} from 'bun:test'
import {
  SPRITE_SIZES,SPRITE_KINDS,SPRITE_MAX_BYTES,generateSprite,parseSpriteProject,
  serializeSpriteProject,spriteFrameAt,fillSpritePixels,setSpriteDuration,
  buildSpriteAtlas,rgbaFrame
} from '../vendor/sprite2d.mjs'
import {
  editor,sampleSprite,newSprite,flipPixels,stroke,withPixels,swap,recolour,
  neighbours,timing
} from '../src/sprites.mjs'

const blank=(size=16,frameCount=1)=>newSprite({name:'Ink',size,frameCount,
  seed:0,kind:'blank',symmetry:false,license:'OWNER-LOCAL-ONLY'})

test('the two built-in animations are independent editable sprite.v1 frames',()=>{
  for(const kind of ['courier','ship']) {
    const p=sampleSprite(kind)
    expect(p).toEqual(sampleSprite(kind))
    expect(new Set(p.frames.map(f=>f.pixels.join())).size).toBeGreaterThan(1)
    expect(parseSpriteProject(serializeSpriteProject(p))).toEqual(p)
    expect(p.frames.every(frame=>frame.pixels.some(Boolean))).toBe(true)
  }
})

for(const kind of SPRITE_KINDS) test(kind+' survives editing at every size and licence',()=>{
  for (const size of SPRITE_SIZES) {
    for (const license of ['CC0-1.0','CC-BY-4.0','Apache-2.0','OWNER-LOCAL-ONLY']) {
      const p=generateSprite({kind,size,symmetry:true,seed:0xffffffff,frameCount:2,
        palette:[[0,0,0,0],[33,65,99,128],[32,16,8,15]]},{name:'Study α',license})
      const doc=editor()
      const raw=serializeSpriteProject(p)
      doc.open(raw)
      expect(serializeSpriteProject(doc.project)).toBe(raw)
      doc.insert(false)
      doc.commit(setSpriteDuration(doc.project,1,187))
      doc.commit(recolour(doc.project,'Moss'))
      const check=parseSpriteProject(serializeSpriteProject(doc.project))
      expect(check).toEqual(doc.project)
      expect(check.frames[1].pixels).toEqual(p.frames[0].pixels)
      expect(check.frames[1].durationMs).toBe(187)
      expect(check.license).toBe(license)
      expect(check.recipe.palette.map(c=>c[3])).toEqual([0,128,15])
    }
  }
})

test('stroke drafts interpolate long segments and undo as a unit',()=>{
  const doc=editor(blank(64))
  const p=doc.project
  const draft=stroke(p,0,3)
  draft.to({x:0,y:0})
  draft.to({x:63,y:63})
  draft.to(null)
  draft.to({x:0,y:63})
  expect(p.frames[0].pixels.some(Boolean)).toBe(false)
  expect(draft.pixels.filter(Boolean)).toHaveLength(65)
  for(let i=0;i<64;i++) expect(draft.pixels[i*65]).toBe(3)
  expect(()=>draft.to({x:-1,y:0})).toThrow()
  doc.commit(withPixels(p,0,draft.pixels))
  draft.pixels.fill(0)
  expect(doc.project.frames[0].pixels[0]).toBe(3)
  doc.undo()
  expect(doc.dirty).toBe(false)
  doc.redo()
  expect(doc.dirty).toBe(true)
  doc.markSaved()
  expect(doc.dirty).toBe(false)
})

test('animated cel editing keeps independent frames, order and timing',()=>{
  const doc=editor(blank(8))
  doc.commit(fillSpritePixels(doc.project,0,0,0,2))
  doc.insert(false)
  doc.commit(fillSpritePixels(doc.project,1,0,0,3))
  doc.commit(setSpriteDuration(doc.project,1,40))
  doc.move(-1)
  doc.insert(true)
  expect(doc.project.frames.map(f=>[f.pixels[0],f.durationMs])).toEqual([[3,40],[0,40],[2,120]])
  doc.remove()
  doc.undo()
  expect(doc.frame).toBe(1)
  doc.redo()
  expect(doc.project.recipe.frameCount).toBe(2)
  doc.remove()
  expect(()=>doc.remove()).toThrow()
  expect(()=>doc.move(1)).toThrow()
  expect(doc.project.frames).toHaveLength(1)
})

test('frame transforms preserve the other poses and invert exactly',()=>{
  const p=sampleSprite()
  for(const vertical of [false,true]) {
    const changed=flipPixels(p,0,vertical)
    expect(changed.frames[0]).not.toEqual(p.frames[0])
    expect(changed.frames[1]).toEqual(p.frames[1])
    expect(flipPixels(changed,0,vertical)).toEqual(p)
  }
})

test('a colour exchange moves RGBA only and keeps zero transparent',()=>{
  const p=sampleSprite()
  const changed=swap(p,1,4)
  expect(changed.frames).toEqual(p.frames)
  expect(changed.recipe.palette[1]).toEqual(p.recipe.palette[4])
  expect(swap(changed,1,4)).toEqual(p)
  expect(()=>swap(p,0,4)).toThrow()
  expect(recolour(p,'Ember').recipe.palette[0]).toEqual([0,0,0,0])
})

test('rejected files retain the accepted document, selection and redo stack',()=>{
  const doc=editor()
  doc.select(2)
  doc.insert(true)
  doc.undo()
  const snapshot=doc.project
  for(const raw of [
    '{',' '.repeat(SPRITE_MAX_BYTES+1), 'π'.repeat(SPRITE_MAX_BYTES/2+1),
    JSON.stringify({...snapshot,format:'unknown'}),
    JSON.stringify({...snapshot,extra:true}),
    JSON.stringify({...snapshot,recipe:{...snapshot.recipe,frameCount:16}}),
    serializeSpriteProject(snapshot).replace('"durationMs":90','"durationMs":0'),
    serializeSpriteProject(snapshot).replace('"pixels":[0','"pixels":[99'),
    serializeSpriteProject(snapshot).replace('[0,0,0,0]','[0,0,0,255]')
  ]) {
    expect(()=>doc.open(raw)).toThrow()
    expect(doc.project).toBe(snapshot)
    expect(doc.frame).toBe(2)
    expect(doc.canRedo).toBe(true)
  }
  doc.redo()
  expect(doc.frame).toBe(3)
  doc.undo()
  doc.commit(recolour(snapshot,'Arctic'))
  expect(doc.canRedo).toBe(false)
})

test('16 full-size frames fit the interchange budget and reject overflow',()=>{
  const doc=editor(blank(64,16))
  const raw=serializeSpriteProject(doc.project)
  expect(new TextEncoder().encode(raw).length).toBeLessThanOrEqual(SPRITE_MAX_BYTES)
  expect(()=>doc.insert(false)).toThrow()
  expect(()=>doc.commit(setSpriteDuration(doc.project,0,2001))).toThrow()
  expect(doc.canUndo).toBe(false)
  expect(parseSpriteProject(raw)).toEqual(doc.project)
})

test('variable playback agrees with VANILLAJS at every boundary and on wrap',()=>{
  const p=blank(8,4)
  const durations=[40,91,320,2000]
  p.frames.forEach((f,i)=>f.durationMs=durations[i])
  const t=timing(p)
  expect(t.total).toBe(2451)
  for(const ms of [0,39,40,41,130,131,132,450,451,452,2450,2451,2452,4902,98765]) {
    expect(t.at(ms)).toBe(spriteFrameAt(p,ms))
  }
  expect(neighbours(0,1)).toEqual([])
  expect(neighbours(0,2)).toEqual([1])
  expect(neighbours(0,4)).toEqual([3,1])
  expect(neighbours(3,4)).toEqual([2,0])
})

test('a sheet preserves transparent padding, bounds and the 128 alpha threshold',()=>{
  const p=blank(8,2)
  p.recipe.palette[1]=[66,44,22,127]
  p.recipe.palette[2]=[55,33,11,128]
  p.frames[1].pixels[0]=1
  p.frames[1].pixels[1]=2
  const {metadata:m,rgba}=buildSpriteAtlas(p)
  expect([m.width,m.height,m.padding]).toEqual([20,10,1])
  expect(m.frames[0].bounds).toBeNull()
  expect(m.frames[1].bounds).toEqual({x:1,y:0,width:1,height:1})
  expect(m.frames[1].mask.slice(0,2)).toEqual([0,1])
  expect(rgba.slice(0,4)).toEqual(new Uint8Array(4))
  expect(rgba.slice(124,132)).toEqual(rgbaFrame(p,1).slice(0,8))
})

test('1,000 edit cycles preserve frames, colour indices and timing on re-open',()=>{
  const doc=editor(blank(8,3))
  for(let i=0;i<1000;i++) {
    doc.select(i%3)
    const mark=stroke(doc.project,doc.frame,1+i%(doc.project.recipe.palette.length-1))
    mark.to({x:i%8,y:(i>>3)%8})
    doc.commit(withPixels(doc.project,doc.frame,mark.pixels))
    doc.commit(setSpriteDuration(doc.project,doc.frame,40+i))
    const raw=serializeSpriteProject(doc.project)
    expect(serializeSpriteProject(parseSpriteProject(raw))).toBe(raw)
  }
  let kept=0
  while(doc.canUndo) {doc.undo();kept++}
  expect(kept).toBe(32)
})
