import {test,expect} from 'bun:test'
import {director} from '../sdk/v1/index.mjs'

const pose=(x,y,next=0)=>({x,y,next,hold:2,blend:3,ease:'linear'})
const graph=(...nodes)=>({format:director.format,upper:62,lower:48,bend:1,nodes})

test('1,000 seeded rigs preserve bone lengths and project to the nearest reachable point',()=>{
  let seed=1011
  const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n)
  for(let i=0;i<1000;i++) {
    const a=random(200)+1,b=random(200)+1,bend=i%2?1:-1
    const x=i<5?0:random(401)-200,y=i<5?0:random(401)-200
    const rig={...graph(pose(x,y)),upper:a,lower:b,bend}
    const {joint:j,tip:t,error}=director.compile(rig).sample(0)
    const d=Math.hypot(x,y),r=Math.max(Math.abs(a-b),Math.min(d,a+b))
    expect(Math.hypot(j.x,j.y)).toBeCloseTo(a,8)
    expect(Math.hypot(j.x-t.x,j.y-t.y)).toBeCloseTo(b,8)
    expect(t.x).toBeCloseTo(d?x*r/d:r,8)
    expect(t.y).toBeCloseTo(d?y*r/d:0,8)
    expect(error).toBeCloseTo(Math.hypot(x-t.x,y-t.y),8)
    expect(bend*(j.x*t.y-j.y*t.x)).toBeGreaterThanOrEqual(-1e-8)
  }
})

test('prefix, cycle, cut, eased blends, uint32 seek and input isolation',()=>{
  const data=graph(pose(110,0,1),{...pose(0,110,2),blend:0},{...pose(-110,0,1),ease:'smooth'})
  const g=director.compile(data)
  expect([g.loop,g.period]).toEqual([5,7])
  data.nodes[0].x=0
  expect(g.sample(0).tip.x).toBe(110)
  expect(g.sample(1).weight).toBe(0)
  expect(g.sample(2).weight).toBe(.25)
  expect(g.sample(3).tip.y).toBeCloseTo(110/Math.sqrt(2),8)
  expect(g.sample(4).weight).toBe(.75)
  expect(g.sample(5).index).toBe(1)
  expect(g.sample(6).remaining).toBe(1)
  expect(g.sample(7).index).toBe(2)
  expect(g.sample(9).weight).toBe(.15625)
  expect(g.sample(0xffffffff).tip).toEqual(g.sample(5+(0xffffffff-5)%7).tip)
  const out=g.sample(0)
  out.tip.x=-123
  expect(g.sample(0).tip.x).toBe(110)
  expect(director.compile(data,2).sample(0).index).toBe(2)
})

test('short arc across angle wrap, equal folded links and self-loop',()=>{
  const g=director.compile(graph(pose(-98,1,1),pose(-98,-1,1)))
  expect(g.sample(3).tip.x).toBeCloseTo(-Math.hypot(98,1),8)
  const folded=director.compile({...graph(pose(0,0)),upper:48})
  expect(Math.hypot(...Object.values(folded.sample(30).tip))).toBeLessThan(1e-10)
  expect(g.sample(5).tip).toEqual(g.sample(500).tip)
})

test('malformed graphs, dangling edges and bad ticks fail before sampling',()=>{
  const a=pose(30,50),g=graph(a)
  for(const patch of [{format:'x'},{upper:0},{lower:1025},{bend:0},{nodes:[]},{nodes:Array(33).fill(a)},
    {nodes:[null]},{nodes:[a,,a]},{unknown:true}])
    expect(()=>director.compile({...g,...patch})).toThrow()
  for(const patch of [{x:NaN},{y:4097},{next:1},{hold:0},{blend:-1},{hold:1.1},{ease:'invalid'}])
    expect(()=>director.compile(graph({...a,...patch}))).toThrow()
  for(const t of [-1,.5,2**32]) expect(()=>director.compile(g).sample(t)).toThrow()
  expect(()=>director.compile(g,1)).toThrow()
})

test('random-access samples agree with a tick walker over 1,000 generated routes',()=>{
  let seed=42
  const pick=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n
  for(let i=0;i<1000;i++) {
    const count=1+pick(32)
    const nodes=Array.from({length:count},()=>({
      ...pose(pick(200),pick(200),pick(count)),hold:1+pick(12),blend:pick(16)
    }))
    const start=pick(count),tick=pick(4096)
    let state=start,age=0
    for(let t=0;t<tick;t++) {
      const n=nodes[state]
      if(++age===n.hold+n.blend) {state=n.next;age=0}
    }
    const s=director.compile(graph(...nodes),start).sample(tick)
    const n=nodes[state]
    expect(s.index).toBe(state)
    expect(s.remaining).toBe(n.hold+n.blend-age)
    expect(s.weight).toBe(Math.max(0,age-n.hold+1)/(n.blend+1))
  }
})
