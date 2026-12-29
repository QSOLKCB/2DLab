import * as terrain from '../sdk/v1/terrain.mjs'
import {graph} from './field-paths.mjs'

export const width=13,cell=(x,y)=>y*width+x,col=i=>i%width,row=i=>Math.floor(i/width)
export const centre=cell(6,6),zone=[centre,centre-1,centre+1,centre-width,centre+width]
export const goal=3,rounds=8
export const teams=['Aurora','Ember']
export const frames={
  scout:{name:'Kestrel',hp:7,move:5,range:5,damage:3},
  tank:{name:'Breaker',hp:11,move:3,range:5,damage:4},
  walker:{name:'Mantis',hp:8,move:3,range:7,damage:4}
}
export const spec=u=>frames[u.kind]
export const living=(s,side)=>s.units.filter(u=>u.side===side&&u.hp)
export const at=(s,i)=>s.units.find(u=>u.hp&&u.at===i)
export const distance2=(a,b)=>(col(a)-col(b))**2+(row(a)-row(b))**2
export const opposite=i=>width*width-1-i
export const face=(a,b)=>{
  const x=col(b)-col(a),y=row(b)-row(a)
  return Math.atan2(x-y,-x-y)*180/Math.PI
}

// 180° pairs keep the approach geometry identical. H is a solid stack,
// * is a low barrier. Both occupy a tile, only the stacks stop rays.
function arena(name,walls,barriers) {
  const pair=coords=>coords.flatMap(([x,y])=>[cell(x,y),opposite(cell(x,y))])
  const high=pair(walls),low=pair(barriers)
  const rows=Array.from({length:width},(_,y)=>Array.from({length:width},(_,x)=>{
    const i=cell(x,y)
    if(!x||!y||x===width-1||y===width-1) return '#'
    return high.includes(i)?'H':low.includes(i)?'*':zone.includes(i)?':':'.'
  }).join(''))
  const map=terrain.validate({format:'qsol.2dlab.terrain.v1',name,rows,marks:[[2,10,'S'],[10,2,'E']]})
  return {map,edges:graph(map,[...low,...high],centre),tiles:rows.join('')}
}
export const arenas=[
  arena('Sunset Array',[[2,4],[4,5],[6,2],[4,9]],[[3,2],[2,6],[6,4],[5,8],[8,3],[3,10]]),
  arena('Night Freight',[[2,5],[3,5],[4,7],[5,3],[7,1],[6,9]],[[2,3],[4,4],[5,5],[7,4],[3,8],[7,9]])
]
export function create(board=0) {
  if(!Number.isInteger(board)||!arenas[board]) throw Error('Unknown battlefield.')
  const units=[]
  for(const side of [0,1]) {
    for(const [kind,x,y] of [['scout',2,7],['tank',3,9],['walker',5,10]]) {
      const i=cell(x,y),at=side?opposite(i):i
      units.push({kind,side,at,id:units.length,hp:frames[kind].hp,ap:side?0:2,
        fired:false,watch:false,facing:face(at,centre)})
    }
  }
  return {units,board,round:1,side:0,score:[0,0],result:''}
}
export function copy(s) {
  return {...s,score:s.score.slice(),units:s.units.map(u=>({...u}))}
}
export function paths(s,u) {
  const result=new Map()
  if(!u.hp||!u.ap||u.side!==s.side||s.result) return result
  const blocked=new Set(s.units.filter(e=>e.hp).map(e=>e.at))
  const {edges}=arenas[s.board]
  result.set(u.at,[])
  for(const [i,route] of result) {
    if(route.length===spec(u).move) continue
    for(const j of edges[i]) if(!result.has(j)&&!blocked.has(j)) result.set(j,[...route,j])
  }
  result.delete(u.at)
  return result
}

// Compare the next half-cell crossings as integers. At an exact corner
// check both touched faces before entering the diagonal cell. No cracks
// between opaque stacks, and no dependence on canvas angle or rounding.
export function trace(board,a,b) {
  if(![a,b].every(i=>Number.isInteger(i)&&i>=0&&i<width*width)) throw Error('Invalid sight line.')
  const dx=col(b)-col(a),dy=row(b)-row(a)
  const sx=Math.sign(dx),sy=Math.sign(dy)*width
  const tiles=arenas[board].tiles
  let x=1,y=1,i=a,cover=-1
  while(i!==b) {
    const tx=x*Math.abs(dy),ty=y*Math.abs(dx)
    const next=i+(tx<=ty?sx:0)+(ty<=tx?sy:0)
    if(tx===ty) {
      for(const j of [i+sx,i+sy]) if(tiles[j]==='H') return {block:j,cover:-1}
    }
    if(tiles[next]==='H') return {block:next,cover:-1}
    if(next===b) {
      if(tx<=ty&&tiles[b-sx]==='*') cover=b-sx
      else if(ty<=tx&&tiles[b-sy]==='*') cover=b-sy
    }
    if(tx<=ty) x+=2
    if(ty<=tx) y+=2
    i=next
  }
  return {block:-1,cover}
}
export function sight(board,u,to) {
  const {block,cover}=trace(board,u.at,to)
  const inRange=distance2(u.at,to)<=spec(u).range**2
  const clear=block===-1&&inRange&&to!==u.at
  return {block,cover,inRange,damage:clear?spec(u).damage-(cover<0?0:2):0}
}
export const canFire=u=>!!(u.hp&&u.ap&&!u.fired)
export const watchers=(s,side)=>living(s,1-side).filter(e=>e.watch)
export const onZone=(s,side)=>living(s,side).filter(u=>zone.includes(u.at)).length

function shoot(s,u,target,hit,reaction,emit) {
  u.facing=face(u.at,target.at)
  u.watch=false
  u.fired=true
  if(!reaction) u.ap--
  target.hp=Math.max(0,target.hp-hit.damage)
  if(!target.hp) {target.ap=0;target.watch=false}
  if(!living(s,target.side).length) s.result=teams[u.side]+' wins'
  emit({kind:'fire',id:u.id,from:u.at,to:target.at,target:target.id,reaction,...hit,kill:!target.hp})
}

// Movement, preview and AI risk scoring resolve the same ordered reactions.
// A survivor finishes the route. A destroyed unit stops on the lethal tile.
export function reactions(board,enemies,route,hp) {
  const shots=[],armed=enemies.slice()
  for(const to of route) for(let i=0;i<armed.length;i++) {
    const e=armed[i]
    if(!e) continue
    const hit=sight(board,e,to)
    if(!hit.damage) continue
    armed[i]=null
    shots.push({id:e.id,to,hit})
    hp-=hit.damage
    if(hp<=0) return shots
  }
  return shots
}

function finishTurn(s,emit) {
  for(const e of living(s,s.side)) e.ap=0
  if(s.side===1) {
    const delta=onZone(s,0)-onZone(s,1)
    const winner=delta>0?0:delta<0?1:null
    if(winner!==null) s.score[winner]++
    if(Math.max(...s.score)>=goal||s.round===rounds) {
      const [a,b]=s.score
      s.result=a===b?'Draw':teams[a>b?0:1]+' wins'
    }
    emit({kind:'score',winner})
    if(s.result) return
    s.round++
  }
  s.side=1-s.side
  for(const u of living(s,s.side)) {
    u.ap=2
    u.fired=u.watch=false
  }
  emit({kind:'turn',side:s.side})
}

// Mutate only after validation. The optional callback captures intermediate
// board poses for playback. No timers, rendering or random rolls in the rules.
export function act(s,action,emit=()=>{}) {
  if(s.result) return 'Match over.'
  const {kind,id,to}=action
  if(kind==='end') {finishTurn(s,emit);return ''}
  const u=s.units[id]
  if(!Number.isInteger(id)||!u?.hp||u.side!==s.side) return 'Select a unit on your side.'
  if(!u.ap) return 'No action points left.'
  if(kind==='watch') {
    if(u.fired) return 'Already fired this turn.'
    u.ap=0
    u.watch=true
    emit({kind,id})
    return ''
  }
  if(!Number.isInteger(to)||!arenas[s.board].edges[to]?.length) return 'Choose open ground.'
  if(kind==='fire') {
    if(u.fired) return 'Already fired this turn.'
    const target=at(s,to)
    if(!target||target.side===s.side) return 'Choose an enemy.'
    const hit=sight(s.board,u,to)
    if(hit.block>=0) return 'Sight blocked by a stack.'
    if(!hit.inRange) return 'Out of range.'
    shoot(s,u,target,hit,false,emit)
    return ''
  }
  if(kind!=='move') return 'Unknown order.'
  const route=paths(s,u).get(to)
  if(!route) return 'No route within one move.'
  const shots=reactions(s.board,watchers(s,u.side),route,u.hp)
  u.ap--
  for(const dest of route) {
    const from=u.at
    u.facing=face(from,dest)
    u.at=dest
    emit({kind,id,from,to:dest})
    for(const shot of shots) if(shot.to===dest) shoot(s,s.units[shot.id],u,shot.hit,true,emit)
    if(!u.hp) break
  }
  return ''
}
