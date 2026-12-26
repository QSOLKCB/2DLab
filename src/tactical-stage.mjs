import {box,line,glow,oval,burst} from './pixels.mjs'
import {motorPool} from './base-art.mjs'
import {arenas,cell,spec,watchers,sight,canFire,zone} from './tactical.mjs'
import {views,offset,point,diamond,cargo,background,cyan,red,gold,violet} from './tactical-art.mjs'

const ink='#0b142a',lime='#c3ff74'
function tag(g,x,y,label,c) {
  g.font='bold 10px monospace'
  g.textAlign='center'
  const w=Math.ceil(g.measureText(label).width/2)+3
  box(g,x-w,y-9,2*w,13,ink)
  g.fillStyle=c
  g.fillText(label,x,y+1)
}
function ribbon(g,points,c) {
  g.beginPath()
  for(const p of points) g.lineTo(...p)
  g.lineWidth=4
  g.strokeStyle='#14122aaa'
  g.stroke()
  g.lineWidth=2
  g.strokeStyle=c
  g.stroke()
}
function unit(g,u,x,y,selected,focus,t) {
  const c=u.side?red:cyan
  const v=y-19
  const d=spec(u)
  box(g,x-13,v-1,26,5,ink)
  box(g,x-12,v,24,3,'#733047')
  box(g,x-12,v,Math.ceil(24*u.hp/d.hp),3,c)
  for(let j=1;j<d.hp;j++) box(g,x-12+j*24/d.hp,v,1,3,'#10192a65')
  if(u.watch) {
    // Eye marker stays visible even after the squad has spent all its AP.
    diamond(g,x,v-6,8,ink,c)
    box(g,x-1,v-7,3,3,c)
  } else if(selected||focus) {
    const k=v-6+Math.round(Math.sin(t*4)*1.4)
    for(let j=0;j<5;j++) box(g,x-5+j,k-4+j,11-2*j,1,selected?lime:gold)
  } else if(!u.side) for(let j=0;j<u.ap;j++) box(g,x-11+j*6,v+5,4,2,lime)
}

export function stage(canvas) {
  const g=canvas.getContext('2d',{alpha:false})
  g.imageSmoothingEnabled=false
  const draw=motorPool(),maps=[]
  function portrait(el,u) {
    const p=el.getContext('2d')
    p.imageSmoothingEnabled=false
    draw(p,{...u,facing:90},18,18)
  }
  function paint(s,ui,t,frame) {
    const board=s.board,{tiles,edges}=arenas[board],pos=i=>point(board,i)
    const order=views[board].order
    maps[board]??=background(board)
    g.drawImage(maps[board],0,0)
    g.save()
    g.translate(0,offset)
    const selected=!frame&&!s.result&&s.side===0?s.units[ui.id]:null
    const p=selected?ui.preview:null,enemyWatch=watchers(s,0)
    for(const i of zone) {
      const [x,y]=pos(i)
      diamond(g,x,y,20,null,Math.sin(t*3)>.2?'#ffe4ff':'#daabff')
    }
    if(selected) for(const tile of order) {
      const i=cell(tile.x,tile.y)
      if(!edges[i].length) continue
      const [x,y]=tile.point()
      if(ui.sight) {
        const hit=sight(board,selected,i)
        if(hit.damage) diamond(g,x,y,22,hit.cover>=0?'#ffbd5555':'#6cf7ee45','#7ceaeaab')
        else if(hit.inRange&&i!==selected.at) diamond(g,x,y,22,'#16102988')
      } else if(ui.paths.has(i)) {
        diamond(g,x,y,22,'#41deee47','#6fdde2a0')
        diamond(g,x,y,2,'#96eeed')
      }
      if(enemyWatch.some(e=>sight(board,e,i).damage)) {
        diamond(g,x,y,20,'#ff225532','#ff779c')
        for(let a=-8;a<=8;a+=8) line(g,x+a-5,y+5,x+a+5,y-5,'#ff798f')
      }
    }
    if(p?.route) {
      ribbon(g,[selected.at,...p.route].map(pos),p.shots.length?red:lime)
      for(const i of p.route) diamond(g,...pos(i),4,lime,ink)
    }
    if(p?.to>=0) diamond(g,...pos(p.to),24,'#fff6ca44',p.error?red:'#fffcf1')
    const labels=[]
    for(const tile of order) {
      const i=cell(tile.x,tile.y)
      if(tiles[i]==='#') continue
      let [x,y]=tile.point()
      if(tiles[i]==='H'||tiles[i]==='*') {
        // Fade a foreground stack if it would hide the vehicle one
        // diagonal behind it. The footprint still blocks movement and fire.
        const high=tiles[i]==='H'
        if(high&&s.units.some(e=>e.hp&&e.at===cell(tile.x-1,tile.y-1))) g.globalAlpha=.34
        cargo(g,x,y,high)
        g.globalAlpha=1
        continue
      }
      const u=s.units.find(e=>e.at===i&&e.hp)
      if(!u) continue
      const focus=frame?.id===u.id
      if(focus&&frame.kind==='move') {
        const [a,b]=pos(frame.from)
        x=Math.round(a+(x-a)*frame.progress)
        y=Math.round(b+(y-b)*frame.progress)
      }
      const colour=u.side?red:cyan
      const chosen=selected===u
      diamond(g,x,y,22,colour+'42',chosen?lime:colour)
      if(chosen||focus) diamond(g,x,y,24,null,chosen?lime:gold)
      if(u.watch) glow(g,x,y,22,colour+'aa')
      if(!u.side&&!u.ap&&!u.watch&&!focus) g.globalAlpha=.74
      draw(g,u,x,y-5)
      g.globalAlpha=1
      labels.push({u,x,y,chosen,focus})
    }
    for(const {u,x,y,chosen,focus} of labels) {
      unit(g,u,x,y,chosen,focus,t)
      if(selected&&u.side&&canFire(selected)&&sight(board,selected,u.at).damage)
        tag(g,x+17,y-9,'−'+sight(board,selected,u.at).damage,gold)
    }
    if(p?.hit) {
      const {block,cover,damage}=p.hit
      const [x,y]=pos(block<0?p.to:block)
      ribbon(g,[pos(selected.at),[x,y]],damage?gold:red)
      if(block>=0) {
        line(g,x-4,y-5,x+4,y+3,red,2)
        line(g,x-4,y+3,x+4,y-5,red,2)
      } else if(cover>=0) diamond(g,...pos(cover),22,null,gold)
    }
    if(p?.shots) for(const shot of p.shots) {
      const [x,y]=pos(shot.to)
      ribbon(g,[pos(s.units[shot.id].at),[x,y]],red)
      tag(g,x,y-5,'−'+shot.hit.damage,red)
    }
    if(frame?.kind==='fire') {
      const [x,y]=pos(frame.from),[u,v]=pos(frame.to),k=frame.progress
      if(k<.45) {
        line(g,x,y-5,u,v-5,s.units[frame.id].side?red:cyan,3)
        line(g,x+1,y-4,u+1,v-4,'#ffffce')
        glow(g,x,y-5,15,'#ffdc72')
      }
      glow(g,u,v-5,22-k*13,'#fe5843')
      burst(g,u,v-5,k*6,gold)
      tag(g,u,Math.round(v-23-k*12),(frame.reaction?'WATCH ':'')+'−'+frame.damage,gold)
    } else if(frame?.kind==='watch') tag(g,...pos(s.units[frame.id].at),'WATCH',violet)
    g.restore()
  }
  return {paint,portrait}
}
