import {expect,test} from 'bun:test'
import {renderer as r,graphics as g} from '../sdk/v1/index.mjs'

test('1,000 seeded grids reconstruct row-major atlas draws, including partial batches',()=>{
  let seed=13
  const roll=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n
  for(let i=0;i<1000;i++) {
    const w=1+roll(48),h=1+roll(24),tile=1+roll(32),n=1+roll(256),size=1+roll(100)
    const ids=Uint8Array.from({length:w*h},()=>roll(n))
    const p=r.plan(ids,w,tile,n,size)
    expect([p.width,p.height,p.batches.length]).toEqual([w*tile,h*tile,Math.ceil(w*h/size)])
    let k=0
    for(const {offset,count} of p.batches) {
      if(offset!==6*k||count<1||count>size) throw Error('Invalid batch '+i)
      const group=new Uint16Array(p.instances.buffer,offset,count*3)
      for(let j=0;j<count;j++,k++) {
        const [x,y,u]=group.subarray(j*3,j*3+3)
        if((y*p.width+x*tile)!==k*tile*tile||x>=p.width||x%tile||y%tile||u!==ids[k]*tile)
          throw Error('Incorrect quad '+k+' in grid '+i)
      }
    }
    expect(k).toBe(w*h)
  }
})

test('all four pier phases keep source offsets and batch boundaries',()=>{
  for(let phase=0;phase<4;phase++) {
    const ids=g.pierMap().map(id=>g.tileId(id,phase))
    const plan=r.plan(ids,64,16,16,384)
    expect(plan.batches).toEqual([{offset:0,count:384}])
    expect(plan.instances[2]).toBe(phase*16)
    ids.fill(15)
    expect(plan.instances[2]).toBe(phase*16)
  }
})

test('RGBA permutations and a deliberately corrupted pixel, including alpha',()=>{
  const a=new Uint8Array([1,2,3,4,110,80,0,127])
  expect([...r.shade(a,'cool')]).toEqual([3,2,1,4,0,80,110,127])
  expect([...r.shade(a,'violet')]).toEqual([1,3,2,4,110,0,80,127])
  expect([...r.shade(a,'mono')]).toEqual([3,3,3,4,110,110,110,127])
  const b=r.shade(a,'original')
  expect(r.compare(a,b,1).changed).toBe(0)
  b[6]=219
  b[7]=0
  expect(r.compare(a,b,1)).toEqual({pixels:2,changed:1,maxDelta:219,
    first:{x:0,y:1,a:[110,80,0,127],b:[110,80,219,0]}})
})

test('invalid geometry and pixel inputs fail before rendering',()=>{
  const ids=new Uint8Array(4)
  for(const args of [[[],2,1,1,1],[ids,3,1,1,1],[ids,0,1,1,1],[ids,2,1,1,0],
    [ids,2,0,1,1],[ids,2,1.1,1,1],[ids,2,1,256,Infinity],[new Uint8Array(65536),65536,1,1,1],
    [new Uint8Array([16]),1,1,16,1]]) expect(()=>r.plan(...args)).toThrow()
  expect(()=>r.shade(ids,'bad')).toThrow()
  expect(()=>r.compare(ids,ids,2)).toThrow()
  expect(()=>r.compare(ids,new Uint8Array(8),1)).toThrow()
  expect(()=>r.compare(ids,new Uint8Array(3),1)).toThrow()
})
