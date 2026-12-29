import {tile,tileCount,strip,cols,rows,tileId} from './graphics.mjs'
import {layer} from './pixels.mjs'
import {plan,palettes,shade} from '../sdk/v1/renderer.mjs'

// Each instance is (destination x, destination y, atlas x) in integer pixels.
// A triangle strip covers the cell. No filtering, shared edges or UV padding.
const vertex=`#version 300 es
layout(location=0) in uvec3 cell;
uniform vec2 extent;
uniform float side;
out vec2 uv;
void main(){
  vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1)*side;
  vec2 pixel=vec2(cell.xy)+corner;
  gl_Position=vec4(pixel/extent*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  uv=vec2(float(cell.z),0.)+corner;
}`
const fragment=`#version 300 es
precision highp float;
uniform highp sampler2D atlas;
uniform int palette;
in vec2 uv;
out vec4 colour;
void main(){
  vec4 texel=texelFetch(atlas,ivec2(uv),0);
  if(palette==1) texel.rgb=texel.bgr;
  if(palette==2) texel.rgb=texel.rbg;
  if(palette==3) texel.rgb=vec3(max(texel.r,max(texel.g,texel.b)));
  colour=texel;
}`

function pipeline(gl,bank,ids) {
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Shader link failed')
  gl.useProgram(program)
  gl.disable(gl.DITHER)
  gl.viewport(0,0,strip,rows*tile)
  gl.uniform2f(gl.getUniformLocation(program,'extent'),strip,rows*tile)
  gl.uniform1f(gl.getUniformLocation(program,'side'),tile)
  const tint=gl.getUniformLocation(program,'palette')
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bank)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribDivisor(0,1)
  const phases=Array.from({length:4},(_,phase)=>{
    const data=ids.map(id=>tileId(id,phase))
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,plan(data,cols,tile,tileCount,ids.length).instances,gl.STATIC_DRAW)
    return {data,buffer,ranges:new Map()}
  })
  if(gl.getError()!==gl.NO_ERROR) throw Error('Atlas upload failed')
  return (phase,palette,size)=>{
    const {data,buffer,ranges}=phases[phase]
    if(!ranges.has(size)) ranges.set(size,plan(data,cols,tile,tileCount,size).batches)
    const batches=ranges.get(size)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.uniform1i(tint,palettes.indexOf(palette))
    for(const {offset,count} of batches) {
      gl.vertexAttribIPointer(0,3,gl.UNSIGNED_SHORT,6,offset)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
    }
    return batches.length
  }
}

// The pier artwork is invariant across workshop imports. Keep one lazy context
// per workshop, including both sides of the wipe, and rebuild after restoration.
export function pierRenderer(bank,ids,invalidate=()=>{}) {
  const images=new Map([['original',bank]]),results=new WeakMap()
  let canvas,gl,draw,failure
  function atlas(palette) {
    if(!images.has(palette)) {
      const pixels=bank.getContext('2d').getImageData(0,0,bank.width,bank.height)
      pixels.data.set(shade(pixels.data,palette))
      images.set(palette,layer(bank.width,bank.height,g=>g.putImageData(pixels,0,0)))
    }
    return images.get(palette)
  }
  function init() {
    canvas=document.createElement('canvas')
    canvas.width=strip
    canvas.height=rows*tile
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      draw=null
      failure='Context lost'
      invalidate()
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      failure=null
      invalidate()
    })
    gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true})
    if(!gl) throw Error('WebGL 2 unavailable')
  }
  function render(o,phase) {
    const palette=o.tint??'original'
    if(o.surface==='webgl'&&!failure) {
      try {
        if(!canvas) init()
        draw??=pipeline(gl,bank,ids)
        const calls=draw(phase,palette,Number(o.batch??384))
        if(gl.isContextLost()) throw Error('Context lost')
        results.set(o,{backend:'WebGL 2',calls})
        return canvas
      } catch(error) {failure=error.message||'WebGL error'}
    }
    results.set(o,{backend:'Canvas',calls:ids.length,reason:o.surface==='webgl'?failure:null})
    return null
  }
  return {atlas,render,info:o=>o.surface==='flat'?{backend:'Bitmap',calls:0}:results.get(o)}
}
