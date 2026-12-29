import {test,expect} from 'bun:test'
import {effects as fx,particles,readProject} from '../sdk/v1/index.mjs'

const storm={effect:'spray',second:'sparks',weather:'rain',smash:true,ripples:true,wind:-5,delay:24}

test('1,000 seeded mixes match a separate wave stencil and discrete fragment crossing search',()=>{
  let seed=14
  const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n
  for(let i=0;i<1000;i++) {
    const options={...storm,seed:rnd(10000),breakX:16+rnd(481),breakAt:rnd(5),
      wind:rnd(17)-8,weather:['clear','rain','snow'][i%3],density:rnd(9),limit:0}
    const g=fx.create(options),t=options.breakAt
    const first=g.sample(t),next=g.sample(t+1)
    expect(first.fragments.length).toBe(16)
    const ends=[]
    for(const p of first.fragments) {
      const vy=next.fragments[p.id].y-p.y-.12
      let elapsed=1
      while(p.y+vy*elapsed+.12*elapsed**2<188) elapsed++
      expect(t+elapsed).toBe(p.land)
      ends.push(p.land)
    }
    const f=25+rnd(76)
    const a=g.sample(f-2),b=g.sample(f-1),c=g.sample(f)
    expect(c.fragments.length).toBe(ends.filter(end=>end>f).length)
    const inputs=new Float64Array(128)
    for(const h of c.hits) inputs[Math.floor(h.x/4)]+=h.strength
    expect(c.hits.filter(h=>h.strength===1.7).length).toBe(ends.filter(e=>e===f).length)
    // Eliminate velocity and use two earlier height samples.
    for(let j=0;j<128;j++) {
      const expected=1.415*b.height[j]-.94*a.height[j]+
        .25*(b.height[(j+127)%128]+b.height[(j+1)%128])+inputs[j]
      if(Math.abs(expected-c.height[j])>1e-9||!Number.isFinite(c.height[j]))
        throw Error('Wave mismatch '+JSON.stringify({options,f,j}))
    }
  }
},30000)

test('weather comes to rest on the reference plane and deposits at its wrapped x',()=>{
  for(const [weather,life] of [['rain',28],['snow',80]]) {
    const g=fx.create({weather,wind:-8,density:8,ripples:true})
    const a=structuredClone(g.sample(life-1)),b=g.sample(life)
    expect(a.drops.length).toBe(life*8)
    expect(a.hits.length).toBe(0)
    expect(b.hits.length).toBe(8)
    for(let i=0;i<8;i++) expect(b.hits[i].x).toBeCloseTo((a.drops[i].x+510)%512,9)
    expect(b.height.reduce((x,y)=>x+y,0)).toBeCloseTo(8*(life===28 ? .6 : .12),9)
  }
})

test('single impact, symmetric propagation, checkpoint replay and long-run decay',()=>{
  const g=fx.create({breakAt:64,breakX:256,smash:true,ripples:true})
  expect(g.sample(63).crate).toBe('intact')
  const hit=g.sample(64)
  expect(hit.height[64]).toBe(5)
  const wave=g.sample(65)
  expect(wave.height[63]).toBe(1.25)
  expect(wave.height[65]).toBe(1.25)
  hit.height[64]=-999
  expect(g.sample(64).height[64]).toBe(5)
  expect(g.sample(128).crate).toBe('sunk')
  expect(g.sample(4095).height.every(x=>Math.abs(x)<1e-9)).toBe(true)
  const a=fx.create(storm),b=fx.create(storm)
  const saved=new Map()
  for(let t=0;t<4096;t++) {
    const s=a.sample(t)
    if(t%229===0||[0,1,63,64,65,111,112,113,124,4095].includes(t)) saved.set(t,structuredClone(s))
  }
  for(const [t,row] of [...saved].reverse()) expect(b.sample(t)).toEqual(row)
  expect(b.sample(4095)).toEqual(saved.get(4095))
})

test('emitter clocks, independent pools and zero limits',()=>{
  const opts={...storm,limit:12,rate:16,second:'explosion',delay:4095}
  const g=fx.create(opts),ref=particles.create({effect:'spray',seed:42,limit:12,rate:16,wind:-5})
  expect(g.sample(4094).secondary).toBeNull()
  const end=g.sample(4095)
  expect(end.primary).toEqual(ref.sample(4095))
  expect(end.secondary.frame).toBe(0)
  expect(end.secondary.live).toBe(12)
  expect(end.live).toBe(end.primary.live+12)
  expect(end.droppedTotal).toBe(end.primary.droppedTotal+372)
  const off=fx.create({effect:'sparks',second:'rain',limit:0,weather:'snow',density:0}).sample(4095)
  expect(off.live).toBe(0)
  expect(off.drops.length).toBe(0)
  expect(off.height).toBeNull()
})

test('portable settings round trip and malformed projects',()=>{
  const project={format:fx.format,settings:{...fx.defaults,...storm},frame:124}
  const parsed=readProject(JSON.stringify(project))
  expect(parsed.kind).toBe('effects')
  expect(parsed.data).toEqual(project)
  expect(fx.create(parsed.data.settings).sample(124)).toEqual(fx.create(storm).sample(124))
  for(const patch of [{weather:'fog'},{density:9},{limit:513},{delay:-1},{seed:10000},{breakAt:4096},
    {smash:1},{breakX:497},{rate:NaN},{wind:.5},{second:'spark'},{extra:true}])
    expect(()=>fx.create(patch)).toThrow()
  for(const patch of [{format:'bad'},{frame:-1},{settings:storm},{frame:1.1},{other:true}])
    expect(()=>fx.validate({...project,...patch})).toThrow()
  for(const t of [NaN,-1,.5,4096]) expect(()=>fx.create().sample(t)).toThrow()
})
