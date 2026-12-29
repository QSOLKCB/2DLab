import {sprites,animationFrame,drawFrame} from '../../sdk/v1/index.mjs'

export function prepareAnimation(project) {
  const {metadata:atlas,rgba}=sprites.atlas(project)
  const sheet=document.createElement('canvas')
  sheet.width=atlas.width
  sheet.height=atlas.height
  const data=new Uint8ClampedArray(rgba)
  sheet.getContext('2d').putImageData(new ImageData(data,sheet.width),0,0)
  const sequence=sprites.sequence(project)
  return {atlas,sheet,duration:sequence.clock.total,sequence}
}

export function drawAnimation(ctx,atlas,sheet,ms,x,y,anchor,ghosts=false) {
  const frame=animationFrame(atlas,ms)
  const size=frame.width
  const pivot=anchor??{x:size/2,y:size/2}
  if(ghosts) {
    const n=atlas.frames.length
    ctx.save()
    ctx.globalAlpha=.28
    for(const offset of (n>2?[-1,1]:n===2?[-1]:[])) {
      const neighbour=atlas.frames[(frame.index+n+offset)%n]
      drawFrame(ctx,sheet,neighbour,x,y,{pivot,scale:160/size})
    }

    ctx.globalAlpha=1
    ctx.fillStyle='#c3fa72'
    ctx.fillRect(x-100,y,200,1)
    ctx.restore()
  }
  drawFrame(ctx,sheet,frame,x,y,{pivot,scale:160/size})
  return frame
}
