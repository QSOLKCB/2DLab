import {test,expect} from 'bun:test'
import {miner} from '../src/miner.mjs'
import {sampleSprite,withPixels,rgb} from '../src/sprites.mjs'
import {
  relief,pose,workshopFrames,loopTicks,defaults,ramps,illuminate,applyRamp,rimLight,contacts,floor
} from '../src/lighting.mjs'

function tile(size=9,alpha=255) {
  return new Uint8ClampedArray(Array.from({length:size*size},()=>[145,139,127,alpha]).flat())
}
function shade(p,o) {
  const pixels=p.frame.rgba.slice()
  illuminate(pixels,p,o)
  applyRamp(pixels,o)
  rimLight(pixels,p,o)
  return pixels
}

test('unit normals point away from a ridge and the RGB preview encodes signed XYZ',()=>{
  const f=relief(3,tile(3),[0,1,0,0,1,0,0,1,0])
  expect(f.vectors[9]).toBeLessThan(0)
  expect(f.vectors[15]).toBeGreaterThan(0)
  expect([...f.pixels.slice(16,20)]).toEqual([128,128,255,255])
  const top=relief(3,tile(3),[0,0,0,1,1,1,0,0,0])
  expect(top.vectors[4]).toBeLessThan(0)
  expect(top.vectors[22]).toBeGreaterThan(0)
  for(let i=0;i<9;i++) expect(Math.hypot(...f.vectors.slice(3*i,3*i+3))).toBeCloseTo(1,6)
})

test('point lighting follows the supplied normal, lamp and depth in scene pixels',()=>{
  const frame=relief(3,tile(3),[0,1,0,0,1,0,0,1,0])
  const light=(x,depth=48)=>{
    const out=frame.rgba.slice()
    illuminate(out,{frame,x:230,y:100,scale:10},{...defaults,x,y:115,depth})
    return out
  }
  const left=light(175),right=light(315)
  expect(left[12]).toBeGreaterThan(left[20])
  expect(left[12]).toBe(right[20])
  expect(left[20]).toBe(right[12])
  expect(left).not.toEqual(light(175,144))
  expect(light(245)[16]).toBeGreaterThan(light(475)[16])
})

test('full ramp selects five discrete swatches while zero mix leaves the source intact',()=>{
  const pixels=new Uint8ClampedArray([0,64,128,191,255].flatMap(n=>[n,n,n,170]))
  const copy=pixels.slice()
  applyRamp(pixels,{...defaults,mix:0})
  expect(pixels).toEqual(copy)
  applyRamp(pixels,{...defaults,mix:100,stops:ramps.Glacier})
  expect([...pixels]).toEqual(ramps.Glacier.flatMap(c=>[...rgb(c),170]))
})

test('the rim follows the opposing edge and does not wrap or colour a transparent hole',()=>{
  const data=tile()
  data.fill(0,4*40,4*41)
  const frame=relief(9,data)
  const light=(x,band)=>{
    const out=data.slice()
    rimLight(out,{frame,x:90,y:100,scale:2},{...defaults,x,y:109,band})
    return out
  }
  const r=light(0,1),l=light(230,1)
  expect(r[4*36]).toBe(data[4*36])
  expect(r[4*44]).toBeGreaterThan(data[4*44])
  expect(l[4*36]).toBeGreaterThan(data[4*36])
  expect(l[4*44]).toBe(data[4*44])
  expect([...r.slice(4*40,4*41)]).toEqual([0,0,0,0])
  expect(r[4*39]).toBeGreaterThan(data[4*39])
  expect(light(0,2)[4*43]).toBeGreaterThan(r[4*43])
})

test('contact shadows follow both feet, weaken with height and shift away from the lamp',()=>{
  const bot=miner()
  const shadows=(lift,x=50)=>contacts(pose(bot,0,lift),{...defaults,lift,x})
  const low=shadows(0),high=shadows(40)
  expect(low.length).toBe(2)
  expect(low[0].y).toBe(floor)
  expect(low[0].x).toBeLessThan(low[1].x)
  expect(high[0].rx).toBeGreaterThan(low[0].rx)
  expect(high[1].alpha).toBeLessThan(low[1].alpha)
  expect(high[1].x).toBeGreaterThan(low[1].x)
  expect(shadows(40,460)[1].x).toBeLessThan(low[1].x)
  expect(pose(bot,0,40).y).toBe(pose(bot,0,0).y-40)
})

test('the rightmost contact closes single, separated and full-width supports',()=>{
  function footprints(...columns) {
    const rgba=tile(4,0)
    for(const x of columns) rgba[(12+x)*4+3]=255
    const view={frame:{size:4,rgba},scale:2,x:0,y:floor-8}
    return contacts(view,{...defaults,softness:0}).map(s=>[s.x,s.rx])
  }
  expect(footprints(2)).toEqual([[5,1]])
  expect(footprints(3)).toEqual([[7,1]])
  expect(footprints(0,2,3)).toEqual([[1,1],[6,2]])
  expect(footprints(0,1,2,3)).toEqual([[4,4]])
  expect(footprints()).toEqual([])
})

test('the timeline wraps only when both the sprite and six-second scene repeat',()=>{
  expect(loopTicks(miner())).toBe(360)
  const p=sampleSprite()
  for(const [duration,cycle] of [[1000,1440],[90,1080],[125,360],[101,36360]]) {
    for(const f of p.frames) f.durationMs=duration
    const source=workshopFrames(p)
    expect(loopTicks(source)).toBe(cycle)
    for(const tick of [359,360,420,479,480,cycle-1,cycle,cycle+361]) {
      const expected=Math.floor(tick*1000/(60*duration))%8
      expect(pose(source,tick%cycle,0).index).toBe(expected)
    }
  }
})

test('Sprite Workshop frames keep duration, transparency, snapshot isolation and a shared foot line',()=>{
  const p=sampleSprite()
  p.frames[0].durationMs=100
  const source=workshopFrames(p)
  expect(pose(source,5,0).index).toBe(0)
  expect(pose(source,6,0).index).toBe(1)
  const before=source.frames[0].rgba.slice()
  p.frames[0].pixels.fill(0)
  expect(source.frames[0].rgba).toEqual(before)
  const blank=workshopFrames(withPixels(p,0,p.frames[0].pixels))
  const view=pose(blank,0,0)
  expect(contacts(view,defaults)).toEqual([])
  expect(shade(view,defaults).every(n=>n===0)).toBe(true)
  expect(view.y).toBe(pose(blank,6,0).y)
})

test('all miner cels have matching coverage, valid normals and stable lighting',()=>{
  const source=miner()
  expect(source.frames.length).toBe(12)
  for(let n=0;n<12;n++) {
    const view=pose(source,n*6,0),f=view.frame
    expect(view.index).toBe(n)
    expect(f.pixels.filter((_,i)=>i%4===3)).toEqual(f.rgba.filter((_,i)=>i%4===3))
    expect(f.vectors.every(Number.isFinite)).toBe(true)
    expect(shade(view,defaults)).toEqual(shade(view,defaults))
  }
})

test('1,000 lighting combinations preserve alpha and do not mutate albedo or normals',()=>{
  const rgba=tile(8)
  for(let i=0;i<64;i++) rgba[i*4+3]=i*4
  const frame=relief(8,rgba),copy=structuredClone(frame)
  const alpha=rgba.filter((_,i)=>i%4===3)
  for(let n=0;n<1000;n++) {
    const options={...defaults,x:n*37%512,y:n*13%288,depth:24+n%217,
      power:n%201,band:1+n%3,mix:n%101,intensity:100-n%101}
    const out=shade({frame,x:210,y:110,scale:10},options)
    expect(out.filter((_,i)=>i%4===3)).toEqual(alpha)
  }
  expect(frame).toEqual(copy)
})
