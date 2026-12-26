import {terrain} from '../sdk/v1/index.mjs'
import {graph} from './field-paths.mjs'

export const hz=4,limit=300*hz,w=21,h=13
export const cell=(x,y)=>y*w+x
export const col=i=>i%w,row=i=>Math.floor(i/w)
export const mirror=i=>cell(w-1-col(i),row(i))
export const range=(i,j)=>(col(i)-col(j))**2+(row(i)-row(j))**2
export const near=i=>[i-w,i+1,i+w,i-1]
export const homes=[cell(3,6),cell(17,6)]
export const seams=[cell(5,3),cell(15,3),cell(7,10),cell(13,10)]
export const map=terrain.validate({
  format:'qsol.2dlab.terrain.v1',name:'Frostline',marks:[[3,6,'S'],[17,6,'E']],
  rows:[
    '#####################',
    '###...**#####**...###',
    '##......HH#HH......##',
    '#......::===::......#',
    '#.......H###H.......#',
    '#.......HH#HH.......#',
    '#:::::::::=:::::::::#',
    '#.......HH#HH.......#',
    '#.......H###H.......#',
    '#......::===::......#',
    '##.......*#*.......##',
    '###..**.#####.**..###',
    '#####################'
  ]
})

export const buildings={
  hq:{name:'Headquarters',hp:200,grid:4,cap:8,reach:4.6,damage:3,range:3.5},
  plant:{name:'Reactor',cost:60,time:4,hp:60,grid:8,info:'Adds 8 power. Protect it to keep production running.'},
  factory:{name:'Factory',cost:100,time:6,hp:95,draw:3,info:'Trains combat units. Build more for parallel queues.'},
  refinery:{name:'Refinery',cost:80,time:5,hp:75,draw:2,info:'Ore drop point. Each delivery here earns 8 extra ore.'},
  relay:{name:'Relay',cost:55,time:4,hp:55,draw:1,cap:6,reach:3.6,info:'Adds 6 supply and extends construction range.'},
  lab:{name:'Tech lab',cost:100,time:6,hp:70,draw:2,needs:'factory',info:'Unlocks two research branches. Requires a factory.'},
  turret:{name:'Turret',cost:85,time:5,hp:80,draw:2,needs:'factory',damage:5,range:4.5,
    info:'Fires at nearby enemies. Requires a factory.'}
}
export const units={
  miner:{name:'Harvester',cost:45,time:5,hp:23,space:1,pace:2,source:'hq',info:'Mines automatically. Select and tap a seam to retask.'},
  scout:{name:'Scout',cost:40,time:4,hp:18,space:1,pace:2,source:'factory',damage:3,range:3,
    info:'Fast and cheap. Best for early attacks.'},
  tank:{name:'Breaker',cost:80,time:6,hp:40,space:2,pace:3,source:'factory',damage:6,range:3.5,
    info:'Armoured tank. Draws fire for lighter units.'},
  walker:{name:'Mantis',cost:130,time:9,hp:55,space:3,pace:4,source:'factory',damage:9,range:5,needs:'siege',
    info:'Siege walker. Outranges a turret. Requires Siege rigs.'}
}
export const tech={
  drills:{name:'Deep drills',cost:75,time:7,needs:'refinery',info:'All loads yield 8 extra ore. Requires a refinery.'},
  optics:{name:'Targeting',cost:80,time:7,info:'All combat units deal 1 extra damage per volley.'},
  assembly:{name:'Assembly',cost:100,time:9,needs:'drills',info:'Doubles factory production speed. Requires Deep drills.'},
  siege:{name:'Siege rigs',cost:110,time:10,needs:'optics',info:'Unlocks the Mantis at every factory. Requires Targeting.'}
}
export const catalog={...buildings,...units,...tech}
export const type=e=>catalog[e.kind]
export const isBuilding=e=>Object.hasOwn(buildings,e.kind)
export const friendly=(s,side)=>s.entities.filter(e=>e.side===side&&e.hp>0)
export const ready=(s,side,kind)=>friendly(s,side).some(e=>e.kind===kind&&!e.left&&e.online)
export const at=(s,i)=>s.entities.find(e=>e.at===i&&e.hp>0)
export const army=(s,side)=>friendly(s,side).filter(e=>!isBuilding(e)&&type(e).damage)

// Both commanders pay for commitments immediately. Sites reserve power and
// queued units reserve supply. Existing, older consumers get priority on loss.
export function balance(s,side) {
  const team=s.teams[side],own=friendly(s,side)
  team.power=team.load=team.cap=team.used=0
  for(const e of own) {
    const d=type(e)
    if(!e.left) team.power+=d.grid||0
    team.load+=d.draw||0
    team.used+=d.space||0
    for(const job of e.queue) team.used+=units[job.kind]?.space||0
  }
  let available=team.power
  for(const e of own) {
    const d=type(e),draw=d.draw||0
    e.online=!e.left&&draw<=available
    if(e.online) {
      available-=draw
      team.cap+=d.cap||0
    }
  }
}

export function network(s) {
  const occupied=[...seams,...s.entities.filter(isBuilding).map(e=>e.at)]
  // The northern ford is always open. Foundations are restricted to snow.
  s.edges=graph(map,occupied,cell(10,3))
}

export function locationError(s,side,i) {
  if(!Number.isInteger(i)||i<0||i>=w*h||map.rows[row(i)][col(i)]!=='.'||seams.includes(i))
    return 'Build on clear snow away from roads and ore.'
  if(at(s,i)) return 'Tile occupied.'
  let covered=false
  for(const e of s.entities) {
    if(!isBuilding(e)) continue
    if(range(i,e.at)<=2) return 'Leave one tile between buildings.'
    if(e.side===side&&e.online&&type(e).reach&&range(i,e.at)<=type(e).reach**2) covered=true
  }
  if(!covered) return 'Outside HQ or relay range.'
  // Flood the candidate graph without the foundation. No worker, route or
  // drop point may be cut off by construction.
  const seen=new Set([cell(10,3)])
  for(const n of seen) for(const next of s.edges[n]) if(next!==i) seen.add(next)
  if(!s.edges[i].length||s.edges.some((adj,j)=>adj.length&&j!==i&&!seen.has(j)))
    return 'Keep a route open around the site.'
  return ''
}

export function producer(s,side,kind) {
  const source=units[kind]?.source||'lab'
  const list=friendly(s,side).filter(e=>e.kind===source&&e.online)
  return list.sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
}

export function reason(s,side,kind) {
  if(s.result) return 'Match over.'
  if(!Object.hasOwn(catalog,kind)||kind==='hq') return 'Unknown order.'
  const d=catalog[kind],team=s.teams[side]
  if(tech[kind]) {
    if(team.tech.includes(kind)) return 'Researched.'
    if(friendly(s,side).some(e=>e.queue.some(q=>q.kind===kind))) return 'Research queued.'
  }
  if(d.needs&&!(tech[d.needs]?team.tech.includes(d.needs):ready(s,side,d.needs)))
    return 'Requires '+catalog[d.needs].name+'.'
  if(!buildings[kind]) {
    const p=producer(s,side,kind)
    if(!p) return 'Needs a powered '+buildings[d.source||'lab'].name+'.'
    if(p.queue.length>=4) return 'Production queue full.'
  }
  if(d.draw&&team.load+d.draw>team.power) return 'Build a reactor for more power.'
  if(d.space&&team.used+d.space>team.cap) return 'Build a relay for more supply.'
  if(d.cost>team.ore) return 'Need '+(d.cost-team.ore)+' more ore.'
  return ''
}
