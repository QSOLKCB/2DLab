// Solid discs in screen coordinates. Linear units are px/s, spin is clockwise rad/s.
export const hz=60,limit=4095
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
function number(v,min,max,key) {
  if(!Number.isFinite(v)||v<min||v>max) throw new RangeError('Invalid '+key)
  return v
}
function check(o,keys) {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))
    throw new TypeError('Expected an object with keys from '+keys.join(', '))
}

function prepare(options) {
  check(options,['width','height','gravity','friction','restitution','bodies'])
  const {width=512,height=288,gravity=0,friction=0,restitution=1,bodies}=options
  number(width,32,4096,'width')
  number(height,32,4096,'height')
  number(gravity,0,1800,'gravity')
  number(friction,0,1,'friction')
  number(restitution,0,1,'restitution')
  if(!Array.isArray(bodies)||!bodies.length||bodies.length>8) throw new RangeError('Expected 1–8 discs')
  let fixed=false
  const discs=[]
  for(const body of bodies) {
    check(body,['x','y','radius','mass','vx','vy','angle','spin','anchor'])
    const {x,y,radius:r,mass=1,vx=0,vy=0,angle=0,spin=0,anchor}=body
    number(r,4,Math.min(64,width/4,height/4),'radius')
    number(x,r,width-r,'x')
    number(y,r,height-r,'y')
    number(mass,.25,10,'mass')
    number(vx,-1200,1200,'vx')
    number(vy,-1200,1200,'vy')
    number(spin,-60,60,'spin')
    number(angle,-2*Math.PI,2*Math.PI,'angle')
    if(discs.some(b=>Math.hypot(x-b.x,y-b.y)<r+b.radius)) throw new RangeError('Overlapping discs')
    const b={x,y,radius:r,mass,vx,vy,spin,angle}
    if(anchor!==undefined) {
      check(anchor,['x','y'])
      if(fixed) throw new RangeError('Only one rod per world')
      fixed=true
      const ax=number(anchor.x,0,width,'anchor x'),ay=number(anchor.y,0,height,'anchor y')
      const length=Math.hypot(x-ax,y-ay)
      number(length,r,Math.min(ax,ay,width-ax,height-ay)-r,'rod length')
      b.anchor={x:ax,y:ay,length}
      constrain(b)
    }
    discs.push(b)
  }
  return {width,height,gravity,friction,restitution,discs}
}

// Keep the centre on the circle and remove radial velocity. Spin is independent.
function constrain(b) {
  const a=b.anchor,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
  const nx=d?dx/d:1,ny=d?dy/d:0
  const radial=b.vx*nx+b.vy*ny
  b.x=a.x+nx*a.length
  b.y=a.y+ny*a.length
  b.vx-=radial*nx
  b.vy-=radial*ny
}
function drift(b,dt) {
  b.angle+=b.spin*dt
  if(!b.anchor) {
    b.x+=b.vx*dt
    b.y+=b.vy*dt
    return
  }
  const {x,y,length}=b.anchor,dx=b.x-x,dy=b.y-y
  const w=(dx*b.vy-dy*b.vx)/(length*length)
  const c=Math.cos(w*dt),s=Math.sin(w*dt)
  b.x=x+dx*c-dy*s
  b.y=y+dx*s+dy*c
  b.vx=-w*(b.y-y)
  b.vy=w*(b.x-x)
}

// Project a unit impulse onto a rod's tangent before computing effective mass.
function response(b,nx,ny) {
  if(!b) return 0
  if(!b.anchor) return 1/b.mass
  const {x,y,length}=b.anchor
  return (((b.x-x)*ny-(b.y-y)*nx)/length)**2/b.mass
}
function push(b,x,y,tangent) {
  b.vx+=x/b.mass
  b.vy+=y/b.mass
  b.spin-=2*tangent/(b.mass*b.radius)
  if(b.anchor) constrain(b)
}

function advance(world) {
  const {discs,width,height,gravity,friction,restitution}=world
  const contacts=[]
  let substeps=0,remaining=1/hz,changed=false
  // Repeated passes propagate a supporting impulse through a stack.
  const passes=Math.max(4,2*discs.length**2)
  const active=[]
  const radius=Math.min(...discs.map(b=>b.radius))
  function contact(i,j,nx,ny,depth,wall) {
    if(depth < -1e-9) return
    const a=discs[i],b=discs[j]
    const inv=response(a,nx,ny)+response(b,nx,ny)
    if(inv<1e-12) return
    if(depth>1e-9) {
      changed=true
      // Leave the constrained path unchanged when a free disc can separate.
      const share=a.anchor?0:b?.anchor?1:(1/a.mass)/inv
      a.x-=nx*depth*share
      a.y-=ny*depth*share
      if(b) {
        b.x+=nx*depth*(1-share)
        b.y+=ny*depth*(1-share)
      }
    }
    const closing=(a.vx-(b?.vx??0))*nx+(a.vy-(b?.vy??0))*ny
    if(closing<=1e-9) return
    // Suppress gravity-driven micro-bounces at resting contacts.
    const e=closing<Math.abs(ny)*gravity/hz?0:restitution
    changed=true
    const normal=(1+e)*closing/inv
    push(a,-normal*nx,-normal*ny,0)
    if(b) push(b,normal*nx,normal*ny,0)
    const slip=((b?.vy??0)-a.vy)*nx-((b?.vx??0)-a.vx)*ny-a.spin*a.radius-(b?b.spin*b.radius:0)
    const inertia=response(a,-ny,nx)+response(b,-ny,nx)+2/a.mass+(b?2/b.mass:0)
    const tangent=clamp(-slip/inertia,-friction*normal,friction*normal)
    push(a,tangent*ny,-tangent*nx,tangent)
    if(b) push(b,-tangent*ny,tangent*nx,tangent)
    // Accumulate solver passes for the same contact within this substep.
    const key=i*12+(j??(nx<0?8:nx>0?9:ny<0?10:11))
    const prior=active[key]
    if(prior) {
      prior.normal+=normal
      prior.tangent+=tangent
    } else {
      active[key]={a:i,b:j,wall,nx,ny,normal,tangent,closing,substep:substeps}
      contacts.push(active[key])
    }
  }
  while(remaining>1e-12) {
    // Re-evaluate after every collision. Light discs can leave much faster.
    let speed=gravity*remaining
    for(const b of discs) speed=Math.max(speed,Math.hypot(b.vx,b.vy)+gravity*remaining)
    const dt=Math.min(remaining,1/(4*hz),radius*.25/speed)
    remaining-=dt
    substeps++
    for(const b of discs) {
      b.vy+=gravity*dt
      if(b.anchor) constrain(b)
      drift(b,dt)
    }
    active.length=0
    for(let pass=0;pass<passes;pass++) {
      changed=false
      for(let i=0;i<discs.length;i++) {
        const a=discs[i],r=a.radius
        for(let j=i+1;j<discs.length;j++) {
          const b=discs[j],dx=b.x-a.x,dy=b.y-a.y,size=r+b.radius
          if(dx*dx+dy*dy>(size+1e-9)**2) continue
          const d=Math.hypot(dx,dy)
          contact(i,j,d?dx/d:1,d?dy/d:0,size-d,null)
        }
        if(!a.anchor) {
          contact(i,null,-1,0,r-a.x,'left')
          contact(i,null,1,0,a.x+r-width,'right')
          contact(i,null,0,-1,r-a.y,'top')
          contact(i,null,0,1,a.y+r-height,'bottom')
        }
      }
      if(!changed) break
    }
  }
  return {contacts,substeps}
}

function observe(world,tick,events) {
  let px=0,py=0,kinetic=0,potential=0
  for(const b of world.discs) {
    px+=b.mass*b.vx
    py+=b.mass*b.vy
    kinetic+=b.mass*((b.vx*b.vx+b.vy*b.vy)/2+(b.radius*b.spin)**2/4)
    potential+=b.mass*world.gravity*(world.height-b.y-b.radius)
  }
  return structuredClone({tick,bodies:world.discs,px,py,kinetic,potential,...events})
}

export function create(options) {
  const world=prepare(options)
  let tick=0,events={contacts:[],substeps:0}
  const cache=[structuredClone({discs:world.discs,events})]
  function seek(to) {
    if(!Number.isInteger(to)||to<0||to>limit) throw new RangeError('Expected tick 0–4095')
    const index=Math.min(Math.floor(to/60),cache.length-1)
    if(to<tick||tick<index*60) {
      const saved=structuredClone(cache[index])
      world.discs=saved.discs
      events=saved.events
      tick=index*60
    }
    while(tick<to) {
      events=advance(world)
      if(++tick===cache.length*60) cache.push(structuredClone({discs:world.discs,events}))
    }
    return observe(world,tick,events)
  }
  return {seek,step:()=>seek(Math.min(tick+1,limit)),get tick(){return tick}}
}
