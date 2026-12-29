import {box,line,oval,fade,random,layer,glow,wire,frame,mote,burst,ink,mint,cyan,sun} from './pixels.mjs'
import {courier} from './actors.mjs'
import {roofs,finish} from './platform.mjs'

function sky(g) {
  const r=random(114)
  fade(g,0,180,'#4b4291','#ab68b2','#ff9690','#ffcf91','#fff3ae')
  for(let i=0;i<110;i++) box(g,r(480),r(65),1,1,'#ffe8db99')
  glow(g,326,88,106,'#ffbe66dd')
  oval(g,326,88,36,36,'#fff4ae')
  for(let i=0;i<3;i++) box(g,288,96+i*6,78,1+i,'#ffb474')
  for(let i=0;i<58;i++) {
    const x=r(600)-60, y=r(131)
    if(x>220 && x<370 && y<95) continue
    const w=12+r(74)
    for(let j=0;j<9;j++) {
      const dx=r(w),h=Math.floor(1+r(6))
      box(g,x+dx,y-h,7+r(35),h,y<55?'#ae68aa':'#fb9186')
      box(g,x+dx,y,8+r(24),1,y<55?'#ff9a97':'#ffda93')
    }
    box(g,x-12,y+3,w+14,1,'#ffbc96')
  }
  // A pair of distant, jagged shorelines.
  for(let k=0;k<2;k++) {
    let h=0
    for(let x=0;x<480;x++) {
      h=h*.85+r(3)-1.5
      const a=Math.round(114+19*k+Math.sin(x*.036)*12+Math.sin(x*.09+k)*4+h)
      box(g,x,a,1,181-a,k?'#ab649b':'#e28594')
    }
  }
  fade(g,168,102,'#ffcb8d','#f08c89','#965899','#4b4580')
  for(let i=0;i<820;i++) {
    const x=r(480),y=169+r(101)
    box(g,x,y,r(21)+1,1,Math.abs(x-320)<r(65)?sun:'#b85d9877')
  }
}
function district(g,k) {
  const r=random(32+k)
  const palettes=[
    ['#a55b91','#e58a99','#ffca90','#85518a'],
    ['#5d4285','#985795','#f58597','#453a77'],
    ['#282857','#49376c','#8d527f','#1c2046']
  ]
  const [base,side,lit,shade]=palettes[k]
  for(let x=-5;x<g.canvas.width;) {
    const w=Math.floor(8+r(17)+k*7),h=10+r(39)+k*9
    const y=Math.round((k===0?173:k===1?206:255)-h)
    box(g,x,y,w,275-y,base)
    box(g,x+w*.68,y,w*.32,275-y,side)
    for(let a=0;a<4;a++) {
      const dx=x+2+r(w*.48),dy=r(9)
      box(g,dx,y-dy,w*.4,dy+1,base)
      if(r()<.32) line(g,dx+2,y-dy,dx+2,y-dy-11,shade)
    }
    for(let i=1;i<w-2;i+=3) for(let j=y+3;j<265;j+=5) {
      if (r()<.48) box(g,x+i,j,2,2,r()<.15?sun:r()<.4?lit:shade)
    }
    x+=w+Math.floor(r(k===0?4:13))
  }
  if(k===0) {
    // The shoreline stops at the water.
    g.clearRect(0,169,g.canvas.width,120)
  }
  if(k===1) {
    for (const [x,y,w] of [[6,65,31],[81,101,24],[179,76,35],[420,97,27],[462,46,39],[583,79,36]]) {
      box(g,x,y,w,230-y,base)
      box(g,x+w-7,y,7,230-y,side)
      box(g,x+5,y-8,w-14,8,shade)
      box(g,x+7,y-12,6,4,base)
      line(g,x+9,y-26,x+9,y-4,base)
      box(g,x+8,y-26,3,2,sun)
      for(let j=y+4;j<200;j+=4) {
        box(g,x+2,j,w-11,2,shade)
        box(g,x+3+r(4),j,r(w-16),1,r()<.4?sun:lit)
      }
      box(g,x+w-4,y+5,2,39,lit)
      box(g,x+2,y+8,3,24,'#fc8eaa')
    }
  }
}
function girder(g,x,y,w,light) {
  const r=random(x+83)
  box(g,x+4,y+2,w-8,272-y,ink)
  for(let i=7;i<w-10;i+=14) {
    box(g,x+i,y+9,11,88,'#2d2447')
    box(g,x+i+1,y+9,1,88,'#43325c')
    for(let j=y+19;j<=269;j+=17) {
      box(g,x+i,j,11,3,ink)
      if(r()<.43) box(g,x+i+3,j-3,6,1,'#c25864')
    }
  }
  for(let j=0;j<3;j++) {
    const px=x+5+j*4
    box(g,px,y+8,3,70,'#201a38')
    box(g,px,y+10,1,70,'#58416a')
  }
  box(g,x,y,w,11,ink)
  box(g,x,y+2,w,3,'#874661')
  box(g,x,y,w,2,'#ffad6c')
  for(let i=2;i<w-4;i+=9) {
    box(g,x+i,y+2,2,3,'#432444')
    box(g,x+i,y+6,4,2,'#504063')
  }
  for(const off of [3,w-10]) {
    box(g,x+off,y+6,7,2,sun)
    if(light) glow(g,x+off+3,y+7,11,'#ff9c4688')
  }
  for(let i=0;i<w;i++) {
    if(r()<.62) continue
    const h=r(6)
    box(g,x+i,y-h,1,h,'#4e4551')
    box(g,x+i,y-h,1,1,'#dcbb62')
    if(r()<.21) {
      const drop=10+r(37)
      line(g,x+i,y+8,x+i,y+drop,'#19304a')
      for(let a=9;a<drop;a+=3) box(g,x+i-r(4),y+a,4,2,r()<.5?'#3e8375':'#26545d')
    }
  }
}
function mast(g,x,y,flag,t,light) {
  box(g,x-2,y-53,4,53,ink)
  box(g,x+1,y-53,1,50,'#98627a')
  for(let j=0;j<3;j++) {
    box(g,x-8,y-44+j*12,16,2,ink)
    box(g,x-7,y-45+j*12,6,1,'#cc847a')
  }
  if(flag) for(let i=0;i<21;i++) box(g,x+i,y-48+Math.sin(i*.33-t*.09)*2,1,13-i*.22,mint)
  const col=flag?mint:'#ff645b'
  box(g,x-1,y-57,3,4,col)
  if(light) glow(g,x,y-55,12,col+'88')
}
let layers
export function skyline(g,s,o,t,drawCourier=courier) {
  if (!layers) layers=[layer(480,270,sky),...[0,1,2].map(k=>layer(1120,270,g=>district(g,k)))]
  g.drawImage(layers[0],0,0)
  for (let i=1;i<4;i++) g.drawImage(layers[i],-Math.round(s.camera*[0,.08,.19,.48][i]*o.parallax/100),0)
  for(let j=0;j<6;j++) {
    const x=(699+j*17-t*.19%570)%570-30, y=45+j*4+Math.sin(t*.04+j)*4
    const wing=Math.round(Math.sin(t*.16+j)*2)
    line(g,x-3,y-wing,x,y,'#643c73')
    line(g,x,y,x+3,y-wing,'#643c73')
  }
  g.save()
  g.translate(-s.camera,0)
  for(let i=0;i<roofs.length;i++) {
    const [x,y,w]=roofs[i]
    if(x-s.camera>500 || x+w-s.camera< -100) continue
    const next=roofs[i+1]
    if(next) {
      wire(g,x+w-4,y+7,next[0]+4,next[1]+7,42,ink)
      wire(g,x+w-4,y+7,next[0]+4,next[1]+7,49,'#282040')
    }
    if(i%3===0) {
      mast(g,x+15,y,false,t,o.light)
      wire(g,x-75,y-62,x+15,y-43,19,ink)
      wire(g,x+15,y-43,x+w-13,y-5,2,ink)
    }
    if(i%3===1) {
      for(let j=7;j<w;j+=14) box(g,x+j,y-11,2,11,ink)
      box(g,x+5,y-12,w-10,2,'#403054')
    }
    girder(g,x,y,w,o.light)
    if(o.guides) box(g,x,y,w,1,mint)
  }
  mast(g,finish,165,true,t,o.light)
  s.gems.forEach(({x,y,got,time},i)=>{
    if(got) {
      if(t-time<15 && o.light) burst(g,x,y,t-time,sun)
      return
    }
    const h=y+Math.sin(i+t*.075)*2
    if(o.light) glow(g,x,h,19,'#ffda48bb')
    for(let a=-7;a<=7;a++) {
      const w=Math.floor((7-Math.abs(a))*.76)
      box(g,x-w-1,h+a,2*w+3,1,'#a94f44')
      box(g,x-w,h+a,2*w+1,1,'#fff496')
      if(w>1) box(g,x,h+a,w,1,'#ff8b21')
    }
    box(g,x-1,h-2,2,5,'#ffffff')
    if(o.guides) frame(g,x-13,y-5,26,36,sun)
  })
  if(s.grounded) oval(g,s.x,s.y+1,9,1,ink)
  drawCourier(g,s.x,s.y,t,s.dir,Math.abs(s.vx)>.2,!s.grounded,s)
  if(o.guides) {
    frame(g,s.x-4,s.y-24,8,24,cyan)
    line(g,s.x,s.y,s.x+s.vx*9,s.y+s.vy*5,mint)
  }
  g.restore()
  if(o.light) mote(g,t,'#fff5ac')
}
