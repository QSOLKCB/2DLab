import {terrain} from '../sdk/v1/index.mjs'
import {box,line,oval,glow,random,layer,fade,wire} from './pixels.mjs'
import {arenas,cell,col,row,zone,centre} from './tactical.mjs'

// Project the deck at a single height. Stacks rise from these same footprints.
export const views=arenas.map(({map})=>terrain.projection({...map,rows:map.rows.map(r=>r.replaceAll('H','.'))},true))
export const offset=34
export const point=(board,i)=>views[board].cell(col(i),row(i)).point()
export function pick(board,x,y) {
  const tile=views[board].pick(x,y-offset)
  return tile&&tile.t!=='#'?cell(tile.x,tile.y):-1
}
export const cyan='#66efff',red='#ff667f',gold='#ffd16e',violet='#ccafff'
const ink='#10152c'
export function diamond(g,x,y,r,fill,edge) {
  if(fill) for(let j=-r/2;j<=r/2;j++) {
    const n=r-Math.abs(j)*2
    box(g,x-n,y+j,n*2+1,1,fill)
  }
  if(edge) for(const d of [-1,1]) {
    line(g,x,y-r/2,x+d*r,y,edge)
    line(g,x+d*r,y,x,y+r/2,edge)
  }
}
function cube(g,x,y,r,h,top,left,right,edge) {
  for(let j=0;j<=r;j++) {
    const v=y-h+r/2-j/2
    box(g,x-j,v,1,h+1,left)
    box(g,x+j,v,1,h+1,right)
  }
  diamond(g,x,y-h,r,top,edge)
}
function crane(g,x,y,dir,c) {
  const tip=x+dir*72
  box(g,x-26,y-8,45,9,c)
  for(const a of [-1,1]) {
    line(g,x+14*a,y-5,x,y-48,c,4)
    line(g,x,y-71,x+a*44,y-46,c)
  }
  box(g,x-2,y-70,5,43,c)
  box(g,x-7,y-55,15,20,c)
  box(g,x-4,y-49,9,3,gold)
  line(g,x-dir*44,y-46,tip,y-46,c,4)
  for(let j=-43;j<70;j+=8) {
    line(g,x+dir*j,y-53,x+dir*(j+4),y-46,c)
    line(g,x+dir*(j+4),y-46,x+dir*(j+8),y-53,c)
  }
  line(g,x-dir*44,y-54,tip,y-54,c,2)
  line(g,tip,y-46,tip,y-14,c)
  box(g,tip-2,y-18,5,6,c)
  line(g,x,y-70,tip,y-53,c)
  box(g,x-1,y-72,3,2,'#ff7751')
  glow(g,x,y-72,7,'#ff862e99')
}
function harbour(g,night,roll) {
  const sky=night?['#100e3a','#4a468a','#ec788c']:['#713f85','#ff9167','#ffd582']
  fade(g,0,76,...sky)
  const sun=night?'#f6eafa':'#fffdb0',x=night?484:136
  glow(g,x,44,78,night?'#59eeff69':'#ffb846')
  oval(g,x,44,25,25,sun)
  for(let i=0;i<75;i++) box(g,roll(624),roll(65),roll(48),1+roll(2),i%2?'#ffdbe539':'#702b5e24')
  for(let d=0;d<2;d++) for(let u=-4;u<624;) {
    const w=6+Math.floor(roll(24)),h=6+Math.floor(roll(d?19:35))
    const c=d?'#292244':night?'#4e3e76':'#a84e62'
    box(g,u,76-h,w,h,c)
    if(roll()<.5) box(g,u+3,72-h,3,5,c)
    for(let k=0;k<12;k++) box(g,u+roll(w-2),77-h+roll(h),2,1,roll()<.5?'#ffc26c9f':'#fc94874c')
    u+=w
  }
  crane(g,49,75,1,'#261e40')
  crane(g,570,75,-1,'#261e40')
  fade(g,76,307,...(night?['#524581','#20385b','#101634']:['#b7525e','#614262','#334064','#141833']))
  for(let j=0;j<4000;j++) {
    const v=roll(305)
    const u=roll(624),ray=Math.abs(u-x)<roll(52+v*.25)
    box(g,u,76+v,2+roll(16),1,ray?(night?'#62caff61':'#ffc16684'):j%2?'#120f3b55':'#e995b037')
  }
  for(const [a,b] of [[21,135],[576,153],[46,265],[540,256],[370,359]]) {
    oval(g,a,b+4,9,3,'#1c1837')
    box(g,a-6,b-2,12,6,'#d14934')
    box(g,a-3,b-7,6,5,ink)
    box(g,a-1,b-9,3,4,gold)
    glow(g,a,b-8,11,'#ff9c40ae')
    for(let j=0;j<8;j++) box(g,a-2+roll(4),b+7+3*j,4,1,'#ffc65077')
  }
  for(const [a,d] of [[0,1],[624,-1]]) {
    const b=a+d*122
    for(let j=0;j<150;j++) {
      box(g,a+d*j,291+j*.48,2,85,'#171930')
      box(g,a+d*j,299+j*.48,2,12,'#424061')
      if(j%9<4) box(g,a+d*j,299+j*.48,2,4,'#efa15c')
    }
    crane(g,a+d*41,322,d,'#101529')
    box(g,b-3,318,7,62,ink)
    box(g,b-4,316,9,4,'#ffbc62')
    glow(g,b,316,16,'#ff9640a1')
    wire(g,Math.min(a,b),318,Math.max(a,b),318,15,ink)
  }
}

// The distant water and deck are static. Units and obstacles interleave
// in projection order so a foreground crate masks the proper vehicle edge.
export function background(board) {
  const view=views[board],roll=random(1141+board)
  return layer(view.width,380,g=>{
    harbour(g,board===1,roll)
    g.translate(0,offset)
    for(const tile of view.order) {
      if(tile.t==='#') continue
      const [x,y]=tile.point(),i=cell(tile.x,tile.y)
      const rim=tile.x===11||tile.y===11
      if(rim) {
        cube(g,x,y+23,24,23,ink,'#373453','#1f203a')
        for(const d of [-1,1]) {
          for(const h of [4,15,20]) line(g,x,y+12+h,x+d*24,y+h,'#0e152d',2)
          for(let k=0;k<24;k+=6) {
            box(g,x+d*k,y+14-k/2,3,10,'#51516d')
            box(g,x+d*k,y+15-k/2,3,2,k%12?gold:'#f07a39')
          }
        }
      }
      const active=zone.includes(i)
      const base=board?['#394766','#364567','#425273']:['#67556a','#64556b','#706075']
      diamond(g,x,y,24,active?'#665397':base[Math.floor(roll(3))],'#2a2944')
      diamond(g,x,y,22,null,active?'#a88cee':'#b6b7e02c')
      for(let p=0;p<15;p++) box(g,x-10+roll(20),y-5+roll(10),1+roll(5),1,p%3?'#1a13241f':'#fffffc21')
      for(const d of [-1,1]) box(g,x+17*d,y,2,1,'#dad2d691')
      if((tile.x+tile.y)%4===0) for(let j=0;j<4;j++) line(g,x-7+j*2,y,x+j*2,y+3,'#2a294758')
      if(active) {
        diamond(g,x,y,18,null,'#ddbbff')
        if(i===centre) {
          glow(g,x,y,27,'#9852ff')
          diamond(g,x,y,12,'#e7d5ff','#ffffff')
          diamond(g,x,y,8,'#633898')
          diamond(g,x,y,4,'#fff8ff')
        }
      }
      if(tile.x===1||tile.y===1||rim) for(let j=0;j<24;j+=4) {
        const shade=j%8?gold:'#202039'
        for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
          if((b<0?(a<0?tile.x:tile.y):(a<0?tile.y:tile.x))===(b<0?1:11))
            line(g,x+a*j,y+b*(12-j/2),x+a*(j+3),y+b*(11-j/2),shade,2)
        }
      }
    }
  })
}

export function cargo(g,x,y,high) {
  const h=high?22:8
  oval(g,x+3,y+2,20,9,'#100f2490')
  cube(g,x,y,18,h,high?'#4e7691':'#ffc55f',high?'#285079':'#bc6031',high?'#1a2a52':'#763743',high?'#92c5d7':'#fff39a')
  for(const d of [-1,1]) {
    line(g,x,y+9,x+18*d,y,ink,2)
    for(let j=2;j<18;j+=4) {
      const a=x+d*j,b=y-h+10-j/2
      if(high) {
        box(g,a,b,2,h-2,'#0e1d4199')
        box(g,a+d,b,1,h-3,'#9be4ea67')
      } else line(g,a,b,a+d*3,b+4,'#38243e',2)
    }
  }
  if(high) {
    cube(g,x,y-23,14,4,'#597692','#324566','#242f52','#98d2df')
    for(let j=-3;j<=3;j+=2) line(g,x+j-5,y-29+j/2,x+j+5,y-24+j/2,'#23345b')
    box(g,x-2,y-10,5,3,ink)
    box(g,x-1,y-10,3,1,cyan)
  } else diamond(g,x,y-8,12,null,'#ff9250')
}
