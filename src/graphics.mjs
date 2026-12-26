// Graphics Workshop. All motion is a function of the same integer frame.
import {timing} from './sprites.mjs'
import {solid} from './terrain.mjs'

export const W=512,H=288,period=4096,strip=1024,sea=156,deck=224,tile=16
export const defaults=Object.freeze({
  clouds:.125,hills:.25,quay:.5,pier:1,near:1.5,wrap:true,snap:true,
  encoding:'indexed',cycle:false,bits:8,dither:false,scale:1.5,smooth:false,
  surface:'tiles',waves:true,grid:false,
  beacon:'path',angle:0,size:1,bob:true,
  reflect:true,amplitude:5,wavelength:23,depth:0,lines:0
})
export const mod=(n,m)=>((n%m)+m)%m
export function offset(frame,speed,options) {
  const x=options.snap?Math.round(frame*speed):frame*speed
  return options.wrap?mod(x,strip):Math.max(0,Math.min(x,strip-W))
}

// A one-dimensional coastal profile, looking north from the water. Empty
// columns remain channels. The number of dry tiles also affects the skyline.
export function coast(map) {
  return [...map.rows[0]].map((_,x)=>{
    let count=0,y=-1
    for(let j=0;j<map.rows.length;j++) if(!solid(map.rows[j][x])) {
      y=j
      count++
    }
    if(y<0) return null
    const t=map.rows[y][x]
    return {t,y,height:4+Math.round(18*count/map.rows.length)+(t==='H'?10:0)}
  })
}

export const cols=strip/tile, rows=(H-deck)/tile+2, tileCount=16
export function pierMap() {
  const ids=new Uint8Array(cols*rows)
  for(let x=0;x<cols;x++) {
    const pile=x%5===0 || x===cols-1
    ids[x]=(x*7)%4
    ids[cols+x]=(x*3+1)%4
    ids[cols*2+x]=4+(x*7)%4
    ids[cols*3+x]=pile?9:8
    ids[cols*4+x]=pile?10:x%5===1?11:x%5===4?12:13
    ids[cols*5+x]=pile?14:15
  }
  return ids
}
export const tilePhase=(f,waves)=>waves?Math.floor(f/8)%4:0
export const tileId=(id,phase)=>id<4?(id+phase)%4:id
export function tileBytes() {
  const atlas=tileCount*tile*tile*4, indices=cols*rows
  return {atlas,indices,flat:indices*tile*tile*4}
}

export function waterShift(row,frame,o) {
  if(!o.reflect) return 0
  const t=frame*2*Math.PI/128
  const wave=row*2*Math.PI/o.wavelength
  return Math.round(o.amplitude*(.24+.76*row/(deck-sea))*
    (Math.sin(wave+t)+.5*Math.sin(wave*3.4-2*t)+.3*Math.cos(row*5+t)))
}
export const deckWidth=(row,o)=>Math.round(W/(1+(o.depth/100)*row/(tile-1)))

const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
export function channel(value,bits,dither,x,y) {
  if(bits===8) return value
  const max=2**bits-1
  const threshold=dither?(bayer[(y%4)*4+x%4]+.5)/16:.5
  return Math.round(255*Math.floor(value*max/255+threshold)/max)
}

// Use actual 8-bit indices and RGBA buffers. Counts exclude file headers,
// canvas storage and the editor history. Palette zero stays transparent.
export function spriteSource(project) {
  const {palette,size}=project.recipe
  const colours=Uint8Array.from(palette.flat())
  const indexed=project.frames.map(f=>Uint8Array.from(f.pixels))
  const rgba=indexed.map(ids=>{
    const pixels=new Uint8ClampedArray(ids.length*4)
    ids.forEach((n,i)=>pixels.set(colours.subarray(4*n,4*n+4),4*i))
    return pixels
  })
  const clock=timing(project)
  const bytes={indexed:colours.length+indexed.length*size*size,rgba:rgba.length*size*size*4}
  const inset=Math.max(...indexed.map(ids=>Math.floor(ids.findLastIndex(n=>palette[n][3]>0)/size)+1))
  return {size,clock,bytes,indexed,rgba,colours,inset}
}

export function framePixels(source,index,o,phase=0) {
  const {indexed,rgba,colours,size}=source
  const result=new Uint8ClampedArray(size*size*4)
  const n=colours.length/4-1
  const raw=o.encoding==='rgba', data=raw?rgba[index]:colours
  for(let i=0;i<size*size;i++) {
    const id=indexed[index][i]
    const slot=id && o.cycle?1+mod(id-1+phase,n):id
    const from=raw?4*i:4*slot
    for(let c=0;c<3;c++) {
      result[i*4+c]=channel(data[from+c],o.bits,o.dither,i%size,Math.floor(i/size))
    }
    // Cycling moves RGB only, including for partially transparent ink.
    result[i*4+3]=raw?data[from+3]:colours[4*id+3]
  }
  return result
}
