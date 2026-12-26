import {box,frame,line,glow} from './pixels.mjs'
import {view,point,landscape,motorPool,structure,colours} from './base-art.mjs'
import {buildings,type,isBuilding,locationError,seams,hz,w as mapWidth} from './base-rules.mjs'

function circle(g,x,y,r,c) {
  g.beginPath()
  g.arc(x,y,r,0,Math.PI*2)
  g.strokeStyle=c
  g.lineWidth=1.5
  g.stroke()
}
function meter(g,x,y,w,amount,c) {
  box(g,x-w/2-1,y-1,w+2,4,'#131730')
  box(g,x-w/2,y,Math.ceil(w*amount),2,c)
}
function highlight(g,i,c) {
  const [x,y]=point(i)
  box(g,x-15,y-15,30,30,c+'55')
  frame(g,x-15,y-15,29,29,c)
}

export function battlefield(canvas) {
  const g=canvas.getContext('2d',{alpha:false})
  g.imageSmoothingEnabled=false
  const land=landscape(),vehicle=motorPool()
  function portrait(c,kind) {
    const p=c.getContext('2d')
    p.imageSmoothingEnabled=false
    if(buildings[kind]) structure(p,kind,0,22,26)
    else vehicle(p,{kind,side:0,facing:45},22,22)
  }
  // A paused board must show the exact occupied tile. Keep that pose
  // until the next move so resuming never slides a unit backwards.
  const snapped=new WeakMap()
  let lastTick,edges,sites
  function paint(s,ui,alpha,paused) {
    const t=(s.tick+alpha)/hz
    g.drawImage(land,0,0)
    for(const i of seams) {
      const [x,y]=point(i)
      glow(g,x,y-7,20,'#ffd22a72')
      const a=x+Math.round(Math.sin(t+i)*9)
      box(g,a-2,y-13,5,1,'#fffed3')
      box(g,a,y-15,1,5,'#fffed3')
    }
    if(ui.build) {
      if(lastTick!==s.tick||edges!==s.edges) {
        sites=new Set(view.order.map(c=>c.y*mapWidth+c.x).filter(i=>!locationError(s,0,i)))
        lastTick=s.tick
        edges=s.edges
      }
      for(const i of sites) highlight(g,i,'#55cc79')
      if(ui.hover>=0) highlight(g,ui.hover,sites.has(ui.hover)?'#c4ff58':'#ff4565')
    } else if(ui.hover>=0) highlight(g,ui.hover,'#fffbd7')
    for(const e of s.entities) {
      if(!ui.ids.includes(e.id)) continue
      const [x,y]=point(e.at)
      const radius=type(e).range??type(e).reach
      if(radius) {
        g.setLineDash([5,5])
        circle(g,x,y,radius*32,'#17264288')
        g.setLineDash([])
      }
      const to=e.order?.to??(e.kind==='miner'?e.mine:null)
      if(to!=null) {
        const [a,b]=point(to)
        g.beginPath()
        g.moveTo(x,y)
        g.lineTo(a,b)
        g.strokeStyle='#0e536b'
        g.setLineDash([4,4])
        g.stroke()
        g.setLineDash([])
        circle(g,a,b,10,'#b3ff4f')
      }
    }
    ui.positions.clear()
    for(const e of s.entities) {
      const d=type(e),c=colours[e.side]
      const [x,y]=point(e.at),[a,b]=point(e.prev)
      if(paused) snapped.set(e,e.at)
      else if(snapped.get(e)!==e.at) snapped.delete(e)
      const f=e.move&&!snapped.has(e)?Math.min(1,(d.pace-e.move+alpha)/d.pace):1
      const u=Math.round(a+(x-a)*f),v=Math.round(b+(y-b)*f)
      ui.positions.set(e.id,[u,v])
      if(ui.ids.includes(e.id)) {
        const r=isBuilding(e)?20:15
        circle(g,u,v,r,'#173245')
        circle(g,u,v,r+2,'#cbff68')
      }
      if(isBuilding(e)) {
        if(!e.online) g.globalAlpha=e.left ? .56 : .65
        structure(g,e.kind,e.side,x,y,t,e.facing)
        g.globalAlpha=1
        if(e.left) {
          for(const dx of [-14,13]) box(g,x+dx,y-15,2,27,'#293758')
          const h=y-14+Math.round(11+11*Math.sin(t*5))
          box(g,x-14,h,29,2,c)
          meter(g,x,y+16,28,1-e.left/(hz*d.time),c)
        } else if(!e.online) {
          box(g,x-3,y-14,7,16,'#391a36')
          box(g,x-1,y-12,3,7,'#ff9564')
          box(g,x-1,y-3,3,3,'#ff9564')
        } else if(e.queue.length) {
          const job=e.queue[0]
          meter(g,x,y+16,27,1-job.left/(hz*type(job).time),c)
        }
      } else {
        if(e.work) {
          const [mx,my]=point(e.mine)
          line(g,u,v,mx,my-3,'#996338',3)
          line(g,u,v,mx,my-3,'#fff9ac')
          glow(g,mx,my-3,8+3*Math.sin(t*23),'#fff546')
        }
        vehicle(g,e,u,v)
        if(e.work) meter(g,u,v+11,18,e.work/(3*hz),'#ffda52')
      }
      if(!isBuilding(e)||e.hp<d.hp||ui.ids.includes(e.id)) {
        meter(g,u,v-(isBuilding(e)?24:15),isBuilding(e)?30:19,e.hp/d.hp,c)
      }
    }
    for(const e of s.entities) {
      if(!e.delivery||s.tick-e.delivery.tick>=hz) continue
      const [x,y]=point(e.delivery.at),dy=Math.round((s.tick-e.delivery.tick+alpha)*3)
      g.font='bold 11px monospace'
      g.fillStyle='#152340'
      g.fillRect(x-12,y-31-dy,25,14)
      g.fillStyle='#ffde78'
      g.fillText('+'+e.delivery.load,x-9,y-20-dy)
    }
    for(const shot of s.shots) {
      const [x,y]=point(shot.from),[u,v]=point(shot.to)
      line(g,x-1,y-1,u-1,v-1,colours[shot.side],3)
      line(g,x,y,u,v,'#fff7c2')
      glow(g,u,v,15,'#ff843d')
    }
    for(const b of s.blasts) {
      const [x,y]=point(b.at),r=(s.tick-b.tick+alpha)*8
      glow(g,x,y,24,'#f55329')
      for(let j=0;j<9;j++) box(g,x+Math.cos(j*2)*r,y+Math.sin(j*2)*r,3,3,'#ffd752')
    }
    if(ui.build&&sites.has(ui.hover)) {
      g.globalAlpha=.76
      structure(g,ui.build,0,...point(ui.hover),t)
      g.globalAlpha=1
    }
    if(ui.drag) {
      const [x,y,w,h]=ui.drag
      box(g,x,y,w,h,'#c9ff8133')
      frame(g,x,y,w,h,'#e0ffa2')
    }
  }
  return {portrait,paint}
}
