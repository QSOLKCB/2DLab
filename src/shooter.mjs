import {createBody2D,stepBody2D} from '../vendor/motion2d.mjs'

// One source game unit spans two pixels. Convert Y-up only at the boundary.
const U=128
const bounds={minX:17*U,maxX:460*U,minY:16*U,maxY:240*U}
function incoming(index,age=0) {
  const base=52+(index*91)%170
  return {x:493-age*1.28,y:base+Math.sin(age/24)*27,base,age,hp:2}
}
export function shooter() {
  return {body:createBody2D({x:62*U,y:130*U}),x:62,y:140,hull:5,shield:0,
    ships:[incoming(0,177),incoming(1,114),incoming(2,47)],shots:[],bullets:[],bursts:[],kills:0,spawned:3,cool:0,focus:false}
}
const inside=p=>p.x>=-18 && p.x<=498 && p.y>=-18 && p.y<=288
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<=r
export function fly(s,input,opt,_probe,emit) {
  s.focus=input.guard
  const speed=(s.focus?176:384)*(input.dx && input.dy ? .707:1)
  s.body=stepBody2D(s.body,{x:input.dx,y:-input.dy},{
    profile:'shmup',bounds,motor:{speed:Math.round(speed)}})
  s.x=s.body.x/U
  s.y=270-s.body.y/U
  if (s.shield) s.shield--
  if ((input.fire || input.a) && s.cool<=0) {
    s.shots.push({x:s.x+12,y:s.y})
    s.cool=7
    s.event='shot'
    emit?.(s.event,s.x+12,s.y)
  }
  s.cool--
  if (s.tick%70===0 && s.spawned<30) {
    s.ships.push(incoming(s.spawned))
    s.spawned++
  }
  for (const e of s.ships) {
    e.age++
    e.x-=1.28
    e.y=e.base+Math.sin(e.age/24)*27
    if (e.age%93===55 && e.x>s.x) {
      const dir=Math.atan2(s.y-e.y,s.x-e.x)
      for (let i=0;i<opt.spread;i++) {
        const theta=dir+(i-(opt.spread-1)/2)*.2
        s.bullets.push({x:e.x,y:e.y,vx:Math.cos(theta)*1.82,vy:Math.sin(theta)*1.82})
      }
    }
  }
  for (const shot of s.shots) {
    shot.x+=6
    const enemy=s.ships.find(e=>e.hp && near(shot,e,13))
    if (enemy && s.kills<10) {
      shot.spent=true
      if (!--enemy.hp) {
        s.kills++
        s.event='gem'
        emit?.(s.event,enemy.x,enemy.y)
        s.bursts.push({x:enemy.x,y:enemy.y,age:0})
      }
    }
  }
  for (const b of s.bullets) {
    b.x+=b.vx
    b.y+=b.vy
  }
  const bullet=s.bullets.find(b=>near(s,b,opt.radius+3))
  if (!s.shield && (bullet || s.ships.some(e=>e.hp && near(s,e,opt.radius+10)))) {
    s.shield=80
    s.hull--
    s.event='hit'
    emit?.(s.event,s.x,s.y)
    if (bullet) bullet.spent=true
  }
  s.bullets=s.bullets.filter(b=>!b.spent && inside(b))
  s.shots=s.shots.filter(b=>!b.spent && inside(b))
  s.ships=s.ships.filter(e=>e.hp && inside(e))
  s.bursts=s.bursts.filter(b=>++b.age<18)
  if (!s.hull) s.result='Hull breached'
  else if (s.kills>=10) s.result='Sector secured'
  else if (s.spawned===30 && !s.ships.length) s.result='Convoy escaped'
}
