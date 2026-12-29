import {layer} from './pixels.mjs'
import {skyline} from './skyline.mjs'
import {platform} from './platform.mjs'
import {sequence} from './sequence.mjs'
import {neighbours} from './sprites.mjs'

// Canvas is a view of the indexed document. Never reconstruct source data
// with getImageData, which can lose hidden RGB values in translucent colours.
export function bitmap(width,height,rgba) {
  return layer(width,height,g=>{
    const image=g.createImageData(width,height)
    image.data.set(rgba)
    g.putImageData(image,0,0)
  })
}
function cell(p,pixels,tint) {
  const {size,palette}=p.recipe
  return layer(size,size,g=>{
    const image=g.createImageData(size,size)
    pixels.forEach((slot,i)=>{
      const colour=palette[slot]
      image.data.set(tint??colour,4*i)
      if(tint) image.data[i*4+3]=colour[3]
    })
    g.putImageData(image,0,0)
  })
}

export function animation(project,poses) {
  const {size}=project.recipe
  const frames=project.frames.map(f=>cell(project,f.pixels))
  const {clock,pivot,spans,sample}=sequence(project,poses)
  // One baseline across the whole cycle avoids jitter between poses.
  const baseline=pivot.y
  const tints=[[89,227,255],[255,121,168]],ghosts=[[],[]]
  const ghost=(j,i)=>ghosts[i][j]??=cell(project,project.frames[j].pixels,tints[i])
  function paint(g,x,y,index,dir=1) {
    g.save()
    g.translate(Math.round(x),Math.round(y))
    g.scale(dir,1)
    g.imageSmoothingEnabled=false
    g.drawImage(frames[index],-16,-Math.round(baseline*32/size),32,32)
    g.restore()
  }
  return {
    frames,clock,paint,ghost,project,baseline,spans,sample,
    courier(g,x,y,t,dir,walk,jump,body) {paint(g,x,y,sample(t,body).index,dir)}
  }
}

// Render the same rooftop once for the preview, without the default actor.
let backdrop
export function preview(canvas,clip,index,scene,guide) {
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  g.clearRect(0,0,128,62)
  if(scene) {
    backdrop??=layer(480,270,c=>skyline(c,platform(),{parallax:100,light:true},0,()=>{}))
    g.drawImage(backdrop,0,155,128,62,0,0,128,62)
  }
  clip.paint(g,scene?58:64,scene?50:47,index)
  if(guide) {
    const x=scene?58:64,y=scene?50:47
    g.strokeStyle="#68efff"
    g.strokeRect(x-4.5,y-24.5,9,24)
    g.fillStyle="#c2fa79"
    g.fillRect(x-22,y,44,1)
  }
}

export function paintBoard(canvas,project,index,clip,draft,opacity) {
  const size=project.recipe.size
  if(canvas.width!==size) canvas.width=canvas.height=size
  const g=canvas.getContext('2d')
  g.clearRect(0,0,size,size)
  if(opacity>0) {
    g.globalAlpha=opacity
    neighbours(index,project.frames.length).forEach((j,i)=>{
      g.drawImage(clip.ghost(j,i),0,0)
    })
    g.globalAlpha=1
  }
  g.drawImage(draft?cell(project,draft):clip.frames[index],0,0)
}

// Extra margin keeps an anchor on the last row visible without shifting the art.
export function thumbnail(canvas,clip,index,opacity,guide) {
  const size=clip.project.recipe.size
  canvas.width=canvas.height=size*4+8
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  g.translate(4,4)
  if(opacity) {
    g.globalAlpha=opacity
    neighbours(index,clip.frames.length).forEach((j,i)=>{
      g.drawImage(clip.ghost(j,i),0,0,size*4,size*4)
    })
    g.globalAlpha=1
  }
  g.drawImage(clip.frames[index],0,0,size*4,size*4)
  if(guide) {
    const y=clip.baseline*4
    g.fillStyle='#c2fa79'
    g.fillRect(-4,y,size*4+8,Math.ceil(size/12))
    g.fillStyle='white'
    g.fillRect(size*2-2,y-4,4,8)
  }
}
