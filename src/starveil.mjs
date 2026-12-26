import {layer,box,fade,glow,oval,random,line,sprite} from './pixels.mjs'
import {W,H,deck,core,duration,position,centre,layers,radii} from './patterns.mjs'

export const colours={fan:'#ff9642',spiral:'#ff5388',corridor:'#52dcff',bloom:'#ffc953'}
const dark='#0d0e29',lime='#bdff69'
function stars(g) {
  const r=random(725)
  fade(g,0,H,'#101132','#211644','#28194f','#101a40','#0c112e')
  glow(g,415,52,168,'#4047b16b')
  glow(g,180,118,149,'#8b358955')
  for(let i=0;i<90;i++) {
    const x=r(W),y=180-x*.24+Math.sin(x*.02)*23+r(42)
    glow(g,x,y,10+r(64),i%2?'#7964df17':'#ff67ce0c')
  }
  for(let i=0;i<1450;i++) {
    const x=r(W),y=r(H)
    box(g,x,y,1,1,['#c5c5ff76','#8886ed55','#ffacc36a','#95d0ff9c'][i%4])
    if(i%49===0) {
      box(g,x-1,y,3,1,'#d8e7ff')
      box(g,x,y-1,1,3,'#e8ddff')
      glow(g,x,y,9,'#77ccff84')
    }
  }
  // A banded ice giant and its inclined dust rings.
  const x=79,y=108,radius=54
  glow(g,x,y,104,'#984cf967')
  function rings(front) {
    for(let i=0;i<22;i++) {
      const a=73+i,b=8+i*.29
      for(let j=-a;j<=a;j++) {
        const v=b*Math.sqrt(1-(j/a)**2)*(front?1:-1)
        box(g,x+j,y+v-j*.28,1,1,i===17?'#a59cdf9e':i===8?'#f492ec98':i%5?'#7757b125':'#966fdc65')
      }
    }
  }
  rings(false)
  for(let j=-radius;j<=radius;j++) {
    const w=Math.round(Math.sqrt(radius**2-j**2))
    for(let i=-w;i<=w;i++) {
      const z=Math.sqrt(Math.max(0,radius**2-i*i-j*j))
      const shade=(i-j+.3*z)/radius
      const lat=j+i*.26-z*.17+2*Math.sin(i*.13+j*.07)
      const band=.08*Math.cos(lat*.43)+.025*Math.sin(lat*2)
      const n=Math.max(0,Math.min(6,Math.floor((shade+band+.7)*3)))
      const c=['#18163e','#21194c','#2e205e','#44246a','#603079','#8f4e96','#b473a9'][n]
      box(g,x+i,y+j,1,1,z<11&&shade>.2?'#fc94c6':c)
    }
  }
  rings(true)
  glow(g,112,66,41,'#ffb9cb66')
  oval(g,161,45,11,11,'#544080')
  oval(g,158,48,10,10,'#2f2859')
  // Broken fragments and the rails at the edge of the orbital station.
  for(let i=0;i<48;i++) {
    const x=r(160)+370,y=r(178),s=1+r(6)
    for(let j=0;j<s;j++) box(g,x-j*.4,y+j,s+r(s),1,j<2?'#735188':'#251e47')
  }
  for(const d of [-1,1]) {
    g.save()
    if(d===1){g.translate(W,0);g.scale(-1,1)}
    for(let i=0;i<7;i++) {
      const y=i*47
      box(g,0,y,6,41,'#070a20')
      box(g,4,y,1,40,'#464580')
      box(g,1,y+4,1,11,'#566da4')
      box(g,1,y+16,1,3,'#a3c8ff')
    }
    for(let i=0;i<46;i++) {
      const x=i*2,y=H-5-Math.max(0,34-i*1.3)
      box(g,x,y,2,42,'#101127')
      box(g,x,y,2,1,'#59609b')
      if(i<21) box(g,x,y+5,2,2,i%5<3?'#50aec8':'#32417d')
    }
    for(let i=0;i<25;i++) box(g,107+i*5,H-3,2,i%4?1:3,'#8194ce91')
    g.restore()
  }
}
function ring(g,x,y,r,c,phase=0,slice=1) {
  for(let i=0;i<r*7;i++) {
    const a=2*Math.PI*i/(r*7)+phase
    if(i%(r*7/8)<r*7/8*slice) box(g,x+Math.cos(a)*r,y+Math.sin(a)*r,1,1,c)
  }
}

function emitter(g,t) {
  g.save()
  g.translate(W/2,86)
  glow(g,0,0,72,'#fd40783f')
  ring(g,0,0,31,'#c47ad78e',t*.006,.55)
  ring(g,0,0,29,'#ffa68f8c',t*.006,.24)
  for(const d of [1,-1]) {
    g.save()
    g.scale(d,1)
    for(let i=0;i<37;i++) {
      const x=10+i,y=-10+Math.floor(i*.43)
      const h=3+Math.floor((37-i)*.36)
      box(g,x,y,1,h,dark)
      box(g,x,y+1,1,2,i<24?'#d980ab':'#82519d')
      box(g,x,y+4,1,h*.4,'#393267')
      if(i%9<5) box(g,x,y+h-2,1,1,'#fc6b8e')
    }
    for(const i of [19,33]) {
      box(g,i,-11,6,22,dark)
      box(g,i+1,-12,3,20,'#685692')
      box(g,i+2,-10,2,9,'#ff8c7a')
      box(g,i+1,9,4,2,'#d659ac')
    }
    g.restore()
  }
  oval(g,0,0,17,17,dark)
  ring(g,0,0,16,'#bf91ec',-t*.025,.68)
  ring(g,0,0,13,'#ea6384',t*.02,.8)
  for(let i=0;i<4;i++) {
    const a=Math.PI*.5*i+t*.025
    box(g,Math.cos(a)*21-2,Math.sin(a)*21-2,5,5,dark)
    box(g,Math.cos(a)*21-1,Math.sin(a)*21-1,3,3,'#ffc369')
  }
  oval(g,0,0,9,9,'#a3316b')
  glow(g,0,0,24,'#ff7254cc')
  oval(g,0,0,6,6,'#ff9371')
  oval(g,0,0,3,3,'#fffbd9')
  g.restore()
}

const scout=[
  '.........w.........',
  '........XwX........',
  '........XlX........',
  '.......XwlwX.......',
  '.......XwlwX.......',
  '....X.XwlllwX.X....',
  '....l.XwXcXwX.l....',
  '...XlXwlXcXlwXlX...',
  '...XwwXXcccXXwwX...',
  '..XwwlXcccccXlwwX..',
  '..XwlXXcccccXXlwX..',
  '.XwlXssXcccXssXlwX.',
  '.XlXssllXXXllssXlX.',
  'XwX.XXccXXXccXX.XwX',
  'XX....ll...ll....XX'
]
function ship(g,x,y,t,hit) {
  glow(g,x,y,24,hit?'#ff5555ba':'#a2ff4588')
  for(const d of [-1,1]) {
    box(g,x+d*2-1,y+5,2,5+t%4,'#55a7f4')
    box(g,x+d*2-1,y+5,2,4,'#96fff4')
  }
  sprite(g,scout,{X:'#0a0d22',w:'#ffffed',l:hit?'#ff6979':lime,s:'#5b65a8',c:'#1898a0'},x-9,y-9)
  oval(g,x,y,core,core,hit?'#ff4857':lime)
  oval(g,x,y,1,1,'#ffffff')
}
function projectile(kind) {
  const colour=colours[kind],r=Math.round(radii[kind])
  return layer(22,22,g=>{
    glow(g,11,11,11,colour+'66')
    oval(g,11,11,r+1,r+1,'#171032df')
    oval(g,11,11,r,r,colour)
    oval(g,11,11,1,1,'#fffee5')
  })
}

export function starveil(canvas) {
  const g=canvas.getContext('2d'),sky=layer(W,H,stars)
  const sprites=Object.fromEntries(layers.map(k=>[k,projectile(k)]))
  g.imageSmoothingEnabled=false
  return function draw({tick:t,project:p,shots,route,stats,guides,ghost}) {
    g.drawImage(sky,0,0)
    for(let i=0;i<55;i++) box(g,i*71%W,(i*89+t*.24)%H,1,2,'#bae5ff88')
    if(guides&&p.corridor.on) {
      const c=p.corridor,mid=centre(c,t)
      box(g,mid-c.width/2,deck,c.width,H-deck,'#80ff9e14')
      for(const d of [-1,1]) {
        const x=mid+d*c.width/2
        for(let j=deck;j<H;j+=9) box(g,x,j,1,5,'#95fdaeab')
        box(g,x-2,deck,5,2,lime)
      }
    }
    if(layers.some(k=>k!=='corridor'&&p[k].on)) emitter(g,t)
    for(const s of shots) {
      const age=t-s.birth+1
      const x=Math.round(s.x+s.dx*age),y=Math.round(s.y+s.dy*age)
      g.drawImage(sprites[s.kind],x-11,y-11)
    }
    const [x,y]=route[t],sample=stats.trace[t]
    const hit=sample?.gap<=0
    if(guides) {
      if(ghost) {
        const [a,b]=ghost[t]
        ring(g,a,b,8,'#bfb6ff',0,.5)
      }
      for(let i=Math.max(1,t-66);i<=t;i++) {
        line(g,...route[i-1],...route[i],i<t-30?'#88df8a66':'#baff8b96')
      }
      if(!ghost) for(let i=t+5;i<=Math.min(t+55,duration);i+=5) box(g,...route[i],2,2,'#b1fdaa9c')
      if(sample?.nearest&&(t===stats.closestTick||hit)) {
        const s=sample.nearest,u=sample.at
        const [a,b]=position(s,t-1+u),prev=route[t-1]
        const color=hit?'#ff8b83':'#fffac4'
        line(g,prev[0]+(x-prev[0])*u,prev[1]+(y-prev[1])*u,a,b,color)
        ring(g,a,b,8,color)
      }
    }
    ship(g,x,y,t,hit)
    if(guides||hit) ring(g,x,y,12,hit?'#ff596e':lime,t*.03,.65)
  }
}
