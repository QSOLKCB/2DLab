// Motion is linear between two world-space [x,y,width,height] boxes.
// Require integer endpoints so roots of the strict inequalities are reproducible.
function rectangle(r) {
  if(!Array.isArray(r)||r.length!==4||r[2]<=0||r[3]<=0) throw new RangeError('Invalid rectangle')
  for(const n of r) if(!Number.isInteger(n)||Math.abs(n)>1e6) throw new RangeError('Invalid coordinate')
}

function interval(a,b,c,d) {
  let enter=0,exit=1
  // Each signed penetration must be strictly positive at the SAME time.
  for(let axis=0;axis<2;axis++) for(let side=0;side<2;side++) {
    const start=side?c[axis]+c[axis+2]-a[axis]:a[axis]+a[axis+2]-c[axis]
    const end=side?d[axis]+d[axis+2]-b[axis]:b[axis]+b[axis+2]-d[axis]
    if(start<=0&&end<=0) return null
    if(start<=0) enter=Math.max(enter,-start/(end-start))
    if(end<=0) exit=Math.min(exit,start/(start-end))
    if(enter>=exit) return null
  }
  return {enter,exit}
}

export function sweep(a,b,c,d) {
  for(const r of [a,b,c,d]) rectangle(r)
  return interval(a,b,c,d)
}

function bits(n) {
  if(!Number.isInteger(n)||n<0||n>65535) throw new RangeError('Expected a 16-bit field')
  return n
}

// cellSize 0 is the all-pairs reference. The grid covers both endpoints,
// including growing boxes. Half-open upper edges never occupy the next cell.
export function scan(bodies,cellSize=16) {
  if(!Array.isArray(bodies)||bodies.length>256||!Number.isInteger(cellSize)||cellSize<0||cellSize>1024)
    throw new RangeError('Invalid scan limits')
  const grid=new Map(),seen=new Set(),hits=[]
  let candidates=0,checks=0,entries=0
  const bounds=[]
  function test(i,j) {
    const a=bounds[i],b=bounds[j]
    candidates++
    if(!(a.layer&b.mask)||!(b.layer&a.mask)) return
    checks++
    const span=interval(a.from,a.to,b.from,b.to)
    if(span) hits.push({i,j,...span})
  }
  for(const [j,body] of bodies.entries()) {
    const {from,to,layer=1,mask=65535}=body??{}
    rectangle(from)
    rectangle(to)
    bounds.push({from,to,layer:bits(layer),mask:bits(mask)})
    if(!cellSize) {
      for(let i=0;i<j;i++) test(i,j)
      continue
    }
    const left=Math.floor(Math.min(from[0],to[0])/cellSize)
    const top=Math.floor(Math.min(from[1],to[1])/cellSize)
    const right=Math.ceil(Math.max(from[0]+from[2],to[0]+to[2])/cellSize)
    const bottom=Math.ceil(Math.max(from[1]+from[3],to[1]+to[3])/cellSize)
    entries+=(right-left)*(bottom-top)
    if(entries>65536) throw new RangeError('Grid budget exceeded. Use larger cells or all pairs.')
    seen.clear()
    for(let y=top;y<bottom;y++) for(let x=left;x<right;x++) {
      const key=x+','+y
      let bucket=grid.get(key)
      if(!bucket) grid.set(key,bucket=[])
      for(const i of bucket) if(!seen.has(i)) {
        seen.add(i)
        test(i,j)
      }
      bucket.push(j)
    }
  }
  hits.sort((a,b)=>a.enter-b.enter||a.i-b.i||a.j-b.j)
  return {pairs:bodies.length*(bodies.length-1)/2,candidates,checks,cells:grid.size,entries,hits}
}

// Binary Sprite v1 atlas masks. Source rectangles in the sheet are irrelevant.
export function maskContact(a,x,y,b,u,v) {
  for(const [frame,left,top] of [[a,x,y],[b,u,v]]) {
    const {width,height,mask}=frame??{}
    rectangle([left,top,width,height])
    if(width>128||height>128||!(Array.isArray(mask)||mask instanceof Uint8Array)||mask.length!==width*height)
      throw new RangeError('Invalid mask dimensions')
    for(const bit of mask) if(bit!==0&&bit!==1) throw new RangeError('Expected binary mask')
  }
  let first=null,count=0
  for(let j=Math.max(y,v);j<Math.min(y+a.height,v+b.height);j++)
    for(let i=Math.max(x,u);i<Math.min(x+a.width,u+b.width);i++) {
      if(a.mask[(j-y)*a.width+i-x]&&b.mask[(j-v)*b.width+i-u]) {
        first??=[i,j]
        count++
      }
    }
  return {count,first}
}
