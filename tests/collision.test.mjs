import {test,expect} from 'bun:test'
import {actions,collision,sprites} from '../sdk/v1/index.mjs'
import {example} from '../src/action-cases.mjs'
import {putInput} from '../src/actions.mjs'

const {sweep,scan,maskContact}=collision
const compare=name=>actions.compareCollisions(example(name).project)
const types=(branch,tick)=>branch.log[tick-1].events.map(e=>e.type)
function random(seed) {
  return n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n
}

// Independent oracle: sort every edge-crossing time, including irrelevant ones,
// then test strict intersection using centres and half-extents at each midpoint.
function oracle(a,b,c,d) {
  const times=[[0,1],[1,1]]
  for(let k=0;k<2;k++) for(const s of [0,1]) for(const t of [0,1]) {
    const start=a[k]+s*a[k+2]-c[k]-t*c[k+2]
    const end=b[k]+s*b[k+2]-d[k]-t*d[k+2]
    if(start*end<0) times.push([Math.abs(start),Math.abs(start-end)])
  }
  times.sort(([x,y],[u,v])=>x*v-u*y)
  let result=null
  for(let i=1;i<times.length;i++) {
    const [x,y]=times[i-1],[u,v]=times[i]
    if(x*v===y*u) continue
    // Keep scaled coordinates integral. Seed 832 has coincident edges
    // throughout the tick, which independently rounded centres can split.
    const num=x*v+u*y,den=2*y*v
    const at=(l,r)=>l.map((n,j)=>n*(den-num)+r[j]*num)
    const p=at(a,b),q=at(c,d)
    if([0,1].every(k=>Math.abs(2*p[k]+p[k+2]-2*q[k]-q[k+2])<p[k+2]+q[k+2])) {
      result??={enter:x/y}
      result.exit=u/v
    }
  }
  return result
}

test('strict contact interval handles corners, edges, resizing and high relative velocity',()=>{
  const a=[0,0,2,2],b=[2,0,2,2]
  expect(sweep(a,a,b,b)).toBeNull()
  expect(sweep(a,[4,4,2,2],[4,0,2,2],[4,0,2,2])).toBeNull()
  expect(sweep(a,[0,0,4,2],b,b)).toEqual({enter:0,exit:1})
  expect(sweep(a,a,a,a)).toEqual({enter:0,exit:1})
  expect(sweep([-13,-4,16,7],[-17,39,17,11],[33,-21,20,17],[-31,27,26,12])).toBeNull()
  const l=[-1000000,0,1,1],r=[1000000,0,1,1]
  expect(sweep(l,r,r,l)).toEqual({enter:.49999975,exit:.50000025})
  expect(sweep(a,[4,0,2,2],[6,0,2,2],[6,0,2,2])).toBeNull()
})

test('1,000 seeded moving and resizing pairs agree with geometric oracle in both directions',()=>{
  for(let seed=1;seed<=1000;seed++) {
    const roll=random(seed),rect=()=>[roll(81)-40,roll(81)-40,1+roll(28),1+roll(28)]
    const a=rect(),b=rect(),c=rect(),d=rect(),expected=oracle(a,b,c,d)
    for(const result of [sweep(a,b,c,d),sweep(c,d,a,b)]) {
      if(JSON.stringify(expected)!==JSON.stringify(result)) throw Error(JSON.stringify({seed,a,b,c,d,expected,result}))
    }
  }
  const a=[0,0,1,1],b=[4,0,1,1],target=[2,0,1,1]
  expect(oracle(a,b,target,target)).toEqual({enter:.25,exit:.75})
  expect(actions.overlap(b,target)).toBeFalse() // Deliberate endpoint-only fault.
})
test('grid never drops, duplicates or reorders a hit across negative cells and masks',()=>{
  let culled=0
  for(let seed=1;seed<=1000;seed++) {
    const roll=random(seed+3000)
    const bodies=Array.from({length:10},()=>{
      const x=roll(128)-64,y=roll(128)-64
      return {from:[x,y,1+roll(22),1+roll(22)],to:[x+roll(41)-20,y+roll(41)-20,12,8],
        layer:1<<roll(3),mask:roll(8)}
    })
    const expected=scan(bodies,0),grid=scan(bodies,[8,16,32,64][seed%4])
    expect(grid.hits).toEqual(expected.hits)
    expect(grid.checks).toBeLessThanOrEqual(expected.checks)
    culled+=expected.candidates-grid.candidates
  }
  expect(culled).toBeGreaterThan(0)
  const a={from:[0,0,8,8],to:[0,0,8,8]}
  expect(scan([a,{...a,mask:0}],8).checks).toBe(0)
  expect(scan([a,a,a],4).hits.map(r=>[r.i,r.j])).toEqual([[0,1],[0,2],[1,2]])
  expect(scan([a,{from:[-8,0,8,8],to:[-8,0,8,8]}],8).candidates).toBe(0)
})
test('native atlas masks reject hollow bounds and share exactly one opaque pixel',()=>{
  const p=sprites.sample('courier')
  const a=sprites.atlas(p).metadata.frames[0]
  const n=a.mask.reduce((s,v)=>s+v,0)
  expect(maskContact(a,0,0,a,0,0).count).toBe(n)
  const b={width:3,height:1,mask:[1,0,1]}
  expect(maskContact(b,-2,0,b,-1,0)).toEqual({count:0,first:null})
  expect(maskContact(b,-2,0,b,0,0)).toEqual({count:1,first:[0,0]})
  expect(maskContact(b,0,0,b,3,0).count).toBe(0)
})
test('invalid dimensions, masks, cell budgets and projects fail before replay',()=>{
  for(const r of [[0,0,0,1],[0,1,3.1,4],[NaN,0,1,1],Array(4),null])
    expect(()=>sweep(r,r,r,r)).toThrow()
  for(const mask of [[2],[],[true]]) expect(()=>maskContact({width:1,height:1,mask},0,0,null,0,0)).toThrow()
  const b={from:[0,0,1,1],to:[1000000,0,1,1]}
  expect(()=>scan([b],1)).toThrow()
  expect(()=>scan(Array(257).fill(b))).toThrow()
  expect(()=>scan([{...b,layer:-1}],0)).toThrow()
  expect(()=>actions.compareCollisions(actions.starter(),0)).toThrow()
  expect(()=>actions.compareCollisions({})).toThrow()
})

test('jab crossing changes the next cancel, respecting guard and single contact',()=>{
  const {reference,swept,first}=compare('fast')
  expect(first).toBe(6)
  const r=reference.samples[5].attacks[0]
  expect(r.endpoint).toBeFalse()
  expect(r.span.enter).toBe(.375)
  expect(r.span.exit).toBe(46/48)
  expect(types(reference,8)).toEqual(['Denied'])
  expect(types(swept,8)).toEqual(['Cancel'])
  expect(swept.samples[6]).toBeNull()
  expect([reference,swept].map(b=>b.log.at(-1).pair[0].damage)).toEqual([0,32])
  const {project}=example('fast')
  project.guard=true
  const guard=actions.compareCollisions(project).swept
  expect(types(guard,6)).toEqual(['Block'])
  expect(types(guard,8)).toEqual(['Denied'])
  project.moves[0].frames[4].live=false
  expect(actions.compareCollisions(project).first).toBe(0)
})
test('no phantom sweeps on a gap, mirrored jab, lock, side switch or simultaneous strike',()=>{
  for(const name of ['edge','gap','throw','priority']) expect(compare(name).first).toBe(0)
  expect(compare('edge').reference.samples[5].attacks[0].gap[0]).toBe(0)
  expect(compare('gap').reference.samples[5].attacks[0].gap[0]).toBe(1)
  const {swept}=compare('throw')
  expect(types(swept,13)).toEqual(['Grab'])
  expect(swept.samples.slice(13,27).every(v=>v===null)).toBeTrue()
  expect(types(swept,27)).toEqual(['Slam'])
  expect(swept.samples[45].attacks[0]).toMatchObject({dir:-1,linked:false})
  expect(types(swept,46)).toEqual(['Hit'])
  const both=compare('priority').swept
  expect(both.samples[4].grid.hits.length).toBe(2)
  expect(both.log[4].events).toEqual([{side:0,id:0,type:'Hit'}])
  const {project}=example('fast')
  project.inputs=[{tick:1,side:1,id:0}]
  expect(actions.compareCollisions(project).swept.log[5].pair[1].damage).toBe(6)
})
test('1,000 edited combos retain the reference and give identical results after reload',()=>{
  for(let seed=1;seed<=1000;seed++) {
    const roll=random(seed)
    const p=actions.starter()
    p.guard=!!roll(2)
    p.distance=24+roll(51)
    for(const m of p.moves) for(const f of m.frames) if(f.live)
      f.hit=[roll(70)-18,-20-roll(25),8,10]
    for(let i=0;i<9;i++) putInput(p,roll(180)+1,roll(2),roll(4))
    const raw=JSON.stringify(p),ref=actions.replay(p)
    const a=actions.compareCollisions(p,8),b=actions.compareCollisions(actions.parse(raw),64)
    if(actions.firstDifference(ref,a.reference.log)||actions.firstDifference(a.swept.log,b.swept.log)||
      a.first!==b.first||JSON.stringify(p)!==raw) throw Error('Reproduce seed '+seed)
  }
},30000)
