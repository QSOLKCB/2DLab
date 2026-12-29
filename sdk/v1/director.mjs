// Coordinates relative to the shoulder. Positive angles turn clockwise in screen space.
export const format='qsol.2dlab.director.v1'
export const hz=60
function record(obj,keys) {
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||
    Object.keys(obj).length!==keys.length||keys.some(k=>!Object.hasOwn(obj,k)))
    throw new TypeError('Expected fields '+keys.join(', '))
}
function integer(n,min,max) {
  if(!Number.isInteger(n)||n<min||n>max) throw new RangeError('Expected integer '+min+'…'+max)
  return n
}
function forward(a,b,shoulder,elbow) {
  const joint={x:a*Math.cos(shoulder),y:a*Math.sin(shoulder)}
  const tip={x:joint.x+b*Math.cos(shoulder+elbow),y:joint.y+b*Math.sin(shoulder+elbow)}
  return {shoulder,elbow,joint,tip}
}

// Solve in the reachable annulus. At the origin choose a stable +x direction.
function inverse(a,b,bend,x,y) {
  const distance=Math.hypot(x,y)
  const d=Math.min(a+b,Math.max(Math.abs(a-b),distance))
  const elbow=bend*Math.acos(Math.max(-1,Math.min(1,(d*d-a*a-b*b)/(2*a*b))))
  const offset=d===0?0:Math.atan2(b*Math.sin(elbow),a+b*Math.cos(elbow))
  const shoulder=(distance?Math.atan2(y,x):0)-offset
  return {...forward(a,b,shoulder,elbow),error:Math.abs(distance-d)}
}

export function compile(graph,start=0) {
  record(graph,['format','upper','lower','bend','nodes'])
  const {upper:a,lower:b,bend,nodes}=graph
  if(graph.format!==format||!Array.isArray(nodes)) throw new TypeError('Expected '+format)
  integer(nodes.length,1,32)
  integer(start,0,nodes.length-1)
  integer(a,1,1024)
  integer(b,1,1024)
  if(bend!==1&&bend!==-1) throw new RangeError('Invalid elbow direction')
  const poses=Array.from(nodes,node=>{
    record(node,['x','y','next','hold','blend','ease'])
    const {x,y,next,hold,blend,ease}=node
    integer(x,-4096,4096)
    integer(y,-4096,4096)
    integer(next,0,nodes.length-1)
    integer(hold,1,600)
    integer(blend,0,600)
    if(!['linear','smooth'].includes(ease)) throw new RangeError('Invalid easing')
    return {next,hold,blend,ease,...inverse(a,b,bend,x,y)}
  })
  // One outgoing edge per node means a finite prefix followed by one cycle.
  const route=[],seen=new Map()
  let i=start,end=0
  while(!seen.has(i)) {
    seen.set(i,end)
    const {hold,blend,next}=poses[i]
    end+=hold+blend
    route.push({i,end})
    i=next
  }
  const loop=seen.get(i),period=end-loop
  function sample(tick) {
    integer(tick,0,0xffffffff)
    const at=tick<loop?tick:loop+(tick-loop)%period
    const {i:index,end:stop}=route.find(s=>s.end>at)
    const p=poses[index],q=poses[p.next],remaining=stop-at
    // The first blend tick moves off the held pose. The next node owns the endpoint.
    const u=remaining>p.blend?0:(p.blend-remaining+1)/(p.blend+1)
    const weight=p.ease==='smooth'?u*u*(3-2*u):u
    const angle=q.shoulder-p.shoulder
    const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
    return {tick,index,next:p.next,remaining,weight,error:p.error,
      ...forward(a,b,p.shoulder+turn*weight,p.elbow+(q.elbow-p.elbow)*weight)}
  }
  return {loop,period,sample}
}
