import {test,expect} from 'bun:test'
import {FixedClock} from '../vendor/time.mjs'
import {labs,settingsFor,initialise,tick} from '../src/labs.mjs'
import {roofs} from '../src/platform.mjs'
import {centre,location,pick,routes,open,danger,target} from '../src/board.mjs'
import {phase} from '../src/combat.mjs'
import {fighter} from '../src/actors.mjs'
import {ink} from '../src/pixels.mjs'

function setup(id,changes={}) {
  const lab=labs.find(l=>l.id===id)
  const s=initialise(lab)
  const opt={...settingsFor(lab),...changes}
  const step=(input={},n=1)=>{
    for(let i=0;i<n;i++) tick(lab,s,opt,input)
  }
  return {s,opt,step}
}
test('clock caps catch-up and drops paused time',()=>{
  const c=new FixedClock({step:1/60,maxFrame:.1,maxSteps:6})
  let n=0
  c.advance(.3,()=>n++)
  expect(n).toBe(6)
  c.setPaused(true)
  c.advance(.3,()=>n++)
  c.setPaused(false)
  c.advance(1/30,()=>n++,.5)
  expect(n).toBe(7)
})
test('invalid URL settings fall back safely',()=>{
  const q=new URLSearchParams('parallax=-1&grace=13&buffer=0&light=false&guides=1')
  expect(settingsFor(labs[0],q)).toEqual({parallax:100,grace:6,buffer:0,light:true,guides:true})
})
test('a full-speed run can collect all eight shards',()=>{
  const {s,step}=setup('platformer')
  let index=0
  for(let i=0;i<500 && !s.result;i++) {
    const [x,,w]=roofs[index]
    const a=s.grounded && s.x>=x+w-34 && index<9
    if(a) index++
    step({dx:1,a})
  }
  expect(s.result).toBe('Relay reached')
  expect(s.gems.every(g=>g.got)).toBe(true)
  expect(s.falls).toBe(0)
})
test('late and early jumps have independent tick windows',()=>{
  for (const n of [0,3]) {
    const {s,step}=setup('platformer',{grace:n,buffer:n})
    s.x=125
    s.vx=2
    step({dx:1})
    expect(s.grounded).toBe(false)
    step({},2)
    step({a:true})
    expect(s.vy<0).toBe(n>0)
    Object.assign(s,{x:40,y:204,vy:1,grace:0,grounded:false})
    step({a:true})
    expect(s.grounded).toBe(true)
    step()
    expect(s.vy<0).toBe(n>0)
  }
})
test('every cell round trips, every open tile has a route, invalid moves cost nothing',()=>{
  for(const id of ['rts','tactics']) {
    const {s,step}=setup(id)
    const from=s.units[0].at
    const paths=routes(s,from)
    expect(s.tiles).toHaveLength(130)
    s.tiles.forEach((_,i)=>{
      expect(pick(...centre(i))).toBe(i)
      expect(paths.has(i)).toBe(open(s,i))
    })
    step({order:{tile:-1}})
    step({order:{tile:s.tiles.indexOf('#')}})
    expect(s.units[0].at).toBe(from)
    expect(s.turn).toBe(1)
    expect(s.orders).toBe(0)
  }
})
test('formation slots are unique and mid-edge reroutes keep position',()=>{
  const {s,step}=setup('rts')
  step({order:{tile:s.posts[0]}})
  expect(new Set(s.units.map(u=>u.path.at(-1))).size).toBe(4)
  const scout=s.units[0]
  const before=location(scout)
  step({order:{tile:s.posts[1]}})
  const after=location(scout)
  expect(Math.hypot(before[0]-after[0],before[1]-after[1])).toBeLessThan(2)
  expect(target(s,after)).toBe(scout.at)
  step({order:{box:[0,0,480,270]}})
  expect(s.units.every(u=>u.selected)).toBe(true)
})
test('three scouts hold three posts',()=>{
  const {s,step}=setup('rts')
  for(const [i,tile] of s.posts.entries()) {
    step({order:{tile:s.units[i].at}})
    expect(s.units.filter(u=>u.selected)).toHaveLength(1)
    step({order:{tile}})
    step({},200)
  }
  expect(s.result).toBe('All posts held')
})
test('turns commit atomically and a safe path exists',()=>{
  const {s,step}=setup('tactics')
  step({order:{tile:s.exit}})
  expect(s.turn).toBe(1)
  for(let i=0;i<30 && !s.result;i++) {
    const path=routes(s,s.units[0].at).get(s.exit)
    const tile=path.slice(0,3).reverse().find(j=>!danger(j,s.turn))
    step({order:{tile:tile??s.units[0].at}})
  }
  expect(s.result).toBe('Pass crossed')
  expect(s.hull).toBeGreaterThan(0)
  expect(s.steps).toBe(15)
})
test('waiting under repeated bombardment can destroy the scout',()=>{
  const {s,step}=setup('tactics')
  step({order:{tile:s.units[0].at}},20)
  expect(s.result).toBe('Scout lost')
  expect(s.hull).toBe(0)
})
test('active glove meets the world-space guide in either direction at both sprite scales',()=>{
  for (const id of ['brawler','fighter']) for (const heavy of [true,false]) {
    const {s,step}=setup(id)
    step(heavy?{b:true}:{a:true})
    step({},s.player.move.start)
    expect(phase(s.player)).toBe('Active')
    for (const dir of [1,-1]) {
      // Measure the forward edge of the painted glove, excluding its ink outline.
      let scaleX, edge=0
      const ctx={
        save(){},restore(){},translate(){},
        scale(x){scaleX=x},
        fillRect(x,y,w,h) {
          if(this.fillStyle!==ink) edge=Math.max(edge,dir*scaleX*(x+w))
        }
      }
      fighter(ctx,{...s.player,dir},s.tick,false,s.duel?1.6:1)
      expect(edge).toBeCloseTo(s.player.move.reach,6)
    }
  }
})
test('four active frames give a single hit even with hit stop',()=>{
  const {s,step}=setup('fighter')
  s.enemies[0].x=s.player.x+46
  step({a:true})
  step({},3)
  expect(phase(s.player)).toBe('Wind-up')
  step()
  expect(s.hits).toBe(1)
  expect(s.freeze).toBe(5)
  step({},5)
  expect(s.player.move.frame).toBe(4)
  step({},4)
  expect(phase(s.player)).toBe('Recovery')
  expect(s.hits).toBe(1)
})
test('lane separation prevents a hit, frontal guard prevents damage',()=>{
  const {s,step}=setup('brawler',{depth:4})
  s.enemies[0].x=s.player.x+28
  step({a:true})
  step({},8)
  expect(s.hits).toBe(0)
  const duel=setup('fighter')
  duel.step({guard:true},600)
  expect(duel.s.player.hp).toBe(12)
})
for(const id of ['brawler','fighter']) test(id+' resolves against an active opponent',()=>{
  const {s,step}=setup(id)
  for(let i=0;i<1000 && !s.result;i++) {
    const e=s.enemies.find(v=>v.hp)
    step({dx:Math.sign(e.x-s.player.x),dy:Math.sign(e.y-s.player.y),b:i%5===0})
  }
  expect(s.result).toBe(id==='fighter'?'Bout won':'Dock cleared')
})
test('focus, bounded flight, opposing volleys and a ten-kill run',()=>{
  const {s,step}=setup('shooter')
  step({dx:1,guard:true})
  expect(s.x-62).toBe(1.375)
  step({dx:-1,dy:-1},70)
  expect([s.x,s.y]).toEqual([17,30])
  expect(s.bullets.length).toBeGreaterThan(0)
  const run=setup('shooter')
  for(let i=0;i<2600 && !run.s.result;i++) {
    const e=run.s.ships.find(v=>v.x>run.s.x)
    run.step({dy:Math.sign((e?.y??140)-run.s.y),fire:true})
  }
  expect(run.s.result).toBe('Sector secured')
  expect(run.s.kills).toBe(10)
})
test('1,000 input ticks per scene leave identical state with drawing options changed',()=>{
  for(const lab of labs) {
    const a=setup(lab.id),b=setup(lab.id,{light:false,parallax:0,guides:true})
    for(let i=0;i<1000;i++) {
      const input={dx:i%140<70?1:-1,dy:i%90<45?-1:1,a:i%31===0,b:i%47===0}
      a.step(input)
      b.step(input)
      expect(a.s).toEqual(b.s)
    }
  }
})
