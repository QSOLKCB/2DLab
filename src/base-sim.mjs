import {buildings,units,tech,catalog,type,isBuilding,at,near,range,hz,limit,
  seams,homes,cell,col,row,mirror,army,friendly,balance,network,locationError,producer,reason} from './base-rules.mjs'
import {route,formation} from './field-paths.mjs'

export const doctrines=['Industry','Rush']
export const startingOre=260
const team=()=>({ore:startingOre,mined:0,spent:0,refund:0,tech:[],sorties:0,built:0,trained:0})

function note(s,side,text) {
  s.news.unshift({tick:s.tick,side,text})
  if(s.news.length>24) s.news.pop()
}
function add(s,side,kind,i,left=0) {
  const e={id:s.next++,side,kind,at:i,prev:i,hp:catalog[kind].hp,left,online:!left,
    queue:[],cargo:0,work:0,cool:0,move:0,facing:side?270:90,order:null}
  if(kind==='miner') e.mine=seams[side]
  s.entities.push(e)
  return e
}
export function create(enemy='Industry') {
  if(!doctrines.includes(enemy)) throw Error('Unknown enemy doctrine.')
  const s={tick:0,next:0,teams:[team(),team()],entities:[],enemy,auto:false,
    result:'',news:[],shots:[],blasts:[],stats:{searches:0,visited:0}}
  for(const side of [0,1]) {
    const pos=(x,y)=>side?mirror(cell(x,y)):cell(x,y)
    add(s,side,'hq',homes[side])
    add(s,side,'miner',pos(3,5))
    add(s,side,'miner',pos(4,4))
    add(s,side,'scout',pos(5,6))
    balance(s,side)
  }
  network(s)
  return s
}

// AI and player use this same transaction. Failure returns a reason and
// never charges ore or leaves a half-placed building.
export function buy(s,side,kind,i) {
  const error=reason(s,side,kind)
  if(error) return error
  const d=catalog[kind],left=d.time*hz
  if(buildings[kind]) {
    const problem=locationError(s,side,i)
    if(problem) return problem
    add(s,side,kind,i,left)
    network(s)
  } else producer(s,side,kind).queue.push({kind,left})
  const t=s.teams[side]
  t.ore-=d.cost
  t.spent+=d.cost
  balance(s,side)
  return ''
}

export function cancel(s,side,id,slot) {
  const e=s.entities.find(v=>v.id===id&&v.side===side&&isBuilding(v))
  if(!e||s.result) return 'Select your own building.'
  let refund
  if(slot!==undefined) {
    if(!Number.isInteger(slot)||!e.queue[slot]) return 'No such job.'
    const [job]=e.queue.splice(slot,1)
    refund=catalog[job.kind].cost
  } else {
    if(e.kind==='hq') return 'Keep your headquarters.'
    if(e.queue.length) return 'Clear this queue first.'
    refund=e.left?type(e).cost:Math.floor(type(e).cost/2)
    s.entities.splice(s.entities.indexOf(e),1)
    network(s)
  }
  s.teams[side].ore+=refund
  s.teams[side].refund+=refund
  balance(s,side)
  note(s,side,'Recovered '+refund+' ore')
  return ''
}

export function order(s,side,ids,to) {
  if(s.result||!Number.isInteger(to)) return 'Invalid destination.'
  const group=friendly(s,side).filter(u=>ids.includes(u.id)&&!isBuilding(u))
  const deposit=seams.includes(to),target=at(s,to)
  if(!group.length) return 'Select units first.'
  if(!deposit&&!target&&!s.edges[to]?.length) return 'Choose an open tile.'
  const force=group.filter(u=>u.kind!=='miner')
  if(!force.length&&!deposit) return 'Send harvesters to gold crystals.'
  if(deposit) for(const u of group) if(u.kind==='miner') {
    u.mine=to
    u.work=0
  }
  if(force.length) {
    const open=s.edges[to].length?to:near(to).find(i=>s.edges[i].length)
    const goals=formation(s.edges,open,force.length)
    for(const u of force) u.order={goals,to,attack:target?.side===1-side,enemy:target?.side===1-side?target.id:null}
  }
  return ''
}

function production(s) {
  for(const e of s.entities) {
    if(e.left) {
      e.left--
      if(!e.left) {
        s.teams[e.side].built++
        note(s,e.side,type(e).name+' built')
        balance(s,e.side)
      }
      continue
    }
    const job=e.queue[0]
    if(!job||!e.online) continue
    const t=s.teams[e.side],kind=job.kind
    const fast=e.kind==='factory'&&t.tech.includes('assembly')
    job.left=Math.max(0,job.left-(fast?2:1))
    if(job.left) continue
    if(tech[kind]) {
      t.tech.push(kind)
      note(s,e.side,tech[kind].name+' researched')
    } else {
      const exit=near(e.at).find(i=>s.edges[i]?.length&&!at(s,i))
      if(exit===undefined) continue
      add(s,e.side,kind,exit)
      t.trained++
      note(s,e.side,units[kind].name+' deployed')
    }
    e.queue.shift()
    balance(s,e.side)
  }
}

function face(a,b) {
  return Math.atan2(col(b)-col(a),row(b)-row(a))*180/Math.PI
}
function fight(s) {
  const hits=new Map()
  s.shots=[]
  for(const a of s.entities) {
    const d=type(a)
    if(!d.damage||!a.online) continue
    let victim=null,best=Infinity
    for(const b of s.entities) {
      if(b.side===a.side) continue
      const r=range(a.at,b.at)
      if(r>d.range**2) continue
      const score=b.id===a.order?.enemy?-1:r+(type(b).damage?0:40)
      if(score<best) {victim=b;best=score}
    }
    a.firing=!!victim
    if(a.cool) a.cool--
    if(!victim) continue
    a.facing=face(a.at,victim.at)
    if(a.cool) continue
    a.cool=hz
    const bonus=!isBuilding(a)&&s.teams[a.side].tech.includes('optics')?1:0
    hits.set(victim,(hits.get(victim)||0)+d.damage+bonus)
    s.shots.push({from:a.at,to:victim.at,side:a.side})
  }
  let rebuild=false
  for(const [victim,damage] of hits) {
    victim.hp-=damage
    if(victim.hp>0) continue
    if(isBuilding(victim)) rebuild=true
    note(s,victim.side,type(victim).name+' lost')
    s.blasts.push({at:victim.at,tick:s.tick})
  }
  if(s.entities.some(e=>e.hp<=0)) {
    s.entities=s.entities.filter(e=>e.hp>0)
    for(const side of [0,1]) balance(s,side)
  }
  if(rebuild) {
    network(s)
    const bases=s.entities.filter(e=>e.kind==='hq')
    if(bases.length<2) s.result=!bases.length?'Mutual destruction':bases[0].side?'Base lost':'Victory'
  }
}

function haul(s,u) {
  const t=s.teams[u.side]
  if(!u.cargo) {
    if(range(u.at,u.mine)>1) return new Set(near(u.mine))
    u.facing=face(u.at,u.mine)
    if(++u.work===3*hz) {
      u.cargo=t.tech.includes('drills')?26:18
      u.work=0
    }
    return
  }
  const depots=friendly(s,u.side).filter(e=>e.online&&(e.kind==='refinery'||e.kind==='hq'))
  const dock=depots.find(e=>range(e.at,u.at)===1)
  if(!dock) return new Set(depots.flatMap(e=>near(e.at)))
  const load=u.cargo+(dock.kind==='refinery'?8:0)
  t.ore+=load
  t.mined+=load
  u.delivery={tick:s.tick,at:u.at,load}
  u.cargo=0
}

function move(s) {
  const occupied=new Set(s.entities.map(u=>u.at))
  for(const u of s.entities) {
    if(isBuilding(u)) continue
    if(u.move) u.move--
    if(!u.move) u.prev=u.at
    if(u.move||u.firing&&(!u.order||u.order.attack)) continue
    let goals
    if(u.kind==='miner') goals=haul(s,u)
    else if(u.order) {
      const enemy=s.entities.find(e=>e.id===u.order.enemy)
      goals=enemy?new Set(near(enemy.at)):u.order.goals
      if(goals.has(u.at)) {u.order=null;continue}
    }
    if(!goals) continue
    occupied.delete(u.at)
    const [to]=route(s.edges,u.at,goals,occupied,s.stats)
    if(to!==undefined) {
      u.facing=face(u.at,to)
      u.at=to
      u.move=type(u).pace
    }
    occupied.add(u.at)
  }
}

export function step(s) {
  if(s.result) return
  s.tick++
  s.blasts=s.blasts.filter(b=>s.tick-b.tick<3)
  if(s.tick%hz===1) {
    if(s.auto) decide(s,0,s.ally??(s.enemy==='Rush'?'Industry':'Rush'))
    decide(s,1,s.enemy)
  }
  production(s)
  fight(s)
  if(s.result) return
  move(s)
  if(s.tick===limit) s.result='Ceasefire'
}

// Each commander selects affordable projects, then pays and waits through
// the normal construction and production queues. No scripted unit spawns.
const sites={
  plant:[2,8],refinery:[5,4],factory:[5,8],lab:[2,4],relay:[7,5],turret:[7,7]
}
function place(s,side,kind) {
  if(reason(s,side,kind)) return false
  const anchor=cell(...sites[kind]),preferred=side?mirror(anchor):anchor
  const ranked=s.edges.flatMap((v,i)=>v.length?[i]:[])
    .sort((i,j)=>range(i,preferred)-range(j,preferred))
  return ranked.some(i=>!buy(s,side,kind,i))
}
function decide(s,side,doctrine) {
  const own=friendly(s,side),t=s.teams[side],rush=doctrine==='Rush'
  const has=kind=>own.some(e=>e.kind===kind)
  const pending=kind=>own.some(e=>e.queue.some(j=>j.kind===kind))
  const count=kind=>own.filter(e=>e.kind===kind).length
  const force=army(s,side)
  const threat=army(s,1-side).find(e=>range(e.at,homes[side])<=25)
  // A lost scout can leave four defenders on the factory exits while
  // Industry waits for a fifth. Send the available wave to clear the doors.
  const stalled=own.some(e=>e.kind==='factory'&&e.online&&e.queue[0]?.left===0)
  if(threat) order(s,side,force.map(e=>e.id),threat.at)
  else if(stalled||force.length>=(rush?4:5)||t.sorties&&force.length>=3) {
    const idle=force.filter(e=>!e.order)
    if(idle.length) {
      order(s,side,force.map(e=>e.id),homes[1-side])
      t.sorties++
    }
  }
  if(count('miner')<2&&!pending('miner')) {
    if(t.used>=t.cap) place(s,side,t.load>=t.power?'plant':'relay')
    else buy(s,side,'miner')
    return
  }
  if(!has('factory')) {place(s,side,'factory');return}
  if(!has('plant')||t.load>t.power) {
    if(!own.some(e=>e.kind==='plant'&&e.left)) place(s,side,'plant')
    return
  }
  if(!rush&&!has('refinery')) {place(s,side,'refinery');return}
  if(readyForUnit(own)&&(force.length<(rush?4:2)||threat)) {
    if(t.used>=t.cap) place(s,side,'relay')
    else buy(s,side,'scout')
    return
  }
  if(!has('relay')) {place(s,side,'relay');return}
  if(!has('lab')) {place(s,side,'lab');return}
  if(!has('turret')) {place(s,side,'turret');return}
  if(!has('refinery')) {place(s,side,'refinery');return}
  if(!t.tech.includes('optics')&&!pending('optics')) {buy(s,side,'optics');return}
  if(!rush&&!t.tech.includes('drills')&&!pending('drills')) {buy(s,side,'drills');return}
  if(!t.tech.includes('siege')&&!pending('siege')&&t.tech.includes('optics')) {
    buy(s,side,'siege')
    return
  }
  if(!readyForUnit(own)) return
  const kind=t.tech.includes('siege')&&force.length%3===2?'walker':rush?'scout':'tank'
  if(t.used+units[kind].space>t.cap) {
    if(t.load>=t.power) place(s,side,'plant')
    else if(t.cap<24) place(s,side,'relay')
  } else buy(s,side,kind)
}
function readyForUnit(own) {
  return own.some(e=>e.kind==='factory'&&e.online&&!e.queue.length)
}

// Branch from the exact live queues, movement cooldowns and ore balances.
// No new player inputs in the manual branch. Enemy decisions continue in all.
export function forecast(state,policy,seconds=30) {
  if(!['Manual',...doctrines].includes(policy)||!Number.isInteger(seconds)||seconds<1||seconds>60)
    throw new RangeError('Expected a commander and 1–60 seconds.')
  const s=structuredClone(state),t=s.teams[0],initial=state.teams[0]
  s.auto=policy!=='Manual'
  s.ally=policy
  const end=Math.min(limit,s.tick+seconds*hz)
  let first=null
  while(!s.result&&s.tick<end) {
    step(s)
    if(!first&&t.spent>initial.spent) first={tick:s.tick,cost:t.spent-initial.spent}
  }
  const health=side=>friendly(s,side).find(e=>e.kind==='hq')?.hp??0
  return {policy,first,tick:s.tick,result:s.result,ore:t.ore,mined:t.mined-initial.mined,
    spent:t.spent-initial.spent,used:t.used,cap:t.cap,load:t.load,power:t.power,
    army:army(s,0).length,home:health(0),enemy:health(1)}
}
