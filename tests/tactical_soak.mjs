// Seeded board positions exercise both doctrines with different firing
// lanes. Only the harness places units. All actions go through act().
import {create,arenas,act,spec,rounds,goal,zone} from '../src/tactical.mjs'
import {decide,doctrines} from '../src/tactical-ai.mjs'

let seed=2011
const roll=n=>Math.floor((seed=(Math.imul(1664525,seed)+1013904223)>>>0)*n/4294967296)
const totals={matches:0,orders:0,overwatch:0,cover:0,elimination:0,uplink:0,limit:0}
for(let match=0;match<1000;match++) {
  const s=create(match%2)
  const doctrine=[doctrines[(match>>1)%2],doctrines[(match>>2)%2]]
  const {edges}=arenas[s.board]
  const pool=edges.flatMap((a,i)=>a.length&&!zone.includes(i)?[i]:[])
  for(const u of s.units) u.at=pool.splice(roll(pool.length),1)[0]
  let commands=0
  function check(ok,msg) {
    if(!ok) throw Error('Match '+match+' order '+commands+' failed '+msg)
  }
  while(!s.result) {
    check(++commands<=rounds*2*7,'turn bound')
    const a=decide(s,doctrine[s.side])
    const error=act(s,a,e=>{
      if(e.reaction) totals.overwatch++
      if(e.cover>=0) totals.cover++
      const occupied=new Set()
      for(const u of s.units) {
        check(u.hp>=0&&u.hp<=spec(u).hp&&u.ap>=0&&u.ap<=2,'unit limits')
        if(!u.hp) continue
        check(!occupied.has(u.at)&&edges[u.at].length,'occupancy')
        check(!u.watch||!u.ap&&!u.fired,'watch commitment')
        occupied.add(u.at)
      }
    })
    check(!error,error)
  }
  if(Math.max(...s.score)>=goal) totals.uplink++
  else if([0,1].some(side=>!s.units.some(u=>u.hp&&u.side===side))) totals.elimination++
  else {check(s.round===rounds,'premature finish');totals.limit++}
  totals.orders+=commands
  totals.matches++
}
console.log(totals)
