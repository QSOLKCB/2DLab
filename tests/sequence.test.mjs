import {expect,test} from 'bun:test'
import {sprites,animationFrame,readAtlas,relay} from '../sdk/v1/index.mjs'
import {editor,nudge} from '../src/sprites.mjs'

test('1,000 seeded clips match an integer oracle across loop seams and every exposure edge',()=>{
  let seed=2002
  const roll=n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>8)%n
  const base=sprites.sample('courier')
  for(let i=0;i<1000;i++) {
    const p={...base,frames:base.frames.map(f=>({...f,durationMs:40+roll(1961)}))}
    const seq=sprites.sequence(p)
    // Measure time in thirds of a millisecond, exactly 50 units per tick.
    const total=p.frames.reduce((sum,f)=>sum+3*f.durationMs,0)
    function oracle(t) {
      let left=t*50%total
      for(const [j,f] of p.frames.entries()) {
        if(left<3*f.durationMs) return j
        left-=3*f.durationMs
      }
    }
    const restored=sprites.sequence(sprites.parse(sprites.serialize(p)))
    for(const {index,first,last} of seq.spans) {
      for(const t of [first,last,last+1,last+roll(1000000)]) {
        const expected=oracle(t)
        if(seq.sample(t).index!==expected||restored.sample(t).index!==expected)
          throw Error('sample '+i+' tick '+t)
      }
      expect(oracle(first)).toBe(index)
      expect(oracle(last)).toBe(index)
      expect(oracle(last+1)).not.toBe(index)
    }
  }
},30000)
test('idle, ascent, descent and landing override art only and resume on the global clock',()=>{
  const p=sprites.sample('courier'),poses={idle:2,rise:4,fall:7}
  const seq=sprites.sequence(p,poses)
  const inputs=Array.from({length:48},(_,i)=>({a:i===0,dx:+(i>=45),grace:6,buffer:6}))
  const rows=relay.replay(inputs),original=structuredClone(rows)
  poses.rise=3
  const samples=rows.map(r=>seq.sample(r.tick,r.state))
  expect(samples[0].index).toBe(4)
  expect(samples[30].index).toBe(7)
  expect(samples[44].index).toBe(2)
  expect(samples[45].phase).toBe('run')
  expect(samples[45].index).toBe(seq.sample(46).index)
  expect(rows).toEqual(original)
  for(const invalid of [{jump:2},{idle:-1},{fall:8},{rise:'0'},null])
    expect(()=>sprites.sequence(p,invalid)).toThrow()
  for(const t of [-1,NaN,.5,2**32]) expect(()=>seq.sample(t)).toThrow()
  expect(()=>seq.sample(1,{})).toThrow()
  expect(()=>sprites.sequence({...p,frames:[]})).toThrow()
})
test('atlas padding, row breaks and transparent poses preserve the source pivot and cel',()=>{
  const p=sprites.setDuration(sprites.sample('courier'),1,217)
  p.frames[0].pixels.fill(0)
  const seq=sprites.sequence(p)
  expect(seq.pivot).toEqual({x:16,y:sprites.footLine(p)})
  for(const columns of [1,3,16]) for(const padding of [0,2,8]) {
    const {metadata,rgba}=sprites.atlas(p,{columns,padding})
    const m=readAtlas(JSON.stringify(metadata))
    for(const {first,last,index} of seq.spans) {
      for(const t of [first,last]) expect(animationFrame(m,t*1000/60).index).toBe(index)
      const {x,y,width}=m.frames[index],pixels=sprites.rgba(p,index)
      for(let j=0;j<width;j++) {
        const start=4*((y+j)*m.width+x)
        expect(rgba.slice(start,start+4*width)).toEqual(pixels.slice(j*4*width,(j+1)*4*width))
      }
    }
  }
})
test('pose alignment is one reversible edit and refuses to crop hidden indices',()=>{
  const p=sprites.sample('courier')
  p.frames[0].pixels.fill(0)
  p.frames[0].pixels[1]=1
  p.recipe.palette[1][3]=0
  const doc=editor(p)
  doc.commit(nudge(doc.project,0,-1,0))
  expect(()=>nudge(doc.project,0,-1,0)).toThrow()
  doc.undo()
  expect(doc.project).toEqual(p)
  doc.redo()
  expect(doc.project.frames[0].pixels[0]).toBe(1)
})

test('smallest and largest Sprite v1 loops sample without a forced phase reset',()=>{
  for(const count of [1,2,16]) {
    const p=sprites.generate({...sprites.sample('courier').recipe,frameCount:count,size:64})
    for(const f of p.frames) f.durationMs=2000
    const {sample,spans,clock}=sprites.sequence(p)
    expect(clock.total).toBe(2000*count)
    expect(spans.at(-1).last).toBe(120*count-1)
    expect(sample(120*count).index).toBe(0)
    expect(sample(0xffffffff).index).toBe(Math.floor(0xffffffff/120)%count)
  }
  const p=sprites.setDuration(sprites.sample('courier'),0,217)
  const {sample,spans}=sprites.sequence(p)
  // Repeating the first traversal's tick count would drift after a few loops.
  const t=(spans.at(-1).last+1)*100
  expect(sample(t).index).toBe(sprites.frameAt(p,Math.floor(t*1000/60)))
  expect(sample(t).index).not.toBe(0)
})
