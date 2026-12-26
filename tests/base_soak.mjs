// Optional longer exercise. Mix legal and rejected openings before handing
// the existing base to the other doctrine. No browser or test runner needed.
import {create,buy,order,cancel,step,doctrines,startingOre} from '../src/base-sim.mjs'
import {army,friendly,limit,catalog,isBuilding,cell,homes,type,hz} from '../src/base-rules.mjs'

let seed=1776,ticks=0,attempts=0
const roll=n=>(seed=Math.imul(seed,1664525)+1013904223>>>0)%n
const pick=list=>list[roll(list.length)]
const kinds=Object.keys(catalog),outcomes={}

function opening(s) {
  for(let i=0;i<3;i++) {
    buy(s,0,pick(kinds),cell(1+roll(7),2+roll(9)))
    attempts++
  }
  if(!roll(4)) {
    const e=pick(friendly(s,0).filter(isBuilding))
    cancel(s,0,e.id,e.queue.length?0:undefined)
  }
  if(!roll(3)) order(s,0,army(s,0).map(e=>e.id),roll(2)?homes[1]:roll(s.edges.length))
}

function verify(s,match) {
  function check(ok,what) {
    if(!ok) throw Error('Match '+match+' tick '+s.tick+' failed '+what)
  }
  check(new Set(s.entities.map(e=>e.at)).size===s.entities.length,'occupancy')
  check(s.tick<limit||s.result,'time limit')
  for(const [side,t] of s.teams.entries()) {
    check(t.ore>=0&&t.ore===startingOre+t.mined-t.spent+t.refund,'ore')
    let used=0,power=0
    for(const e of friendly(s,side)) {
      check(!!s.edges[e.at].length===!isBuilding(e),'terrain')
      used+=type(e).space||0
      if(e.online) power+=type(e).draw||0
      for(const job of e.queue) used+=type(job).space||0
    }
    check(t.used===used,'supply')
    check(power<=t.power,'power')
  }
}

for(let match=0;match<1000;match++) {
  const s=create(doctrines[match%2])
  const handover=hz*(6+roll(23))
  while(!s.result) {
    if(s.tick<handover&&s.tick%hz===0) opening(s)
    if(s.tick===handover) s.auto=true
    step(s)
    ticks++
    verify(s,match)
  }
  if(s.result==='Ceasefire') console.log('Time limit reached in match',match)
  outcomes[s.result]=(outcomes[s.result]||0)+1
}
console.log({matches:1000,ticks,attempts,outcomes})
