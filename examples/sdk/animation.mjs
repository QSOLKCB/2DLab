import {sprites,animationFrame,drawFrame} from '../../sdk/v1/index.mjs'

export function prepareAnimation(project) {
  const {metadata:atlas,rgba}=sprites.atlas(project)
  const sheet=document.createElement('canvas')
  sheet.width=atlas.width
  sheet.height=atlas.height
  const data=new Uint8ClampedArray(rgba)
  sheet.getContext('2d').putImageData(new ImageData(data,sheet.width),0,0)
  const duration=atlas.frames.reduce((sum,f)=>sum+f.durationMs,0)
  return {atlas,sheet,duration}
}

export function drawAnimation(ctx,atlas,sheet,ms,x,y) {
  const frame=animationFrame(atlas,ms)
  const size=frame.width
  const pivot={x:size/2,y:size/2}
  drawFrame(ctx,sheet,frame,x,y,{pivot,scale:160/size})
  return frame
}
