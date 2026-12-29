import {box,line,frame,layer,glow} from './pixels.mjs'
import {visible,edges,width,base,ore,col,row} from './field.mjs'
import {downhill} from './field-paths.mjs'
import {view,ground,fleet,centre,landmarks} from './field-art.mjs'

function arrow(g,i,j) {
  const [x,y]=centre(i)
  const dx=col(j)-col(i),dy=row(j)-row(i)
  const a=x+dx*6,b=y+dy*6
  const c='#ecffcebe'
  line(g,x-dx*6,y-dy*6,a,b,c,2)
  for(const s of [-1,1]) line(g,a,b,x+dy*s*5,y+dx*s*5,c,2)
}
function guides(g,s,ids,arrows) {
  for(const p of s.group?.targets??[]) {
    const [x,y]=centre(p)
    frame(g,x-12,y-12,25,25,'#ffdf75')
    frame(g,x-11,y-11,23,23,'#ffdf75')
  }
  const goal=ids.map(id=>s.units[id]).find(u=>u.hp&&u.goal?.dist)?.goal
  if(arrows&&goal) {
    for(let i=0;i<edges.length;i++) {
      const j=downhill(edges,goal.dist,i)[0]
      if(j!==undefined) arrow(g,i,j)
    }
  }
  for(const id of ids) {
    const u=s.units[id]
    if(!u.hp||!u.goal) continue
    const points=[u.at]
    const {dist}=u.goal
    if(dist) {
      for(let i=u.at;dist[i]>0;) {
        i=downhill(edges,dist,i)[0]
        points.push(i)
      }
    } else if(u.path) points.push(...u.path)
    g.beginPath()
    for(const i of points) g.lineTo(...centre(i))
    g.lineWidth=4
    g.strokeStyle='#151d3999'
    g.stroke()
    g.lineWidth=2
    g.strokeStyle=u.role==='hauler'?'#ffdf75':'#bcff87'
    g.setLineDash([5,4])
    g.stroke()
    g.setLineDash([])
  }
}
function mist() {
  const mask=layer(view.width,view.height,()=>{})
  const g=mask.getContext('2d')
  let last,step
  const soft=layer(view.width,view.height,()=>{})
  return (ctx,s)=>{
    if(last!==s||step!==s.tick) {
      last=s
      step=s.tick
      g.clearRect(0,0,view.width,view.height)
      for(let i=0;i<edges.length;i++) if(!s.visible.has(i))
        box(g,col(i)*32,row(i)*32,32,32,s.seen.has(i)?'#1716376e':'#120e36bf')
      const out=soft.getContext('2d')
      out.clearRect(0,0,view.width,view.height)
      out.filter='blur(10px)'
      out.drawImage(mask,0,0)
    }
    ctx.drawImage(soft,0,0)
  }
}
export function stage(canvas,portraits) {
  const g=canvas.getContext('2d',{alpha:false})
  g.imageSmoothingEnabled=false
  const land=ground(),unit=fleet(),fog=mist()
  for(const [role,portrait] of Object.entries(portraits)) {
    const ctx=portrait.getContext('2d')
    ctx.imageSmoothingEnabled=false
    unit(ctx,{role,facing:45},20,20,false,1.25)
  }
  return (s,ui,alpha,t)=>{
    g.drawImage(land,0,0)
    landmarks(g,s,t)
    if(ui.fog) fog(g,s)
    if(ui.routes) guides(g,s,ui.ids,ui.arrows)
    const marker=ui.target??s.group?.goal.to
    if(marker!=null) {
      const [x,y]=centre(marker)
      for(const a of [-1,1]) for(const b of [-1,1]) {
        line(g,x+a*14,y+b*14,x+a*7,y+b*14,'#ceff72',2)
        line(g,x+a*14,y+b*14,x+a*14,y+b*7,'#ceff72',2)
      }
    }
    if(ui.hover>=0) {
      const [x,y]=centre(ui.hover)
      const colour=edges[ui.hover].length||ore.includes(ui.hover)||ui.hover===base?'#e3ff95':'#ff8076'
      frame(g,x-16,y-16,31,31,colour)
    }
    ui.positions.clear()
    for(const u of s.units) if(visible(s,u,ui.fog)) {
      const [x,y]=centre(u.at),[a,b]=centre(u.prev)
      const f=ui.fog&&u.enemy&&!s.visible.has(u.prev)?1:alpha
      const position=[Math.round(a+(x-a)*f),Math.round(b+(y-b)*f)]
      if(!u.enemy) ui.positions.set(u.id,position)
      unit(g,u,...position,ui.ids.includes(u.id))
    }
    for(const {from,to,enemy} of s.shots) {
      if(ui.fog&&(!s.visible.has(from)||!s.visible.has(to))) continue
      const [a,b]=centre(from),[x,y]=centre(to),c=enemy?'#ff4960':'#48edff'
      line(g,a-1,b-1,x-1,y-1,c,3)
      line(g,a,b,x,y,'#ffffc5')
      glow(g,x,y,16,c)
    }
    for(const w of s.wrecks) {
      if(ui.fog&&w.enemy&&!s.visible.has(w.at)) continue
      const [x,y]=centre(w.at),r=(s.tick-w.tick+alpha)*8
      glow(g,x,y,24,'#ff7634')
      for(let j=0;j<10;j++) box(g,x+r*Math.cos(j*2),y+r*Math.sin(j*2),3,3,'#ffdf84')
    }
    if(ui.drag) {
      const [x,y,w,h]=ui.drag
      box(g,x,y,w,h,'#c9ff811e')
      frame(g,x,y,w,h,'#ccff86')
    }
  }
}
