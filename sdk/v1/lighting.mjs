import {relief,defaults as initial,illuminate,applyRamp,rimLight} from '../../src/lighting.mjs'
export {workshopFrames,pose,contacts,loopTicks} from '../../src/lighting.mjs'
export const defaults=Object.freeze({...initial,stops:Object.freeze([...initial.stops])})

// Keep the source pixels unchanged so callers can relight a cel repeatedly.
export function surface(size,rgba) {
  if(!Number.isInteger(size)||size<1||size>512||
    !(rgba instanceof Uint8ClampedArray||rgba instanceof Uint8Array)||rgba.length!==size*size*4)
    throw new TypeError('Expected a square RGBA8 image of 1–512 pixels per side.')
  return relief(size,new Uint8ClampedArray(rgba))
}
export function shade(frame,{x=0,y=0,scale=1}={},settings={}) {
  const o={...defaults,...settings},view={frame,x,y,scale}
  const out=frame.rgba.slice()
  if(o.normals) illuminate(out,view,o)
  if(o.palette) applyRamp(out,o)
  if(o.rim) rimLight(out,view,o)
  return out
}
export * as radiance from '../../src/radiance.mjs'
