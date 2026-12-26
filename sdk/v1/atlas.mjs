import {directions,sizes,nearest,scale as cameraScale} from '../../src/turntable.mjs'
import {SPRITE_SIZES} from '../../vendor/sprite2d.mjs'

export const directional='qsol.2dlab.directional-atlas.v1'
export const animated='qsol.vanillajs.sprite-atlas.v1'

function requireField(valid,label) {
  if(!valid) throw new TypeError('Invalid atlas '+label+'.')
}
const int=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const label=s=>typeof s==='string'&&s.length>0&&s.length<=512&&!/[\x00-\x1f]/.test(s)

function directionalHeader(m,size) {
  const p=m.projection
  requireField(object(p)&&p.type==='orthographic'&&int(p.elevation,0,90)&&label(p.angle)&&
    Number.isFinite(p.radius)&&p.radius>0&&Number.isFinite(p.pixelsPerUnit)&&p.pixelsPerUnit>0,
    'projection')
  const scale=p.radius*p.pixelsPerUnit
  requireField(Math.abs(scale-size*cameraScale)<1e-6,'projection scale')
  requireField(object(m.files)&&m.files.colour==='colour.png','colour sheet')
  for(const [layer,file] of Object.entries(m.files)) {
    requireField(['colour','depth','normal'].includes(layer)&&file===layer+'.png','layer filename')
  }
  for(const key of ['depth','normal']) {
    requireField(Object.hasOwn(m.files,key)?label(m[key]):!Object.hasOwn(m,key),key+' declaration')
  }
}

function checkMask(frame,size) {
  // Sprite v1 has no implicit anchor. A pivot must come from the draw options.
  requireField(!Object.hasOwn(frame,'pivot'),'unexpected sprite pivot')
  requireField(int(frame.durationMs,40,2000)&&Array.isArray(frame.mask)&&frame.mask.length===size*size,
    'duration or mask size')
  let x=size,y=size,right=-1,bottom=-1
  for(const [i,bit] of frame.mask.entries()) {
    requireField(bit===0||bit===1,'mask bit')
    if(!bit) continue
    const u=i%size,v=Math.floor(i/size)
    x=Math.min(x,u)
    y=Math.min(y,v)
    right=Math.max(right,u)
    bottom=Math.max(bottom,v)
  }
  const b=frame.bounds
  requireField(right<0?b===null:b&&b.x===x&&b.y===y&&b.width===right-x+1&&b.height===bottom-y+1,
    'mask bounds')
}

// Accept exactly the layouts produced by the two lab atlas exporters.
// Reject invalid source rectangles before any image allocation or drawing.
export function validateAtlas(m) {
  const turn=m?.format===directional
  requireField(turn||m?.format===animated,'format')
  const {frames,columns,padding}=m
  requireField(label(m.name)&&label(m.coordinates)&&Array.isArray(frames),'header')
  const n=frames.length,size=frames[0]?.width
  requireField(turn?directions.includes(n)&&sizes.includes(size):int(n,1,16)&&SPRITE_SIZES.includes(size),
    'frame count or size')
  requireField(int(columns,1,n)&&int(padding,0,8),'grid')
  const rows=Math.ceil(n/columns),stride=size+padding*2
  requireField(m.width===columns*stride&&m.height===rows*stride,'sheet dimensions')
  if(turn) {
    requireField(m.rows===rows,'row count')
    directionalHeader(m,size)
  } else {
    requireField(m.name.length<=64&&!m.name.includes('\x7f')&&m.width<=1024&&m.height<=1024&&m.implementationVersion===1&&int(m.alphaThreshold,1,255)&&
      ['Apache-2.0','CC0-1.0','CC-BY-4.0','OWNER-LOCAL-ONLY'].includes(m.license),'sprite header')
  }
  frames.forEach((f,i)=>{
    requireField(object(f)&&f.index===i&&f.width===size&&f.height===size&&
      f.x===i%columns*stride+padding&&f.y===Math.floor(i/columns)*stride+padding,'frame '+i)
    const b=f.bounds
    requireField(b===null||object(b)&&int(b.x,0,size-1)&&int(b.y,0,size-1)&&
      int(b.width,1,size-b.x)&&int(b.height,1,size-b.y),'frame bounds')
    if(!turn) return checkMask(f,size)
    const p=f.pivot
    requireField(object(p)&&int(p.x,0,size)&&int(p.y,0,size)&&p.x===frames[0].pivot.x&&
      p.y===frames[0].pivot.y,'shared pivot')
    requireField(f.angle===i*360/n,'direction order')
  })
  return m
}

// Metadata is validated once on load. These selectors are intended for the hot loop.
export function directionFrame(atlas,degrees) {
  if(atlas?.format!==directional||!Number.isFinite(degrees))
    throw new TypeError('Expected a directional atlas and finite degrees.')
  return atlas.frames[nearest(degrees,atlas.frames.length)]
}

export function animationFrame(atlas,elapsedMs) {
  if(atlas?.format!==animated||!Number.isFinite(elapsedMs)||elapsedMs<0)
    throw new TypeError('Expected a sprite atlas and non-negative milliseconds.')
  let t=elapsedMs%atlas.frames.reduce((sum,f)=>sum+f.durationMs,0)
  for(const frame of atlas.frames) {
    if(t<frame.durationMs) return frame
    t-=frame.durationMs
  }
  return atlas.frames[0]
}

export function drawFrame(ctx,image,frame,x,y,{scale=1,pivot=frame.pivot??{x:0,y:0}}={}) {
  const {x:sx,y:sy,width,height}=frame
  if(![x,y,pivot.x,pivot.y,scale,sx,sy,width,height].every(Number.isFinite)||
    scale<=0||sx<0||sy<0||width<=0||height<=0||
    sx+width>(image.naturalWidth??image.videoWidth??image.width)||
    sy+height>(image.naturalHeight??image.videoHeight??image.height))
    throw new RangeError('Invalid destination, scale or source rectangle.')
  const smoothing=ctx.imageSmoothingEnabled
  try {
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(image,sx,sy,width,height,x-scale*pivot.x,y-scale*pivot.y,width*scale,height*scale)
  } finally {
    ctx.imageSmoothingEnabled=smoothing
  }
}
