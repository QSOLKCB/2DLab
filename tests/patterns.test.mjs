import {test,expect} from 'bun:test'
import {starter,presets,layers,field,analyse,parsePattern,move,approach,follow,
  position,centre,core,duration,maxBytes,hz,W,H,deck} from '../src/patterns.mjs'

test('six complete starter flights clear their original fields and reproduce peak density',()=>{
  const counts=[299,34,105,97,122,324]
  for(const [i,name] of Object.keys(presets).entries()) {
    const p=starter(name),frames=field(p)
    const s=analyse(frames,p.route)
    expect(s.peak).toBe(counts[i])
    expect(frames[s.peakTick].length).toBe(counts[i])
    expect(s.hits).toBe(0)
    expect(s.first).toBe(0)
    expect(s.closest).toBeGreaterThan(0)
    expect(s.trace[s.closestTick].gap).toBe(s.closest)
    expect(parsePattern(JSON.stringify(p))).toEqual(p)
  }
})

test('fan includes both limits, a single shot uses the aim and interval is exact',()=>{
  const p=starter('Solar fan')
  Object.assign(p.fan,{count:3,swing:0,spread:90,aim:0,speed:120,interval:8})
  const f=field(p)
  expect(f[0]).toHaveLength(0)
  expect(f[1].map(s=>s.dx)).toEqual([-Math.SQRT2,0,Math.SQRT2].map(x=>expect.closeTo(x,8)))
  expect(position(f[1][1],8)).toEqual([256,102])
  expect(f[8]).toHaveLength(3)
  expect(f[9]).toHaveLength(6)
  Object.assign(p.fan,{count:1,aim:30})
  expect(field(p)[1][0].dx).toBeCloseTo(1,9)
  p.fan.on=false
  const empty=analyse(field(p),p.route)
  expect(empty.closest).toBe(Infinity)
  expect(empty.peak).toBe(0)
})

test('spiral rotates between volleys and a one-degree edit breaks the Helix route',()=>{
  const p=starter('Helix')
  const f=field(p)
  expect(f[1][0].dx).toBe(0)
  expect(f[10][7].dx).toBeCloseTo(Math.sin(13*Math.PI/180)*96/hz,9)
  expect(analyse(f,p.route).closest).toBeCloseTo(1.96181658,7)
  p.spiral.turn++
  const s=analyse(field(p),p.route)
  expect([s.first,s.hits]).toEqual([285,16])
  expect(s.trace[284].gap).toBeGreaterThan(0)
  expect(s.trace[285].gap).toBeLessThan(0)
})

test('petal count and ripple modulate ring speed independently of its angle',()=>{
  const p=starter('Supernova')
  Object.assign(p.bloom,{count:12,petals:6,ripple:50,speed:120})
  const ring=field(p)[1]
  expect(ring).toHaveLength(12)
  ring.forEach((s,i)=>expect(Math.hypot(s.dx,s.dy)).toBeCloseTo(i%2?1:3,8))
  p.bloom.ripple=0
  for(const s of field(p)[1]) expect(Math.hypot(s.dx,s.dy)).toBeCloseTo(2,8)
})

test('moving gap protects both edges at maximum sway even for crossing high-speed rings',()=>{
  const p=starter('Crossfire')
  Object.assign(p.corridor,{width:12,sway:96,cycle:210,pitch:12,interval:18,speed:216})
  Object.assign(p.bloom,{count:60,interval:16,speed:216,ripple:60})
  Object.assign(p.spiral,{arms:12,interval:4,speed:216})
  Object.assign(p.fan,{count:21,interval:8,speed:216})
  p.route=follow(p.corridor)
  expect(parsePattern(JSON.stringify(p)).route).toEqual(p.route)
  const f=field(p)
  expect(analyse(f,p.route).closest).toBeGreaterThan(5.95)
  for(const sign of [-1,1]) {
    const edge=Array.from({length:duration+1},(_,t)=>[centre(p.corridor,t)+sign*6,deck])
    expect(analyse(f,edge).hits).toBe(0)
  }
  p.corridor.on=false
  expect(analyse(field(p),p.route).hits).toBeGreaterThan(0)
})

test('swept core sees a mid-tick hit with clear endpoints, tangency and equal velocities',()=>{
  const shot={birth:1,x:100,y:100,dx:5,dy:0,r:2}
  const from=[104,104],to=[101,104],radius=core+shot.r
  expect(Math.hypot(4,4)).toBeGreaterThan(radius)
  const mid=approach([shot],1,from,to)
  expect([mid.gap,mid.at]).toEqual([-1,.5])
  expect(approach([shot],1,[104,105],[101,105]).gap).toBe(0)
  expect(approach([shot],1,[100,106],[105,106]).gap).toBe(1)
})

test('pilot motion normalises diagonals, clamps at the margins and respects focus',()=>{
  expect(move([10,10],-20,-20)).toEqual([10,10])
  expect(move([W-10,H-10],20,20)).toEqual([W-10,H-10])
  expect(move([111,80],500,0,true)).toEqual([112.25,80])
  expect(move([111,80],3,3)).toEqual([113.125,82.125])
  expect(move([111,80],0,0)).toEqual([111,80])
})

test('file reader rejects unsafe clocks, invented fields, impossible routes and oversized files',()=>{
  for(const corrupt of [
    p=>p.format='qsol.2dlab.pattern.v2',p=>p.extra=1,p=>p.fan.on=1,
    p=>p.bloom.interval=0,p=>p.corridor.speed=121,p=>p.spiral.arms='7',
    p=>p.route.pop(),p=>p.route[0][0]++,p=>p.route[2][1]+=5,
    p=>p.route[3][0]=10.01,p=>p.route[4]=['1',null],p=>p.route.at(-1)[0]=W
  ]) {
    const p=starter()
    corrupt(p)
    expect(()=>parsePattern(JSON.stringify(p))).toThrow()
  }
  expect(()=>parsePattern(' '.repeat(maxBytes)+JSON.stringify(starter()))).toThrow(/32 KiB/)
})

test('1,000 pattern edits replay all 600 ticks identically after a local JSON round trip',()=>{
  for(let i=0;i<1000;i++) {
    const p=starter('Crossfire'),key=layers[i%4]
    for(const k of layers) p[k].on=k===key
    p.fan.aim=i%171-85
    p.spiral.turn=i%91-45
    p.bloom.petals=i%8+2
    p.corridor.sway=i%97
    p[key].speed=48+6*(i%29)
    p.route=follow(p.corridor)
    const copy=parsePattern(JSON.stringify(p))
    const f=field(p),g=field(copy)
    const a=analyse(f,p.route),b=analyse(g,copy.route)
    expect([a.first,a.hits,a.peak,a.peakTick,a.closest,a.closestTick])
      .toEqual([b.first,b.hits,b.peak,b.peakTick,b.closest,b.closestTick])
    for(let t=1;t<=duration;t++) {
      if(f[t].length!==g[t].length||a.trace[t].gap!==b.trace[t].gap||
        a.trace[t].at!==b.trace[t].at) throw Error('Replay diverged on edit '+i+' tick '+t)
    }
  }
},30000)
