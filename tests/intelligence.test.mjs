import {test,expect} from 'bun:test'
import {intelligence} from '../sdk/v1/index.mjs'
import * as field from '../src/field.mjs'
import * as base from '../src/base-sim.mjs'
import {cell} from '../src/base-rules.mjs'
import {create,copy,act,arenas} from '../src/tactical.mjs'
import {decide,recommendations,doctrines} from '../src/tactical-ai.mjs'

const {assignSlots}=intelligence

// Independent all-pairs distances and exhaustive permutations in slot order.
function oracle(edges,starts,goals) {
  const d=edges.map((row,i)=>edges.map((_,j)=>i===j?0:row.includes(j)?1:Infinity))
  for(const k of edges.keys()) for(const row of d) for(const j of edges.keys())
    row[j]=Math.min(row[j],row[k]+d[k][j])
  let best=null
  function search(slots,cost) {
    if(slots.length===starts.length) {
      if(cost<(best?.cost??Infinity)) best={slots,cost}
      return
    }
    for(const j of goals.keys()) if(!slots.includes(j))
      search([...slots,j],cost+d[starts[slots.length]][goals[j]])
  }
  search([],0)
  return best
}

test('1000 seeded directed graphs, including unreachable slots and ties',()=>{
  let seed=7007
  const roll=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*n/4294967296)
  for(let i=0;i<1000;i++) {
    const cells=Array.from({length:2+roll(7)},(_,i)=>i)
    const n=1+roll(Math.min(cells.length,5))
    const edges=cells.map(i=>cells.filter(j=>j!==i&&roll(3)===0))
    function sample(pool=[...cells]) {
      return Array.from({length:n},()=>pool.splice(roll(pool.length),1)[0])
    }
    const a=sample(),b=sample(),plan=assignSlots(edges,a,b)
    expect(plan&&{slots:plan.slots,cost:plan.cost}).toEqual(oracle(edges,a,b))
    if(plan) {
      expect(plan.stats.searches).toBe(n)
      for(const [j,dist] of plan.distances.entries()) for(const p of cells)
        expect(dist[p]).toBe(oracle(edges,[p],[b[j]])?.cost??-1)
    }
  }
})

test('bounds, invalid input and deliberately suboptimal greedy assignment',()=>{
  const edges=[[1],[0,2],[1,3],[2]]
  const plan=assignSlots(edges,[1,0],[0,3])
  expect(plan.cost).toBe(2)
  expect(oracle(edges,[1,0],[0,3])).not.toEqual({slots:[0,1],cost:4})
  const cells=Array.from({length:8},(_,i)=>i)
  expect(assignSlots(cells.map(()=>cells),cells,cells).cost).toBe(0)
  for(const args of [[[],[0],[0]],[[[1]],[0],[0]],[edges,[0,0],[0,1]],[edges,[1],[1,2]],
    [edges,[1],[1.5]],[edges,[],[]],[Array(1537).fill([]),[0],[0]]])
    expect(()=>assignSlots(...args)).toThrow(RangeError)
})

test('formation orders survive export, replay and reordering the selection',()=>{
  const command=field.demo[0]
  expect(field.logFor(true,field.demo).format).toBe(field.format)
  for(const shape of ['line','wedge']) {
    const log=field.logFor(true,[{...command,shape}])
    expect(log.format).toBe(field.formationFormat)
    for(const change of [{shape:'ring'},{ids:[0,5]}])
      expect(()=>field.parse(JSON.stringify({...log,orders:[{...log.orders[0],...change}]}))).toThrow()
    expect(()=>field.parse(JSON.stringify({...log,format:field.format}))).toThrow()
    const parsed=field.parse(JSON.stringify(log))
    for(const mode of ['flow','individual']) {
      const a=field.create(mode),b=field.create(mode)
      field.step(a,parsed.orders)
      field.step(b,[{...command,shape,ids:[...command.ids].reverse()}])
      expect(new Set(a.group.targets).size).toBe(5)
      expect(a.group.cost).toBe(shape==='line'?65:57)
      for(let i=1;i<=field.limit;i++) {
        const occupied=a.units.filter(u=>u.hp).map(u=>u.at)
        expect(new Set(occupied).size).toBe(occupied.length)
        field.step(a)
        field.step(b)
      }
      expect(a).toEqual(b)
      expect(a.stock).toBe(mode==='flow'?10:9)
      expect(a.tick).toBe(mode==='individual'?360:shape==='line'?251:339)
    }
  }
})

test('economic forecasts use live queues without mutating the match',()=>{
  for(const enemy of base.doctrines) for(const policy of ['Manual',...base.doctrines]) {
    const s=base.create(enemy)
    base.buy(s,0,'factory',cell(5,8))
    for(let i=0;i<9;i++) base.step(s)
    const before=structuredClone(s),p=base.forecast(s,policy)
    expect(s).toEqual(before)
    s.auto=policy!=='Manual'
    s.ally=policy
    for(let i=0;i<120;i++) base.step(s)
    const t=s.teams[0]
    expect(p.tick).toBe(s.tick)
    expect(p.ore).toBe(t.ore)
    expect(p.spent).toBe(t.spent-before.teams[0].spent)
    expect(p.ore).toBe(before.teams[0].ore+p.mined-p.spent)
    expect(p.first===null).toBe(policy==='Manual')
  }
  for(const n of [0,1.2,61]) expect(()=>base.forecast(base.create(),'Rush',n)).toThrow()
  expect(()=>base.forecast(base.create(),'Unknown')).toThrow()
})

test('every ranked action legal, top choice matches the live commander',()=>{
  for(const board of arenas.keys()) for(const policy of doctrines) {
    const s=create(board)
    while(!s.result) {
      const before=copy(s),list=recommendations(s,policy)
      expect(s).toEqual(before)
      const next=decide(s,policy)
      expect(list[0]?.action??{kind:'end'}).toEqual(next)
      for(const {action,score,factors:f} of list) {
        expect(act(copy(s),action)).toBe('')
        if(action.kind==='move')
          expect(score).toBeCloseTo(f.gainFromPosition+f.bonus-f.penalty-.2*f.steps)
      }
      expect(act(s,next)).toBe('')
    }
    expect(recommendations(s,policy)).toEqual([])
  }
})
