import {test,expect} from 'bun:test'
import {terrain,FixedClock} from '../sdk/v1/index.mjs'
import {field,route,downhill,formation} from '../src/field-paths.mjs'
import {create,step,parse,visible,map,format,cell,edges,ore,base,camp,demo,hz,quota,limit} from '../src/field.mjs'

const modes=['individual','flow']
const tiles=edges.flatMap((v,i)=>v.length?[i]:[])
const command=(tick,to,ids=[0,1,2,3,4])=>({tick,ids,to})
const stats=()=>({searches:0,visited:0})
function run(mode,orders=[],raids=true,end=limit) {
  const s=create(mode,raids)
  for(let t=1;t<=end&&!s.result;t++) step(s,orders.filter(o=>o.tick===t))
  return s
}

test('SDK terrain rules keep bridge sides, towers, ore deposits and unreachable cliffs closed',()=>{
  expect(terrain.validate(map)).toEqual(map)
  expect(edges[cell(11,7)]).toEqual([cell(12,7),cell(10,7)])
  for(const i of [base,camp,...ore,cell(2,4),cell(11,6)]) expect(edges[i]).toEqual([])
  for(const i of tiles) for(const j of edges[i]) expect(edges[j]).toContain(i)
})

test('1,000 routes agree with reverse distances and descend only along legal edges',()=>{
  const counts=stats()
  for(let n=0;n<1000;n++) {
    const a=tiles[(n*17+4)%tiles.length],b=tiles[(n*61+Math.floor(n/tiles.length))%tiles.length]
    const goals=formation(edges,b,n%5+1)
    const blocked=new Set([tiles[(n+37)%tiles.length],tiles[(n*3+52)%tiles.length]])
    blocked.delete(a)
    const distances=field(edges,goals,blocked,counts)
    const path=route(edges,a,goals,blocked,counts)
    expect(path.length).toBe(Math.max(0,distances[a]))
    if(distances[a]<0) continue
    let i=a
    for(const j of path) {
      expect(downhill(edges,distances,i)).toContain(j)
      i=j
    }
    expect(goals.has(i)).toBe(true)
  }
  expect(counts.searches).toBe(2000)
})

test('a single distance field serves the entire squad, then both harvesters',()=>{
  for(const mode of modes) {
    const s=run(mode,demo,true,1)
    expect(s.stats.searches).toBe(mode==='flow'?1:5)
    expect(s.units.slice(0,5).every(u=>u.goal===s.group.goal)).toBe(true)
    step(s)
    expect(s.stats.searches).toBe(mode==='flow'?2:7)
    expect(s.units[5].goal).toBe(s.units[6].goal)
    expect(s.group.goal.dist!==null).toBe(mode==='flow')
    const first=s.group.goal
    step(s,[command(3,cell(5,8),[0])])
    expect(s.units[0].goal).not.toBe(first)
    expect(s.units[1].goal).toBe(first)
  }
})

test('head-on ore traffic clears, loads stay finite and a recalled worker deposits its cargo',()=>{
  const s=create('flow',false)
  let returning,loads=0
  for(let i=0;i<limit&&!s.result;i++) {
    const before=s.units.slice(5).map(u=>u.cargo)
    step(s)
    s.units.slice(5).forEach((u,j)=>{
      if(u.cargo&&!before[j]) loads++
      expect([0,1]).toContain(u.cargo)
      if(!returning&&u.cargo) returning=u.id
    })
    expect(s.stock+s.units[5].cargo+s.units[6].cargo).toBe(loads)
    expect(s.remaining).toBe(Math.max(0,4-loads))
    if(i===115) expect(s.stock+s.units[5].cargo+s.units[6].cargo).toBeGreaterThan(4)
  }
  expect(s.stock).toBe(quota)
  expect(s.stats.blocked).toBeGreaterThan(0)
  const r=create('individual',false)
  for(let i=0;i<50&&!r.units[returning].cargo;i++) step(r)
  const worker=r.units[returning]
  expect(worker.cargo).toBe(1)
  step(r,[command(r.tick+1,base,[worker.id])])
  expect(worker.goal.to).toBe(base)
  for(let i=0;i<30&&worker.cargo;i++) step(r)
  expect(worker.cargo).toBe(0)
  expect(r.stock).toBeGreaterThan(0)
})

test('the same escort wins both runs, raids punish neglect and resolved states freeze',()=>{
  const a=run('individual',demo),b=run('flow',demo)
  for(const s of [a,b]) {
    expect(s.result).toBe('Convoy secured')
    expect(s.stock).toBe(quota)
    expect(s.units.length).toBeGreaterThan(11)
    expect(s.group.arrival).toBeGreaterThan(0)
    const final=structuredClone(s)
    step(s,demo)
    expect(s).toEqual(final)
  }
  expect(b.stats.searches).toBeLessThan(a.stats.searches)
  expect(b.stats.blocked).toBeLessThan(a.stats.blocked)
  expect(run('flow').result).toBe('Convoy lost')
  expect(run('individual').result).toBe('Convoy lost')
  expect(run('individual',[],false).result).toBe('Time expired')
})

test('a friendly replan cannot reveal hidden walkers through distance arrows',()=>{
  const withRaiders=run('flow',demo,true,1),alone=run('flow',demo,false,1)
  for(const s of [withRaiders,alone]) {
    s.units[0].wait=2
    step(s)
  }
  expect(withRaiders.units.filter(u=>u.enemy).every(u=>!visible(withRaiders,u))).toBe(true)
  expect(withRaiders.group.goal.dist).toEqual(alone.group.goal.dist)
})

test('fog distinguishes memory and current vision, and raiders investigate the last contact',()=>{
  const s=create()
  const enemy=s.units[7]
  expect(visible(s,enemy)).toBe(false)
  expect(visible(s,enemy,false)).toBe(true)
  step(s)
  expect(enemy.lastSeen).toBe(null)
  enemy.at=cell(10,7)
  step(s)
  expect(visible(s,enemy)).toBe(true)
  expect(enemy.lastSeen).toBe(s.units[3].at)
  const last=enemy.lastSeen
  enemy.at=cell(17,7)
  step(s)
  expect(enemy.goal.to).toBe(last)
  expect(visible(s,enemy)).toBe(false)
  const advanced=run('flow',demo,true,30)
  expect(advanced.seen.size).toBeGreaterThan(advanced.visible.size)
  expect(advanced.units.filter(u=>u.enemy&&!u.hp).every(u=>!visible(advanced,u,false))).toBe(true)
  expect(advanced.units.filter(u=>u.enemy).some(u=>!u.hp)).toBe(true)
})

test('order logs validate targets, friendly IDs, timeline and bounds before replay',()=>{
  const valid={format,raids:true,orders:demo}
  expect(parse(JSON.stringify(valid))).toEqual(valid)
  for(const wrong of [null,{}, {...valid,raids:1},{...valid,format:'other'},{...valid,orders:Array(513).fill(demo[0])},
    ...[[command(2,base),command(1,base)], [command(0,base)], [command(limit+1,base)],
      [command(2,cell(2,4))],[command(1,-1)],[command(2,base,[])],[command(1,base,[0,0])],
      [command(1,ore[0],[7])],[command(1,ore[0],[1.1])],[{...demo[0],extra:'x'}]].map(orders=>({...valid,orders}))])
    expect(()=>parse(JSON.stringify(wrong))).toThrow()
  expect(()=>parse(JSON.stringify(valid)+' '.repeat(65536))).toThrow()
})

test('replay after JSON and different render cadences preserves movement, occupancy and counters',()=>{
  const orders=Array.from({length:28},(_,i)=>command(1+8*i,tiles[(17*i+10)%tiles.length],
    i%3===0?[0,1,2,3,4]:[i%5]))
  const loaded=parse(JSON.stringify({format,raids:false,orders})).orders
  for(const mode of modes) {
    const s=create(mode,false),clock=new FixedClock({step:1/hz})
    const again=create(mode,false)
    for(let t=1;t<=250;t++) {
      step(s,orders.filter(o=>o.tick===t))
      for(const dt of [.04,.08,.13]) clock.advance(dt,()=>step(again,loaded.filter(o=>o.tick===t)))
      expect(s.tick).toBe(t)
      expect(s.stats).toEqual(again.stats)
      expect(s.units.map(u=>u.at)).toEqual(again.units.map(u=>u.at))
      const alive=s.units.filter(u=>u.hp)
      expect(new Set(alive.map(u=>u.at)).size).toBe(alive.length)
      for(const u of alive) if(u.prev!==u.at) {
        expect(edges[u.prev]).toContain(u.at)
        expect(alive.some(v=>v.prev===u.at&&v.at===u.prev)).toBe(false)
      }
    }
    expect(again).toEqual(s)
  }
})
