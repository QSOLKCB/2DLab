import {test,expect} from 'bun:test'
import {model,models,readOBJ,objLimit} from '../src/turn-models.mjs'
import {render,bake,atlas,nearest,compareMasks,groundPivot} from '../src/turntable.mjs'
import {indexedSprite} from '../src/turn-files.mjs'
import {parseSpriteProject} from '../vendor/sprite2d.mjs'

const ship=model('Kestrel VTOL')
const face='v -1 -1 0\nv 1 -1 0\nv 1 1 0\nv -1 1 0\nf -4 -3 -2 -1'
const opts={size:32,elevation:0,depth:true,normal:true}
const centre=4*(16*32+16)
const pixel=(array,i=centre)=>[...array.slice(i,i+4)]

test('both windings shade a quad without seams, with view-space normals and signed depth',()=>{
  const a=render(readOBJ(face),0,opts)
  const b=render(readOBJ(face.replace('f -4 -3 -2 -1','f 4/1/1 3//2 2/3 1')),0,opts)
  expect(a).toEqual(b)
  expect(pixel(a.normal)).toEqual([128,128,255,255])
  expect(pixel(a.depth)).toEqual([128,128,128,255])
  for(let i=0;i<32;i++) expect(a.colour[(32*i+i)*4+3]).toBe(i>=6&&i<26?255:0)
  const tilted=render(readOBJ(face),30,opts)
  expect(pixel(tilted.normal)).toEqual([191,128,238,255])
  expect(render(readOBJ(face),90,opts).colour.some(Boolean)).toBe(false)
})

test('the closest surface supplies all three layers regardless of draw order',()=>{
  const mesh=readOBJ(face+'\nv -1 -1 1\nv 1 -1 1\nv 0 1 1\nf 5 6 7')
  mesh.triangles[2][3]=0xff0000
  const near=render(mesh,0,opts)
  mesh.triangles.reverse()
  expect(render(mesh,0,opts)).toEqual(near)
  expect(pixel(near.colour)[0]).toBeGreaterThan(200)
  expect(pixel(near.colour)[1]).toBeLessThan(10)
  expect(pixel(near.depth)).toEqual([170,170,170,255])
  expect(pixel(render(mesh,180,opts).colour)[1]).toBeGreaterThan(100)
})

test('bounded OBJ geometry ignores material fetches and rejects invalid faces and excessive work',()=>{
  expect(readOBJ('mtllib unused.mtl\n'+face).triangles.length).toBe(2)
  for(const raw of ['#'.repeat(objLimit+1), '', 'v 0 0 0\nf 0 1 1', 'v 0 0 0\nf 1 1 1',
    face+'\nf 1 2 -5',face+'\nf 1 2 4garbage',face+'\nv 1 NaN 1',face+'\nv 1e999 0 0',
    face+'\nv 0 -0.3 0\nf 1 2 3 5 4',face+'\nf 1 2 3\n'.repeat(1000),
    face+'\nf 1 2 3\n'.repeat(4097)]) expect(()=>readOBJ(raw)).toThrow()
})

test('select the nearest direction across the seam and measure silhouette loss at the same resolution',()=>{
  expect([-1,22.49,22.5,337.49,337.5,360,405].map(yaw=>nearest(yaw,8))).toEqual([0,0,1,7,0,0,1])
  const reference=render(ship,17,{size:64,elevation:30}).colour
  for(const [count,miss,extra] of [[8,198,154],[16,80,89]]) {
    const b=bake(ship,{count})
    const {missing,extra:surplus}=compareMasks(reference,b.frames[nearest(17,count)].layers.colour)
    expect([missing,surplus]).toEqual([miss,extra])
  }
})

test('ground pivot follows elevation, manual pivot leaves pixels intact and padding stays transparent',()=>{
  const b=bake(ship,{...opts,count:8,normal:false})
  expect(b.pivot).toEqual(groundPivot(ship,32,0))
  expect(b.pivot.y).toBeGreaterThan(16)
  expect(groundPivot(ship,32,90)).toEqual({x:16,y:16})
  const layout={padding:3,columns:3}
  const sheet=atlas(b,layout)
  const {images,metadata:m}=atlas(b,{...layout,pivot:{x:0,y:32}})
  expect(images).toEqual(sheet.images)
  expect(Object.keys(m.files)).toEqual(['colour','depth'])
  expect(m.normal).toBeUndefined()
  expect([m.width,m.height]).toEqual([114,114])
  for(const f of m.frames) {
    expect(f.pivot).toEqual({x:0,y:32})
    expect([f.x,f.y]).toEqual([f.index%3*38+3,Math.floor(f.index/3)*38+3])
  }
  for(let y=0;y<114;y++) for(let x=0;x<114;x++) {
    if(x%38<3||x%38>=35||y%38<3||y%38>=35||(x>=76&&y>=76)) {
      if(images.colour[(x+114*y)*4+3]) throw Error('Opaque atlas gutter or unused cell')
    }
  }
})

test('invalid dimensions and out-of-cell pivots are rejected',()=>{
  for(const o of [{size:400},{count:200},{elevation:91},{normal:1},{depth:null}])
    expect(()=>bake(ship,o)).toThrow()
  const b=bake(ship,opts)
  for(const o of [{columns:0},{columns:9},{padding:9},{pivot:{x:-1,y:0}},{pivot:{x:32,y:33}}])
    expect(()=>atlas(b,o)).toThrow()
})

test('Sprite Workshop copy uses a bounded shared palette and preserves the coverage of every direction',()=>{
  const b=bake(ship,{count:16})
  const p=parseSpriteProject(indexedSprite(b))
  expect(p.frames.length).toBe(16)
  expect(p.recipe.palette.length).toBeLessThanOrEqual(16)
  b.frames.forEach((frame,i)=>{
    const alpha=Uint8ClampedArray.from(p.frames[i].pixels,n=>p.recipe.palette[n][3])
    expect(alpha).toEqual(frame.layers.colour.filter((_,j)=>j%4===3))
  })
  expect(()=>indexedSprite(bake(ship,{size:96}))).toThrow()
  expect(()=>indexedSprite(bake(ship,{count:32}))).toThrow()
})

test('1,000 baked directions preserve the original silhouette, UV placement and common pivot',()=>{
  const meshes=Object.keys(models).map(model)
  for(let i=0;i<125;i++) {
    const mesh=meshes[i%3],size=[32,48,64][Math.floor(i/3)%3],elevation=i%91
    const b=bake(mesh,{size,elevation})
    const {metadata,images}=atlas(b,{columns:1+i%8,padding:i%9})
    for(const frame of metadata.frames) {
      const original=render(mesh,frame.angle,{size,elevation}).colour
      expect(frame.pivot).toEqual(b.pivot)
      let count=0
      for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
        const target=4*((y+frame.y)*metadata.width+x+frame.x)
        const alpha=original[(y*size+x)*4+3]
        if(images.colour[target+3]!==alpha||images.depth[target+3]!==alpha||images.normal[target+3]!==alpha)
          throw Error('Mask mismatch at '+i+' / '+frame.index)
        if(!alpha) continue
        const box=frame.bounds
        if(x<box.x||y<box.y||x>=box.x+box.width||y>=box.y+box.height) throw Error('Invalid bounds')
        if(x===0||y===0||x===size-1||y===size-1) throw Error('Clipped mesh')
        const n=images.normal
        const length=Math.hypot(n[target]-127.5,n[target+1]-127.5,n[target+2]-127.5)
        if(Math.abs(length-127.5)>1||n[target+2]<128) throw Error('Invalid view normal')
        count++
      }
      expect(count).toBeGreaterThan(0)
    }
  }
},30000)
