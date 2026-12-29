import {test,expect} from 'bun:test'
import {lighting} from '../sdk/v1/index.mjs'
import {miner} from '../src/miner.mjs'
const {render,visible,width:w,height:h}=lighting.radiance
const size=w*h
function tile(colour=[255,255,255,255]) {
  const frame=lighting.surface(1,new Uint8Array(colour))
  return {frame,x:20,y:20,scale:4}
}

test('source, target, horizontal and corner coverage use the same mask',()=>{
  const mask=new Uint8Array(size)
  mask[1]=1
  expect(visible(mask,0,0,2,0)).toBe(false)
  expect(visible(mask,1,0,2,0)).toBe(false)
  expect(visible(mask,0,0,1,0)).toBe(false)
  expect(visible(mask,0,0,1,1)).toBe(true)
  expect(visible(mask,1,0,1,0)).toBe(false)
  expect(visible(mask,1,1,1,1)).toBe(true)
  expect(visible(mask,2,0,2,h-1)).toBe(true)
})

// Independent segment/slab intersections. A single point of contact has
// zero length, including at the diagonal shared by two opaque cells.
function crosses(x,y,u,v,a,b) {
  let lo=0,hi=1
  for(const [start,end,centre] of [[x,u,a],[y,v,b]]) {
    if(start===end) {
      if(start!==centre) return false
      continue
    }
    const entry=(centre-.5-start)/(end-start),exit=(centre+.5-start)/(end-start)
    lo=Math.max(lo,Math.min(entry,exit))
    hi=Math.min(hi,Math.max(entry,exit))
  }
  return hi>lo
}

test('1,000 seeded rays agree in both directions with independent open-cell intersections',()=>{
  let seed=601
  const draw=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)*n)
  let hits=0
  for(let i=0;i<1000;i++) {
    const mask=new Uint8Array(size)
    const cells=Array.from({length:70},()=>[draw(w),draw(h)])
    const x=draw(w),y=draw(h),u=draw(w),v=draw(h)
    for(const [a,b] of cells) mask[b*w+a]=1
    const blocked=cells.some(([a,b])=>crosses(x,y,u,v,a,b))
    if(blocked) hits++
    expect(visible(mask,x,y,u,v)).toBe(!blocked)
    expect(visible(mask,u,v,x,y)).toBe(!blocked)
    if(i===0) {
      const faulty=mask.slice()
      if(blocked) faulty.fill(0)
      else faulty[y*w+x]=1
      expect(visible(faulty,x,y,u,v)).toBe(blocked)
    }
  }
  expect(hits).toBeGreaterThan(200)
  expect(hits).toBeLessThan(800)
})

test('separately blocked red and blue lights give opposite shadow colours',()=>{
  const o={x:2,y:146,lamp:'#ff0000',crystal:'#0000ff',emission:0}
  const view={...tile(),x:200,y:144}
  const {field,rays,blocked}=render(view,o)
  const left=4*(36*w+40),right=4*(36*w+60)
  expect(rays).toBe(size*2)
  expect(blocked).toBeGreaterThan(0)
  expect(field[left]).toBeGreaterThan(0)
  expect(field[left+2]).toBe(0)
  expect(field[right]).toBe(0)
  expect(field[right+2]).toBeGreaterThan(0)
  const clear=render(view,{...o,occlusion:false})
  expect(clear.blocked).toBe(0)
  expect(clear.field[left+2]).toBeGreaterThan(0)
  expect(clear.field[right]).toBeGreaterThan(0)
  expect(clear.pixels).toEqual(render(view,o).pixels)
})

test('source alpha, projected lift, zero light, emission threshold and exact spread',()=>{
  const o={power:0,strength:0,threshold:200}
  const base=new Uint8ClampedArray(4)
  const view=tile([225,225,225,128])
  const out=render(view,o,base)
  expect(out.rays).toBe(0)
  expect(out.emitters).toBe(1)
  expect(out.pixels[0]).toBeGreaterThan(0)
  expect(out.pixels[3]).toBe(128)
  expect(base[0]).toBe(0)
  expect(out.distance.every((d,p)=>d===Math.abs(p%w-5)+Math.abs(Math.floor(p/w)-5))).toBe(true)
  expect(render({...view,y:16},o).mask[4*w+5]).toBe(1)
  expect(render(tile([255,255,255,127]),o).emitters).toBe(0)
  expect(render(view,{...o,threshold:240}).emitters).toBe(0)
  expect(render({...view,x:-5},o).emitters).toBe(0)
  const off=render(view,{...o,emission:0})
  expect(off.field.every((v,i)=>v===(i%4===3?255:0))).toBe(true)
  expect(off.pixels).toEqual(view.frame.rgba)
})

test('native material response, normals, immutable inputs and deterministic cel replay',()=>{
  const source=miner()
  for(let tick=0;tick<72;tick+=6) {
    const view=lighting.pose(source,tick,0),copy=structuredClone(view)
    const first=render(view)
    expect(first.pixels).not.toEqual(render(view,{gloss:0}).pixels)
    expect(first.pixels.every((c,i)=>i%4!==3||c===view.frame.rgba[i])).toBe(true)
    expect(render(view)).toEqual(first)
    expect(view).toEqual(copy)
  }
  const view=tile([120,120,120,255])
  const normal=render(view)
  view.frame.vectors[2]=-1
  expect(render(view).pixels).not.toEqual(normal.pixels)
})

test('reject malformed controls, coordinates and mismatched buffers before rendering',()=>{
  for(const options of [null,[],{seed:0},{power:-1},{occlusion:1},{lamp:'red'},{strength:201},
    {threshold:256},{gloss:.5},{emission:NaN},{depth:0},{x:512},{y:288}]) expect(()=>render(tile(),options)).toThrow()
  expect(()=>render({...tile(),scale:0})).toThrow()
  expect(()=>render(tile(),{},new Uint8ClampedArray(8))).toThrow()
  expect(()=>visible(new Uint8Array(size),0,0,0,-1)).toThrow()
  expect(()=>visible([],0,0,1,1)).toThrow()
})

test('sweep is absolute, bounded and phase locked across long imports',()=>{
  const {lampX}=lighting.radiance
  expect([0,90,180,270,360].map(t=>lampX(250,144,t))).toEqual([250,394,250,106,250])
  expect(lampX(8,144,270)).toBe(0)
  expect(lampX(510,144,90)).toBe(511)
  expect(()=>lampX(128,145,0)).toThrow()
  const view=tile()
  const a=render(view,{swing:96},undefined,90+360*2000)
  expect(a.field).toEqual(render(view,{x:267}).field)
})
