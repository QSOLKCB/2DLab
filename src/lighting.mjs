// Lighting math uses native sprite texels. +X is right, +Y is down and
// +Z points at the viewer. Alpha is coverage, never a fourth light channel.
import {spriteSource} from './graphics.mjs'
import {rgb} from './sprites.mjs'

export const width=512,height=288,floor=230,period=360
export const ramps={
  Furnace:['#20132e','#703152','#d4503b','#ffad48','#fff8bc'],
  Glacier:['#101336','#383288','#257cbd','#52e1dc','#eaffeb'],
  Orchid:['#171132','#493178','#ae4c99','#fa8ea8','#ffecbe'],
  Jade:['#0b192b','#175262','#409e81','#b6dc6d','#fff4be']
}
export const defaults=Object.freeze({
  painted:true,opacity:80,brush:26,ink:'#ffd17a',
  normals:true,x:171,y:76,depth:96,power:125,lamp:'#ffcd80',
  palette:true,stops:ramps.Furnace,mix:28,
  rim:true,edge:'#68faff',intensity:85,band:2,
  shadows:true,density:93,softness:4,lift:0
})
export const passes=['painted','normals','palette','rim','shadows']
export const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
export const mod=(n,m)=>((n%m)+m)%m
export const luminance=(r,g,b)=>.2126*r+.7152*g+.0722*b

// Build a signed slope from the height field of each frame. For an imported
// sprite use a bevel at the silhouette plus a little relief from the artwork.
export function relief(size,rgba,surface) {
  const count=size*size
  const heights=surface??new Float32Array(count)
  const edges=new Uint8Array(count)
  const opaque=i=>rgba[4*i+3]>0
  const inside=(x,y)=>x>=0&&y>=0&&x<size&&y<size&&opaque(y*size+x)
  const pixels=new Uint8ClampedArray(count*4)
  const vectors=new Float32Array(count*3)
  for(let i=0;i<count;i++) {
    if(!opaque(i)) continue
    const x=i%size,y=Math.floor(i/size)
    for(let d=1;d<=3;d++) {
      if(!inside(x-d,y)||!inside(x+d,y)||!inside(x,y-d)||!inside(x,y+d)) {
        edges[i]=d
        break
      }
    }
    if(!surface) {
      const j=i*4
      heights[i]=.75*(edges[i]||4)+luminance(rgba[j],rgba[j+1],rgba[j+2])/170
    }
  }
  const at=(x,y)=>inside(x,y)?heights[x+y*size]:0
  for(let i=0;i<count;i++) {
    if(!opaque(i)) continue
    const x=i%size,y=Math.floor(i/size)
    const dx=(at(x-1,y)-at(x+1,y))*.5,dy=(at(x,y-1)-at(x,y+1))*.5
    const z=1/Math.hypot(dx,dy,1)
    vectors[3*i]=dx*z
    vectors[3*i+1]=dy*z
    vectors[3*i+2]=z
    for(let k=0;k<3;k++) pixels[4*i+k]=(vectors[3*i+k]+1)*127.5
    pixels[4*i+3]=rgba[4*i+3]
  }
  return {size,rgba,pixels,vectors,edges}
}

export function workshopFrames(project) {
  const {size,clock,inset,rgba}=spriteSource(project)
  return {name:project.name,size,clock,inset,frames:rgba.map(data=>relief(size,data))}
}

// Repeat only when both the particles and the sprite return to their start.
// Work in whole milliseconds so a cel needn't last a whole number of ticks.
export function loopTicks(source) {
  const sceneMs=period*1000/60
  const clipMs=source.clock.total??sceneMs
  let a=sceneMs,b=clipMs
  while(b) [a,b]=[b,a%b]
  return period*(clipMs/a)
}

export function pose(source,tick,lift) {
  const {clock,size,inset}=source,index=clock.at(tick*1000/60)
  const scale=Math.max(1,Math.floor(160/size))
  return {frame:source.frames[index],index,scale,x:(width-size*scale)/2,y:floor-inset*scale-lift}
}

export function illuminate(out,{frame,scale,x,y},o) {
  const {rgba,vectors,size}=frame
  const tint=rgb(o.lamp)
  for(let i=0;i<size*size;i++) {
    const p=i*4,n=i*3
    if(!rgba[p+3]) continue
    const dx=o.x-x-(i%size+.5)*scale,dy=o.y-y-(Math.floor(i/size)+.5)*scale
    const length=Math.hypot(dx,dy,o.depth)
    const diffuse=Math.max(0,(dx*vectors[n]+dy*vectors[n+1]+o.depth*vectors[n+2])/length)
    const power=diffuse*o.power/100/(1+(dx*dx+dy*dy)/65000)
    for(let k=0;k<3;k++) {
      const ambient=.32+.07*k
      out[p+k]=rgba[p+k]*(ambient+power*tint[k]/255)+power**4*tint[k]*.16
    }
  }
}

export function applyRamp(out,o) {
  const colours=o.stops.map(rgb),weight=o.mix/100
  for(let j=0;j<out.length;j+=4) {
    if(!out[j+3]) continue
    const tone=luminance(out[j],out[j+1],out[j+2])
    const c=colours[Math.round(tone*(colours.length-1)/255)]
    for(let k=0;k<3;k++) out[j+k]+=weight*(c[k]-out[j+k])
  }
}

// A second, opposing light reaches only the silhouette, including internal holes.
export function rimLight(out,{frame,scale,x,y},o) {
  const {edges,size}=frame,tint=rgb(o.edge)
  for(let i=0;i<edges.length;i++) {
    const d=edges[i]
    if(!d||d>o.band) continue
    const u=i%size,v=Math.floor(i/size)
    const dx=x+(u+.5)*scale-o.x,dy=y+(v+.5)*scale-o.y
    const sx=dx>=0?d:-d,sy=dy>=0?d:-d
    const ex=u+sx<0||u+sx>=size||!out[4*(i+sx)+3]
    const ey=v+sy<0||v+sy>=size||!out[4*(i+sy*size)+3]
    const weight=Math.max(ex?Math.abs(dx):0,ey?Math.abs(dy):0)/Math.max(1,Math.hypot(dx,dy))
    const strength=weight*o.intensity/100*(1-(d-1)/o.band)
    for(let k=0;k<3;k++) {
      const j=4*i+k
      out[j]+=(255-out[j])*strength*tint[k]/255
    }
  }
}

// Adjacent columns close to the ground form a support. Two separate boots
// cast two shadows. Lift spreads and fades each footprint independently.
export function contacts({frame,scale,x,y},o) {
  const {size,rgba}=frame
  const supports=[]
  let start=-1,bottom=0
  for(let u=0;u<=size;u++) {
    // The extra empty column closes any support touching the right edge.
    let row=u<size?size:0
    while(row&&!rgba[((row-1)*size+u)*4+3]) row--
    const base=y+row*scale
    if(row&&base+o.lift>=floor-2*scale) {
      if(start<0) start=u
      bottom=Math.max(bottom,base)
    } else if(start>=0) {
      const gap=Math.max(0,floor-bottom),spread=o.softness+gap*.35
      const centre=x+(start+u)*scale/2
      supports.push({x:centre+(centre-o.x)*gap/(o.depth+gap),y:floor,
        rx:(u-start)*scale*.5+spread,ry:5+spread*.5,alpha:o.density/100/(1+gap/15)})
      start=-1
      bottom=0
    }
  }
  return supports
}
