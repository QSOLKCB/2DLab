import Level from '../vendor/level.mjs'
import {at,paint,tiles,solid,connects,validate,floorMap} from './terrain.mjs'

// Cardinal bits run clockwise from north. These are physical edges, independent
// of inventory. The search below applies gate and exit rules separately.
export function edges(map,x,y) {
  const t=at(map,x,y)
  if(!Number.isInteger(x)||!Number.isInteger(y)||!t) throw new RangeError('Expected a tile on the map.')
  let links=0,shore=0,sand=0
  for(let d=0;d<4;d++) {
    const [dx,dy]=Level.directions[d],near=at(map,x+dx,y+dy)
    if(connects(t,near,d)) links|=1<<d
    if(!solid(t)&&near==='#') shore|=1<<d
    if((t==='.'||t==='*')&&near===':') sand|=1<<d
  }
  return {links,shore,sand}
}

// Four-connected material fill. A protected marker is a barrier to erasure.
// Traverse the original region so replacement tiles cannot expand the fill.
export function fill(map,x,y,tool) {
  if(typeof tool!=='string'||tool.length!==1||!tiles.includes(tool)) throw new RangeError('Expected a terrain tile.')
  if(!Number.isInteger(x)||!Number.isInteger(y)||!at(map,x,y)) throw new RangeError('Expected a tile on the map.')
  const target=at(map,x,y),w=map.rows[0].length
  const queue=[y*w+x],seen=new Set(queue)
  let next=map
  for(let i=0;i<queue.length;i++) {
    const p=queue[i],u=p%w,v=Math.floor(p/w)
    const changed=paint(next,u,v,tool)
    if(changed===next) continue
    next=changed
    for(const [a,b] of Level.directions) {
      const id=p+a+w*b
      if(!seen.has(id)&&at(map,u+a,v+b)===target) {
        seen.add(id)
        queue.push(id)
      }
    }
  }
  return next
}

export function navigation(map) {
  const m=validate(map),w=m.rows[0].length,h=m.rows.length,n=w*h
  const links=new Uint8Array(n)
  for(let p=0;p<n;p++) links[p]=edges(m,p%w,Math.floor(p/w)).links
  const world=Level.world(floorMap(m))
  world.edge=(p,q,d)=>links[p]&(1<<d)
  // A coordinate may be visited once per relay mask. Reaching E ends a run.
  const depth=new Int16Array(n*4).fill(-1),queue=new Uint16Array(n*4)
  const distance=new Int16Array(n).fill(-1)
  let tail=1,count=1
  queue[0]=world.start
  depth[world.start]=distance[world.start]=0
  for(let i=0;i<tail;i++) {
    const id=queue[i],p=id%n
    if(p===world.exit) continue
    for(let d=0;d<4;d++) {
      const next=Level.move(world,p,Math.floor(id/n),d)
      if(!next) continue
      const key=next.pos+next.mask*n
      if(depth[key]>=0) continue
      depth[key]=depth[id]+1
      queue[tail++]=key
      if(distance[next.pos]<0) {
        distance[next.pos]=depth[key]
        count++
      }
    }
  }
  return {w,h,links,distance,count,steps:distance[world.exit]}
}

export function compareReach(before,after) {
  const {w,h}=before
  if(w!==after.w||h!==after.h) throw new RangeError('Compare maps of equal size.')
  const lost=[],gained=[]
  for(let p=0;p<w*h;p++) {
    if(before.distance[p]>=0&&after.distance[p]<0) lost.push(p)
    if(before.distance[p]<0&&after.distance[p]>=0) gained.push(p)
  }
  return {lost,gained,cut:before.steps>=0&&after.steps<0,restored:before.steps<0&&after.steps>=0}
}
