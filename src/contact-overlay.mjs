import {stageMove,width,height} from './action-stage.mjs'
import {fighter} from './actors.mjs'
import {maskContact} from './collision.mjs'

// A linear interpolation of rectangles sweeps the convex hull of their corners.
// Draw the two endpoint boxes and the four strips connecting matching edges.
function path(g,from,to,t,colour) {
  function corners([x,y,w,h]) {
    return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
  }
  const a=corners(from),b=corners(to)
  g.save()
  g.strokeStyle=colour
  g.fillStyle=colour+'33'
  g.setLineDash([4,3])
  g.strokeRect(...from)
  g.setLineDash([])
  g.fillRect(...from)
  for(let i=0;i<4;i++) {
    const j=(i+1)%4
    g.beginPath()
    g.moveTo(...a[i])
    g.lineTo(...a[j])
    g.lineTo(...b[j])
    g.lineTo(...b[i])
    g.fill()
  }
  g.lineWidth=2
  g.strokeRect(...from.map((v,i)=>v+(to[i]-v)*t))
  g.restore()
}

function grid(g,cam,size) {
  const stride=size*cam.scale
  g.fillStyle='#ffffff38'
  for(let x=cam.x(0)%stride;x<width;x+=stride) g.fillRect(Math.round(x),0,1,height)
  for(let y=cam.y(0)%stride;y<height;y+=stride) g.fillRect(0,Math.round(y),width,1)
}

// Rasterise the same pose at native resolution, clipped to the hurtbox.
// This measures art coverage only. No canvas pixels enter combat simulation.
let scratch
function coverage(g,cam,p,state,r) {
  if(!r.endpoint) return 0
  const [x,y,w,h]=r.hurt,[u,v,sw,sh]=r.hit
  const side=1-r.side
  const a=state.contact?.side===side?state.contact.pose:state.pair[side]
  if(!scratch) {
    const canvas=document.createElement('canvas')
    canvas.width=88
    canvas.height=54
    scratch=canvas.getContext('2d',{willReadFrequently:true})
  }
  scratch.clearRect(0,0,88,54)
  fighter(scratch,{...a,hp:1,x:a.x-x,y:a.y-y,move:stageMove(p,a,1)},state.tick,side===1)
  const rgba=scratch.getImageData(0,0,w,h).data
  const mask=new Uint8Array(w*h)
  g.fillStyle='#ffffffb8'
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    if(!rgba[4*(j*w+i)+3]) continue
    mask[j*w+i]=1
    if(x+i>=u&&x+i<u+sw&&y+j>=v&&y+j<v+sh) g.fillRect(...cam.rect([x+i,y+j,1,1]))
  }
  return maskContact({width:w,height:h,mask},x,y,
    {width:sw,height:sh,mask:new Uint8Array(sw*sh).fill(1)},u,v).count
}

export function overlay(canvas,cam,p,state,sample,settings) {
  const g=canvas.getContext('2d')
  g.save()
  if(settings.grid) grid(g,cam,settings.size)
  const counts=[]
  for(const r of sample?.attacks??[]) {
    if(settings.paths&&r.linked) {
      path(g,cam.rect(r.target),cam.rect(r.hurt),settings.part,'#64eafb')
      path(g,cam.rect(r.from),cam.rect(r.hit),settings.part,'#ffd362')
    }
    if(settings.mask) counts.push(coverage(g,cam,p,state,r))
  }
  g.restore()
  return counts
}
