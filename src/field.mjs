import * as terrain from '../sdk/v1/terrain.mjs'
import {assignSlots} from './intelligence.mjs'
import {graph,formation,route,field,downhill} from './field-paths.mjs'

export const width=23,height=15,hz=4,limit=90*hz,quota=10
export const cell=(x,y)=>y*width+x
export const col=i=>i%width,row=i=>Math.floor(i/width)
export const base=cell(3,7),camp=cell(19,7),ore=[cell(6,3),cell(16,7)]
export const demo=[{tick:1,ids:[0,1,2,3,4],to:cell(17,7)}]
const distance=(a,b)=>(col(a)-col(b))**2+(row(a)-row(b))**2

function basin() {
  const rows=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>{
    if(!x||!y||x===22||y===14) return '#'
    const a=[0,4,2,2,1,1,1,1,1,1,1,2,2,4][y]
    if(x<a||x>22-a) return '#'
    const river=[0,2,1,1,1,2,1,1,1,2,1,1,1,2][y]
    if(Math.abs(x-11)<=river) return [3,7,8,11].includes(y)?'=':'#'
    if(y===7||y===8||y===3&&x>5&&x<17||y===11&&x>5&&x<17) return ':'
    if((x===2||x===3||x===8||x===9||x===13||x===14||x===19||x===20)&&[4,5,9,10].includes(y)) return 'H'
    if([1,13].includes(y)||[2,12].includes(y)&&x%4!==2||[1,21].includes(x)||x===16&&y===4||
      x===17&&y===10||x===5&&y===11) return '*'
    return '.'
  }).join(''))
  return terrain.validate({format:'qsol.2dlab.terrain.v1',name:'Copper Strait',rows,marks:[[3,7,'S'],[19,7,'E']]})
}
export const map=basin()
export const edges=graph(map,[base,camp,...ore],cell(3,6))
const neighbours=i=>[i-width,i+1,i+width,i-1].filter(j=>edges[j]?.length)
const jobs=()=>({searches:0,visited:0,blocked:0})
const empty=new Set()

function unit(id,role,x,y) {
  const hp=role==='hauler'?6:role==='scout'?13:7
  const at=cell(x,y)
  return {id,role,at,prev:at,hp,max:hp,enemy:role==='raider',facing:role==='raider'?270:90,
    wait:0,cool:0,cargo:0,mine:ore[0],work:0,goal:null,path:null,lastSeen:null}
}

export function create(mode='flow',raids=true) {
  const units=[unit(0,'scout',5,7),unit(1,'scout',6,6),unit(2,'scout',6,8),
    unit(3,'scout',7,7),unit(4,'scout',5,9),unit(5,'hauler',3,6),unit(6,'hauler',4,5)]
  if(raids) units.push(unit(7,'raider',18,5),unit(8,'raider',18,9),
    unit(9,'raider',19,6),unit(10,'raider',19,8))
  const s={mode,raids,units,tick:0,stock:0,remaining:4,result:'',shots:[],wrecks:[],
    stats:jobs(),enemyStats:jobs(),group:null,delivery:new Map(),seen:new Set(),visible:new Set()}
  visibility(s)
  return s
}

function visibility(s) {
  s.visible.clear()
  for(const u of s.units) if(u.hp&&!u.enemy) {
    const r=u.role==='scout'?5:3
    reveal(s,u.at,r)
  }
  reveal(s,base,4)
  for(const i of s.visible) s.seen.add(i)
}
function reveal(s,i,r) {
  for(let y=Math.max(0,row(i)-r);y<=Math.min(height-1,row(i)+r);y++)
    for(let x=Math.max(0,col(i)-r);x<=Math.min(width-1,col(i)+r);x++)
      if(distance(i,cell(x,y))<=r*r) s.visible.add(cell(x,y))
}

export function visible(s,u,fog=true) {
  return !!u.hp&&(!fog||!u.enemy||s.visible.has(u.at))
}
function target(to,goals) {
  return {to,goals,dist:null}
}
function assign(u,goal) {
  u.goal=goal
  u.path=null
  u.wait=0
}

// Keep the formation on connected ground. Prefer a free loading apron over
// the perfect silhouette. Occupants remain dynamic reservations, never inputs
// to slot selection (especially enemies outside sight).
const ground=edges.flatMap((adj,i)=>adj.length?[i]:[])
const bays=new Set([base,...ore].flatMap(neighbours))
function deploy(s,scouts,to,shape) {
  const group=scouts.slice().sort((a,b)=>a.id-b.id)
  const facing=group.reduce((sum,u)=>sum+col(u.at),0)<=col(to)*group.length?1:-1
  const slots=[]
  for(let i=0;i<group.length;i++) {
    const rank=Math.ceil(i/2)
    const x=col(to)-(shape==='wedge'?rank*facing:0)
    const y=row(to)+(i%2?-rank:rank)
    let best=Infinity,slot
    for(const p of ground) {
      if(slots.includes(p)) continue
      const score=(col(p)-x)**2+(row(p)-y)**2+(bays.has(p)?9:0)
      if(score<best) {best=score;slot=p}
    }
    slots.push(slot)
  }
  const plan=assignSlots(edges,group.map(u=>u.at),slots)
  s.stats.searches+=plan.stats.searches
  s.stats.visited+=plan.stats.visited
  const targets=plan.slots.map(j=>slots[j])
  s.group={goal:target(to,new Set(slots)),ids:group.map(u=>u.id),start:s.tick,arrival:null,
    shape,targets,cost:plan.cost}
  group.forEach((u,i)=>{
    const g=target(to,new Set([targets[i]]))
    if(s.mode==='flow') g.dist=plan.distances[plan.slots[i]]
    assign(u,g)
  })
}

// The log contains intent, never derived paths or hidden enemy positions.
// Clicking a mine sends workers there and escorts to its approaches.
function order(s,{ids,to,shape}) {
  const group=ids.map(i=>s.units[i]).filter(u=>u.hp)
  const scouts=group.filter(u=>u.role==='scout')
  const anchors=edges[to].length?[to]:neighbours(to)
  if(shape&&scouts.length>1) deploy(s,scouts,to,shape)
  else if(scouts.length) {
    const goal=target(to,formation(edges,anchors[0],scouts.length))
    if(!edges[to].length) for(const i of anchors) goal.goals.add(i)
    s.group={goal,ids:scouts.map(u=>u.id),start:s.tick,arrival:null}
    for(const u of scouts) assign(u,goal)
  }
  for(const u of group) if(u.role==='hauler') {
    if(ore.includes(to)) {
      u.mine=to
      u.recall=false
      u.work=0
      assign(u,null)
    } else if(to===base) {
      u.work=0
      assign(u,null)
      u.recall=true
    }
  }
}

function haul(s,u) {
  if(u.mine===ore[0]&&!s.remaining) u.mine=ore[1]
  const to=u.cargo||u.recall?base:u.mine
  if(!s.delivery.has(to)) s.delivery.set(to,target(to,new Set(neighbours(to))))
  if(u.goal?.to!==to) {assign(u,s.delivery.get(to));u.work=0}
  if(!u.goal.goals.has(u.at)) return
  if(to===base) {
    s.stock+=u.cargo
    u.cargo=0
    u.recall=false
  } else if(++u.work===6) {
    if(to===ore[0]) s.remaining--
    u.cargo=1
    u.work=0
  } else return
  assign(u,null)
}

function nearest(s,u,radius) {
  let best=null,range=radius**2
  for(const other of s.units) if(other.hp&&other.enemy!==u.enemy) {
    const d=distance(u.at,other.at)
    if(d<=range&&(!best||d<range)) {best=other;range=d}
  }
  return best
}

// Raiders know the map, not the player's orders. Outside their sensor radius
// they investigate the last sighting, then resume the scheduled raid.
function raid(s,u) {
  const contact=nearest(s,u,5)
  if(contact) u.lastSeen=contact.at
  else if(u.lastSeen!==null&&distance(u.at,u.lastSeen)<=1) u.lastSeen=null
  const north=u.id%2===1
  const patrol=cell((Math.floor(s.tick/18)+u.id)%2?16:19,north?5:9)
  const to=u.lastSeen??(s.tick<24+(u.id-7)*15?patrol:base)
  if(u.goal?.to!==to) assign(u,target(to,new Set(neighbours(to))))
}

function reinforce(s) {
  if(!s.raids||![120,200].includes(s.tick)) return
  for(const at of [cell(19,6),cell(19,8)]) {
    if(s.units.every(u=>!u.hp||u.at!==at)) s.units.push(unit(s.units.length,'raider',col(at),row(at)))
  }
}

function fight(s) {
  const damage=new Map()
  for(const u of s.units) if(u.hp&&u.role!=='hauler') {
    const victim=nearest(s,u,3)
    u.firing=!!victim
    if(!victim||u.cool>0) continue
    damage.set(victim,(damage.get(victim)||0)+(u.enemy?1:2))
    s.shots.push({from:u.at,to:victim.at,enemy:u.enemy})
    u.cool=4
  }
  for(const [u,hp] of damage) {
    u.hp=Math.max(0,u.hp-hp)
    if(!u.hp) s.wrecks.push({at:u.at,tick:s.tick,enemy:u.enemy})
  }
}

function moving(u) {
  return u.goal&&!u.goal.goals.has(u.at)&&!(u.enemy&&u.firing)
}

// Reserve destinations before animation. A follower may enter a vacated cell,
// never swap head-on or overlap. On a stall, replan around stationary traffic.
// Each affected shared order pays for only one new flood in a tick.
function move(s) {
  const occupied=new Set(s.units.filter(u=>u.hp).map(u=>u.at))
  const ready=s.units.filter(u=>u.hp&&moving(u)&&(u.role==='scout'||s.tick%2===0))
  const retries=new Set()
  for(const u of ready) {
    const g=u.goal,shared=s.mode==='flow'&&!u.enemy,stats=u.enemy?s.enemyStats:s.stats
    // Empty haulers yield one attempt earlier so two opposing drivers
    // do not make the same detour on every retry.
    if(u.wait>=2+u.cargo) {
      // Hidden opponents cannot change a planner's detour or its displayed arrows.
      const known=v=>v.enemy===u.enemy||(u.enemy?distance(u.at,v.at)<=25:s.visible.has(v.at))
      const blocked=new Set(s.units.filter(v=>v.hp&&v!==u&&known(v)&&
        (!shared||v.goal!==g||!moving(v))).map(v=>v.at))
      if(shared&&!retries.has(g)) {
        g.dist=field(edges,g.goals,blocked,stats)
        retries.add(g)
      }
      if(!shared) u.path=route(edges,u.at,g.goals,blocked,stats)
      u.wait=0
    } else if(shared) g.dist??=field(edges,g.goals,empty,stats)
    else u.path??=route(edges,u.at,g.goals,empty,stats)
  }
  // Closest first lets a convoy advance in the same tick.
  const steps=u=>u.enemy||s.mode==='individual'?u.path.length:u.goal.dist[u.at]
  ready.sort((a,b)=>steps(a)-steps(b)||a.id-b.id)
  for(const u of ready) {
    const shared=s.mode==='flow'&&!u.enemy
    const choices=shared?downhill(edges,u.goal.dist,u.at):u.path.slice(0,1)
    const next=choices.find(i=>!occupied.has(i))
    if(next===undefined) {
      u.wait++
      if(!u.enemy) s.stats.blocked++
      continue
    }
    if(!shared) u.path.shift()
    occupied.delete(u.at)
    occupied.add(next)
    u.wait=0
    u.facing=next===u.at+1?90:next===u.at-1?270:next>u.at?0:180
    u.at=next
  }
}

export function step(s,orders=[]) {
  if(s.result) return
  s.tick++
  s.shots=[]
  s.wrecks=s.wrecks.filter(w=>s.tick-w.tick<3)
  for(const u of s.units) {
    u.prev=u.at
    if(u.cool) u.cool--
  }
  for(const command of orders) order(s,command)
  reinforce(s)
  fight(s)
  for(const u of s.units) if(u.hp) {
    if(u.role==='hauler') haul(s,u)
    if(u.enemy) raid(s,u)
  }
  move(s)
  visibility(s)
  const g=s.group
  if(g&&g.arrival===null&&g.ids.every((id,i)=>s.units[id].hp&&
    (g.targets?s.units[id].at===g.targets[i]:g.goal.goals.has(s.units[id].at))))
    g.arrival=s.tick-g.start+1
  if(s.stock>=quota) s.result='Convoy secured'
  else if(!s.units.some(u=>u.hp&&u.role==='hauler')) s.result='Convoy lost'
  else if(s.tick>=limit) s.result='Time expired'
}

export const format='qsol.2dlab.field.v1'
export const formationFormat='qsol.2dlab.field.v2'
export function logFor(raids,orders) {
  return {format:orders.some(o=>o.shape)?formationFormat:format,raids,orders}
}
export function parse(raw) {
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>65536) throw Error('Use an order log up to 64 KiB.')
  const log=JSON.parse(raw)
  const extended=log?.format===formationFormat
  if((!extended&&log?.format!==format)||Object.keys(log).length!==3||typeof log.raids!=='boolean'||!Array.isArray(log.orders)||log.orders.length>512)
    throw Error('Expected a Field Command v1 or v2 order log.')
  let last=0
  for(const c of log.orders) {
    const shaped=extended&&c!=null&&Object.hasOwn(c,'shape')
    if(!Number.isInteger(c?.tick)||Object.keys(c).length!==(shaped?4:3)||
      (shaped&&!['line','wedge'].includes(c.shape))||c.tick<1||c.tick>limit||c.tick<last||
      !Array.isArray(c.ids)||!c.ids.length||c.ids.some(id=>!Number.isInteger(id)||id<0||id>6)||
      (shaped&&c.ids.filter(id=>id<5).length<2)||
      new Set(c.ids).size!==c.ids.length||!Number.isInteger(c.to)||
      !(edges[c.to]?.length||[base,camp,...ore].includes(c.to)))
      throw Error('Invalid unit, tick or destination.')
    last=c.tick
  }
  return log
}
