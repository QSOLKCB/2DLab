import {layer} from './pixels.mjs'
import {skyline} from './skyline.mjs'
import {platform} from './platform.mjs'
import {neighbours,timing,footLine} from './sprites.mjs'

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

export function animation(project) {
  const {size}=project.recipe
  const frames=project.frames.map(f=>cell(project,f.pixels))
  const clock=timing(project)
  // One baseline across the whole cycle avoids jitter between poses.
  const baseline=footLine(project)
  function paint(g,x,y,index,dir=1) {
    g.save()
    g.translate(Math.round(x),Math.round(y))
    g.scale(dir,1)
    g.imageSmoothingEnabled=false
    g.drawImage(frames[index],-16,-Math.round(baseline*32/size),32,32)
    g.restore()
  }
  return {
    frames,clock,paint,project,baseline,
    courier(g,x,y,t,dir) {paint(g,x,y,clock.at(t*1000/60),dir)}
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
    const tints=[[89,227,255],[255,121,168]]
    g.globalAlpha=opacity
    neighbours(index,project.frames.length).forEach((j,i)=>{
      g.drawImage(cell(project,project.frames[j].pixels,tints[i]),0,0)
    })
    g.globalAlpha=1
  }
  g.drawImage(draft?cell(project,draft):clip.frames[index],0,0)
}
