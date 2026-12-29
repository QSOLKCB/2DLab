import {box,oval,layer,glow,wire,random,line,fade,burst,ink,cyan,sun} from './pixels.mjs'
import {fighter} from './actors.mjs'
import {clamp,world,boxes,firstActive} from './actions.mjs'

export const width=512,height=248
const floor=200
const colours={hit:'#ff696e',hurt:'#59e5ff',body:'#bba6ff',grab:'#ffb453'}
function skyline(g) {
  const r=random(125)
  fade(g,0,floor,'#15183f','#49376e','#b4578b','#fc8974','#ffa460')
  for(let i=0;i<180;i++) box(g,r(width),r(108),1,1,'#ffe8ff77')
  glow(g,256,69,104,'#ed89fc55')
  oval(g,256,72,43,43,'#ffe2bb')
  for(let y=70;y<118;y+=6) box(g,210,y,92,1+Math.floor((y-70)/12),'#ea93a9')
  for(let i=0;i<50;i++) {
    const x=r(width),y=20+r(98)
    box(g,x,y,15+r(74),1,y<65?'#ffa0cc42':'#ffaaa084')
    box(g,x+15,y+3,12+r(52),2,'#f798bb52')
  }
  for(let k=0;k<3;k++) {
    for(let x=-5;x<width;) {
      const w=Math.floor(8+r(10+k*9)),h=22+r(52)+Math.abs(256-x)*.19+12*Math.sin(x*.09)
      const y=Math.floor(176+k*14-h)
      const shade=['#80477b','#463867','#222949'][k]
      const light=['#bc6593','#654174','#3a3963'][k]
      box(g,x,y,w,200-y,shade)
      box(g,x,y,w*.35,200-y,light)
      box(g,x+4,y-5,w*.6,6,shade)
      if(r()<.6) {
        line(g,x+5,y,x+5,y-20,shade)
        box(g,x+4,y-20,2,2,'#ff96b6')
      }
      for(let j=y+3;j<181;j+=4) {
        for(let a=x+2;a<x+w-3;a+=4) if(r()<.44) box(g,a,j,2,1,r()<.5?'#ffb7769e':'#ffa3df88')
      }
      if(r()<.24) {
        box(g,x+2,y+4,2,h*.55,k===2?cyan:'#f97498')
        glow(g,x+3,y+15,20,'#ff528955')
      }
      x+=w
    }
  }
  // Haze, suspended cables and the training deck.
  fade(g,130,65,'#473c8500','#5d539790','#33265e')
  for(const d of [1,-1]) {
    g.save()
    if(d<0){g.translate(width,0);g.scale(-1,1)}
    wire(g,33,5,149,-5,39,ink)
    wire(g,22,6,181,-7,31,'#171634')
    wire(g,42,51,243,94,30,'#292346')
    for(let i=0;i<8;i++) {
      const x=62+i*14,y=8+28*Math.sin((x-32)/115*Math.PI)
      box(g,x,y,3,3,i%2?sun:'#f48980')
      glow(g,x+1,y+1,6,'#ff7b4847')
    }
    box(g,0,0,31,203,ink)
    box(g,28,0,4,200,'#3a274e')
    box(g,45,0,18,200,ink)
    box(g,53,0,10,200,'#272149')
    box(g,62,0,2,200,'#ae5274')
    for(let i=0;i<8;i++) line(g,28,i*28,50,i*28+25,ink,3)
    for(let i=0;i<7;i++) box(g,43,i*31,24,5,ink)
    for(let i=0;i<17;i++) {
      const x=i*8
      box(g,x,0,9,29-i*2,ink)
      box(g,x,26-i*2,8,2,'#44315e')
    }
    for(const [x,h] of [[91,70],[124,37]]) {
      line(g,x,0,x,h,ink)
      box(g,x-7,h-13,14,33,ink)
      for(let i=-12;i<=12;i++) {
        const w=10-Math.floor(i*i/36)
        box(g,x-w,h+i+3,w*2,1,i%4===0?'#ad395d':'#fc534e')
        box(g,x-w*.48,h+i+3,w,1,i%4===0?'#e06557':'#ffb950')
      }
      glow(g,x,h+3,33,'#ff733b99')
      box(g,x-1,h+20,3,15,'#e34c5e')
      box(g,x-4,h+21,8,3,'#ff9b59')
    }
    box(g,35,109,15,55,ink)
    for(let j=0;j<6;j++) {
      const y=119+j*7
      box(g,40,y,6,3,cyan)
      glow(g,43,y,11,'#44d7ff50')
    }
    g.restore()
  }
  for(let i=0;i<width;i+=24) box(g,i,154,4,44,ink)
  for(const y of [154,164,180,194]) {
    box(g,0,y,width,4,ink)
    box(g,0,y,width,1,'#985383')
  }
  fade(g,195,53,'#514068','#322950','#181834')
  box(g,0,195,width,2,'#ff907e')
  for(let i=-13;i<=13;i++) line(g,256+i*21,195,256+i*36,height,ink)
  for(const y of [199,205,215,229,246]) {
    box(g,0,y,width,2,ink)
    box(g,0,y+2,width,1,'#63416c')
  }
  for(let j=0;j<470;j++) {
    const x=r(width),y=197+r(49)
    box(g,x,y,2+r(16),1,Math.abs(x-256)>143?'#ee638a56':'#928afa3d')
  }
  for(let i=0;i<width;i+=16) {
    box(g,i,237,1,i%64===0?9:4,'#81d3e583')
    box(g,i,199,1,3,'#f5d798')
  }
}

export function camera(pair,mirror) {
  const span=Math.abs(pair[1].x-pair[0].x)
  const scale=Math.min(3.5,416/(span+60),184/(54-Math.min(0,pair[0].y,pair[1].y)))
  const centre=(pair[0].x+pair[1].x)/2,sign=mirror?-1:1
  const x=n=>width/2+(n-centre)*scale*sign
  const y=n=>floor+n*scale
  function rect(bounds) {
    const [u,v,w,h]=bounds
    return [Math.min(x(u),x(u+w)),y(v),w*scale,h*scale]
  }
  function local(actor,u,v) {
    return [Math.round(((u-x(actor.x))/(sign*scale))*actor.dir),Math.round((v-y(actor.y))/scale)]
  }
  return {x,y,scale,sign,rect,local}
}

// Pick in fighter coordinates. A corner is always anchored at its opposite
// corner, even on the mirrored opponent. The same bounds apply to text edits.
export function dragBox(original,start,point,mode) {
  const [x,y,w,h]=original,[u,v]=point
  if(mode==='move') return [clamp(x+u-start[0],-28,60-w),clamp(y+v-start[1],-54,-h),w,h]
  if(mode==='draw') {
    const l=clamp(Math.min(start[0],u),-28,57),t=clamp(Math.min(start[1],v),-54,-3)
    return [l,t,clamp(Math.max(start[0],u)-l,3,60-l),clamp(Math.max(start[1],v)-t,3,-t)]
  }
  const [a,b]=mode,dx=u-start[0],dy=v-start[1]
  const right=a===x?clamp(x+w+dx,a+3,60):a, left=a===x?a:clamp(x+dx,-28,a-3)
  const bottom=b===y?clamp(y+h+dy,b+3,0):b, top=b===y?b:clamp(y+dy,-54,b-3)
  return [left,top,right-left,bottom-top]
}
export function handle(r,[u,v],radius) {
  const [x,y,w,h]=r
  for(const a of [x,x+w]) for(const b of [y,y+h]) {
    if(Math.abs(a-u)<=radius&&Math.abs(b-v)<=radius) return [2*x+w-a,2*y+h-b]
  }
  return u>=x&&u<=x+w&&v>=y&&v<=y+h?'move':'draw'
}

function outline(g,rect,type,selected,ghost=false) {
  const [x,y,w,h]=rect,colour=colours[type]
  g.save()
  g.fillStyle=colour+(ghost?'0a':selected?'35':'22')
  g.fillRect(x,y,w,h)
  if(ghost) g.setLineDash([4,3])
  g.lineWidth=selected?2:1.3
  g.strokeStyle=colour
  g.strokeRect(x,y,w,h)
  if(selected) for(const a of [x,x+w]) for(const b of [y,y+h]) {
    box(g,a-3.5,b-3.5,7,7,ink)
    box(g,a-2.5,b-2.5,5,5,'#fffcdf')
  }
  g.restore()
}

export function stageMove(p,a,scale) {
  const m=p.moves[a.id],f=m?.frames[a.frame-1]
  return f?{start:1,frame:f.live?1:a.frame<firstActive(m)?0:5,
    reach:(f.hit[0]+f.hit[2])*scale,handY:Math.round(f.hit[1]+f.hit[3]/2)}:null
}

export function actionStage(canvas) {
  const background=layer(width,height,skyline)
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  return function draw(p,state,{mirror,guides,selection}) {
    const {tick,events,contact}=state
    const pair=state.pair.map((a,i)=>contact?.side===i?contact.pose:a)
    const cam=camera(pair,mirror)
    g.drawImage(background,0,0)
    for(const a of pair) oval(g,Math.round(cam.x(a.x)),floor+1,Math.round(cam.scale*16),5,'#121027b5')
    const zones=[]
    for(const [i,a] of pair.entries()) {
      const m=p.moves[a.id],f=m?.frames[a.frame-1]
      const dir=a.dir*cam.sign,k=cam.scale
      const x=cam.x(a.x),y=cam.y(a.y)
      const move=stageMove(p,a,k)
      if(state.held===i&&!contact) {
        const target=pair[1-i]
        move.reach=((target.x-a.x)*a.dir+5)*k
        move.handY=Math.round(target.y-17)
      }
      const actor={...a,x,y,move,dir,hp:1}
      g.save()
      if(a.rotation) {
        const middle=y-20*k
        g.translate(x,middle)
        g.rotate(a.rotation*cam.sign)
        g.translate(-x,-middle)
      }
      fighter(g,actor,tick,i===1,k)
      g.restore()
      if(!guides || (!contact&&state.held>=0&&state.held!==i)) continue
      const {hurt,hit}=boxes(p,a)
      zones.push([cam.rect(hurt),i?'body':'hurt',selection===(i?'body':'hurt')])
      const showAttack=hit&&(!a.result||contact?.side===1-i)
      if(showAttack||selection==='hit'&&i===0) {
        zones.push([cam.rect(hit??world(f.hit,a)),m.kind==='throw'?'grab':'hit',selection==='hit'&&i===0,!hit])
      }
      box(g,x-5,y,11,1,sun)
      box(g,x,y-4,1,9,sun)
    }
    for(const e of events) if(['Hit','Slam','Block','Grab'].includes(e.type)) {
      const b=pair[1-e.side]
      burst(g,cam.x(b.x),cam.y(b.y)-cam.scale*(e.type==='Slam'?2:25),2,e.type==='Block'?cyan:'#ff9e53')
    }
    for(const zone of zones.sort((a,b)=>Number(a[2])-Number(b[2]))) outline(g,...zone)
    return cam
  }
}
