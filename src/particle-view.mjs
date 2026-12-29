import {box,line,oval} from './pixels.mjs'
import {create} from './particles.mjs'

const water=['#66cfec','#a1f7ff','#fffbd7','#c4ffef']
const fire=['#ff6339','#ffae43','#ffe868','#fff9ca']
const ash=['#402a54','#594575','#826080','#b27a89']
const sand=['#ec9853','#ffbf74','#ffd589','#ffdfaa']

// The two sides of the wipe have independent pools. Rebuild only when an
// emitter setting changes. The timeline can visit frames in either order.
export function particleLayer() {
  const systems=new WeakMap()
  return function paint(g,frame,o,bx,by,feet,state,effect=o.effect) {
    if(!state) {
      const {seed,limit,rate,wind}=o
      let system=systems.get(o)
      const prev=system?.settings
      if(!prev||prev.effect!==effect||prev.seed!==seed||prev.limit!==limit||prev.rate!==rate||prev.wind!==wind) {
        system=create({effect,seed,limit,rate,wind})
        systems.set(o,system)
      }
      state=system.sample(frame)
    }
    g.save()
    for(let i=0;i<state.live;i++) {
      const p=state.items[i],f=p.fade,n=p.variant&3
      const age=1-f
      let x=p.x,y=p.y
      g.globalAlpha=Math.min(1,f*2)
      if(effect==='rain') {
        x=(x%512+512)%512
        g.globalAlpha=.32+n*.13
        line(g,x,y,x-p.vx*1.3,y-p.vy*1.3,water[n])
      } else if(effect==='spray') {
        x+=bx
        y+=by+11*o.size
        if(f<.1) box(g,x-2,y,5,1,water[n])
        else if(n===3) line(g,x,y,x-p.vx*.8,y-p.vy*.8,water[n])
        else box(g,x,y,n===2?2:1,n===0?1:2,water[n])
      } else if(effect==='dust'||effect==='smoke') {
        const smoke=effect==='smoke'
        const radius=1+Math.floor(age*(smoke?8:3))
        x+=smoke?bx:145
        y+=smoke?by-11*o.size:feet-1
        g.globalAlpha=f*(smoke ? .34 : .55)
        oval(g,Math.round(x),Math.round(y),radius,smoke?radius:Math.ceil(radius/2),
          smoke?ash[n]:sand[n])
      } else if(effect==='trail') {
        x+=154-11*o.scale
        y+=feet-26*o.scale
        g.globalAlpha=f*.85
        box(g,x,y,Math.ceil(6*f),1+(n%2),n===0?'#ff4565':fire[n])
      } else {
        const burst=effect==='explosion'
        x+=burst?350:bx
        y+=burst?86:by-11*o.size
        if(burst&&p.age<5&&p.index===0) oval(g,x,y,12-p.age*2,12-p.age*2,'#fff5c5')
        g.globalAlpha=f
        line(g,x,y,x-p.vx*(burst?2:1),y-p.vy*(burst?2:1),'#ff563b')
        g.globalAlpha=Math.min(1,2*f)
        box(g,x,y,1+(n===3),1+(n===3),fire[n])
      }
    }
    g.restore()
    return state
  }
}
