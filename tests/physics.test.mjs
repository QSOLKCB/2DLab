import {test,expect} from 'bun:test'
import {physics} from '../sdk/v1/index.mjs'
import {defaults,setup} from '../src/harbour-physics.mjs'

const disc=(x,vx=0,mass=1)=>({x,y:80,radius:10,vx,mass})
const run=(bodies,settings={})=>physics.create({bodies,...settings})

test('1,000 seeded impacts agree with the independent centre-of-mass solution',()=>{
  let seed=1010
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<1000;i++) {
    const u=1+rnd()*400,v=-rnd()*400,m=.25+rnd()*9,n=.25+rnd()*9,e=rnd()
    const g=run([disc(200,u,m),disc(220,v,n)],{restitution:e})
    const before=g.seek(0),after=g.step()
    const centre=(m*u+n*v)/(m+n)
    expect(after.bodies[0].vx).toBeCloseTo(centre-e*(u-centre),8)
    expect(after.bodies[1].vx).toBeCloseTo(centre-e*(v-centre),8)
    expect(after.px).toBeCloseTo(before.px,8)
    expect(before.kinetic-after.kinetic).toBeCloseTo((1-e*e)*m*n*(u-v)**2/(2*(m+n)),6)
    expect(after.contacts.length).toBe(1)
  }
})

test('glancing elastic impact, high relative speed, separation and corner contacts',()=>{
  const g=run([{...disc(200,1200),radius:4},{...disc(222,-1200),radius:4,y:83}])
  const s=g.step()
  expect(s.contacts.length).toBe(1)
  expect(s.substeps).toBeGreaterThan(4)
  expect(s.kinetic).toBeCloseTo(1440000,6)
  expect(s.px).toBeCloseTo(0,8)
  expect(s.py).toBeCloseTo(0,8)
  expect(s.bodies[0].vy).toBeLessThan(0)
  expect(run([disc(110,-2),disc(130,2)]).step().contacts).toEqual([])
  expect(run([disc(110),disc(131)]).step().contacts).toEqual([])
  const corner=run([{...disc(10,-40),y:10,vy:-60}]).step()
  expect(corner.bodies[0]).toMatchObject({vx:40,vy:60})
  expect(corner.contacts.map(h=>h.wall)).toEqual(['left','top'])
})

test('Coulomb limit, rolling without slip and rotational energy',()=>{
  const start={...disc(60,90),y:278}
  const free=run([start],{gravity:600}).seek(30).bodies[0]
  expect(free.vx).toBe(90)
  expect(free.spin).toBe(0)
  const g=run([start],{gravity:600,friction:.5,restitution:0})
  const first=g.step()
  expect(first.bodies[0].vx).toBeCloseTo(85,8)
  for(const c of first.contacts) expect(Math.abs(c.tangent)).toBeCloseTo(.5*c.normal,8)
  const s=g.seek(60),b=s.bodies[0]
  expect(b.vx).toBeCloseTo(60,8)
  expect(b.spin).toBeCloseTo(6,8)
  expect(b.y).toBe(278)
  expect(s.kinetic).toBeCloseTo(2700,8)
  expect(s.potential).toBe(0)
})

test('a rod constrains radius and radial velocity without changing free spin',()=>{
  const g=run([{...disc(200,50),anchor:{x:200,y:140},vy:60,spin:2}])
  for(const tick of [0,1,4095,120,60,59,61,700]) {
    const s=g.seek(tick),b=s.bodies[0]
    expect(Math.hypot(b.x-200,b.y-140)).toBeCloseTo(60,8)
    expect((b.x-200)*b.vx+(b.y-140)*b.vy).toBeCloseTo(0,8)
    expect(b.spin).toBe(2)
    expect(s.kinetic).toBeCloseTo(1350,6)
  }
})

test('full harbour timeline, checkpoint isolation, turnarounds and independent replays',()=>{
  for(const rig of ['transfer','swing','slide','drop']) {
    const o=setup({...defaults,rig}),a=physics.create(o),b=physics.create(o)
    const end=a.seek(4095)
    expect(a.step()).toEqual(end)
    for(const n of [120,59,0,28,19,60,108,46,3000,4095]) {
      const row=a.seek(n)
      row.bodies[0].x=-1
      row.contacts.length=0
      expect(a.seek(n)).toEqual(b.seek(n))
    }
    b.seek(0)
    let last
    for(let i=1;i<=4095;i++) last=b.step()
    expect(end).toEqual(last)
  }
  const g=physics.create(setup({...defaults,rig:'transfer'}))
  expect(g.seek(27).contacts).toHaveLength(0)
  const s=g.step()
  expect(s.bodies.map(b=>b.vx)).toEqual([24,216])
  expect(s.contacts[0].normal).toBe(216)
  const fault=structuredClone(s)
  fault.bodies[0].vx=-fault.bodies[0].vx
  expect(fault.bodies.reduce((p,b)=>p+b.vx*b.mass,0)).not.toBe(s.px)
},30000)

test('malformed, overlapping and impossible worlds fail before stepping',()=>{
  const b=disc(50)
  for(const options of [null,{}, {bodies:[]},{bodies:Array(9).fill(b)}, {bodies:[b,disc(69)]},
    {bodies:[b],gravity:Infinity},{bodies:[b],restitution:1.01},{bodies:[b],friction:-1},
    {bodies:[b],height:20},{bodies:[b],random:1}])
    expect(()=>physics.create(options)).toThrow()
  for(const invalid of [{x:NaN},{vy:null},{radius:0},{mass:0},{spin:61},{x:1},
    {anchor:{x:50,y:80}},{anchor:{x:5,y:5}}])
    expect(()=>run([{...b,...invalid}])).toThrow()
  const g=run([b])
  for(const n of [-1,.5,4096,NaN,'1']) expect(()=>g.seek(n)).toThrow()
  expect(g.tick).toBe(0)
})

test('eight resting discs propagate support through the entire stack',()=>{
  const stack=Array.from({length:8},(_,i)=>({...disc(100),y:278-20*i}))
  const state=run(stack,{gravity:600,restitution:0}).seek(240)
  for(const [i,b] of state.bodies.entries()) {
    expect(Math.abs(b.y-stack[i].y)).toBeLessThan(.001)
    expect(Math.abs(b.vy)).toBeLessThan(.03)
  }
  expect(state.contacts.length).toBe(8*state.substeps)
})
