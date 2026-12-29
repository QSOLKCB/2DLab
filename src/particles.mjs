// One 60 Hz timeline. No ambient clock, renderer or mutable random stream.
export const duration=4096
export const effects=Object.freeze(['off','spray','sparks','smoke','rain','dust','trail','explosion'])
export const defaults=Object.freeze({effect:'off',seed:42,limit:128,rate:4,wind:0})
const lifetimes={off:1,spray:42,sparks:46,smoke:90,rain:54,dust:28,trail:32,explosion:56}

// Hash birth coordinates, not pool positions. Dropping a request never advances
// the randomness of a later emission. Each tick reserves 512 distinct indices.
function hash(x) {
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}
function request(kind,t,rate) {
  switch(kind) {
    case 'off': return 0
    case 'explosion': return t%56===0?rate*24:0
    case 'dust': return t%9===0?rate*3:0
    case 'smoke': return t%3===0?rate:0
    case 'sparks': return t%32<8?rate*2:0
    case 'spray': return t%24<5?rate*2:rate
    default: return rate
  }
}
function lifetime(bits,max) {
  return max-((bits&255)*Math.floor(max/3)>>>8)
}

// Closed-form motion from birth. All positions are relative to the emitter.
// Keep subpixels here. Only the destination renderer rounds to whole pixels.
function pose(p,kind,born,index,bits,age,life,wind) {
  const a=(bits>>>8&255)/256,b=(bits>>>16&255)/256,c=(bits>>>24)/256
  const f=age/life
  let x=0,y=0,vx=0,vy=0,g=0
  switch(kind) {
    case 'spray': {
      const side=a<.5?-1:1
      x=side*(6+8*b)
      vx=side*(.3+2.1*c)
      g=.09+.19*b
      vy=-g*life/2
      break
    }
    case 'sparks':
      vx=(a-.5)*4
      vy=-1.4-3*b
      g=.14
      break
    case 'smoke':
      x=(a-.5)*6
      vx=(b-.65)*.64
      vy=-.45-.48*c
      break
    case 'rain':
      x=a*512
      y=-8
      vx=-.85-.5*c
      vy=304/life
      break
    case 'dust':
      x=-a*8
      vx=-.45-1.35*b
      g=.035+.07*c
      vy=-g*life/2
      break
    case 'trail':
      y=(b-.5)*5
      vx=-1.7-1.45*a
      vy=(c-.5)*.52
      break
    case 'explosion': {
      const angle=a*Math.PI*2,speed=.65+2.6*b
      vx=Math.cos(angle)*speed
      vy=Math.sin(angle)*speed
      g=.052
      break
    }
  }
  vx+=wind/4
  p.born=born
  p.index=index
  p.age=age
  p.life=life
  p.x=x+vx*age
  p.y=y+vy*age+g*age*age/2
  p.vx=vx
  p.vy=vy+g*age
  p.fade=1-f
  p.variant=bits>>>24
}

function integer(n,min,max) {
  if(!Number.isInteger(n)||n<min||n>max) throw new RangeError('Expected integer '+min+' to '+max)
}

export function create(options={}) {
  if(!options||typeof options!=='object'||Array.isArray(options)||
    Object.keys(options).some(k=>!Object.hasOwn(defaults,k))) throw new TypeError('Invalid particle options')
  const settings=Object.freeze({...defaults,...options})
  const {effect,seed,limit,rate,wind}=settings
  if(!effects.includes(effect)) throw new RangeError('Unknown particle effect')
  integer(seed,0,0xffffffff)
  integer(limit,0,512)
  integer(rate,0,16)
  integer(wind,-8,8)
  const max=lifetimes[effect],salt=hash(seed)
  const pool=Array.from({length:limit},()=>({}))
  const state={frame:-1,live:0,requested:0,spawned:0,dropped:0,droppedTotal:0,items:[]}
  // Remember counts, never a copy of every particle at every frame. Admission
  // is oldest-first: free expired slots before accepting a prefix of each batch.
  const accepted=new Uint16Array(duration),expiry=new Uint16Array(duration+max)
  const drops=new Uint32Array(duration)
  let next=0,occupied=0,total=0
  function sample(frame) {
    integer(frame,0,duration-1)
    while(next<=frame) {
      const t=next++,wanted=request(effect,t,rate)
      occupied-=expiry[t]
      const count=Math.min(wanted,limit-occupied)
      occupied+=count
      accepted[t]=count
      total+=wanted-count
      drops[t]=total
      for(let j=0;j<count;j++) expiry[t+lifetime(hash(salt^(t*512+j)),max)]++
    }
    let live=0
    for(let t=Math.max(0,frame-max+1);t<=frame;t++) {
      const age=frame-t
      for(let j=0;j<accepted[t];j++) {
        const bits=hash(salt^(t*512+j)),life=lifetime(bits,max)
        if(age>=life) continue
        const p=pool[live]
        pose(p,effect,t,j,bits,age,life,wind)
        state.items[live++]=p
      }
    }
    state.frame=frame
    state.items.length=state.live=live
    state.requested=request(effect,frame,rate)
    state.spawned=accepted[frame]
    state.dropped=state.requested-state.spawned
    state.droppedTotal=drops[frame]
    return state
  }
  return {settings,sample}
}
