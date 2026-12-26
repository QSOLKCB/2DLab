// Both paths return a validated manifest and a set of Canvas image sources.
import {readAtlas,readTurntableZip,directionFrame,drawFrame,turntable} from '../../sdk/v1/index.mjs'

export function fromModel(name) {
  const mesh=turntable.model(name)
  const {metadata,images}=turntable.atlas(turntable.bake(mesh,{count:16}))
  const atlas=readAtlas(JSON.stringify(metadata))
  const sheets={}
  for(const [id,pixels] of Object.entries(images)) {
    const c=document.createElement('canvas')
    c.width=atlas.width
    c.height=atlas.height
    c.getContext('2d').putImageData(new ImageData(pixels,c.width),0,0)
    sheets[id]=c
  }
  return {atlas,sheets}
}

export async function fromZip(bytes) {
  const {metadata:atlas,images}=readTurntableZip(bytes)
  const sheets={}
  try {
    for(const [id,png] of Object.entries(images)) {
      const image=await createImageBitmap(new Blob([png],{type:'image/png'}))
      sheets[id]=image
      if(image.width!==atlas.width||image.height!==atlas.height) throw Error('Incorrect layer size.')
    }
    return {atlas,sheets}
  } catch(error) {
    for(const image of Object.values(sheets)) image.close()
    throw error
  }
}

export function drawFacing(ctx,atlas,sheet,yaw,x,y) {
  const frame=directionFrame(atlas,yaw)
  const scale=192/frame.width
  drawFrame(ctx,sheet,frame,x,y,{scale})
  return frame
}
