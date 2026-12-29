const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
function actor(x,y,dir,hp) {
  return {x,y,dir,hp,max:hp,move:null,stun:0,guard:false,walking:false}
}
export function combat(duel) {
  return {duel, player:actor(duel?145:117,duel?224:207,1,12),
    enemies:duel?[actor(335,224,-1,14)]:
      [actor(255,180,-1,4),actor(351,218,-1,4),actor(416,244,-1,5)],
    freeze:0, hits:0, combo:0, lastHit:-100, sparks:[]}
}
export function phase(p) {
  const m=p.move
  if (!p.hp) return 'Down'
  if (p.stun) return 'Stunned'
  if (!m) return p.guard?'Guard':p.walking?'Move':'Idle'
  return m.frame<m.start?'Wind-up':m.frame<m.start+4?'Active':'Recovery'
}
function swing(p,heavy,cpu,scale) {
  const start=cpu?23:heavy?12:4
  p.move={start,frame:0,heavy,hit:[],reach:(heavy?45:34)*scale,
    end:start+4+(cpu?27:heavy?20:11)}
}
export function inRange(p,q,depth) {
  const front=(q.x-p.x)*p.dir
  return front>=0 && front<=p.move.reach+10 && Math.abs(q.y-p.y)<=depth
}
export function fight(s,input,opt,_probe,emit) {
  if (s.freeze>0) {s.freeze--;return}
  const p=s.player, scale=s.duel?1.6:1, depth=s.duel?0:opt.depth
  const live=s.enemies.filter(e=>e.hp>0)
  const near=live.reduce((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)<Math.hypot(p.x-b.x,p.y-b.y)?a:b)
  s.sparks=s.sparks.filter(f=>++f.age<14)
  if (s.tick-s.lastHit>58) s.combo=0
  const actors=[p,...live]
  for (const u of actors) {
    u.walking=u.guard=false
    if (u.stun) {u.stun--;continue}
    if (u.move && ++u.move.frame>=u.move.end) u.move=null
    if (u.move) continue
    const cpu=u!==p, v=cpu?p:near
    const dx=v.x-u.x, dy=v.y-u.y
    let x=input.dx, y=s.duel?0:input.dy
    if (cpu) {
      u.dir=Math.sign(dx)||u.dir
      const close=Math.abs(dx)<36*scale && Math.abs(dy)<=depth
      if (close) swing(u,true,true,scale)
      else {
        u.x+=Math.abs(dx)>29*scale?Math.sign(dx)*(s.duel?1.05:.64):0
        u.y+=Math.abs(dy)>1?Math.sign(dy)*.56:0
        u.walking=true
      }
    } else {
      u.dir=(s.duel?0:x)||Math.sign(dx)||u.dir
      u.guard=input.guard
      if (u.guard) continue
      if (input.a || input.b) swing(u,input.b,false,scale)
      else {
        u.x=clamp(u.x+x*(s.duel?2:2.25),22,458)
        u.y=clamp(u.y+y*1.45,169,249)
        u.walking=!!(x||y)
      }
    }
  }
  // Separate bodies in the same lane, including at the arena boundaries.
  for (let i=0;i<actors.length;i++) {
    const u=actors[i]
    for (const v of actors.slice(i+1)) {
      if (Math.abs(v.y-u.y)>depth) continue
      const gap=23*scale, overlap=gap-Math.abs(v.x-u.x)
      if (overlap<=0) continue
      const [left,right]=u.x<=v.x?[u,v]:[v,u]
      left.x=clamp(left.x-overlap/2,22,458-gap)
      right.x=left.x+gap
    }
  }
  // Player priority resolves simultaneous contact. One strike can hit several targets once.
  for (const u of actors) {
    if (phase(u)!=='Active') continue
    const m=u.move
    for (const v of u===p?live:[p]) {
      const id=s.enemies.indexOf(v)
      if (m.hit.includes(id) || !inRange(u,v,depth)) continue
      m.hit.push(id)
      const block=v.guard && v.dir!==u.dir
      if (!block) {
        v.hp=Math.max(0,v.hp-(u===p && m.heavy?3:u===p?1:2))
        v.stun=m.heavy?22:13
        v.move=null
        if (u===p) {s.combo++;s.hits++;s.lastHit=s.tick}
        else s.combo=0
      }
      v.x=clamp(v.x+u.dir*(block?4:m.heavy?32:8),22,458)
      s.sparks.push({x:v.x-10*u.dir,y:v.y-26*scale,age:0,block})
      s.freeze=opt.stop
      s.event=block?'guard':'hit'
      emit?.(s.event,v.x-10*u.dir,v.y-26*scale)
    }
  }
  if (!p.hp) s.result='Knocked out'
  else if (!s.enemies.some(e=>e.hp)) s.result=s.duel?'Bout won':'Dock cleared'
}
