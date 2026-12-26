import {box,line,oval,fade,random,layer,glow,frame,mote,burst,wire,ink,mint,cyan,sun} from './pixels.mjs'
import {fighter,ship} from './actors.mjs'
import {phase} from './combat.mjs'

function temple(g) {
  const r=random(341)
  fade(g,0,230,'#261942','#ad475e','#fa664a','#ffb060','#ffe6a2')
  glow(g,240,116,145,'#ff8a3a')
  oval(g,240,116,69,69,'#ffef99')
  for(let j=0;j<34;j++) {
    const y=r(117)+45, x=r(510)-48
    for(let a=0;a<4;a++) box(g,x+r(45),y+r(5),r(72),2,'#ff884eaa')
  }
  for(let k=0;k<3;k++) {
    let p=0
    for(let x=0;x<480;x++) {
      p=p*.9+r(5)-2.5
      const y=159+k*21-40*Math.abs(Math.cos(x*.019+k*.81))+Math.sin(x*.05)*10+p
      box(g,x,y,1,224-y,['#ce5454','#903654','#51234b'][k])
    }
  }
  for(const d of [1,-1]) {
    g.save()
    if(d===-1) {g.translate(480,0);g.scale(-1,1)}
    for(let x=12;x<150;x+=49) {
      const y=57+x*.55
      box(g,x-6,y,14,193-y,'#542042')
      for(let a=0;a<4;a++) {
        const w=16+a*3
        for(let j=-w;j<=w;j++) {
          box(g,x+j,y+a*13-Math.pow(j/w,4)*4,1,4,'#542042')
        }
        box(g,x-3,y+a*13+5,6,5,'#ff9d59')
      }
      line(g,x,y-19,x,y,'#542042')
    }
    line(g,107,26,107,61,ink)
    for(let j=-10;j<=10;j++) {
      const w=8-Math.floor(Math.abs(j)/4)
      box(g,107-w,61+j,w*2,1,j%4===0?'#c23b38':'#ff7952')
    }
    box(g,103,49,8,3,ink)
    box(g,103,71,8,3,ink)
    box(g,106,74,2,6,'#ae3342')
    box(g,28,0,22,221,ink)
    box(g,47,0,4,219,'#6a2947')
    for(let x=0;x<151;x++) {
      const h=30-x*.12+10*Math.sin(x*.025)
      box(g,x,0,1,h,ink)
      box(g,x,h+3,1,3,ink)
      if(x%9===0) box(g,x,h,3,11,ink)
    }
    g.restore()
  }
  box(g,0,187,480,5,ink)
  box(g,0,196,480,2,ink)
  for(let i=0;i<480;i+=24) box(g,i,184,5,32,ink)
  fade(g,213,57,'#be5551','#542044','#251838')
  for(let i=-20;i<43;i++) line(g,i*12,213,i*20-160,270,'#291832')
  for(const y of [214,219,227,241,263]) {
    box(g,0,y,480,2,'#351831')
    box(g,0,y+2,480,1,'#d969485e')
  }
}
function dock(g) {
  const r=random(12)
  fade(g,0,170,'#111538','#473773','#ec618d')
  for(let i=0;i<50;i++) {
    const x=r(480),y=r(75)+47,w=r(20)+8
    box(g,x,y,w,165-y,'#292954')
    for(let j=y+3;j<144;j+=4) box(g,x+2+r(6),j,r(w*.62),1,r()<.34?cyan:'#a44478')
  }
  for(const x of [26,292,407]) {
    box(g,x,39,10,113,ink)
    box(g,x-28,40,123,6,ink)
    line(g,x,17,x+95,40,ink)
    line(g,x,17,x-28,40,ink)
    box(g,x,17,4,31,ink)
    box(g,x,14,4,3,'#ff527f')
    for(let i=0;i<10;i++) {
      line(g,x+i*10-28,40,x+i*10-22,34,ink,2)
      line(g,x+i*10-22,34,x+i*10-17,40,ink,2)
    }
    box(g,x-28,34,117,2,ink)
    box(g,x+62,44,1,37,ink)
    box(g,x+69,44,1,37,ink)
    box(g,x+47,81,37,20,'#24224c')
    box(g,x+47,81,37,1,cyan)
  }
  wire(g,31,47,296,47,25,ink)
  wire(g,30,49,296,49,33,ink)
  fade(g,132,24,'#555094','#2d3069')
  for(let i=0;i<150;i++) box(g,r(480),133+r(21),r(22),1,r()<.5?'#ec648688':'#65ceff99')
  box(g,0,140,480,3,ink)
  for(let x=0;x<480;x+=22) box(g,x,139,2,22,ink)
  fade(g,155,115,'#44376a','#29274b','#12172e')
  for(let i=0;i<24;i++) line(g,i*23,155,i*48-240,270,ink)
  for(let y=159;y<270;y+=17) box(g,0,y,480,1,ink)
  for(const x of [0,67,353,419]) {
    const y=x%2?119:83
    for(let j=y;j<154;j+=36) {
      box(g,x,j,65,36,ink)
      box(g,x+2,j+2,61,32,x<200?'#29608a':'#86395b')
      for(let i=0;i<11;i++) box(g,x+3+i*5,j+4,3,28,'#212045aa')
      box(g,x,j,65,2,x<200?cyan:'#ff6479')
      box(g,x+6,j+6,10,5,sun)
    }
    for(let i=0;i<80;i++) box(g,x+r(65),159+r(106),r(12),1,x<200?'#35dfff44':'#ff427755')
  }
  for(let j=0;j<480;j+=12) line(g,j,263,j+6,255,'#eb8d48',4)
  box(g,0,267,480,3,ink)
}
const arenas=new Map()
export function arena(g,s,o,t) {
  if (!arenas.has(s.duel)) arenas.set(s.duel,layer(480,270,s.duel?temple:dock))
  g.drawImage(arenas.get(s.duel),0,0)
  if (o.light) {
    for(const x of [107,373]) glow(g,x,s.duel?61:140,54,s.duel?'#ff803f99':'#ec64ff55')
    if (s.duel) mote(g,t,'#ffa3a4',66)
    else for(let i=0;i<130;i++) {
      const x=(i*73.1-t*.46%500+500)%500,y=(i*37+t*3.2)%280
      line(g,x,y,x-2,y+9,'#7fdfff77')
    }
  }
  const actors=[s.player,...s.enemies].sort((a,b)=>a.y-b.y)
  const k=s.duel?1.6:1
  for (const u of actors) {
    if(!u.hp) continue
    const cpu=u!==s.player
    oval(g,u.x,u.y,Math.round(19*k),5,'#140f2baa')
    fighter(g,u,t,cpu,k)
    if(!s.duel) {
      box(g,u.x-13,u.y-59,26,5,ink)
      box(g,u.x-12,u.y-58,24*u.hp/u.max,3,cpu?'#ff695b':mint)
    }
    if(o.guides) {
      frame(g,u.x-10,u.y-40*k,20,40*k,cyan)
      if(!s.duel) frame(g,u.x-10,u.y-o.depth,20,2*o.depth,mint)
      if(u.move) {
        const w=u.move.reach
        frame(g,u.dir===1?u.x:u.x-w,u.y-33*k,w,15*k,phase(u)==='Active'?'#ff5252':sun)
      }
    }
  }
  if (s.duel) {
    for (const u of actors) {
      const cpu=u!==s.player, x=cpu?260:24
      box(g,x-2,14,200,11,ink)
      box(g,x,16,196,7,'#4c3155')
      const w=196*u.hp/u.max
      box(g,cpu?x+196-w:x,16,w,7,cpu?'#ff7961':mint)
      if(o.timeline && u.move) {
        const m=u.move
        for(let i=0;i<m.end;i++) {
          box(g,x+i*3,30,2,4,i<m.start?sun:i<m.start+4?'#ff625b':cyan)
        }
        box(g,x+m.frame*3,28,2,8,'#ffffff')
      }
    }
  }
  for (const f of s.sparks) {
    if(o.light) glow(g,f.x,f.y,34,'#ff914685')
    burst(g,f.x,f.y,f.age,f.block?cyan:'#ff5e46')
  }
}
function cosmos(g) {
  const r=random(145)
  fade(g,0,270,'#090f2e','#452478','#16143d')
  for(let i=0;i<300;i++) {
    const x=r(480),y=214-x*.4+r(80)-40
    glow(g,x,y,14+r(54),r()<.5?'#c038851c':'#693be42a')
  }
  for(let i=0;i<500;i++) box(g,r(480),r(270),1,1,'#dedcff99')
  glow(g,325,110,130,'#ce8dff91')
  const planet=layer(164,164,c=>{
    for(let j=-80;j<=80;j++) {
      const w=Math.floor(Math.sqrt(6400-j*j))
      const c1=j<-58?'#ffbd9d':j<-26?'#f48298':j<8?'#c8558c':'#593177'
      box(c,81-w,81+j,w*2,1,c1)
      for(let a=0;a<4;a++) {
        const dx=r(w*2)
        box(c,81-w+dx,81+j,Math.min(2*w-dx,r(42)),1,'#ffbd9d44')
      }
    }
    c.globalCompositeOperation='source-atop'
    oval(c,120,121,103,103,'#27194abf')
  })
  g.save()
  g.translate(325,110)
  g.rotate(-.3)
  for(const back of [true,false]) {
    for(let j=0;j<18;j++) {
      for(let i=0;i<=480;i++) {
        const a=i*Math.PI/480
        box(g,Math.cos(a)*(115+j),Math.sin(a)*(22+.22*j)*(back?-1:1),1,1,
          ['#eba9d3','#915c9d','#3d2563','#794f92','#ffdbb6'][Math.floor(j/4)])
      }
    }
    if(back) g.drawImage(planet,-81,-81)
  }
  g.restore()
}
let space
export function orbit(g,s,o,t) {
  space??=layer(480,270,cosmos)
  g.drawImage(space,0,0)
  for(let i=0;i<93;i++) {
    const w=i%4+1
    box(g,480-(i*19+t*w*.37)%480,i*73%270,w,1,'#ccedffaa')
  }
  for(const e of s.ships) {
    ship(g,e.x,e.y,t,true,o.light)
    if(o.guides) frame(g,e.x-10,e.y-10,20,20,sun)
  }
  for(const b of s.shots) {
    box(g,b.x-10,b.y-1,11,3,'#26d4ff')
    box(g,b.x-6,b.y,8,1,'#ffffff')
  }
  for(const b of s.bullets) {
    if(o.light) glow(g,b.x,b.y,12,'#ff223899')
    oval(g,b.x,b.y,4,4,ink)
    oval(g,b.x,b.y,3,3,'#ff4249')
    oval(g,b.x,b.y,1,1,sun)
  }
  for(const f of s.bursts) burst(g,f.x,f.y,f.age,'#ff8652')
  if(s.shield && t%8<4) g.globalAlpha=.54
  ship(g,s.x,s.y,t,false,o.light)
  g.globalAlpha=1
  if (s.focus||o.guides) {
    oval(g,s.x,s.y,o.radius+1,o.radius+1,ink)
    oval(g,s.x,s.y,o.radius,o.radius,mint)
  }
}
