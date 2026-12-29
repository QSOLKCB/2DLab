// Row-major grid of equal square tiles. The atlas is one horizontal strip.
export const palettes=Object.freeze(['original','cool','violet','mono'])
function integer(n,max) {
  if(!Number.isInteger(n)||n<1||n>max) throw new RangeError('Expected integer 1…'+max)
}
export function plan(ids,columns,tile,atlasCount,batchSize) {
  if(!(ids instanceof Uint8Array)) throw new TypeError('Expected Uint8Array tile IDs')
  integer(ids.length,65536)
  integer(columns,ids.length)
  integer(tile,256)
  integer(atlasCount,256)
  integer(batchSize,65536)
  const width=columns*tile,height=ids.length/columns*tile
  if(ids.length%columns||Math.max(width,height,tile*atlasCount)>65535)
    throw new RangeError('Expected a complete grid and 16-bit pixel extents')
  const instances=new Uint16Array(ids.length*3),batches=[]
  for(let i=0;i<ids.length;i++) {
    if(ids[i]>=atlasCount) throw new RangeError('Unknown tile '+ids[i])
    instances[i*3]=i%columns*tile
    instances[i*3+1]=Math.floor(i/columns)*tile
    instances[i*3+2]=ids[i]*tile
    if(i%batchSize===0) batches.push({offset:i*6,count:Math.min(batchSize,ids.length-i)})
  }
  return {width,height,tile,instances,batches}
}
function pixels(data) {
  if(!(data instanceof Uint8ClampedArray||data instanceof Uint8Array))
    throw new TypeError('Expected RGBA bytes')
  if(!data.length||data.length%4||data.length>16777216) throw new RangeError('Invalid RGBA size')
}
export function shade(data,palette) {
  pixels(data)
  if(!palettes.includes(palette)) throw new RangeError('Unknown palette')
  const out=new Uint8ClampedArray(data)
  for(let i=0;i<data.length;i+=4) {
    const r=data[i],g=data[i+1],b=data[i+2]
    if(palette==='cool') {out[i]=b;out[i+2]=r}
    if(palette==='violet') {out[i+1]=b;out[i+2]=g}
    if(palette==='mono') out[i]=out[i+1]=out[i+2]=Math.max(r,g,b)
  }
  return out
}
export function compare(a,b,width) {
  pixels(a)
  pixels(b)
  integer(width,a.length/4)
  if(a.length!==b.length||a.length%(width*4)) throw new RangeError('Unequal or incomplete images')
  let changed=0,maxDelta=0,first=null
  for(let i=0;i<a.length;i+=4) {
    let delta=0
    for(let c=i;c<i+4;c++) delta=Math.max(delta,Math.abs(a[c]-b[c]))
    if(!delta) continue
    changed++
    maxDelta=Math.max(maxDelta,delta)
    first??={x:i/4%width,y:Math.floor(i/4/width),a:Array.from(a.subarray(i,i+4)),b:Array.from(b.subarray(i,i+4))}
  }
  return {pixels:a.length/4,changed,maxDelta,first}
}
