// Original pixel scenery, painted once per source change.
import {box,line,oval,fade,random,layer,glow,wire,ink} from './pixels.mjs'
import {W,H,strip,sea,coast} from './graphics.mjs'

const cream='#fff1ae', iron='#292443',plum='#4b3357',wine='#893e56'
function sky(g) {
  const r=random(243)
  fade(g,0,sea,'#34336c','#87508a','#e36b83','#ffac78','#ffde97')
  for(let i=0;i<104;i++) box(g,r(W),r(61),1,1,'#ffdfc494')
  glow(g,166,97,118,'#ffb34ad9')
  oval(g,166,97,39,39,'#fff5ad')
  for(let i=0;i<6;i++) box(g,126,102+6*i,80,i<2?1:2,'#ffb777')
}

function clouds(g) {
  const r=random(35)
  for(let i=0;i<24;i++) {
    const x=r(W-80),y=r(103)+12,w=r(56)+12
    if(y>54&&x<191&&x+w>125) continue
    for(let j=0;j<9;j++) {
      const u=x+r(w),h=1+Math.floor(r(9))
      box(g,u,y-h,r(16)+5,h,y<54?'#e7799077':'#ff937eaa')
      box(g,u,y,6+r(22),1,'#ffc48fcc')
    }
    box(g,x-9,y+3,w+13,1,'#ffd79794')
  }
  g.drawImage(g.canvas,0,0,W,sea,W,0,W,sea)
}

function hills(g) {
  const r=random(475)
  for(let k=0;k<3;k++) {
    const base=['#d57785','#935885','#624479'][k]
    const lit=['#f09888','#cb6982','#91537a'][k]
    let noise=0
    for(let x=0;x<strip;x++) {
      noise=noise*.78+r(3)-1.5
      const a=x*Math.PI/256
      const rise=(1+Math.cos(a*3+k*.4-.4))*12+Math.sin(a*9)*4+Math.cos(a*17)*2
      const h=Math.round(117+k*14-rise*(1-k*.18)+noise)
      box(g,x,h,1,sea-h,base)
      box(g,x,h,1,1+Math.max(0,Math.cos(a*9)*4),lit)
    }
  }
  // Distant windows follow the ridgeline along the opposite shore.
  for(let x=0;x<strip;x+=4) {
    const h=4+Math.sin(x*.055)*4+r(9)
    box(g,x,sea-h,4,h,'#493966')
    if(r()<.65) box(g,x+1,sea-h+2,1+r(2),1,cream)
  }
}

function pine(g,x,y,h) {
  box(g,x,y-h,1,h,iron)
  for(let i=0;i<h-2;i++) {
    const n=Math.floor((i%5)*.45+i*.16)
    box(g,x-n,y-h+i,1+n*2,1,i%5===0?'#443555':'#26304c')
    if(n>1) box(g,x-n,y-h+i,2,1,'#73506b')
  }
}
function village(g,x,y,n,r) {
  for(let i=0;i<n;i++) {
    const h=Math.floor(r(10))+8,w=Math.floor(r(8))+10
    box(g,x,y-h,w,h,'#a74f59')
    box(g,x+w-5,y-h,5,h,'#542e53')
    box(g,x+2,y-h-6,2,6,plum)
    for(let j=0;j<5;j++) box(g,x+j-1,y-h-j,w+2-j*2,1,j===4?'#ffaf72':wine)
    for(let k=0;k<w-5;k+=5) {
      box(g,x+1+k,y-h+2,3,4,plum)
      box(g,x+1+k,y-h+2,2,3,r()<.65?cream:'#f08c5c')
    }
    x+=w+2
  }
}
function lighthouse(g,x,y) {
  g.save()
  g.translate(x,y)
  // Rock shelf, keeper's cottage and tapering striped tower.
  const r=random(418)
  for(let i=-43;i<=43;i++) {
    const h=16-Math.floor(Math.abs(i)*.31+r(3))
    box(g,i,-h,1,h+2,iron)
    box(g,i,-h,1,2+r(5),plum)
    if(i<0) box(g,i,-h,1,1,'#ffac69')
  }
  village(g,-32,-9,1,r)
  for(let i=0;i<57;i++) {
    const w=6+Math.floor(i/14),red=i<7||i>=22&&i<36||i>=51
    box(g,-w,i-69,w*2+1,1,iron)
    box(g,1-w,i-69,w*2-1,1,red?'#df4f48':'#ffdda0')
    box(g,w-5,i-69,5,1,red?'#8b3d55':'#b27578')
    box(g,1-w,i-69,2,1,red?'#ff8554':'#fff4c7')
  }
  for(const a of [-57,-42,-29,-17]) {
    box(g,-3,a,4,6,plum)
    box(g,-2,a+1,2,4,cream)
  }
  box(g,-10,-73,21,5,iron)
  box(g,-11,-74,23,2,'#f8a665')
  box(g,-7,-87,15,14,iron)
  box(g,-5,-85,11,10,cream)
  for(let i=0;i<6;i++) box(g,-10+i,-87-i,21-i*2,1,i===5?'#ff9263':wine)
  line(g,0,-99,0,-92,iron)
  box(g,-1,-100,3,3,cream)
  for(let i=-10;i<=10;i+=4) box(g,i,-79,1,6,iron)
  box(g,-10,-79,21,1,iron)
  const beam=g.createLinearGradient(-119,0,0,0)
  beam.addColorStop(0,'#ffc18500')
  beam.addColorStop(1,'#fffac4bb')
  g.fillStyle=beam
  g.beginPath()
  g.moveTo(0,-80)
  g.lineTo(-119,-69)
  g.lineTo(-119,-43)
  g.fill()
  glow(g,0,-80,31,'#ffba42ea')
  glow(g,0,-80,13,'#fff78bee')
  box(g,-2,-83,5,6,'#fffde6')
  g.restore()
}

function crane(g,x,y,d) {
  g.save()
  g.translate(x,y)
  g.scale(d,1)
  for(const i of [-11,10]) {
    line(g,i,-2,i*.3,-35,iron,3)
    line(g,i+2,-1,i*.3+2,-35,'#e57350')
  }
  box(g,-12,-39,23,6,plum)
  line(g,0,-36,44,-65,wine,3)
  line(g,0,-35,42,-62,iron)
  for(let i=0;i<8;i++) line(g,i*5,-37-i*3.25,i*5+4,-36-i*3.25,iron)
  line(g,-11,-39,-3,-57,iron)
  line(g,-3,-57,42,-65,iron)
  line(g,-3,-57,4,-34,iron,2)
  line(g,40,-62,40,-28,iron)
  box(g,38,-30,5,4,iron)
  box(g,-10,-48,11,10,iron)
  box(g,-8,-46,8,4,'#ffbb71')
  box(g,-13,-37,23,2,'#c95c48')
  g.restore()
}

function ship(g,x,y,scale) {
  g.save()
  g.translate(x,y)
  g.scale(scale,scale)
  line(g,-2,-51,-2,-8,iron,2)
  for(let i=0;i<30;i++){
    const w=Math.floor(22*(i/30)**1.3)
    box(g,-4-w,-44+i,w,1,i>24?'#e27755':'#fff1bb')
    box(g,1,-42+i,Math.floor(i*.51),1,i<23?'#ffc97e':'#b55858')
  }
  box(g,-1,-50,10,4,'#fe5e48')
  for(let i=0;i<8;i++) box(g,-25+i,-8+i,50-2*i,1,i===0?'#ffd28b':i===3?'#d45041':iron)
  box(g,-7,-12,13,4,plum)
  box(g,-5,-11,4,2,cream)
  g.restore()
}

function quay(g,map) {
  const profile=coast(map),r=random(9727)
  for(let x=0;x<strip;x++) {
    const cell=profile[Math.floor((x%256)*profile.length/256)]
    if(!cell) continue
    const h=cell.height+Math.floor(r(3)),y=sea-h
    box(g,x,y,1,h,x%9<3?iron:'#392b52')
    box(g,x,y,1,3+r(6),cell.t===':'?'#dd865f':'#77507a')
    box(g,x,y,1,2,cell.t===':'?'#ffc57c':'#db7869')
    if(x%7===0 && (cell.t==='*'||r()<.35)) pine(g,x,y,8+Math.floor(r(10)))
  }
  for(const x of [22,500,886]) crane(g,x,sea,1)
  for(const x of [325,615]) crane(g,x,sea,-1)
  for(const x of [0,280,530,830]) village(g,x,sea-4,4,r)
  lighthouse(g,403,sea)
  lighthouse(g,945,sea)
  ship(g,224,sea,.88)
  ship(g,753,sea,1.12)
  for(const x of [112,660,792]) ship(g,x,sea,.43)
  for(let i=0;i<65;i++) {
    const x=r(strip)
    if(r()<.5) glow(g,x,sea-4,6,'#ffb84a7a')
    box(g,x,sea-4,2,1,cream)
  }
}

function near(g) {
  // Ropes and chain just in front of the camera.
  for(let x=0;x<strip;x+=128) {
    wire(g,x,264,x+128,264,17,'#11162a')
    wire(g,x,266,x+128,266,17,'#11162a')
    wire(g,x,263,x+128,263,17,'#78506a')
    box(g,x-6,257,13,32,ink)
    box(g,x-8,256,17,4,iron)
    box(g,x-6,255,13,2,'#985577')
    box(g,x-4,261,3,24,'#432c4c')
  }
  for(const x of [45,470,825]) {
    box(g,x-5,179,10,110,ink)
    box(g,x-4,179,2,110,'#744059')
    box(g,x-8,181,16,4,iron)
    box(g,x-1,163,3,19,ink)
    line(g,x,165,x+21,165,ink,2)
    line(g,x+1,175,x+14,165,ink,2)
    box(g,x+16,166,2,5,iron)
    box(g,x+11,171,13,14,iron)
    box(g,x+13,173,9,10,'#ffac56')
    box(g,x+15,174,5,8,cream)
    box(g,x+10,170,15,2,ink)
    glow(g,x+17,178,28,'#ff913ca9')
    glow(g,x+17,178,11,'#fff6ae9a')
    for(let y=215;y<239;y+=4) box(g,x-6,y,12,2,plum)
  }
  for(const x of [92,98,380,705,970]) {
    box(g,x-16,271,32,18,ink)
    box(g,x-20,269,39,5,iron)
    box(g,x-20,269,39,1,'#965578')
    line(g,x-14,275,x+11,287,plum,3)
  }
}

export function scenery(map) {
  return {sky:layer(W,sea,sky),clouds:layer(strip,sea,clouds),hills:layer(strip,sea,hills),
    quay:layer(strip,sea,g=>quay(g,map)),near:layer(strip,H,near)}
}

export function gulls(g,f) {
  for(let i=0;i<8;i++) {
    const x=555-((f*.25+i*14+(i>4?106:0)+222)%600)
    const y=43+Math.sin(i*2)*7+Math.sin(f/50+i)*4
    const flap=Math.round(Math.sin(f/6+i*2)*2)
    line(g,x-4,y-flap,x,y+1,plum)
    line(g,x,y+1,x+4,y-flap,plum)
  }
}

export function water(g) {
  const r=random(220)
  fade(g,0,H-sea,'#54c9c6','#247da0','#24537e','#193a63')
  for(let i=0;i<1240;i++) {
    const x=r(W),y=Math.pow(r(),1.2)*(H-sea)
    box(g,x,y,1+r(13),1,i%3?'#8ff1df69':'#12397059')
    if(Math.abs(x-166)<12+r(18+y*.27)) box(g,x,y,r(14),1,cream)
  }
}
