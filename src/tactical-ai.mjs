import {field} from './field-paths.mjs'
import {arenas,zone,paths,living,canFire,watchers,reactions,sight,spec,distance2} from './tactical.mjs'

export const doctrines=['Vanguard','Warden']
const distance=arenas.map(a=>field(a.edges,zone,new Set(),{searches:0,visited:0}))

// Evaluate a firing position from either side. Prioritise removing a weapon,
// then interrupting control of the uplink or finishing a wounded opponent.
function target(board,shooter,enemies) {
  let value=0,to
  for(const e of enemies) {
    const {damage}=sight(board,shooter,e.at)
    if(!damage) continue
    const score=damage*5+22+(e.hp<=damage?50:0)+(zone.includes(e.at)?8:0)-e.hp
    if(score>value) {to=e.at;value=score}
  }
  return {value,to}
}

export function decide(s,doctrine='Vanguard') {
  if(s.result) return null
  const enemies=living(s,1-s.side),armed=watchers(s,s.side)
  const defend=doctrine==='Warden'
  let best=0,choice={kind:'end'}
  function consider(score,kind,id,to) {
    if(score>best) {best=score;choice={kind,id,to}}
  }
  for(const u of living(s,s.side)) {
    if(!u.ap) continue
    const shoot=canFire(u),id=u.id
    const current=target(s.board,u,enemies)
    if(shoot) {
      const guard=u.ap===1&&!current.value&&distance[s.board][u.at]<=2
      consider(guard?(defend?40:15):defend?12:5,'watch',id)
      if(current.value) consider(current.value,'fire',id,current.to)
    }
    function position(i) {
      let exposure=0
      for(const e of enemies) exposure+=sight(s.board,e,i).damage
      const approach=distance[s.board][i]
      const control=zone.includes(i)?(defend?17:30):0
      const near=Math.min(...enemies.map(e=>distance2(i,e.at)))
      return control-approach*(defend?4:7)-exposure*(defend?2:1)-near*.04
    }
    const here=position(u.at)
    for(const [to,route] of paths(s,u)) {
      const hits=reactions(s.board,armed,route,u.hp)
      const risk=hits.reduce((n,h)=>n+h.hit.damage,0)
      if(risk>=u.hp) continue
      const fire=shoot&&u.ap>1?target(s.board,{...u,at:to},enemies).value:0
      const bonus=fire?fire-4:0
      const gain=position(to)-here-risk*(defend?9:5)+bonus-route.length*.2
      // Avoid spending both points running back and forth for the same shot.
      if(!shoot&&gain<2) continue
      consider(gain,'move',id,to)
    }
  }
  return choice
}
