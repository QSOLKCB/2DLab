import {SPRITE_FORMAT,SPRITE_IMPLEMENTATION,serializeSpriteProject} from '../vendor/sprite2d.mjs'

// Median cut over all directions together keeps the palette stable during a turn.
export function indexedSprite({frames,size,name}) {
  if(![32,64].includes(size)||frames.length>16) throw Error('Use 32 or 64 px and up to 16 directions.')
  const colours=new Map()
  const key=(data,i)=>(data[i]<<16)+(data[i+1]<<8)+data[i+2]
  for(const {layers:{colour}} of frames) {
    for(let i=0;i<colour.length;i+=4) if(colour[i+3]) {
      const id=key(colour,i)
      if(!colours.has(id)) colours.set(id,{rgb:[...colour.slice(i,i+3)],count:0})
      colours.get(id).count++
    }
  }
  // An edge-on plane may be entirely empty at the chosen elevation.
  if(!colours.size) throw Error('No visible pixels. Change the elevation.')
  const boxes=[[...colours.values()]]
  while(boxes.length<15) {
    let best=0,channel,box
    for(const group of boxes) for(let c=0;c<3;c++) {
      let lo=255,hi=0,count=0
      for(const col of group) {
        lo=Math.min(lo,col.rgb[c])
        hi=Math.max(hi,col.rgb[c])
        count+=col.count
      }
      const score=(hi-lo)*Math.sqrt(count)
      if(score>best) {best=score;channel=c;box=group}
    }
    if(!box) break
    box.sort((a,b)=>a.rgb[channel]-b.rgb[channel])
    const half=box.reduce((sum,t)=>sum+t.count,0)/2
    let index=0,sum=0
    while(index<box.length-1&&sum<half) sum+=box[index++].count
    boxes.push(box.splice(index))
  }
  const palette=[[0,0,0,0]]
  for(const group of boxes) {
    const rgb=[0,0,0]
    let count=0
    for(const col of group) {
      col.index=palette.length
      count+=col.count
      for(let j=0;j<3;j++) rgb[j]+=col.rgb[j]*col.count
    }
    palette.push([...rgb.map(n=>Math.round(n/count)),255])
  }
  return serializeSpriteProject({
    format:SPRITE_FORMAT,implementationVersion:SPRITE_IMPLEMENTATION,name,license:'OWNER-LOCAL-ONLY',
    recipe:{kind:'character',size,seed:1,symmetry:false,frameCount:frames.length,palette},
    frames:frames.map(({layers:{colour}})=>({durationMs:120,pixels:Array.from({length:size*size},
      (_,i)=>colour[i*4+3]?colours.get(key(colour,i*4)).index:0)}))
  })
}

// The PNGs are already compressed. A small ZIP with stored entries keeps
// all selected layers and their manifest in a single offline download.
export function crc32(data) {
  let crc=-1
  for(const byte of data) {
    crc^=byte
    for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  return (crc^-1)>>>0
}
export function bundle(files) {
  const parts=[],directory=[]
  let offset=0,length=0
  const text=new TextEncoder()
  for(const [file,data] of Object.entries(files)) {
    const name=text.encode(file)
    const header=new DataView(new ArrayBuffer(30))
    header.setUint32(0,0x04034b50,true)
    header.setUint16(4,20,true)
    header.setUint16(12,33,true) // 1980-01-01
    header.setUint32(14,crc32(data),true)
    header.setUint32(18,data.length,true)
    header.setUint32(22,data.length,true)
    header.setUint16(26,name.length,true)
    const record=new DataView(new ArrayBuffer(46))
    record.setUint32(0,0x02014b50,true)
    record.setUint16(4,20,true)
    new Uint8Array(record.buffer,6,26).set(new Uint8Array(header.buffer,4))
    record.setUint32(42,offset,true)
    parts.push(header,name,data)
    directory.push(record,name)
    offset+=30+name.length+data.length
    length+=46+name.length
  }
  const end=new DataView(new ArrayBuffer(22))
  end.setUint32(0,0x06054b50,true)
  end.setUint16(8,directory.length/2,true)
  end.setUint16(10,directory.length/2,true)
  end.setUint32(12,length,true)
  end.setUint32(16,offset,true)
  return new Blob([...parts,...directory,end],{type:'application/zip'})
}
