// Orthographic CPU rasteriser shared by the source view and directional baker.
// The nearest surface wins at each pixel centre, including on open OBJ meshes.
const rad=Math.PI/180
export const wrap=angle=>((angle%360)+360)%360
export const nearest=(angle,count)=>Math.round(wrap(angle)*count/360)%count
export const sizes=[32,48,64,96,128],directions=[4,8,16,32]
export const scale=.46
const byte=n=>Math.min(255,Math.max(0,Math.round(n)))
function valid(condition) {
  if(!condition) throw new RangeError('Invalid turntable settings.')
}
function integer(n,min,max) {
  return Number.isInteger(n)&&n>=min&&n<=max
}
export function groundPivot(mesh,size,elevation) {
  return {x:size/2,y:Math.round(size*(.5+scale*mesh.ground/mesh.radius*Math.cos(elevation*rad)))}
}

export function render(mesh,angle,{size,elevation,depth=false,normal=false}) {
  valid(integer(size,1,512)&&Number.isFinite(angle)&&elevation>=0&&elevation<=90)
  const a=wrap(angle)*rad,p=elevation*rad
  const ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(p),sp=Math.sin(p)
  const k=size*scale/mesh.radius,mid=size/2
  const points=mesh.vertices.map(([x,y,z])=>{
    const forward=z*ca-x*sa
    return [mid+k*(x*ca+z*sa),mid+k*(forward*sp-y*cp),k*(forward*cp+y*sp)]
  })
  const zBuffer=new Float64Array(size*size).fill(-Infinity)
  const colour=new Uint8ClampedArray(size*size*4)
  const layers={colour}
  if(depth) layers.depth=new Uint8ClampedArray(colour.length)
  if(normal) layers.normal=new Uint8ClampedArray(colour.length)
  for(const [i,j,l,material] of mesh.triangles) {
    const A=points[i],B=points[j],C=points[l]
    const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2]
    const vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2]
    const area=ux*vy-uy*vx
    if(Math.abs(area)<1e-9) continue
    const left=Math.ceil(Math.min(A[0],B[0],C[0])-.5),right=Math.floor(Math.max(A[0],B[0],C[0])-.5)
    const top=Math.ceil(Math.min(A[1],B[1],C[1])-.5),bottom=Math.floor(Math.max(A[1],B[1],C[1])-.5)
    if(left>right||top>bottom) continue
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz
    const inv=Math.sign(area)/Math.hypot(nx,ny,area)
    const x=nx*inv,y=ny*inv,z=area*inv
    const diffuse=Math.max(0,-.47*x-.74*y+.48*z)
    const edge=(1-z)**3
    const gain=material===0x57fcff?1.15:.44+.78*diffuse
    const r=byte((material>>16)*gain+edge*19)
    const g=byte(((material>>8)&255)*gain+edge*34+2)
    const b=byte((material&255)*gain+edge*52+10)
    for(let row=top;row<=bottom;row++) {
      const dy=row+.5-A[1]
      for(let col=left;col<=right;col++) {
        const dx=col+.5-A[0]
        const u=(dx*vy-dy*vx)/area,v=(dy*ux-dx*uy)/area
        if(u< -1e-9||v< -1e-9||u+v>1+1e-9) continue
        const at=row*size+col,d=A[2]+u*uz+v*vz
        if(d<=zBuffer[at]) continue
        zBuffer[at]=d
        const q=at*4
        colour[q]=r
        colour[q+1]=g
        colour[q+2]=b
        colour[q+3]=255
        if(depth) {
          const shade=byte(127.5*(1+d/(size*scale)))
          const map=layers.depth
          map[q]=map[q+1]=map[q+2]=shade
          map[q+3]=255
        }
        if(normal) {
          const map=layers.normal
          map[q]=byte(127.5*(1+x))
          map[q+1]=byte(127.5*(1+y))
          map[q+2]=byte(127.5*(1+z))
          map[q+3]=255
        }
      }
    }
  }
  return layers
}

function bounds(rgba,size) {
  let x=size,y=size,right=-1,bottom=-1
  for(let i=0;i<size*size;i++) if(rgba[4*i+3]) {
    const u=i%size,v=Math.floor(i/size)
    x=Math.min(x,u)
    y=Math.min(y,v)
    right=Math.max(right,u)
    bottom=Math.max(bottom,v)
  }
  return right<0?null:{x,y,width:right-x+1,height:bottom-y+1}
}
export function bake(mesh,{size=64,count=8,elevation=30,depth=true,normal=true}={}) {
  valid(sizes.includes(size)&&directions.includes(count)&&integer(elevation,0,90)&&
    typeof depth==='boolean'&&typeof normal==='boolean')
  const frames=Array.from({length:count},(_,i)=>{
    const angle=i*360/count
    const layers=render(mesh,angle,{size,elevation,depth,normal})
    return {angle,layers,bounds:bounds(layers.colour,size)}
  })
  return {name:mesh.name,frames,size,elevation,radius:mesh.radius,pivot:groundPivot(mesh,size,elevation)}
}

// Repacking or editing the anchor never re-rasterises or moves a source pixel.
export function atlas(baked,{columns=4,padding=1,pivot=baked.pivot}={}) {
  const {frames,size,radius,elevation,name}=baked
  valid(integer(columns,1,frames.length)&&integer(padding,0,8)&&
    integer(pivot.x,0,size)&&integer(pivot.y,0,size))
  const stride=size+padding*2,rows=Math.ceil(frames.length/columns)
  const width=columns*stride,height=rows*stride
  const images={},files={}
  for(const layer of Object.keys(frames[0].layers)) {
    images[layer]=new Uint8ClampedArray(width*height*4)
    files[layer]=layer+'.png'
  }
  const entries=frames.map(({angle,layers,bounds},index)=>{
    const x=index%columns*stride+padding,y=Math.floor(index/columns)*stride+padding
    for(const [key,pixels] of Object.entries(layers)) {
      for(let j=0;j<size;j++) {
        const start=j*size*4
        images[key].set(pixels.subarray(start,start+size*4),((y+j)*width+x)*4)
      }
    }
    return {index,angle,x,y,width:size,height:size,pivot:{...pivot},bounds}
  })
  const metadata={format:'qsol.2dlab.directional-atlas.v1',name,width,height,columns,rows,padding,
    coordinates:'Top-left origin, +X right, +Y down. Pivot and bounds are frame-local pixel edges.',
    projection:{type:'orthographic',elevation,radius,pixelsPerUnit:size*scale/radius,
      angle:'Degrees from +Z towards +X around model +Y. Zero faces the viewer at zero elevation.'},
    files,frames:entries}
  if(files.depth) metadata.depth='RGB grey. (R / 255 * 2 - 1) * radius gives view Z from model centre, positive towards camera.'
  if(files.normal) metadata.normal='View XYZ = normalize(RGB / 127.5 - 1). +X right, +Y down, +Z towards camera.'
  return {metadata,images}
}

export function compareMasks(source,sprite) {
  valid(source.length===sprite.length)
  let overlap=0,missing=0,extra=0
  const diff=new Uint8ClampedArray(source.length)
  for(let i=0;i<source.length;i+=4) {
    const a=source[i+3],b=sprite[i+3]
    if(a&&b) {overlap++;diff.set([100,105,159,255],i)}
    else if(a) {missing++;diff.set([255,111,94,255],i)}
    else if(b) {extra++;diff.set([80,243,255,255],i)}
  }
  return {diff,missing,extra,overlap}
}
