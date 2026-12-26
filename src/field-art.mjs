import {terrain,turntable,directionFrame,drawFrame} from '../sdk/v1/index.mjs'
import {box,line,oval,frame,glow,random,layer,fade} from './pixels.mjs'
import {map,col,row,width,height,base,camp,ore} from './field.mjs'

const ink='#14263b',teal='#61fff2',gold='#ffcd4a',rose='#ff5774'
export const view=terrain.projection(map,false)
export const centre=i=>view.cell(col(i),row(i)).point()
export function pick(x,y) {
  const tile=view.pick(x,y)
  return tile?tile.y*width+tile.x:-1
}
const water=t=>t==='#'||t==='='
// A jagged shoreline with a strip of sunlit grass and exposed basalt.
function rim(g,tile,d,cliff,roll) {
  const [x,y]=tile.point()
  g.save()
  g.translate(x,y)
  g.rotate(d*Math.PI/2)
  const colours=cliff?['#292d40','#58394b','#975246','#dc8750','#ffca79','#a5c866']:
    ['#5cfff2','#175167','#3c3441','#915346','#f3b96a','#d5e982']
  for(let i=-16;i<16;i+=2) {
    const n=Math.floor(roll(3)),drop=d===2?6:d===0?1:3
    const top=-16+n+(cliff?drop+3:1)
    if(!cliff) {
      box(g,i,-24+n,2,11,'#48ffe442')
      box(g,i,-20+n,2,6,'#67ffdf88')
      if(roll(1)<.4) box(g,i,-22-roll(4),3,1,'#c9fffab0')
    }
    box(g,i,-16-(cliff?0:2),2,top+20,colours[0])
    for(let k=1;k<=4;k++) {
      const start=Math.round(-16+(top+16)*(k-1)/4)
      box(g,i,start,2,top+1-start,colours[k])
    }
    box(g,i,top,2,2,colours[5])
    if(roll()<.32) box(g,i,top+2,2,roll(4),'#bbdb6a')
  }
  g.restore()
}

function tree(g,x,y,h) {
  oval(g,x+2,y,7,3,'#152f38aa')
  box(g,x-1,y-9,3,10,'#4c3238')
  for(let n=0;n<3;n++) {
    const v=y-2-n*h/4
    for(let i=0;i<h/2;i++) {
      const r=Math.floor((1-i/(h/2))*(7-n))
      box(g,x-r,v-i,r*2+1,1,['#103644','#15504a','#187063'][n])
      box(g,x-r,v-i,r+1,1,['#1a6352','#2b9562','#71bd51'][n])
      if(i%4===1) box(g,x-r-1,v-i,r,1,'#15434a')
    }
  }
  box(g,x-1,y-h-2,2,4,'#c4e56c')
}
function bridge(g,x,y,two) {
  const h=two?60:28
  y-=14
  box(g,x-1,y-1,98,h+6,'#15344b')
  for(let i=0;i<16;i++) {
    const a=x+i*6
    box(g,a,y,5,h,'#9a6452')
    box(g,a,y,5,h-4,i%3?'#c78754':'#cf965d')
    box(g,a,y,1,h-5,'#f3b56d')
    for(let j=0;j<(two?2:1);j++) {
      box(g,a,y+5+j*32,5,3,'#7044427a')
      box(g,a,y+18+j*32,5,3,'#7044427a')
    }
  }
  for(const b of [y,y+h-2]) {
    box(g,x,b,96,3,'#3a3645')
    box(g,x,b,96,1,'#a8b5b7')
    for(let j=0;j<=96;j+=24) {
      box(g,x+j-3,b-4,6,9,ink)
      box(g,x+j-2,b-4,4,5,'#71708a')
      box(g,x+j-2,b-4,4,2,'#ffda76')
    }
  }
}

export function ground() {
  return layer(view.width,view.height,g=>{
    const roll=random(983)
    fade(g,0,view.height,'#14406b','#067d96','#0d617f','#0b3458')
    for(let i=0;i<3900;i++) box(g,roll(view.width),roll(view.height),1+roll(12),1,
      i%3?'#63ffe627':'#181c482c')
    for(const tile of view.order) {
      const {t,x,y}=tile
      if(water(t)) continue
      const high=t==='H',road=t===':'
      const a=x*32,b=y*32
      box(g,a,b,32,32,high?'#86ad52':road?'#b6a966':'#589961')
      for(let j=0;j<95;j++) {
        const colour=high?'#d5e57761':road?'#f1ca7661':'#95c86a73'
        const u=a+roll(30),v=b+roll(31)
        box(g,u,v,j<23?roll(12)+2:2+roll(3),j<23?roll(7):1,j%4?colour:'#17464735')
      }
      if(road) for(const offset of [8,21]) {
        box(g,a,b+offset,32,4,'#714e462f')
        for(let j=0;j<32;j+=4) box(g,a+j,b+offset,2,4,'#624a482a')
      }
      if(t==='.'&&roll()<.5) for(let j=0;j<7;j++) {
        const left=a+roll(18)+4,top=b+roll(12)+7
        box(g,left,top,2,4,'#2b6653')
        box(g,left,top,2,2,j%2?'#dae574':'#f2bc55')
      }
    }
    for(const tile of view.order) {
      const {x,y,t}=tile
      if(water(t)) continue
      const near=[terrain.at(map,x,y-1),terrain.at(map,x+1,y),terrain.at(map,x,y+1),terrain.at(map,x-1,y)]
      near.forEach((v,d)=>{
        if(v==='#'||t==='H'&&v!=='H') rim(g,tile,d,t==='H',roll)
      })
      const [cx,cy]=tile.point()
      if(t==='*'||t==='H') for(const [dx,dy] of [[-5,-3],[6,2],[-3,11]])
        tree(g,cx+dx,cy+dy,14+Math.floor(roll(11)))
    }
    for(const y of [3,7,11]) bridge(g,320,32*y+16,y===7)
    for(const i of [base,camp]) station(g,...centre(i),i===base?teal:rose)
  })
}
function station(g,x,y,c) {
  oval(g,x+1,y+5,28,17,'#14354c99')
  for(const d of [-1,1]) {
    box(g,x+d*18-5,y-9,11,21,ink)
    box(g,x+d*18-4,y-8,9,17,'#526681')
    box(g,x+d*18-4,y-8,9,6,'#d3dde2')
    for(let j=0;j<3;j++) box(g,x+d*18-3,y+j*3,7,1,c)
  }
  box(g,x-15,y-17,31,33,ink)
  box(g,x-13,y-15,27,28,'#50617e')
  box(g,x-12,y+7,25,3,c)
  box(g,x-8,y+5,17,11,ink)
  box(g,x-7,y+6,15,2,c)
  for(let j=0;j<3;j++) box(g,x-6,y+10+j*2,13,1,'#4e596d')
  for(const [r,col,drop] of [[17,ink,0],[15,'#8999b7',-2],[14,'#e4ecf1',-4],[11,ink,-4],[8,c,-5],[5,'#29385a',-5]])
    oval(g,x,y-5+drop,r,Math.floor(r*.75),col)
  box(g,x-1,y-30,3,21,ink)
  box(g,x,y-30,1,20,'#f0ecdd')
  box(g,x-2,y-31,5,4,c)
  glow(g,x,y-30,11,c)
}

function vein(g,x,y,t) {
  oval(g,x,y+4,16,8,'#1f3448a0')
  for(const [dx,dy,h] of [[-8,3,16],[1,0,22],[9,6,17],[-3,9,14]]) {
    const a=x+dx,b=y+dy
    for(let j=0;j<h;j++) {
      const r=Math.min(5,Math.floor(j*.84),h-j)
      box(g,a-r-1,b-h+j,r*2+3,1,'#5b3640')
      box(g,a-r,b-h+j,r*2+1,1,j<h/2?'#ffea7b':'#e06c22')
      box(g,a-r,b-h+j,r+1,1,j<h/2?'#fffecb':'#ffbf38')
    }
    box(g,a-1,b-h,3,2,'#fffbe5')
  }
  glow(g,x,y-6,25,'#ffca3944')
  const a=Math.round(Math.sin(t*2)*11),b=Math.round(Math.cos(t)*4)
  box(g,x+a-2,y-15+b,5,1,'#ffffff')
  box(g,x+a,y-17+b,1,5,'#ffffff')
}

// Bake once through SDK v1. Recolour the material accents for each role
// without changing the rectangles or the shared pivot.
export function fleet() {
  const ships={}
  for(const [role,name,tint] of [['scout','Kestrel VTOL',teal],['hauler','Breaker tank',gold],['raider','Mantis walker',rose]]) {
    const mesh=turntable.model(name)
    const {metadata,images}=turntable.atlas(turntable.bake(mesh,
      {count:8,size:32,elevation:60,depth:false,normal:false}),{pivot:{x:16,y:16}})
    const pixels=images.colour
    const rgb=[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16))
    for(let n=0;n<pixels.length;n+=4) if(pixels[n+3]) {
      const [r,g,b]=pixels.subarray(n,n+3)
      if(r>g*1.4||g>r*1.4||role==='raider'&&r>80)
        rgb.forEach((v,k)=>pixels[n+k]=v*(Math.max(r,g,b)/250))
    }
    const sheet=layer(metadata.width,metadata.height,g=>g.putImageData(new ImageData(pixels,metadata.width),0,0))
    ships[role]={metadata,sheet,tint}
  }
  return function paint(g,u,x,y,selected=false,scale=1) {
    const {metadata,sheet,tint}=ships[u.role]
    if(selected) {
      oval(g,x,y,16,14,'#19352f77')
      ring(g,x,y,16,'#152544',3)
      ring(g,x,y,16,'#c1ff72',1.7)
    }
    oval(g,x+1,y+5,12,8,'#17273f9c')
    drawFrame(g,sheet,directionFrame(metadata,u.facing),x,y,{scale})
    if(u.cargo) {
      frame(g,x-4,y-4,8,8,'#633047')
      box(g,x-3,y-3,7,7,gold)
      box(g,x-2,y-3,3,3,'#fffcd2')
    }
    if(u.max) {
      box(g,x-10,y-18,20,4,ink)
      box(g,x-9,y-17,Math.ceil(18*u.hp/u.max),2,tint)
      if(u.work) box(g,x-9,y+14,u.work*3,2,'#ffee84')
    }
  }
}
function ring(g,x,y,r,c,w) {
  g.lineWidth=w
  g.strokeStyle=c
  g.beginPath()
  g.arc(x,y,r,0,2*Math.PI)
  g.stroke()
}

export function landmarks(g,s,t) {
  for(let j=0;j<64;j++) {
    const x=(j*131+t*8)%view.width,y=j*113%view.height
    if(map.rows[Math.floor(y/32)][Math.floor(x/32)]==='#')
      box(g,x,y,3+Math.sin(t+j)*2,1,'#9dffeb96')
  }
  for(const i of ore) {
    if(i===ore[0]&&!s.remaining) continue
    vein(g,...centre(i),t)
  }
  for(const i of [base,camp]) {
    const [x,y]=centre(i),c=i===base?teal:rose
    const a=t*1.7
    line(g,x,y-10,x+Math.cos(a)*11,y-10+Math.sin(a)*8,c)
  }
}
