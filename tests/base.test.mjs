import {test,expect} from 'bun:test'
import {FixedClock,terrain} from '../sdk/v1/index.mjs'
import {create,step,buy,order,cancel,doctrines,startingOre} from '../src/base-sim.mjs'
import {army,at,buildings,cell,friendly,hz,homes,isBuilding,limit,
  locationError,map,near,reason,seams,type,units} from '../src/base-rules.mjs'

const advance=(s,n)=>{for(let k=0;k<n;k++) step(s)}
const own=(s,kind)=>friendly(s,0).find(e=>e.kind===kind)
const site=(s,kind,x,y)=>expect(buy(s,0,kind,cell(x,y))).toBe('')
const train=(s,kind)=>expect(buy(s,0,kind)).toBe('')
function ledger(s) {
  expect(new Set(s.entities.map(e=>e.at)).size).toBe(s.entities.length)
  for(const [side,t] of s.teams.entries()) {
    const own=friendly(s,side)
    const reservations=own.flatMap(e=>[e,...e.queue])
    expect(t.used).toBe(reservations.reduce((n,e)=>n+(units[e.kind]?.space||0),0))
    expect(t.ore).toBe(startingOre+t.mined-t.spent+t.refund)
    expect(t.ore).toBeGreaterThanOrEqual(0)
    expect(own.filter(e=>e.online).reduce((n,e)=>n+(type(e).draw||0),0)).toBeLessThanOrEqual(t.power)
    for(const e of own) expect(!!s.edges[e.at].length).toBe(!isBuilding(e))
  }
}
function industry() {
  const s=create()
  site(s,'factory',5,8)
  site(s,'plant',2,8)
  advance(s,20)
  site(s,'refinery',5,4)
  return s
}

test('1,000 legal foundation and refund cycles preserve SDK routes, ore and power',()=>{
  const s=create(),edges=s.edges
  expect(terrain.validate(map)).toEqual(map)
  const options=[0,1].map(side=>edges.map((_,i)=>i).filter(i=>!locationError(s,side,i)))
  const total=edges.filter(v=>v.length).length
  for(let n=0;n<1000;n++) {
    const side=n%2,list=options[side],i=list[Math.floor(n/2)%list.length]
    expect(buy(s,side,['factory','refinery','plant','relay'][Math.floor(n/7)%4],i)).toBe('')
    expect(s.edges[i]).toEqual([])
    expect(s.edges.filter(v=>v.length).length).toBe(total-1)
    expect(cancel(s,side,at(s,i).id)).toBe('')
    expect(s.teams[side].ore).toBe(startingOre)
    expect(s.teams[side].load).toBe(0)
    expect(s.edges.filter(v=>v.length).length).toBe(total)
  }
  expect(s.edges).toEqual(edges)
  ledger(s)
},15000)

test('roads, crystals, workers, tight spacing and distant plots reject the entire transaction',()=>{
  const s=create(),t=s.teams[0],outside=cell(6,2)
  for(const i of [-1,null,seams[0],cell(2,6),cell(3,5),cell(4,7),outside,homes[1]]) {
    expect(buy(s,0,'factory',i)).toBeTruthy()
    expect(t.ore).toBe(startingOre)
    expect(t.spent).toBe(0)
    expect(s.entities.length).toBe(8)
  }
  site(s,'relay',7,5)
  expect(locationError(s,0,outside)).toContain('range')
  advance(s,4*hz)
  expect(t.cap).toBe(14)
  expect(locationError(s,0,outside)).toBe('')
  expect(cancel(s,1,own(s,'relay').id)).toBeTruthy()
  expect(cancel(s,0,own(s,'relay').id)).toBe('')
  expect(t.refund).toBe(27)
  expect(t.cap).toBe(8)
  expect(locationError(s,0,outside)).toContain('range')
})

test('physical deliveries earn ore, refinery bonus and drill bonus only at drop-off',()=>{
  const s=industry(),t=s.teams[0]
  expect(t.mined).toBe(0)
  const loads=new Set()
  for(let i=0;i<120;i++) {
    const before=t.mined
    if(i===52) {
      site(s,'lab',2,4)
      t.ore+=200 // Isolate the yield change from affordability.
    }
    if(i===76) train(s,'drills')
    step(s)
    const delivered=friendly(s,0).filter(u=>u.delivery?.tick===s.tick)
    expect(t.mined-before).toBe(delivered.reduce((n,u)=>n+u.delivery.load,0))
    for(const u of delivered) loads.add(u.delivery.load)
  }
  expect(loads).toEqual(new Set([18,26,34]))
  const u=own(s,'miner')
  expect(order(s,0,[u.id],homes[1])).toContain('gold')
  expect(order(s,0,[u.id],seams[2])).toBe('')
  expect(u.mine).toBe(seams[2])
})

test('supply is reserved immediately and a cancelled slot cannot refund twice',()=>{
  const s=create(),t=s.teams[0]
  site(s,'factory',5,8)
  expect(buy(s,0,'tank')).toContain('Factory')
  advance(s,6*hz)
  train(s,'tank')
  train(s,'tank')
  expect(t.used).toBe(7)
  expect(reason(s,0,'tank')).toContain('relay')
  const id=own(s,'factory').id
  expect(cancel(s,0,id)).toContain('queue')
  expect(cancel(s,0,id,1)).toBe('')
  expect(cancel(s,0,id,1)).toBeTruthy()
  expect(t.used).toBe(5)
  expect(t.refund).toBe(80)
  advance(s,6*hz)
  expect(t.used).toBe(5)
  expect(own(s,'tank')).toBeDefined()
  ledger(s)
})

test('a blocked factory waits with its paid job and deploys exactly once after an exit opens',()=>{
  const s=create()
  site(s,'factory',5,8)
  advance(s,6*hz)
  s.teams[0].ore=300
  for(let i=0;i<4;i++) train(s,'scout')
  const f=own(s,'factory')
  expect(buy(s,0,'scout')).toContain('full')
  advance(s,4*4*hz)
  expect(near(f.at).every(i=>at(s,i))).toBe(true)
  train(s,'scout')
  advance(s,5*hz)
  expect(s.teams[0].trained).toBe(4)
  expect(f.queue[0].left).toBe(0)
  expect(order(s,0,[at(s,cell(4,8)).id],cell(3,8))).toBe('')
  advance(s,2)
  expect(f.queue).toEqual([])
  expect(s.teams[0].trained).toBe(5)
  expect(s.teams[0].used).toBe(8)
})

test('brownout suspends newer jobs, preserves progress and resumes on reactor completion',()=>{
  const s=create()
  site(s,'factory',5,8)
  expect(buy(s,0,'refinery',cell(5,4))).toContain('reactor')
  site(s,'plant',2,8)
  advance(s,6*hz)
  site(s,'lab',2,4)
  advance(s,6*hz)
  s.teams[0].ore=300
  train(s,'optics')
  advance(s,3)
  const lab=own(s,'lab'),left=lab.queue[0].left
  expect(cancel(s,0,own(s,'plant').id)).toBe('')
  expect(lab.online).toBe(false)
  expect(own(s,'factory').online).toBe(true)
  advance(s,20)
  expect(lab.queue[0].left).toBe(left)
  site(s,'plant',2,8)
  advance(s,4*hz+left)
  expect(s.teams[0].tech).toEqual(['optics'])
  expect(lab.queue).toEqual([])
})

test('both branches require completed research and change factory timing and unlocks',()=>{
  const s=industry(),t=s.teams[0]
  advance(s,28)
  t.ore=1000
  site(s,'lab',2,4)
  advance(s,6*hz)
  train(s,'drills')
  train(s,'optics')
  expect(buy(s,0,'optics')).toContain('queued')
  expect(buy(s,0,'siege')).toContain('Targeting')
  expect(buy(s,0,'assembly')).toContain('drills')
  expect(buy(s,0,'walker')).toContain('Siege')
  advance(s,14*hz)
  train(s,'assembly')
  train(s,'siege')
  advance(s,19*hz)
  expect(t.tech).toEqual(['drills','optics','assembly','siege'])
  expect(buy(s,0,'drills')).toContain('Researched')
  train(s,'walker')
  advance(s,17)
  expect(own(s,'walker')).toBeUndefined()
  step(s)
  expect(own(s,'walker')).toBeDefined()
})

test('destruction releases reservations without refund and removes the footprint',()=>{
  const s=create()
  site(s,'factory',5,8)
  advance(s,6*hz)
  train(s,'tank')
  const factory=own(s,'factory')
  factory.hp=1
  const attacker=army(s,1)[0]
  attacker.at=cell(6,8)
  expect(order(s,1,[attacker.id],factory.at)).toBe('')
  step(s)
  expect(s.teams[0].refund).toBe(0)
  expect(s.teams[0].used).toBe(3)
  expect(s.edges[factory.at].length).toBeGreaterThan(0)
  expect(own(s,'factory')).toBeUndefined()
  ledger(s)
})

test('enemy pays for its base and army, sends earlier Rush raids and builds Industry walkers',()=>{
  const times=[]
  for(const enemy of doctrines) {
    const s=create(enemy),t=s.teams[1]
    expect(t.ore).toBe(startingOre)
    step(s)
    expect(t.ore).toBe(startingOre-buildings.factory.cost)
    const made=new Set()
    let first
    while(!s.result) {
      step(s)
      ledger(s)
      if(t.sorties&&!first) first=s.tick
      for(const e of friendly(s,1)) if(e.online) made.add(e.kind)
    }
    expect(s.result).toBe('Base lost')
    expect(t.spent).toBeGreaterThan(startingOre)
    expect(t.trained).toBeGreaterThan(0)
    expect(made.has('plant')&&made.has('factory')).toBe(true)
    expect(first).toBeGreaterThan(0)
    times.push(first)
    if(enemy==='Industry') {
      for(const k of ['lab','refinery','turret','relay','walker']) expect(made.has(k)).toBe(true)
      expect(t.tech).toContain('siege')
    }
  }
  expect(times[1]).toBeLessThan(times[0])
})

test('Industry clears a blocked factory when its starting scout dies before the first wave',()=>{
  const s=create()
  expect(order(s,1,[army(s,1)[0].id],homes[0])).toBe('')
  let stalled=false
  while(!s.result) {
    step(s)
    const factory=friendly(s,1).find(e=>e.kind==='factory')
    if(factory?.queue[0]?.left===0&&!s.teams[1].sorties) {
      stalled=true
      expect(army(s,1).length).toBe(4)
      expect(near(factory.at).every(i=>at(s,i))).toBe(true)
    }
  }
  expect(stalled).toBe(true)
  expect(s.teams[1].sorties).toBeGreaterThan(0)
  expect(s.teams[1].trained).toBeGreaterThanOrEqual(5)
  expect(s.result).toBe('Base lost')
})

test('a player can beat both opponents using only legal purchases and Attack HQ orders',()=>{
  for(const enemy of doctrines) {
    const s=create(enemy),t=s.teams[0]
    site(s,'plant',2,8)
    site(s,'factory',5,8)
    advance(s,20)
    site(s,'refinery',5,4)
    let previous=0
    while(!s.result) {
      if(s.tick%hz===0) {
        if(t.used>=t.cap-1&&!own(s,'relay')) buy(s,0,'relay',cell(7,5))
        else buy(s,0,'tank')
        const force=army(s,0)
        if(force.length>=3&&force.length>previous) {
          expect(order(s,0,force.map(u=>u.id),homes[1])).toBe('')
        }
        previous=force.length
      }
      step(s)
      ledger(s)
    }
    expect(s.result).toBe('Victory')
    expect(s.tick).toBeLessThan(limit)
  }
})

test('SDK clock produces the same complete AI duels at different render cadences',()=>{
  function duel(enemy,dt,speed) {
    const s=create(enemy),clock=new FixedClock({step:1/hz})
    s.auto=true
    while(!s.result) clock.advance(dt,()=>step(s),speed)
    return s
  }
  for(const enemy of doctrines) {
    const s=duel(enemy,1/60,1)
    expect(s.result).toBe(enemy==='Industry'?'Base lost':'Victory')
    expect(duel(enemy,1/17,4)).toEqual(s)
    expect(buy(s,0,'scout')).toContain('over')
  }
})

test('simultaneous hits can destroy both HQs, and the time cap freezes a draw',()=>{
  const s=create()
  for(const side of [0,1]) {
    at(s,homes[side]).hp=1
    friendly(s,side).find(e=>e.kind==='scout').at=cell(side?4:16,6)
  }
  step(s)
  expect(s.result).toBe('Mutual destruction')
  const draw=create()
  draw.tick=limit-1
  step(draw)
  expect(draw.result).toBe('Ceasefire')
  step(draw)
  expect(draw.tick).toBe(limit)
})
