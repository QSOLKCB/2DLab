import {edges} from './terrain-navigation.mjs'
import {box,random,oval,glow} from './pixels.mjs'
import {at,ramps,bridges,solid} from './terrain.mjs'
import {projection} from './terrain-grid.mjs'

const ink='#111f37'
const sides=[[0,-1],[1,0],[0,1],[-1,0]]
function shape(g,points,fill,stroke,width=1) {
  g.beginPath()
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
  if(fill){g.closePath();g.fillStyle=fill;g.fill()}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
}
const mix=([x,y],[u,v],a)=>[x+(u-x)*a,y+(v-y)*a]
const path=(g,ps,c,w)=>shape(g,ps,null,c,w)
const outline=(g,ps,c,w)=>path(g,[...ps,ps[0]],c,w)

function ocean(g,w,h) {
  const gradient=g.createLinearGradient(0,0,w*.32,h)
  ;['#123960','#126888','#158a9b','#156c8d','#16395f'].forEach((c,i)=>gradient.addColorStop(i/4,c))
  g.fillStyle=gradient
  g.fillRect(0,0,w,h)
  const roll=random(123)
  for(let i=0;i<1500;i++) {
    const x=roll(w),y=roll(h)
    box(g,x,y,2+roll(12),1,i%3?'#77ffef24':'#0a2b5426')
    if(i%9===0) box(g,x+4,y-2,5,1,'#8afff63f')
  }
}

function pine(g,x,y,s) {
  g.save()
  g.translate(Math.round(x),Math.round(y))
  g.scale(s,s)
  oval(g,1,0,8,3,'#123c475c')
  box(g,-2,-10,4,11,'#47343d')
  box(g,-1,-7,1,6,'#e8975b')
  for(let i=0;i<3;i++){
    const half=7-i,base=-4-6*i
    for(let k=0;k<6;k++) {
      const wide=half-k
      box(g,-wide,base-k*2,wide*2,2,['#12384a','#175052','#206359'][i])
      box(g,-wide+1,base-k*2,Math.max(1,wide-1),2,['#248467','#32a965','#77c852'][i])
    }
    box(g,-half+1,base-2,2,3,'#85d255')
  }
  box(g,-1,-29,2,4,'#d2ef77')
  g.restore()
}

function wood(g,{t,point}) {
  const p=t==='='?point:(u,v)=>point(v,u)
  const rect=(l,r,a,b,c)=>shape(g,[p(l,a),p(r,a),p(r,b),p(l,b)],c,c,.7)
  rect(-.5,.5,-.39,.39,'#473041')
  for(let i=0;i<5;i++) {
    const u=i/5-.5
    rect(u,u+.16,-.34,.34,i%2?'#bd6539':'#de8442')
    rect(u,u+.05,-.34,.34,'#ffd47c')
  }
  for(const v of [-.38,.38]) {
    for(const u of [-.4,.4]) {
      const [x,y]=p(u,v)
      box(g,x-2,y-6,4,9,'#412b37')
      box(g,x-1,y-6,2,7,'#a15538')
      box(g,x-2,y-7,4,2,'#ffdd99')
    }
    path(g,[-.4,0,.4].map(u=>{
      const [x,y]=p(u,v)
      return [x,y-(u?5:3)]
    }),'#663339',1.5)
  }
}

function slope(g,{t,point}) {
  const d=ramps.indexOf(t)
  const p=(u,v)=>point(...[[u,v],[-v,u],[-u,-v],[v,-u]][d])
  for(let i=0;i<5;i++) {
    const v=i/5-.5
    shape(g,[p(-.42,v),p(.42,v),p(.42,v+.19),p(-.42,v+.19)],i%2?'#bc8451':'#dca563')
    path(g,[p(-.42,v),p(.42,v)],'#ffdf8c',1)
  }
  const arrow=[p(-.26,.11),p(0,-.18),p(.26,.11)]
  path(g,arrow,'#603d34',5)
  path(g,arrow,'#fff9ad',2.5)
}

function tile(g,map,c,iso,grid,roll) {
  const {x,y,top,faces,t,point}=c
  const bridge=bridges.includes(t),ramp=ramps.includes(t)
  const adjacent=sides.map(([u,v])=>at(map,x+u,y+v))
  if(t==='#'||bridge) {
    if(adjacent.some(n=>n&&!solid(n))) {
      shape(g,top,'#37f6c537','#36e4dc20')
      for(let i=0;i<6;i++) {
        const [a,b]=point(roll(.64)-.32,roll(.64)-.32)
        box(g,a,b,roll(6)+1,1,'#99fff782')
      }
    }
    if(bridge) wood(g,c)
  } else {
    const sand=t===':',high=t==='H',magma=t==='~'
    if(iso&&!magma) faces.forEach((face,i)=>{
      shape(g,face,i?'#884c44':'#573a4a',ink,.65)
      if(high||ramp) for(let k=0;k<10;k++){
        const [a,b,e,f]=face,n=k/10,z=n+.09
        const r=roll(.7)+.14
        shape(g,[mix(a,b,n),mix(a,b,z),mix(mix(a,f,r),mix(b,e,r),z),mix(mix(a,f,r),mix(b,e,r),n)],
          i?(k%2?'#f19b58':'#c67145'):(k%2?'#af6054':'#8a4851'))
      }
    })
    const colours=sand?['#f2c56e','#ffc977','#f0b766']:high?['#bdce57','#abcc5e','#c2d766']:
      magma?['#b32f4b','#cb4244','#dd5141']:['#66b96c','#66b065','#76c36a','#70bb65']
    const tint=colours[Math.floor(roll(colours.length))]
    shape(g,top,tint,tint,.8)
    for(let i=0;i<22;i++){
      const [a,b]=point(roll(.84)-.42,roll(.84)-.42)
      box(g,a,b,1+roll(3),1+Math.floor(roll(1.4)),magma?'#ffb344':i%2?'#15464135':'#fff7ac68')
    }
    const mask=edges(map,x,y)
    top.forEach((a,i)=>{
      const b=top[(i+1)%4]
      if(mask.sand&(1<<i)) {
        // A scalloped beach follows the shared edge on the grass side.
        for(let k=0;k<6;k++) {
          const l=mix(a,b,k/6),r=mix(a,b,(k+1)/6),depth=k%2 ? .14 : .24
          shape(g,[l,r,mix(r,point(),depth),mix(l,point(),depth)],k%2?'#dbca70':'#efc76c')
        }
      }
      if(mask.shore&(1<<i)) {
        const drop=iso && (i===1||i===2)?faces[i-1].slice(2).reverse():[a,b]
        const [l,r]=drop
        path(g,drop,'#baffed',2.2)
        path(g,[a,b],sand?'#fff2a7':'#d2e575',1.5)
        for(let k=0;k<5;k++) {
          const [u,v]=mix(l,r,roll())
          box(g,u+roll(6)-3,v+roll(6)-3,1+roll(4),1,'#dcfffaca')
        }
      }
      if((high && !(mask.links&(1<<i))) || magma) {
        path(g,[a,b],magma?'#ff994e':'#7c4b3c',iso?1.2:3.2)
        if(high) path(g,[mix(a,point(),.09),mix(b,point(),.09)],'#ffe489',1.4)
      }
    })
    if(ramp) slope(g,c)
    if(t==='*') {
      const [a,b]=point()
      pine(g,a+6,b-2,.74)
      pine(g,a-5,b+3,1)
    } else if(t==='.' && roll()<.28) {
      const [a,b]=point(.22,-.12)
      for(let i=0;i<4;i++) {
        const u=a+roll(9)-5,v=b+roll(5)
        box(g,u,v-3,2,4,'#377b59')
        box(g,u,v-4,2,2,i%2?'#fff4b1':'#ff9a71')
      }
    }
  }
  if(grid) outline(g,top,t==='#'?'#87e9fb42':'#17314c50',.9)
}

// Base art is deterministic and stays cached while the scout moves.
export function landscape(g,map,view,grid,frame) {
  ocean(g,frame.w,frame.h)
  g.save()
  g.translate(frame.x,frame.y)
  g.scale(frame.k,frame.k)
  g.lineJoin='round'
  for(const c of view.order) tile(g,map,c,view.iso,grid,random((c.x+91*c.y+1)*70939))
  g.restore()
}

function flag(g,x,y,t) {
  const colour=t==='S'?'#65ffd4':'#ffda53'
  oval(g,x,y,9,4,ink)
  oval(g,x,y,7,3,colour)
  oval(g,x,y,6,2,ink)
  box(g,x-2,y-23,4,24,ink)
  box(g,x-1,y-23,1,23,'#f9ce90')
  shape(g,[[x,y-24],[x+8,y-26],[x+16,y-23],[x+16,y-12],[x+8,y-15],[x,y-13]],colour,ink,1.7)
  glow(g,x,y-24,12,colour+'95')
  box(g,x-2,y-26,4,4,'#ffffcd')
}

function diagnostics(g,view,note,mode) {
  const {field,change,edited,cut}=note
  const cell=p=>view.cell(p%field.w,Math.floor(p/field.w))
  if(mode==='changes') {
    for(const p of change?.lost??[]) shape(g,cell(p).top,'#f636607d','#ff758c',.9)
    for(const p of change?.gained??[]) shape(g,cell(p).top,'#00ffb876','#89ffdf',.9)
  } else {
    for(const c of view.order) {
      if(solid(c.t)) continue
      const p=c.y*field.w+c.x,d=field.distance[p]
      if(mode==='reach') {
        shape(g,c.top,d<0?'#932049a8':'#063a60a8')
        const [x,y]=c.point()
        g.fillStyle=d<0?'#ffc8ce':'#c1fff3'
        g.font='bold 10px monospace'
        g.fillText(d<0?'×':String(d),x-3*String(d<0?'×':d).length,y+3)
      } else {
        for(let i=0;i<4;i++) {
          const a=c.top[i],b=c.top[(i+1)%4],open=field.links[p]&(1<<i)
          const mid=mix(a,b,.5)
          if(open) path(g,[c.point(),mid],'#95fff2',2.4)
          else path(g,[mix(a,b,.22),mix(a,b,.78)],'#ff655c',2.4)
        }
      }
    }
  }
  for(const p of edited??[]) outline(g,cell(p).top,'#ffef94',2)
  for(const p of cut?.edited??[]) {
    outline(g,cell(p).top,ink,4)
    outline(g,cell(p).top,'#ff9867',2.4)
  }
}

export function overlay(g,map,view,analysis,step,route,hover,note,mode='off') {
  const {path:walk}=analysis
  const points=walk.map(([x,y])=>view.cell(x,y).point())
  g.lineJoin=g.lineCap='round'
  if(note&&mode!=='off') diagnostics(g,view,note,mode)
  if(route && points.length) {
    path(g,points,'#142d40c9',5)
    g.setLineDash([4,5])
    path(g,points,'#fff39b',2.5)
    g.setLineDash([])
    if(step) path(g,points.slice(0,step+1),'#a0ffeb',2.5)
  }
  const active=new Set()
  for(const [x,y,t] of map.marks) {
    if((t==='a'||t==='b') && walk.some(([i,j],n)=>n<=step&&x===i&&y===j)) active.add(t)
  }
  for(const [x,y,t] of map.marks) {
    const [a,b]=view.cell(x,y).point()
    if(t==='S'||t==='E') flag(g,a,b,t)
    else {
      const lit=active.has(t.toLowerCase())
      const c=lit?'#acf97e':t.toLowerCase()==='a'?'#ffbd69':'#d8abff'
      box(g,a-8,b-12,16,17,ink)
      if(t===t.toUpperCase()) {
        box(g,a-7,b-11,14,15,c)
        box(g,a-5,b-11,10,15,ink)
      } else oval(g,a,b-4,6,6,c)
      g.font='bold 12px monospace'
      g.fillStyle=t===t.toUpperCase()?c:ink
      g.fillText(t,a-3.6,b)
    }
  }
  if(points.length) {
    const [a,b]=points[step]
    const x=Math.round(a),y=Math.round(b)-1
    oval(g,x,y,9,3,'#15283e85')
    box(g,x-7,y-12,14,12,ink)
    box(g,x-5,y-15,10,16,ink)
    box(g,x-5,y-12,10,4,'#fff6d8')
    box(g,x-4,y-14,8,2,'#e0eeef')
    box(g,x-4,y-6,8,3,'#4388af')
    box(g,x-3,y-7,6,2,'#64fcff')
    box(g,x-7,y-1,5,2,ink)
    box(g,x+2,y-1,5,2,ink)
  }
  if(hover) {
    const poly=view.cell(hover.x,hover.y).top
    shape(g,poly,'#fffbd941',ink,3)
    outline(g,poly,'#fffede',1.7)
  }
}

export function swatch(canvas,t) {
  const g=canvas.getContext('2d')
  const map={rows:['###','#'+t+'#','###']}
  const c=projection(map,true).cell(1,1)
  g.clearRect(0,0,60,50)
  g.save()
  g.translate(-42,-3)
  if(t==='#'||bridges.includes(t)) {
    shape(g,c.top,'#218fa7','#64dfdb',1.5)
    box(g,64,34,9,1,'#9af5ff')
    box(g,72,38,7,1,'#9af5ff')
  }
  tile(g,map,c,true,false,random(41))
  g.restore()
}
