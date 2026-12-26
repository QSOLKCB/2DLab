import {test,expect} from 'bun:test'
import {terrain} from '../sdk/v1/index.mjs'
import {act,arenas,at,canFire,cell,centre,col,copy,create,goal,living,onZone,opposite,paths,
  reactions,rounds,row,sight,spec,trace,watchers,width,zone} from '../src/tactical.mjs'
import {decide,doctrines} from '../src/tactical-ai.mjs'
import {pick,point,offset} from '../src/tactical-art.mjs'

const end={kind:'end'}
const move=(id,to)=>({kind:'move',id,to})
const fire=(id,to)=>({kind:'fire',id,to})
const watch=id=>({kind:'watch',id})
function play(s,...actions) {
  const events=[]
  for(const a of actions) expect(act(s,a,e=>events.push(e))).toBe('')
  return events
}
function reject(s,...actions) {
  const before=copy(s)
  for(const a of actions) {
    expect(act(s,a)).toBeTruthy()
    expect(s).toEqual(before)
  }
}

test('SDK maps are connected and symmetric, every projected footprint picks its own tile',()=>{
  for(const [b,{map,edges,tiles}] of arenas.entries()) {
    expect(terrain.validate(map)).toEqual(map)
    for(let i=0;i<tiles.length;i++) {
      const [x,y]=point(b,i)
      expect(pick(b,x,y+offset)).toBe(tiles[i]==='#'?-1:i)
      expect(tiles[i]).toBe(tiles[opposite(i)])
      expect(!!edges[i].length).toBe('.:'.includes(tiles[i]))
      for(const j of edges[i]) expect(edges[j]).toContain(i)
    }
    const s=create(b)
    for(const u of s.units) expect(edges[u.at].length).toBeGreaterThan(0)
    expect(new Set(s.units.map(u=>u.at)).size).toBe(6)
  }
})

test('movement matches an independent bounded flood and cannot cross either squad or cargo',()=>{
  for(const [b,{edges}] of arenas.entries()) {
    const s=create(b)
    for(const side of [0,1]) {
      for(const u of living(s,side)) {
        const routes=paths(s,u)
        const dist=new Map([[u.at,0]])
        for(let n=1;n<=spec(u).move;n++) for(const [i,d] of [...dist]) {
          if(d!==n-1) continue
          for(const j of edges[i]) if(!at(s,j)&&!dist.has(j)) dist.set(j,n)
        }
        expect(routes.size).toBe(dist.size-1)
        for(const [goal,route] of routes) {
          expect(route.length).toBe(dist.get(goal))
          let i=u.at
          for(const j of route) {
            expect(edges[i]).toContain(j)
            expect(at(s,j)).toBeUndefined()
            i=j
          }
          expect(i).toBe(goal)
        }
      }
      play(s,end)
    }
  }
})

// Independent closed-box clipping against every stack, including a segment
// just grazing a corner. The game instead walks crossings in integer space.
function touches(a,b,i) {
  let start=0,finish=1
  for(const axis of [col,row]) {
    const d=axis(b)-axis(a),centre=axis(i)-axis(a)
    if(!d) {
      if(centre) return false
    } else {
      const lo=(centre-.5)/d,hi=(centre+.5)/d
      start=Math.max(start,Math.min(lo,hi))
      finish=Math.min(finish,Math.max(lo,hi))
    }
  }
  return start<=finish
}
test('all open sight lines agree with closed-box intersection in both directions',()=>{
  for(const [board,{edges,tiles}] of arenas.entries()) {
    const high=edges.flatMap((_,i)=>tiles[i]==='H'?[i]:[])
    const open=edges.flatMap((e,i)=>e.length?[i]:[])
    for(const a of open) for(const b of open) {
      const hit=trace(board,a,b)
      expect(hit.block>=0).toBe(high.some(i=>touches(a,b,i)))
      if(hit.cover>=0) {
        expect(tiles[hit.cover]).toBe('*')
        expect([1,width]).toContain(Math.abs(hit.cover-b))
        expect(touches(a,b,hit.cover)).toBe(true)
      }
    }
  }
  expect(trace(0,cell(3,5),cell(4,4)).block).toBe(cell(4,5))
  expect(()=>trace(0,-1,3)).toThrow()
})

test('cover protects the incoming face only, and preview equals actual damage',()=>{
  const s=create(),u=s.units[0],e=s.units[3]
  u.at=cell(2,5)
  const protectedTile=cell(2,7)
  e.at=protectedTile
  expect(sight(0,u,e.at)).toMatchObject({inRange:true,damage:1,cover:cell(2,6)})
  expect(sight(0,{...u,at:cell(3,7)},e.at).damage).toBe(3)
  expect(sight(0,u,cell(2,8)).damage).toBe(3)
  const before=e.hp
  const [shot]=play(s,fire(u.id,e.at))
  expect(shot.damage).toBe(1)
  expect(e.hp).toBe(before-shot.damage)
  expect(u.ap).toBe(1)
  expect(canFire(u)).toBe(false)
  reject(s,fire(0,e.at),watch(0))
  play(s,move(0,cell(3,5)))
  expect(u.ap).toBe(0)
})

test('illegal, blocked, exhausted and out-of-range orders do not spend an action',()=>{
  const s=create()
  reject(s,move(0,cell(3,9)),move(0,cell(10,10)),move(0,cell(2,6)),move(0,cell(4,5)),
    fire(0,s.units[3].at),fire(0,s.units[5].at),fire(1,s.units[0].at),move(4,centre),
    fire(9,centre),move(0,Infinity),{kind:'unknown',id:0,to:centre})
  play(s,move(0,cell(5,6)),fire(0,s.units[5].at))
  expect(s.units[5].hp).toBe(5)
  reject(s,move(0,centre),watch(0))
  play(s,end)
  reject(s,watch(1))
})

test('a moving unit encounters a watcher at the first clear step, only once',()=>{
  const s=create()
  play(s,end,watch(5),end)
  const u=s.units[0],to=cell(6,7)
  const route=paths(s,u).get(to)
  const forecast=reactions(s.board,watchers(s,0),route,u.hp)
  expect(forecast.map(h=>h.to)).toEqual([cell(4,7)])
  const events=play(s,move(0,to))
  expect(events.map(e=>e.kind)).toEqual(['move','move','fire','move','move'])
  expect(events[2]).toMatchObject({reaction:true,damage:4,id:5,target:0,to:forecast[0].to})
  expect(u.at).toBe(to)
  expect(u.hp).toBe(3)
  expect(s.units[5].watch).toBe(false)
  play(s,move(0,centre))
  expect(u.hp).toBe(3)
})

test('lethal overwatch interrupts a route and preserves unused watches',()=>{
  const s=create()
  play(s,end,watch(3),watch(4),watch(5),end)
  const u=s.units[0],to=cell(6,7)
  u.hp=4
  const forecast=reactions(0,watchers(s,0),paths(s,u).get(to),u.hp)
  expect(forecast.length).toBe(1)
  const events=play(s,move(u.id,to))
  expect(events.length).toBe(3)
  expect(events.at(-1).kill).toBe(true)
  expect(u.at).toBe(cell(4,7))
  expect(u.hp).toBe(0)
  expect(at(s,u.at)).toBeUndefined()
  expect(watchers(s,0).map(e=>e.id)).toEqual([3,4])
  play(s,end)
  expect(watchers(s,0)).toHaveLength(0)
  expect(living(s,1).every(e=>e.ap===2&&!e.fired)).toBe(true)
  reject(s,watch(0))
})

test('simultaneous coverage resolves in squad order, with no extra shots at a wreck',()=>{
  const s=create()
  play(s,end,watch(3),watch(4),end)
  const u=s.units[0]
  u.hp=3
  const shots=play(s,move(0,cell(6,7))).filter(e=>e.reaction)
  expect(shots.map(e=>e.id)).toEqual([3])
  expect(s.units[4].watch).toBe(true)
})

test('control is scored after both sides, contested ties score nothing and round eight is final',()=>{
  const s=create()
  play(s,move(0,zone[1]),end)
  expect(s.score).toEqual([0,0])
  play(s,move(3,zone[2]),end)
  expect(onZone(s,0)).toBe(1)
  expect(s.score).toEqual([0,0])
  for(let i=1;i<rounds;i++) play(s,end,end)
  expect(s.round).toBe(rounds)
  expect(s.result).toBe('Draw')
  reject(s,end)
  const win=create()
  play(win,move(0,zone[1]))
  for(let i=0;i<goal;i++) play(win,end,end)
  expect(win.score).toEqual([3,0])
  expect(win.result).toBe('Aurora wins')
  expect(decide(win)).toBeNull()
  reject(win,move(1,centre),watch(2),end)
})

test('last casualty ends combat immediately, including a reaction in the enemy turn',()=>{
  const s=create()
  for(const id of [1,2]) s.units[id].hp=0
  s.units[0].hp=1
  play(s,end,watch(5),end,move(0,cell(6,7)))
  expect(s.result).toBe('Ember wins')
  expect(s.round).toBe(2)
  reject(s,end)
})

function match(b,red,opening) {
  const s=create(b)
  play(s,...(opening??[]),end)
  let n=0
  while(!s.result) {
    expect(++n).toBeLessThanOrEqual(rounds*14)
    const action=s.side?decide(s,red):opening?decide(s,'Warden'):end
    play(s,action)
  }
  return s
}
test('each AI can punish inactivity and lose to a legal opening, deterministically',()=>{
  for(const [board,ai,first] of [
    [0,'Vanguard',[move(0,cell(5,6)),watch(0),watch(1),watch(2)]],
    [0,'Warden',[move(0,cell(5,6)),watch(0),watch(1),watch(2)]],
    [1,'Vanguard',[move(0,cell(3,6)),watch(0),move(1,cell(4,8)),watch(1),watch(2)]],
    [1,'Warden',[]]
  ]) {
    const idle=match(board,ai)
    expect(idle.result).toBe('Ember wins')
    const win=match(board,ai,first)
    expect(win.result).toBe('Aurora wins')
    expect(match(board,ai,first)).toEqual(win)
  }
})
