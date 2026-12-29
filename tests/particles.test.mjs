import {test,expect} from 'bun:test'
import {particles} from '../sdk/v1/index.mjs'
import {period} from '../src/graphics.mjs'
const {create,effects,duration}=particles

test('strict configuration and tick boundaries',()=>{
  expect(duration).toBe(period)
  for(const bad of [null,[],false,{typo:1}]) expect(()=>create(bad)).toThrow(TypeError)
  for(const bad of [{effect:'__proto__'},{seed:-1},{seed:2**32},{seed:NaN},{rate:17},
    {rate:1.5},{limit:513},{limit:'5'},{wind:-9},{wind:Infinity}]) expect(()=>create(bad)).toThrow(RangeError)
  for(const t of [NaN,1.5,-1,duration]) expect(()=>create().sample(t)).toThrow(RangeError)
  for(const effect of effects) {
    const sys=create({effect,limit:0,rate:16,seed:0xffffffff})
    const end=sys.sample(duration-1)
    expect(end.live).toBe(0)
    expect(end.droppedTotal>0).toBe(effect!=='off')
    expect(create({effect,rate:0}).sample(duration-1).droppedTotal).toBe(0)
    const full=create({effect,limit:512,rate:16})
    const last=structuredClone(full.sample(duration-1))
    full.sample(0)
    expect(full.sample(duration-1)).toEqual(last)
  }
})

test('subpixel spray, wind, expiry before admission and borrowed slots',()=>{
  const s=create({effect:'spray',limit:1})
  const first=s.sample(1),p=first.items[0]
  expect([p.born,p.index,p.life,p.variant]).toEqual([0,0,39,96])
  expect(p.x).toBeCloseTo(7.93125,8)
  expect(p.y).toBeCloseTo(-2.0907421875,8)
  expect(create({effect:'spray',wind:-3}).sample(1).items[0].x).toBeCloseTo(p.x-.75,8)
  expect(s.sample(38).spawned).toBe(0)
  expect(s.sample(39)).toBe(first)
  expect(first.items[0]).toBe(p)
  expect(p.born).toBe(39)
  expect(first.spawned).toBe(1)
  const burst=create({effect:'explosion',rate:16,limit:512})
  expect(burst.sample(0).live).toBe(384)
  expect(burst.sample(56).live).toBe(384)
  expect(burst.sample(56).droppedTotal).toBe(0)
})

// Independent admission queue from unrestricted births. At rate <= 4 even
// continuous double spray for the full 42 ticks fits in 512 slots.
function admission(opts,end) {
  const source=create({...opts,limit:512})
  let queue=[],dropped=0
  for(let t=0;t<=end;t++) {
    queue=queue.filter(p=>p.born+p.life>t)
    const {items,requested}=source.sample(t)
    const free=opts.limit-queue.length
    dropped+=Math.max(0,requested-free)
    for(let j=0;j<Math.min(free,requested);j++) {
      const {born,index,life}=items[items.length-requested+j]
      queue.push({born,index,life})
    }
  }
  return {queue,dropped}
}
function matches(state,ref) {
  return state.droppedTotal===ref.dropped&&state.live===ref.queue.length&&
    ref.queue.every(({born,index,life},i)=>{
      const p=state.items[i]
      return born===p.born&&index===p.index&&life===p.life
    })
}
test('1000 seeded queues agree on stepping, random access, drops and rewind',()=>{
  for(let i=1;i<=1000;i++) {
    const seed=Math.imul(i,2654435761)>>>0,t=40+seed%91
    const opts={seed,effect:effects[1+i%7],limit:(seed>>>8)%97,rate:1+(seed>>>16)%4,wind:i%17-8}
    const ref=admission(opts,t),sys=create(opts)
    const direct=structuredClone(sys.sample(t))
    expect(matches(direct,ref)).toBe(true)
    expect(matches({...direct,droppedTotal:direct.droppedTotal+1},ref)).toBe(false)
    sys.sample(t+57)
    expect(sys.sample(t)).toEqual(direct)
    const stepped=create(opts)
    for(let f=0;f<t;f++) stepped.sample(f)
    expect(stepped.sample(t)).toEqual(direct)
  }
},30000)
