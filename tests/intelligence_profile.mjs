// Supply an absolute path to an archive of the merged baseline.
import * as planner from '../sdk/v1/ai.mjs'
import * as field from '../src/field.mjs'
import * as base from '../src/base-sim.mjs'
import * as tactical from '../src/tactical.mjs'
import * as ai from '../src/tactical-ai.mjs'

const previous=name=>import(process.argv[2]+'/src/'+name+'.mjs')
const old=await previous('field'),economy=await previous('base-sim')
const combat=await previous('tactical'),policy=await previous('tactical-ai')
let checks=0
function same(a,b,label) {
  if(!Bun.deepEquals(a,b,true)) throw Error(label+' at '+checks)
  checks++
}
for(const mode of ['flow','individual']) for(const raids of [true,false])
  for(const commands of [[],field.demo]) {
    const a=old.create(mode,raids),b=field.create(mode,raids)
    while(!a.result) {
      const orders=a.tick?[]:commands
      old.step(a,orders)
      field.step(b,orders)
      same(a,b,mode)
    }
  }
for(const enemy of base.doctrines) {
  const a=economy.create(enemy),b=base.create(enemy)
  a.auto=b.auto=true
  while(!a.result) {
    economy.step(a)
    base.step(b)
    same(a,b,enemy)
  }
}
for(const board of tactical.arenas.keys()) for(const first of ai.doctrines)
  for(const second of ai.doctrines) {
    const a=combat.create(board),b=tactical.create(board)
    while(!a.result) {
      const doctrine=a.side?second:first
      const original=policy.decide(a,doctrine),next=ai.decide(b,doctrine)
      same(original,next,doctrine)
      combat.act(a,original)
      tactical.act(b,next)
      same(a,b,doctrine)
    }
  }
console.log(checks,'baseline comparisons')
function time(name,run) {
  for(let i=0;i<10;i++) run()
  const samples=Array.from({length:100},()=>{
    const start=performance.now()
    run()
    return performance.now()-start
  }).sort((a,b)=>a-b)
  console.log(name,...[49,94,99].map(i=>samples[i].toFixed(3)))
}
for(const mode of ['flow','individual']) {
  for(const [lab,shape] of [[old],[field],[field,'line'],[field,'wedge']]) {
    const orders=shape?[{...field.demo[0],shape}]:field.demo
    time(mode+' '+(shape??(lab===old?'baseline':'rally')),()=>{
      const s=lab.create(mode)
      lab.step(s,orders)
      while(!s.result) lab.step(s)
    })
  }
}
const s=base.create(),t=tactical.create()
time('three forecasts',()=>['Manual',...base.doctrines].map(p=>base.forecast(s,p)))
time('opening advice',()=>ai.recommendations(t))
const originalBoard=combat.create()
time('baseline advice',()=>policy.recommendations(originalBoard))
time('squad planner',()=>planner.plan(t))
const scouts=field.create()
field.step(scouts,[{...field.demo[0],shape:'line'}])
const starts=scouts.group.ids.map(id=>scouts.units[id].at)
time('cooperative routes',()=>planner.convoy(field.edges,starts,scouts.group.targets))
