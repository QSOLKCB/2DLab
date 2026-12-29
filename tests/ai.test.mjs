import {test,expect} from 'bun:test'
import {ai} from '../sdk/v1/index.mjs'
import {act,create,copy} from '../src/tactical.mjs'
import {decide} from '../src/tactical-ai.mjs'
import * as field from '../src/field.mjs'

function random(seed) {
  return n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>8)%n
}
function check(edges,starts,goals,paths) {
  for(let t=0;t<paths[0].length;t++) {
    const cells=paths.map(p=>p[t])
    if(new Set(cells).size!==paths.length) throw Error('collision')
    for(const [i,p] of paths.entries()) {
      if(p[0]!==starts[i]||p.at(-1)!==goals[i]) throw Error('endpoint')
      if(!t||p[t-1]===p[t]) continue
      if(!edges[p[t-1]].includes(p[t])) throw Error('illegal step')
      if(paths.some(q=>q[t]===p[t-1]&&q[t-1]===p[t])) throw Error('swap')
    }
  }
}

// Exhaustive joint states for two scouts, independent of priority planning.
function reachable(edges,start,end,limit) {
  const seen=new Set([start.join()])
  let queue=[start]
  for(let t=0;t<=limit;t++) {
    const next=[]
    for(const [a,b] of queue) {
      if(a===end[0]&&b===end[1]) return true
      for(const x of [a,...edges[a]]) for(const y of [b,...edges[b]]) {
        const key=[x,y].join()
        if(x===y||x===b&&y===a||seen.has(key)) continue
        seen.add(key)
        next.push([x,y])
      }
    }
    queue=next
  }
  return false
}
test('1,000 directed graphs against exhaustive joint search',()=>{
  const rnd=random(15)
  let found=0,missed=0
  for(let i=0;i<1000;i++) {
    const n=3+rnd(6),cells=Array.from({length:n},(_,i)=>i)
    const edges=cells.map(a=>cells.filter(b=>a!==b&&rnd(3)===0))
    const pair=()=>{const a=rnd(n);return [a,(a+1+rnd(n-1))%n]}
    const start=pair(),end=pair(),limit=rnd(9)
    const plan=ai.convoy(edges,start,end,limit)
    const feasible=reachable(edges,start,end,limit)
    if(!plan) {if(feasible) missed++;continue}
    found++
    expect(feasible).toBe(true)
    expect(plan.duration).toBeLessThanOrEqual(limit)
    expect(ai.convoy(edges,start,end,limit)).toEqual(plan)
    check(edges,start,end,plan.paths)
  }
  console.log({found,missed})
  expect(missed).toBe(0)
  expect(found).toBe(426)
  const junction=[[3,5],[5],[0,4],[0,5],[],[0,1,3]]
  const pair=ai.convoy(junction,[1,0],[5,1],8)
  expect(pair.first).toBeNull()
  check(junction,[1,0],[5,1],pair.paths)
})
test('blocked swaps, held goals, waits, invalid inputs and faulty schedules',()=>{
  const graph=[[1],[0,2],[1]]
  expect(ai.convoy(graph,[0,2],[2,0],8)).toBeNull()
  expect(ai.convoy(graph,[0],[0],0).duration).toBe(0)
  for(const t of [-1,97,.5,NaN]) expect(()=>ai.convoy(graph,[0],[1],t)).toThrow()
  expect(()=>ai.convoy(graph,[0,0],[1,2])).toThrow()
  expect(()=>check(graph,[0,1],[1,0],[[0,1],[1,0]])).toThrow('swap')
  expect(()=>check(graph,[0,2],[2,0],[[0,1,2],[2,1,0]])).toThrow('collision')
  const wait=ai.convoy([[2],[2],[3,4],[],[]],[0,1],[3,4],3)
  expect(wait.paths[1]).toEqual([1,1,2,4])
  expect(wait.conflicts).toBe(1)
  const s=field.create()
  field.step(s,[{...field.demo[0],shape:'line'}])
  const {ids,targets}=s.group,starts=ids.map(i=>s.units[i].at)
  const plan=ai.convoy(field.edges,starts,targets)
  expect([plan.duration,plan.conflicts]).toEqual([14,9])
  check(field.edges,starts,targets,plan.paths)
})
test('behaviour short circuits, retracts failed sequences and validates skipped nodes',()=>{
  const fallback={action:'hold'}
  const tree={selector:[{sequence:[{action:'rush'},{test:'clear'}]},fallback]}
  expect(ai.behaviour(tree,{clear:false})).toEqual({ok:true,trace:[{test:'clear',pass:false}],actions:['hold']})
  expect(ai.behaviour(tree,{clear:true}).actions).toEqual(['rush'])
  const cycle={sequence:[]}
  cycle.sequence.push(cycle)
  for(const bad of [cycle,{test:'missing'},null,{sequence:[]},{selector:[fallback,{action:1}]}])
    expect(()=>ai.behaviour(bad,{})).toThrow()
})
test('1,000 tactical positions preserve inputs and resolve forecasts under live rules',()=>{
  const rnd=random(151)
  let s=create(),lines=0
  const intents=new Set()
  for(let i=0;i<1000;i++) {
    if(s.result) s=create(rnd(2))
    const enemy=rnd(2)?'Warden':'Vanguard',before=copy(s)
    const plan=ai.plan(s,enemy)
    expect(s).toEqual(before)
    if(!plan) {act(s,{kind:'end'});continue}
    intents.add(plan.intent)
    if(i%50===0) expect(ai.plan(s,enemy)).toEqual(plan)
    let best=Infinity
    for(const line of plan.lines) {
      const trial=copy(s)
      for(const a of line.orders) if(act(trial,a)) throw Error('illegal forecast')
      if(!trial.result) act(trial,{kind:'end'})
      const reply=trial.result?null:decide(trial,enemy)
      expect(reply).toEqual(line.reply)
      if(reply) expect(act(trial,reply)).toBe('')
      expect(trial.result).toBe(line.result)
      expect(line.score).toBeLessThanOrEqual(best)
      best=line.score
      lines++
    }
    act(s,plan.lines[rnd(plan.lines.length)].orders[0])
  }
  expect(intents.size).toBe(3)
  console.log({lines})
  expect(()=>ai.after(create(),{kind:'move',id:4,to:3})).toThrow()
  expect(()=>ai.plan(create(),'unknown')).toThrow()
},30000)

test('tactical rules can load before the SDK in a fresh process',()=>{
  const src=new URL('../src/tactical.mjs',import.meta.url).href
  const proc=Bun.spawnSync([process.execPath,'-e',"import {create} from '"+src+"';create()"])
  expect(proc.exitCode).toBe(0)
})
