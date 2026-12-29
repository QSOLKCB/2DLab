import {create,defaults,waterY} from '../sdk/v1/effects.mjs'
import {box,line,oval,glow,ink} from './pixels.mjs'

const keys=Object.keys(defaults)
export function options(o) {
  return Object.fromEntries(keys.map(k=>[k,o[k]??defaults[k]]))
}

export function effectsLayer() {
  const sides=new WeakMap()
  return (frame,o)=>{
    if(!o.smash&&!o.ripples&&(!o.second||o.second==='off')&&(!o.weather||o.weather==='clear')) return null
    let side=sides.get(o)
    if(!side||keys.some(k=>side.settings[k]!== (o[k]??defaults[k]))) {
      side=create(options(o))
      sides.set(o,side)
    }
    return side.sample(frame)
  }
}

const wood=['#f8b668','#dd7344','#a94434','#ffdc86']
function crate(g,x,y) {
  oval(g,x,y+1,18,3,'#163350aa')
  box(g,x-13,y-25,26,26,ink)
  for(let j=0;j<4;j++) {
    box(g,x-11+j*6,y-23,5,22,wood[j%2])
    box(g,x-11+j*6,y-23,1,22,'#ffffad')
  }
  for(const sign of [-1,1]) {
    line(g,x-11,y-13-sign*10,x+9,y-13+sign*10,ink,3)
    line(g,x-10,y-13-sign*10,x+10,y-13+sign*10,wood[3],2)
    for(const dy of [-23,-4]) box(g,x+sign*9-1,dy+y,3,3,'#445373')
  }
}

export function waterPass(g,o,s) {
  const y=waterY
  if(s.height) {
    for(let i=0;i<128;i++) {
      const h=s.height[i],next=s.height[(i+1)%128],x=i*4
      if(Math.abs(h)+Math.abs(next)<.28) continue
      const v=y-h,u=y-next
      line(g,x,v+2,x+4,u+2,'#104a69aa',2)
      line(g,x,v,x+4,u,Math.abs(h)>1.6?'#fffee0':'#77f3f9cc')
      line(g,x,v+6,x+4,u+6,'#88efff75')
    }
    for(const hit of s.hits) {
      const x=hit.x
      box(g,x-3,y-1,7,1,'#f6ffdd')
      box(g,x,y-4,1,2,'#96f5ff')
    }
  }
  if(s.crate==='intact') crate(g,o.breakX,y)
  if(s.crate==='breaking') {
    const age=s.frame-o.breakAt
    if(age<12) {
      glow(g,o.breakX,y-12,34,'#ff8729aa')
      oval(g,o.breakX,y-12,14-age,14-age,'#fff3a5')
    }
    for(const p of s.fragments) {
      const d=(p.id+Math.floor(age/4))%4
      const dx=[3,2,0,-2][d],dy=[0,2,3,2][d]
      line(g,p.x-dx-2,p.y-dy-2,p.x+dx-2,p.y+dy-2,ink,5)
      line(g,p.x-dx-1,p.y-dy-1,p.x+dx-1,p.y+dy-1,wood[p.id%4],3)
    }
  }
}

export function weatherPass(g,o,s) {
  if(!s.drops.length) return
  const snow=o.weather==='snow'
  box(g,0,0,512,288,snow?'#a0cfff24':'#20245542')
  for(const {x,y,index} of s.drops) {
    if(snow) {
      const size=1+index%2
      box(g,x,y,size,size,index%3?'#ffffffcc':'#bcfdff99')
    } else line(g,x,y,x-o.wind/4,y-7,index%2?'#afebff88':'#d2fdff55')
  }
}

export const emitters={off:'Off',spray:'Water spray',sparks:'Sparks',smoke:'Smoke',rain:'Rain',
  dust:'Dust',trail:'Trail',explosion:'Explosion'}
export const panel={
  title:'Effects Foundry',scope:'Surface displacement',
  tip:'Try Storm, then step across the break. Particles sets the shared seed, wind, rate and per-emitter limit. Rain and snow land on the water. Reset clears the full mix.',
  controls:[
    ['effect','First emitter',emitters],['second','Second emitter',emitters],
    ['delay','Second starts',0,4095,1,' ticks'],
    ['weather','Weather',{clear:'Clear',rain:'Rain',snow:'Snow'}],
    ['density','Weather rate',0,8,1,' / tick'],['ripples','Simulate ripples'],
    ['smash','Breakable crate'],['breakAt','Break tick',0,4095,1,''],['breakX','Crate X',16,496,1,' px']
  ]
}

export function inspect(c,text,A,B,split) {
  function trace(s,label,y,colour) {
    const profile=s?.height
    text(label+' · '+(s?.live??0)+' particles · '+(s?.crate??'off'),8,y,colour)
    box(c,8,y+19,304,1,'#42465e')
    if(profile) for(let i=0;i<128;i++) {
      const v=Math.max(-12,Math.min(12,profile[i]*3))
      box(c,8+i*304/128,y+19-Math.max(0,v),2,Math.max(1,Math.abs(v)),colour)
    }
  }
  if(split) trace(A,'A',14,'#82dbff')
  else text('Pin A to compare waves',8,24)
  trace(B,'B',63,'#c2fa79')
  const counts=[B?.primary?.live??B?.live??0,B?.secondary?.live??0]
  const detail='Emitters '+counts.join(' + ')+' live · '+(B?.droppedTotal??0)+' dropped total\n'+
    (B?.drops?.length??0)+' weather particles · '+(B?.fragments?.length??0)+' fragments · '+(B?.hits?.length??0)+' impacts'
  document.getElementById('mixInfo').textContent=detail
  c.canvas.setAttribute('aria-label',detail)
  const peak=B?.height?.reduce((max,h)=>Math.max(max,Math.abs(h)),0)
  return peak===undefined?'B · Ripples off':'B · Peak displacement '+peak.toFixed(2)+' px'
}
