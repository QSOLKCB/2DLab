import {crc32} from '../../src/turn-files.mjs'
import {directional} from './atlas.mjs'
import {readAtlas} from './projects.mjs'

export const MAX_ZIP_BYTES=12*1024*1024
const allowed=['atlas.json','colour.png','depth.png','normal.png']
const pngHeader=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]

function check(ok,field) {
  if(!ok) throw new TypeError('Invalid Turntable ZIP '+field+'.')
}

// The Turntable writer uses stored entries and no extra fields, comments or
// data descriptors. Keep this reader specific to that format. No extraction,
// decompression, filesystem access or external resource resolution.
export function readTurntableZip(input) {
  check(input instanceof Uint8Array||input instanceof ArrayBuffer,'input')
  check(input.byteLength>=22&&input.byteLength<=MAX_ZIP_BYTES,'size')
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input)
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true)
  const end=bytes.length-22,count=u16(end+10),start=u32(end+16)
  check(u32(end)===0x06054b50&&u32(end+4)===0&&u16(end+20)===0&&
    count>=2&&count<=4&&u16(end+8)===count&&start+u32(end+12)===end,'directory')
  const files=new Map()
  let offset=0,entry=start
  for(let i=0;i<count;i++) {
    check(entry+46<=end&&u32(entry)===0x02014b50&&u32(entry+42)===offset&&
      u32(entry+30)===0&&u16(entry+34)===0,'directory entry')
    const size=u32(entry+20),n=u16(entry+28)
    const data=offset+30+n
    check(n<=11&&entry+46+n<=end&&data+size<=start&&u32(offset)===0x04034b50&&
      u32(offset+6)===0&&u16(offset+28)===0&&size===u32(entry+24),'stored entry')
    // Version, flags, method, timestamp, CRC, sizes and filename length must agree.
    check(bytes.subarray(offset+4,offset+28).every((v,j)=>v===bytes[entry+6+j]),'header')
    const name=String.fromCharCode(...bytes.subarray(offset+30,data))
    check(allowed.includes(name)&&!files.has(name)&&
      bytes.subarray(entry+46,entry+46+n).every((v,j)=>v===name.charCodeAt(j)),'filename')
    const payload=bytes.subarray(data,data+size)
    check(crc32(payload)===u32(entry+16),'checksum')
    files.set(name,payload)
    offset=data+size
    entry+=46+n
  }
  check(offset===start&&entry===end&&files.has('atlas.json'),'layout')
  const metadata=readAtlas(files.get('atlas.json'))
  check(metadata.format===directional&&Object.keys(metadata.files).length+1===count,'manifest')
  const images={}
  for(const [id,file] of Object.entries(metadata.files)) {
    const png=files.get(file)
    check(png?.length>=33&&pngHeader.every((v,i)=>png[i]===v),'PNG header')
    const header=new DataView(png.buffer,png.byteOffset,png.byteLength)
    check(header.getUint32(16)===metadata.width&&header.getUint32(20)===metadata.height,'PNG dimensions')
    images[id]=png
  }
  return {metadata,images}
}
