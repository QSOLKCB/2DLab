import {create,hz} from '../sdk/v1/physics.mjs'
import {deck,W} from './graphics.mjs'
import {box,line,oval,ink} from './pixels.mjs'

export const defaults={rig:'off',launch:240,load:1,gravity:600,bounce:80,grip:30,vectors:true}
const floor=deck+6
const names={off:'Off',transfer:'Impact',swing:'Pendulum',slide:'Slide',drop:'Drop'}
export const experiment={
  title:'Rigid bodies',scope:'Energy and momentum',
  tip:'Find the first impact, then step back. Pin A and change the mass or bounce in B. Cyan shows velocity, gold marks impacts. The deck is fixed in the camera view.',
  controls:[
    ['rig','Dock test',names],['launch','Launch speed',0,600,10,' px/s'],
    ['load','Orange mass',.5,5,.5,' kg'],['gravity','Gravity',0,1200,50,' px/s²'],
    ['bounce','Restitution',0,100,5,'%'],['grip','Friction',0,100,5,'%'],['vectors','Velocity and contacts']
  ]
}

export function setup(o) {
  const bodies=[]
  const add=(x,y,vx,vy=0,anchor)=>bodies.push({x,y,vx,vy,anchor,radius:14,mass:bodies.length?1:o.load})
  if(o.rig==='swing') {
    add(225,176,.6*o.launch,.8*o.launch,{x:305,y:116})
    add(333,216,0)
  } else if(o.rig==='transfer') {
    add(210,88,o.launch)
    add(350,88,0)
  } else if(o.rig==='slide') add(194,216,o.launch)
  else if(o.rig==='drop') add(230,42,o.launch)
  else throw new RangeError('Choose a dock test')
  return {width:W,height:floor,gravity:o.gravity,friction:o.grip/100,restitution:o.bounce/100,bodies}
}

// Store each side's simulation separately. A change in presentation never resets it.
export function dockLayer() {
  const sides=new WeakMap()
  function sample(o,tick) {
    if(!o.rig||o.rig==='off') return null
    const key=[o.rig,o.launch,o.load,o.gravity,o.bounce,o.grip].join('/')
    let side=sides.get(o)
    if(!side||side.key!==key) {
      side={key,run:create(setup(o))}
      sides.set(o,side)
    }
    if(side.state?.tick!==tick) side.state=side.run.seek(tick)
    return side.state
  }
  function paint(g,o,tick) {
    const state=sample(o,tick)
    if(!state) return
    for(const [i,b] of state.bodies.entries()) {
      const {x,y,angle,anchor}=b
      if(anchor) {
        line(g,anchor.x-1,0,anchor.x-1,anchor.y,ink,3)
        line(g,anchor.x,0,anchor.x,anchor.y,'#e5a363')
        line(g,anchor.x-1,anchor.y,x-1,y,ink,3)
        line(g,anchor.x,anchor.y,x,y,'#ffdd89')
        oval(g,anchor.x,anchor.y,6,6,ink)
        oval(g,anchor.x,anchor.y,4,4,'#ffbf55')
        box(g,anchor.x-1,anchor.y-1,3,3,ink)
      }
      oval(g,x,floor,12,2,'#21183075')
      oval(g,x,y,14,14,ink)
      oval(g,x,y,12,12,i?'#23648d':'#ac4538')
      oval(g,x,y-2,12,10,i?'#5ddadd':'#ff9e42')
      oval(g,x,y,9,9,ink)
      oval(g,x,y,7,7,i?'#32689a':'#c4583c')
      for(let k=0;k<4;k++) {
        const a=angle+k*Math.PI/2
        line(g,x,y,x+10*Math.cos(a),y+10*Math.sin(a),k?'#ffeaba':'#fff',2)
      }
      oval(g,x,y,4,4,ink)
      box(g,x-1,y-1,3,3,'#ffd068')
      if(o.vectors&&Math.hypot(b.vx,b.vy)>1) {
        const ex=x+b.vx/6,ey=y+b.vy/6,a=Math.atan2(b.vy,b.vx)
        line(g,x,y,ex,ey,ink,3)
        line(g,x,y,ex,ey,'#6cffff',2)
        for(const sign of [-1,1]) line(g,ex,ey,ex-6*Math.cos(a+sign*.55),ey-6*Math.sin(a+sign*.55),'#6cffff',2)
      }
    }
    if(o.vectors) for(const hit of state.contacts) {
      const {x,y,radius}=state.bodies[hit.a]
      const u=x+hit.nx*radius,v=y+hit.ny*radius
      line(g,u-5*hit.ny,v+5*hit.nx,u+5*hit.ny,v-5*hit.nx,'#ffed71',2)
    }
  }
  return {sample,paint}
}

const fmt=n=>n.toFixed(1)
export function instruments(c,text,o,tick,layer,pinned) {
  const b=layer.sample(o,tick),a=pinned&&layer.sample(pinned,tick)
  const body=b?.bodies[0]
  const items=[a,b]
  const energy=Math.max(1,...items.map(s=>s?s.kinetic+s.potential:0))
  items.forEach((s,i)=>{
    const y=i*47+15,label=i?'B':'A'
    if(!s) return text(label+(i||pinned?'  Physics off':'  Pin A to compare'),8,y+8)
    text(label+'  K '+fmt(s.kinetic)+'   U '+fmt(s.potential),8,y,i?'#c5ff92':'#8addff')
    box(c,8,y+5,304,6,'#33364a')
    const w=304*s.kinetic/energy
    if(w) box(c,8,y+5,w,6,'#7ce2ff')
    if(s.potential) box(c,8+w,y+5,304*s.potential/energy,6,'#ffc176')
    text('Momentum  '+fmt(s.px)+' , '+fmt(s.py),8,y+27)
  })
  const info=document.getElementById('rigInfo')
  const lines=[]
  if(body) {
    b.bodies.forEach((p,i)=>lines.push((i?'Teal':'Orange')+' · v ('+fmt(p.vx)+', '+fmt(p.vy)+') px/s · spin '+fmt(p.spin)+' rad/s'))
    const strongest=b.contacts.reduce((best,h)=>h.normal>(best?.normal??0)?h:best,null)
    lines.push(strongest?'Peak impulse · '+(strongest.wall??'disc pair')+' · normal '+fmt(strongest.normal)+' · tangent '+fmt(strongest.tangent):
      'No impulse this tick')
  } else lines.push('Choose a dock test to place the spools.')
  info.textContent=lines.join('\n')
  document.getElementById('rigFirst').disabled=document.getElementById('rigSave').disabled=!b
  const summary=b?b.substeps+' substeps · '+b.contacts.length+(b.contacts.length===1?' impulse':' impulses')+' · '+hz+' Hz':'Select Impact, Pendulum, Slide or Drop'
  c.canvas.setAttribute('aria-label',items.map((s,i)=>s?(i?'B':'A')+' kinetic '+fmt(s.kinetic)+', potential '+fmt(s.potential):'').join('. '))
  return summary
}
