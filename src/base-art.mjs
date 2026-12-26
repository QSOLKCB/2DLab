import {terrain,turntable,directionFrame,drawFrame} from '../sdk/v1/index.mjs'
import {box,fade,frame,glow,layer,line,oval,random} from './pixels.mjs'
import {map,cell,col,row,seams} from './base-rules.mjs'

export const view=terrain.projection(map,false)
export const point=i=>view.cell(col(i),row(i)).point()
export function pick(x,y) {
  const tile=view.pick(x,y)
  return tile?cell(tile.x,tile.y):-1
}
export const colours=['#50f3ff','#ff607b']
const dark='#141c37',steel='#485578',white='#def8ff',gold='#ffcf58'

function pine(g,x,y,h) {
  oval(g,x+4,y,8,3,'#1b33566b')
  box(g,x-1,y-9,3,10,'#322d49')
  for(let i=0;i<3;i++) {
    const top=y-h+i*h/4
    for(let j=0;j<h/2;j++) {
      const r=Math.floor((5+i)*j*2/h)
      box(g,x-r,top+j,2*r+1,1,'#163657')
      box(g,x-r,top+j,r+1,1,'#217084')
      if(j<h*.31) box(g,x-r,top+j,2*r,1,j%4===3?'#81cadc':'#cefcff')
    }
  }
}
function cliff(g,tile,roll) {
  const [x,y]=tile.point()
  for(let k=-16;k<16;k+=2) {
    const v=y+10+Math.floor(roll(6)),h=27+Math.floor(roll(7))
    box(g,x+k,y-16,2,32,'#2e5375')
    box(g,x+k,v-h,2,h,roll()<.5?'#347593':'#458eaa')
    box(g,x+k,v-h,2,h-9,'#68b1c9')
    box(g,x+k,v-h,2,h-13,'#a5e3ea')
    box(g,x+k,v-h,2,h-18,'#d9faff')
    box(g,x+k,v-15,2,roll(7),'#e9fdff')
  }
}

function overpass(g,y) {
  const x=9*32,b=y*32+3
  box(g,x,b,96,31,'#0c273e')
  for(let i=0;i<12;i++) {
    box(g,x+8*i,b+1,7,24,'#627894')
    box(g,x+8*i,b+1,1,24,'#9eb7ce')
    for(const d of [4,18]) box(g,x+8*i,b+d,8,3,'#253557')
    if(i%2) box(g,x+8*i,b+12,7,1,'#e7d58d')
  }
  for(const k of [0,24]) {
    box(g,x,b+k,96,3,dark)
    box(g,x,b+k,96,1,'#b0dbe3')
    for(let j=0;j<=96;j+=24) {
      box(g,x+j-3,b+k-3,6,7,dark)
      box(g,x+j-2,b+k-2,4,2,gold)
    }
  }
}

export function landscape() {
  return layer(view.width,view.height,g=>{
    const roll=random(2718)
    fade(g,0,view.height,'#0d234d','#155884','#15759a','#132656')
    for(let j=0;j<2600;j++) box(g,roll(view.width),roll(view.height),roll(12)+1,1,j%2?'#10225455':'#75fcff44')
    for(const c of view.order) {
      if(c.t==='#'||c.t==='=') continue
      const [x,y]=c.point()
      for(let r=0;r<3;r++) {
        const w=18-r*2
        for(let d=-w;d<=w;d+=3) {
          const h=w+Math.floor(roll(4))
          const colour=['#35d8ee72','#27557a','#6fbed4'][r]
          box(g,x+d,y-h,3,h*2,colour)
          box(g,x-h,y+d,h*2,3,colour)
        }
      }
    }
    for(const c of view.order) {
      const {t}=c,[x,y]=c.point(),a=x-16,b=y-16
      if(t==='#'||t==='=') continue
      box(g,a,b,32,32,'#91c6db')
      for(let i=0;i<55;i++) {
        const u=a+roll(31),v=b+roll(31)
        box(g,u,v,1+roll(7),1+roll(4),i%4?'#b0dfec79':'#487aaf44')
      }
      if(t===':') {
        box(g,a,b+2,32,28,'#678ca8')
        box(g,a,b+4,32,24,'#83adc4')
        for(let i=0;i<32;i+=4) for(const v of [7,21])
          box(g,a+i,b+v,3,4,i%12?'#3e658067':'#537791aa')
        box(g,a+2,y,11,1,'#dcf5ef')
        box(g,a+18,y,11,1,'#dcf5ef')
      }
    }
    for(const c of view.order) {
      const [x,y]=c.point()
      if(c.t==='H') cliff(g,c,roll)
      if(c.t==='*'||c.t==='H') for(const [a,b] of [[-6,-3],[6,1],[-2,9]])
        pine(g,x+a,y+b,16+Math.floor(roll(12)))
      if(c.t==='.'&&roll()<.4) {
        line(g,x-12,y-12,x-7,y-6,'#76aaca')
        line(g,x-7,y-5,x-9,y+3,'#78aac0')
        line(g,x-7,y-5,x+6,y+9,'#d8f8f7')
      }
    }
    for(const y of [3,6,9]) overpass(g,y)
    for(const i of seams) {
      const [x,y]=point(i)
      oval(g,x+1,y+4,18,9,'#356383ab')
      oval(g,x,y+3,15,8,'#48364a')
      for(const [u,v,h] of [[-10,4,13],[1,2,20],[10,6,16],[-3,10,15]]) {
        for(let j=0;j<h;j++) {
          const r=Math.min(5,Math.floor(j*.72),h-j)
          box(g,x+u-r-1,y+v-h+j,r*2+3,1,'#904037')
          box(g,x+u-r,y+v-h+j,2*r+1,1,j<h/2?'#ffbf3f':'#ec772e')
          box(g,x+u-r,y+v-h+j,r+1,1,j<h/2?'#fff7ad':gold)
        }
      }
    }
  })
}

// Paint a bevelled module in pixel coordinates, with a visible south wall.
function block(g,x,y,w,h,roof=white,wall=steel) {
  box(g,x-1,y-1,w+2,h+6,dark)
  box(g,x,y,w,h+4,wall)
  box(g,x,y,w,h,roof)
  box(g,x,y,w,1,'#ffffffb3')
  box(g,x+w-2,y+1,2,h-1,'#29305a61')
}
function mast(g,x,y,c,t) {
  box(g,x-1,y-17,3,19,dark)
  box(g,x,y-16,1,17,white)
  for(let j=0;j<11;j++) {
    const v=y-17+Math.round(Math.sin(t*4+j*.35)*1.5)
    box(g,x+j+1,v,1,7,dark)
    box(g,x+j+1,v,1,5,c)
    box(g,x+j+1,v,1,1,white)
  }
}

export function structure(g,kind,side,x,y,t=0,angle=0) {
  const c=colours[side],trim=side?'#b7315b':'#0089bb'
  g.save()
  g.translate(x,y)
  const platform=kind==='hq'?21:15
  oval(g,3,7,platform+2,platform-4,'#1e304b82')
  block(g,-platform,-9,2*platform,18,'#6a7c93','#30354f')
  for(const u of [-platform,platform-4]) {
    box(g,u,7,4,4,dark)
    box(g,u,7,4,2,gold)
  }
  if(kind==='hq') {
    for(const a of [-19,10]) {
      block(g,a,-12,9,17)
      box(g,a+1,-8,6,7,trim)
      for(let v=0;v<3;v++) box(g,a+1,1+v*3,6,1,c)
    }
    block(g,-11,-15,22,19,'#bbcfe5')
    block(g,-8,-18,16,12,trim)
    box(g,-6,-13,12,4,dark)
    box(g,-6,-12,12,2,c)
    box(g,-7,2,14,10,dark)
    for(let i=0;i<3;i++) box(g,-6,3+3*i,12,2,i?'#505872':c)
    mast(g,-1,-16,c,t)
  } else if(kind==='plant') {
    for(const d of [-8,8]) {
      block(g,d-5,-11,10,15,trim)
      for(let j=0;j<4;j++) box(g,d-4,-9+j*3,8,1,c)
    }
    box(g,-6,-15,13,18,dark)
    for(let j=0;j<4;j++) {
      oval(g,0,1-5*j,7,4,dark)
      oval(g,0,-5*j,6,3,c)
      oval(g,0,-5*j,3,2,j===3?white:trim)
    }
    glow(g,0,-12,11+Math.sin(t*3)*2,c+'ab')
  } else if(kind==='factory') {
    block(g,-14,-13,28,18,trim)
    block(g,-11,-16,22,8)
    for(let i=0;i<5;i++) box(g,-8+i*4,-15,2,6,steel)
    box(g,-10,-5,20,16,dark)
    for(let i=0;i<4;i++) box(g,-9,-4+i*3,18,2,i===3?c:'#596682')
    for(let i=0;i<5;i++) line(g,-9+i*4,9,-7+i*4,11,gold,2)
  } else if(kind==='refinery') {
    for(const a of [-12,-3]) {
      block(g,a,-15,8,18,'#7887a1')
      box(g,a+1,-13,6,11,gold)
      box(g,a+2,-12,2,9,'#fff7cb')
    }
    block(g,6,-20,6,23,trim)
    box(g,5,-19,8,3,dark)
    box(g,-10,4,20,3,c)
    for(let i=0;i<3;i++) {
      const f=(t*7+4*i)%13
      oval(g,9+f*.32,-23-f,2+Math.floor(f/4),2,'#ffffff85')
    }
  } else if(kind==='relay') {
    block(g,-10,-7,20,13,trim)
    for(const d of [-1,1]) {
      line(g,d*10,3,0,-19,dark,3)
      line(g,d*9,3,0,-18,white)
      for(let j=1;j<4;j++) box(g,d*(4+j*2)-2,-19-j*2,3,j*3,c)
    }
    box(g,-1,-23,3,26,dark)
    box(g,-1,-24,3,4,c)
    glow(g,0,-23,7,c)
  } else if(kind==='lab') {
    oval(g,0,-2,14,10,dark)
    oval(g,0,-5,12,10,trim)
    oval(g,0,-8,11,10,c)
    oval(g,2,-6,9,7,'#4c74ba')
    oval(g,-4,-13,4,2,white)
    for(let j=-2;j<=2;j++) box(g,j*5-1,3,3,3,c)
  } else {
    block(g,-10,-9,20,14,trim)
    oval(g,0,-6,10,8,white)
    oval(g,0,-5,9,7,steel)
    const r=angle*Math.PI/180
    for(const d of [-3,3]) {
      const a=Math.cos(r)*d,b=-6-Math.sin(r)*d
      line(g,a-2,b-2,a+Math.sin(r)*16-2,b+Math.cos(r)*16-2,dark,5)
      line(g,a-1,b-1,a+Math.sin(r)*15-1,b+Math.cos(r)*15-1,'#91a5b9',2)
    }
    box(g,-3,-9,6,5,c)
  }
  g.restore()
}

export function motorPool() {
  const sprites={}
  for(const [kind,name] of Object.entries({scout:'Kestrel VTOL',tank:'Breaker tank',walker:'Mantis walker'})) {
    const bake=turntable.bake(turntable.model(name),{size:32,count:8,elevation:57,normal:false,depth:false})
    const {metadata,images}=turntable.atlas(bake,{pivot:{x:16,y:16}})
    sprites[kind]=colours.map((colour,side)=>{
      const pixels=images.colour.slice()
      const rgb=[1,3,5].map(a=>parseInt(colour.slice(a,a+2),16))
      for(let n=0;n<pixels.length;n+=4) if(pixels[n+3]) {
        const [r,g,b]=pixels.subarray(n,n+3)
        if(r>g*1.3||g>r*1.4||side&&r>110)
          rgb.forEach((v,k)=>pixels[n+k]=v*Math.max(r,g,b)/235)
      }
      const sheet=layer(metadata.width,metadata.height,g=>g.putImageData(new ImageData(pixels,metadata.width),0,0))
      return {metadata,sheet}
    })
  }
  return (g,e,x,y)=>{
    oval(g,x+2,y+5,12,7,'#25355280')
    if(e.kind==='miner') {
      block(g,x-11,y-6,22,11,'#e79531')
      block(g,x-5,y-10,13,10,e.cargo?gold:steel)
      box(g,x-3,y-8,8,5,e.cargo?'#fffab5':dark)
      box(g,x-10,y-4,4,7,colours[e.side])
    } else {
      const {metadata,sheet}=sprites[e.kind][e.side]
      drawFrame(g,sheet,directionFrame(metadata,e.facing),x,y)
    }
  }
}
