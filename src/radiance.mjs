// Sprite shading runs at native resolution. Direct light and haze use a
// four-scene-pixel lattice, independent of CSS zoom, clocks and display DPR.
import {rgb} from './sprites.mjs'
import {clamp,period,luminance,defaults as lamp} from './lighting.mjs'

export const width=128,height=72
const area=width*height

// A horizontal sweep repeats with the six-second cavern loop. The dragged
// position remains the centre so seeking does not accumulate offsets.
export function lampX(x,swing,tick) {
  integer(x,0,511)
  integer(swing,0,144)
  integer(tick,0,Number.MAX_SAFE_INTEGER)
  return clamp(x+Math.round(swing*Math.sin((tick%period)*2*Math.PI/period)),0,511)
}
export const defaults=Object.freeze({
  x:lamp.x,y:lamp.y,depth:lamp.depth,power:lamp.power,lamp:lamp.lamp,
  crystal:'#59caff',strength:110,gloss:70,emission:75,threshold:200,occlusion:true,swing:0
})

function integer(n,a,b) {
  if(!Number.isInteger(n)||n<a||n>b) throw new RangeError('Expected integer '+a+' to '+b)
}

// Traverse between cell centres, testing each cell with a positive length
// intersection. Equal crossing times advance both axes (corner grazes pass).
function clear(mask,x,y,u,v) {
  const dx=Math.abs(u-x),dy=Math.abs(v-y),sx=Math.sign(u-x),sy=Math.sign(v-y)
  let a=dy,b=dx
  while(x!==u||y!==v) {
    const diff=a-b
    if(diff<=0) {x+=sx;a+=2*dy}
    if(diff>=0) {y+=sy;b+=2*dx}
    if(mask[y*width+x]) return false
  }
  return true
}

export function visible(mask,x,y,u,v) {
  if(!(mask instanceof Uint8Array)||mask.length!==area) throw new TypeError('Expected 128 × 72 coverage.')
  integer(x,0,width-1)
  integer(y,0,height-1)
  integer(u,0,width-1)
  integer(v,0,height-1)
  return !mask[y*width+x]&&clear(mask,x,y,u,v)
}

// Multi-source Manhattan distance transform. All bright cells start at zero.
// The local glow is a scattering approximation separate from direct shadows.
function spread(d) {
  for(let p=0;p<area;p++) {
    if(p%width) d[p]=Math.min(d[p],d[p-1]+1)
    if(p>=width) d[p]=Math.min(d[p],d[p-width]+1)
  }
  for(let p=area-1;p>=0;p--) {
    if(p%width!==width-1) d[p]=Math.min(d[p],d[p+1]+1)
    if(p+width<area) d[p]=Math.min(d[p],d[p+width]+1)
  }
}

function coverage({x,y,scale,frame:{rgba,size}},o) {
  const mask=new Uint8Array(area),distance=new Uint8Array(area).fill(255)
  let emitters=0
  for(let v=0;v<height;v++) {
    const j=Math.floor((4*v+2-y)/scale)
    if(j<0||j>=size) continue
    for(let u=0;u<width;u++) {
      const i=Math.floor((4*u+2-x)/scale)
      if(i<0||i>=size) continue
      const p=v*width+u,k=(j*size+i)*4
      if(rgba[k+3]<128) continue
      mask[p]=1
      if(o.emission&&luminance(rgba[k],rgba[k+1],rgba[k+2])>=o.threshold) {
        distance[p]=0
        emitters++
      }
    }
  }
  if(emitters) spread(distance)
  return {mask,distance,emitters}
}

function lightField(view,o,warm,cool) {
  const {mask,distance,emitters}=coverage(view,o)
  const field=new Uint8ClampedArray(area*4)
  const lampX=o.x>>2,lampY=o.y>>2
  let blocked=0,rays=0
  function direct(x,y,u,v,power) {
    if(!power) return 0
    rays++
    if(o.occlusion&&(mask[y*width+x]||!clear(mask,x,y,u,v))) {
      blocked++
      return 0
    }
    const r2=(u-x)**2+(v-y)**2
    return .58*power/100/(1+r2/420)
  }
  for(let p=0;p<area;p++) {
    const u=p%width,v=Math.floor(p/width)
    const a=direct(lampX,lampY,u,v,o.power)
    const b=direct(105,36,u,v,o.strength)
    const glow=o.emission/100*Math.max(0,1-distance[p]/14)**2
    for(let k=0;k<3;k++) field[4*p+k]=warm[k]*a+cool[k]*(b+glow*.72)
    field[4*p+3]=255
  }
  return {field,mask,distance,emitters,blocked,rays}
}

// Add the crystal's diffuse and glossy terms to already shaded texels.
// Albedo determines emission even when a palette ramp changes the base.
export function render(view,options={},base=view?.frame?.rgba,tick=0) {
  if(!options||typeof options!=='object'||Array.isArray(options)||
    Object.keys(options).some(k=>!Object.hasOwn(defaults,k))) throw new TypeError('Unknown lighting options.')
  const o={...defaults,...options}
  o.x=lampX(o.x,o.swing,tick)
  integer(o.y,0,287)
  integer(o.depth,24,240)
  integer(o.power,0,200)
  integer(o.strength,0,200)
  integer(o.gloss,0,100)
  integer(o.emission,0,100)
  integer(o.threshold,0,255)
  if(typeof o.occlusion!=='boolean'||![o.lamp,o.crystal].every(c=>typeof c==='string'&&/^#[\da-f]{6}$/i.test(c)))
    throw new TypeError('Expected a boolean occlusion flag and #RRGGBB colours.')
  const {frame,x,y,scale}=view
  const {size,rgba,vectors}=frame
  integer(size,1,512)
  integer(x,-8192,8192)
  integer(y,-8192,8192)
  integer(scale,1,512)
  const image=a=>a instanceof Uint8ClampedArray&&a.length===size*size*4
  if(!image(rgba)||!image(base)||!(vectors instanceof Float32Array)||vectors.length!==3*size*size)
    throw new TypeError('Expected a lighting surface and matching RGBA8 base.')
  const pixels=base.slice(),warm=rgb(o.lamp),cool=rgb(o.crystal)
  const gloss=o.gloss/100
  for(let i=0;i<size*size;i++) {
    const p=4*i,n=3*i
    pixels[p+3]=rgba[p+3]
    if(!rgba[p+3]) continue
    const dx=422-x-(i%size+.5)*scale,dy=146-y-(Math.floor(i/size)+.5)*scale
    const r2=dx*dx+dy*dy,len=Math.sqrt(r2+o.depth**2)
    const dot=dx*vectors[n]+dy*vectors[n+1]+o.depth*vectors[n+2]
    const diffuse=Math.max(0,dot/len)
    const half=(dot+len*vectors[n+2])/Math.sqrt(2*len*(len+o.depth))
    const shine=dot>0?gloss*Math.max(0,half)**(6+42*gloss):0
    const power=o.strength/100/(1+r2/45000)
    const glow=luminance(rgba[p],rgba[p+1],rgba[p+2])>=o.threshold?o.emission/100:0
    for(let k=0;k<3;k++) {
      const material=rgba[p+k]/255*diffuse*(.7-.4*gloss)+shine
      pixels[p+k]+=cool[k]*power*material+rgba[p+k]*glow
    }
  }
  return {pixels,...lightField(view,o,warm,cool)}
}
