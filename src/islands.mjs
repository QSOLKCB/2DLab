import {box,line,oval,fade,random,layer,glow,frame,ink,mint,cyan,sun} from './pixels.mjs'
import {centre,location,open,distance,routes,danger} from './board.mjs'

function tile(g,x,y,c,edge=false,ry=9,rx=20) {
  for(let i=-ry;i<=ry;i++) {
    const d=Math.round(rx*(1-Math.abs(i)/ry))
    if(edge) {
      box(g,x-d,y+i,2,1,c)
      box(g,x+d-1,y+i,2,1,c)
    } else box(g,x-d,y+i,d*2+1,1,c)
  }
}
function terrain(g,s) {
  const r=random(s.rts?881:277)
  const grass=s.rts?['#62af76','#72bd78','#87c876','#63af76']:['#bf6955','#cf805b','#dd925f','#cd7b51']
  const deep=s.rts?'#166c78':'#502f51'
  fade(g,0,270,...(s.rts?['#12577b','#188b98','#2fb6ae','#125780']:
    ['#371f46','#8e4051','#cb5552','#45274b']))
  for(let j=0;j<1200;j++) box(g,r(480),r(270),r(8)+1,1,j%2?'#ffffff12':'#111a3c15')
  s.tiles.forEach((v,i)=>{
    if(v==='~') return
    const [x,y]=centre(i)
    tile(g,x,y+14,s.rts?'#3fddc9':'#ff934e',false,14,29)
  })
  s.tiles.forEach((v,i)=>{
    if(v==='~') return
    const [x,y]=centre(i)
    tile(g,x,y+13,s.rts?'#c1fff0':'#ffd273',false,11,23)
    for(let j=12;j>=2;j--) tile(g,x,y+j,j===2?deep:j===3?'#754653':'#393352')
    for(let k=-18;k<=18;k++) {
      const h=9-Math.abs(k)*.45
      box(g,x+k,y+h+3,1,7+r(3),k<0?'#493553':'#764555')
      if(r()<.25) box(g,x+k,y+h+3,1,r(9),'#b26651')
    }
    tile(g,x,y+1,s.rts?'#549163':'#9f5249')
    tile(g,x,y,grass[Math.floor(r(4))])
    tile(g,x,y,'#fff0c136',true)
    for(let j=0;j<17;j++) {
      const dx=r(31)-15,dy=(r(2)-1)*(7-Math.abs(dx)*.43)
      box(g,x+dx,y+dy,1+r(2),1,j%2?'#ffefb949':'#29204c29')
    }
  })
}
function obstacle(g,x,y,forest,i) {
  oval(g,x-4,y+1,13,4,'#38203f60')
  if(forest) {
    for(const [dx,h] of [[-6,18+i%7],[4,24+i%6],[10,14]]) {
      box(g,x+dx-1,y-7,3,8,'#63374b')
      for(let j=0;j<h-3;j++) {
        const w=Math.floor((j%7)*.48+j*.16)
        box(g,x+dx-w,y-h+j,w*2+1,1,'#184357')
        box(g,x+dx,y-h+j,w+1,1,j%7>4?'#25615a':'#30895f')
        if(j%7<3) box(g,x+dx+w,y-h+j,1,1,'#b2e370')
      }
    }
  } else {
    for(const [dx,h,w] of [[-10,13,9],[-3,20+i%7,9],[6,11,7]]) {
      box(g,x+dx,y-h,w,h,'#70334a')
      box(g,x+dx+w-3,y-h,3,h,'#aa4845')
      box(g,x+dx,y-h,w,3,'#f69860')
      box(g,x+dx+2,y-h-2,w-4,2,'#ffbe71')
      box(g,x+dx+2,y-h+6,2,h-9,'#522745')
    }
  }
}
function flag(g,x,y,t,on,light) {
  const c=on?mint:'#ffda56'
  oval(g,x,y,12,5,ink)
  oval(g,x,y-2,10,4,c)
  oval(g,x,y-2,8,3,'#35415c')
  box(g,x-2,y-34,4,31,ink)
  box(g,x,y-33,1,30,'#ffe8b4')
  for(let i=0;i<16;i++) {
    const h=y-32+Math.sin(t*.09+i*.34)*1.5
    box(g,x+i,h,1,12,ink)
    box(g,x+i,h+1,1,9,c)
    if(i>4 && i<10) box(g,x+i,h+4,1,3,ink)
  }
  box(g,x-1,y-36,2,2,c)
  if(light) glow(g,x,y-35,12,c+'aa')
}
function scout(g,x,y,selected,t,light) {
  x=Math.round(x)
  y=Math.round(y)
  oval(g,x,y,11,4,'#17223c88')
  if(selected) {
    oval(g,x,y,10,4,mint)
    oval(g,x,y,8,3,'#254369')
  }
  y+=Math.round(Math.sin(t*.13))
  box(g,x-7,y-12,14,10,ink)
  box(g,x-8,y-9,16,5,ink)
  box(g,x-5,y-14,10,6,ink)
  box(g,x-4,y-13,8,4,'#fbf4da')
  box(g,x-6,y-11,12,3,'#b0cbe0')
  box(g,x-6,y-9,4,2,'#ff7e38')
  box(g,x-3,y-7,7,2,cyan)
  box(g,x+5,y-18,1,7,ink)
  box(g,x+5,y-18,2,2,sun)
  if(light) glow(g,x,y-6,8,'#78feff88')
}
const cache=new Map()
export function islands(g,s,o,t,hover,drag) {
  if(!cache.has(s.rts)) cache.set(s.rts,layer(480,270,g=>terrain(g,s)))
  g.drawImage(cache.get(s.rts),0,0)
  const range=s.rts?null:routes(s,s.units[0].at)
  const props=[]
  s.tiles.forEach((v,i)=>{
    const [x,y]=centre(i)
    if(v==='~') {
      for(let a=0;a<3;a++) box(g,x-9+a*8+Math.sin(t*.03+i)*4,y+10+a*3,5,1,'#ffefaf66')
      return
    }
    const dark=o.fog && s.units.every(u=>distance(i,u.at)>o.sight)
    if(dark) tile(g,x,y,'#15153580')
    if(v==='#') props.push({y,draw:()=>obstacle(g,x,y,s.rts,i)})
    if(v==='B' || v==='E') {
      const on=v==='E'||s.units.some(u=>u.at===i && !u.path.length)
      props.push({y,draw:()=>flag(g,x,y,t,on,o.light)})
    }
    if(!open(s,i)) return
    if(!s.rts) {
      if(o.guides && range.get(i)?.length<=o.range) {
        tile(g,x,y,'#53facc55')
        tile(g,x,y,mint,true,8,18)
      }
      if(danger(i,s.turn)) {
        tile(g,x,y,'#a51c45a6')
        for(const d of [-1,1]) line(g,x-4,y-2*d,x+4,y+2*d,'#ffe6cd',2)
      }
      if(o.next && danger(i,s.turn+1)) oval(g,x+8,y,2,2,sun)
    }
    if((hover>=0?hover:s.cursor)===i) tile(g,x,y,'#ffffff',true)
  })
  for(const u of s.units) {
    const [x,y]=location(u)
    if(o.guides && u.selected && u.path.length) {
      let from=[x,y]
      for(const n of u.path) {
        const to=centre(n)
        line(g,...from,...to,sun)
        box(g,to[0]-1,to[1]-1,3,3,sun)
        from=to
      }
    }
    props.push({y:y+.1,draw:()=>scout(g,x,y,u.selected,t,o.light)})
  }
  props.sort((a,b)=>a.y-b.y).forEach(p=>p.draw())
  if(drag && s.rts) {
    const [l,t,r,b]=drag
    box(g,l,t,r-l,b-t,'#91ffc72a')
    frame(g,l,t,r-l,b-t,mint)
  }
}
