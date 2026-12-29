// Ember Harbour coordinates. The surface spans 512 px in 128 periodic cells.
import {create as emitter,defaults as particleDefaults,effects,duration} from '../../src/particles.mjs'

export const format='qsol.2dlab.effects.v1'
export const defaults=Object.freeze({...particleDefaults,second:'off',delay:0,weather:'clear',
  density:4,ripples:false,smash:false,breakAt:112,breakX:238})
export const waterY=188
const cells=128,interval=64
const keys=Object.keys(defaults)
const wrap=x=>(x%512+512)%512
function tick(t) {
  if(!Number.isInteger(t)||t<0||t>=duration) throw new RangeError('Expected tick 0–4095')
}
function record(o,allowed) {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))
    throw new TypeError('Invalid effects record')
}
function settings(options) {
  record(options,keys)
  const s={...defaults,...options}
  for(const [k,lo,hi] of [['seed',0,9999],['limit',0,512],['rate',0,16],['wind',-8,8],
    ['density',0,8],['breakX',16,496]]) {
    if(!Number.isInteger(s[k])||s[k]<lo||s[k]>hi) throw new RangeError('Invalid '+k)
  }
  tick(s.delay)
  tick(s.breakAt)
  if(!effects.includes(s.effect)||!effects.includes(s.second)||!['clear','rain','snow'].includes(s.weather)||
    typeof s.ripples!=='boolean'||typeof s.smash!=='boolean') throw new RangeError('Invalid effects settings')
  return Object.freeze(s)
}
export function validate(project) {
  record(project,['format','frame','settings'])
  tick(project.frame)
  record(project.settings,keys)
  if(project.format!==format||Object.keys(project.settings).length!==keys.length)
    throw new TypeError('Expected a complete '+format+' project')
  return {format,frame:project.frame,settings:settings(project.settings)}
}

function noise(seed,i) {
  let x=Math.imul(seed^i,0x7feb352d)
  x=Math.imul(x^(x>>>16),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
function pieces(s) {
  if(!s.smash) return []
  return Array.from({length:16},(_,i)=>{
    const x=s.breakX-9+6*(i%4),y=waterY-21+6*Math.floor(i/4)
    const vx=(x-s.breakX)*.23+noise(s.seed,2*i)-.5+s.wind/4
    const vy=-2-3*noise(s.seed,2*i+1)
    // First integer sample at or below the resting waterline, g = 0.24.
    const age=Math.ceil((Math.sqrt(vy*vy+.48*(waterY-y))-vy)/.24)
    return {i,x,y,vx,vy,land:s.breakAt+age,hit:wrap(x+vx*age)}
  })
}

export function create(options={}) {
  const s=settings(options)
  const {effect,seed,limit,rate,wind,second,breakAt,breakX}=s
  const first=emitter({effect,seed,limit,rate,wind})
  const extra=emitter({effect:second,seed:(seed^0x68bc21eb)>>>0,limit,rate,wind})
  const debris=pieces(s)
  const snow=s.weather==='snow',life=snow?80:28
  const count=s.weather==='clear'?0:s.density
  const pool=Array.from({length:life*count},()=>({}))
  const dropX=(born,i,age)=>wrap(512*noise(seed^0x31bd,8*born+i)+age*wind/4)
  const checkpoints=[]
  const height=new Float64Array(cells),velocity=new Float64Array(cells)
  let at=-1
  function impacts(t,emit) {
    if(t>=life) for(let i=0;i<count;i++) emit(dropX(t-life,i,life),snow ? .12 : .6)
    if(s.smash&&t===breakAt) emit(breakX,5)
    for(const p of debris) if(t===p.land) emit(p.hit,1.7)
  }
  function impulse(x,v) {velocity[Math.floor(x/4)]+=v}
  function advance(t) {
    for(let i=0;i<cells;i++) {
      const lap=height[(i+127)%cells]+height[(i+1)%cells]-2*height[i]
      velocity[i]=.94*velocity[i]+.25*lap-.025*height[i]
    }
    impacts(t,impulse)
    for(let i=0;i<cells;i++) height[i]+=velocity[i]
  }
  function surface(frame) {
    if(!s.ripples) return null
    const index=Math.min(Math.floor(frame/interval),checkpoints.length-1)
    if(frame<at||at<index*interval) {
      const saved=checkpoints[index]
      height.set(saved.height)
      velocity.set(saved.velocity)
      at=index*interval
    }
    while(at<frame) {
      advance(++at)
      if(at===checkpoints.length*interval) checkpoints.push({height:height.slice(),velocity:velocity.slice()})
    }
    return height.slice()
  }
  function sample(frame) {
    tick(frame)
    const primary=first.sample(frame),secondary=frame<s.delay?null:extra.sample(frame-s.delay)
    const drops=[],fragments=[],hits=[]
    for(let age=Math.min(life-1,frame);age>=0;age--) for(let i=0;i<count;i++) {
      const drop=pool[drops.length]
      drop.x=dropX(frame-age,i,age)
      drop.y=-8+(waterY+8)*age/life
      drop.age=age
      drop.index=i
      drops.push(drop)
    }
    const age=frame-breakAt
    if(age>=0) for(const p of debris) if(frame<p.land)
      fragments.push({id:p.i,x:wrap(p.x+p.vx*age),y:p.y+p.vy*age+.12*age*age,land:p.land})
    impacts(frame,(x,strength)=>hits.push({x,strength}))
    const sum=k=>primary[k]+(secondary?.[k]??0)
    return {frame,primary,secondary,drops,fragments,hits,height:surface(frame),
      crate:!s.smash?'off':age<0?'intact':fragments.length?'breaking':'sunk',
      live:sum('live'),spawned:sum('spawned'),dropped:sum('dropped'),droppedTotal:sum('droppedTotal')}
  }
  return {settings:s,sample}
}
