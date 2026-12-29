// Common project boundary for the bundled inspector and external clients.
import {readProject,fieldPlayer} from './projects.mjs'
import {readTurntableZip} from './archive.mjs'
import {hz as fieldHz,limit as fieldLimit} from '../../src/field.mjs'
import {duration as effectDuration} from '../../src/particles.mjs'
import * as sprites from './sprites.mjs'
import * as terrain from './terrain.mjs'
import * as actions from './actions.mjs'
import * as patterns from './patterns.mjs'
import * as replay from './replay.mjs'
import * as director from './director.mjs'
import * as world from './world.mjs'
import * as effects from './effects.mjs'
import * as sound from './sound.mjs'

// LCM of 4, 60 and 1000. Use integer division from the absolute position.
export const hz=3000

function decode(input) {
  const bytes=input instanceof ArrayBuffer?new Uint8Array(input):input
  if(bytes instanceof Uint8Array&&bytes[0]===80&&bytes[1]===75) {
    const {metadata:data}=readTurntableZip(bytes)
    return {kind:'directional-atlas',format:data.format,data}
  }
  return readProject(input)
}

function track(hz,last,sample,summary) {
  return {hz,last,sample,summary}
}
function fixed(info) {
  return track(0,0,()=>info,()=>info)
}
function adapter({kind,data}) {
  switch(kind) {
    case 'replay': {
      const run=replay.player(data),cues=new Map()
      for(const cue of sound.events(data)) {
        const key=cue.at+1
        if(!cues.has(key)) cues.set(key,[])
        cues.get(key).push(cue)
      }
      return track(replay.hz,run.length,i=>{
        const {state,stats}=run.seek(i)
        return {scene:data.scene,tick:state.tick,result:state.result,stats,cues:cues.get(i)??[]}
      },()=>{
        const {state,stats}=run.seek(run.length)
        return {scene:data.scene,samples:run.length,ticks:state.tick,result:state.result,stats}
      })
    }
    case 'field': {
      const flow=fieldPlayer(data,'flow'),individual=fieldPlayer(data,'individual')
      const sample=i=>({flow:flow.seek(i),individual:individual.seek(i)})
      return track(fieldHz,fieldLimit,sample,()=>({orders:data.orders.length,...sample(fieldLimit)}))
    }
    case 'effects': {
      const system=effects.create(data.settings)
      const sample=i=>{
        const s=system.sample(i)
        return {frame:i,live:s.live,drops:s.drops.length,crate:s.crate,fragments:s.fragments.length}
      }
      return track(60,effectDuration-1,sample,()=>sample(data.frame))
    }
    case 'director': {
      const {loop,period,sample}=director.compile(data)
      return track(director.hz,loop+period-1,sample,()=>({poses:data.nodes.length,loop,period}))
    }
    case 'actions': {
      const log=actions.replay(data)
      // Action ticks start at one. At time zero no order has resolved.
      return track(60,log.length,i=>i?log[i-1]:{tick:0,events:[],contact:null},
        ()=>({ticks:log.length,contacts:log.filter(t=>t.contact).map(t=>t.tick)}))
    }
    case 'pattern': {
      const {frames,route,stats}=patterns.compile(data)
      const {peak,closest,first,hits}=stats
      return track(patterns.hz,patterns.duration,i=>{
        const gap=stats.trace[i]?.gap
        return {pilot:route[i],shots:frames[i].length,gap:Number.isFinite(gap)?gap:null}
      },()=>({ticks:patterns.duration,peak,closest:Number.isFinite(closest)?closest:null,first,hits}))
    }
    case 'sprite':
    case 'sprite-atlas': {
      const clock=sprites.timing(data)
      return track(1000,clock.total-1,clock.inspect,()=>kind==='sprite'?
        {name:data.name,size:data.recipe.size,frames:data.frames.length,durationMs:clock.total}:atlasInfo(data))
    }
    case 'directional-atlas':return fixed(atlasInfo(data))
    case 'terrain': {
      const {width,height,ok,steps,issues}=terrain.analyse(data).report
      return fixed({name:data.name,width,height,ok,steps,issues})
    }
    case 'world': {
      const {width,height,steps,ok}=terrain.analyse(world.flatten(data)).report
      return fixed({name:data.base.name,width,height,steps,ok,recipe:data.recipe})
    }
    default:throw new TypeError('No adapter for '+kind)
  }
}
function atlasInfo({name,width,height,frames,files}) {
  const info={name,width,height,frames:frames.length}
  if(files) info.layers=Object.keys(files)
  if(frames[0].pivot) info.pivot=frames[0].pivot
  return info
}

function check(index,last) {
  if(!Number.isInteger(index)||index<0||index>last) throw new RangeError('Expected position 0–'+last)
}

export function open(input) {
  const project=decode(input)
  const {kind,format}=project
  const {hz,last,sample,summary}=adapter(project)
  let position=0
  function seek(index) {
    check(index,last)
    const data=structuredClone(sample(index))
    position=index
    return {kind,format,hz,position,data}
  }
  return Object.freeze({kind,format,hz,last,seek,get position(){return position},
    step:()=>seek(Math.min(last,position+1)),
    summary:()=>({kind,format,...structuredClone(summary())})})
}

export function compose(inputs) {
  if(!Array.isArray(inputs)||!inputs.length||inputs.length>4) throw new RangeError('Expected 1–4 tracks')
  const tracks=Array.from(inputs,open)
  const last=Math.max(...tracks.map(t=>t.hz?t.last*(hz/t.hz):0))
  let position=0
  function seek(pulse) {
    check(pulse,last)
    const samples=tracks.map(t=>t.seek(Math.min(t.last,Math.floor(pulse*t.hz/hz))))
    position=pulse
    return {hz,position,tracks:samples}
  }
  return Object.freeze({hz,last,seek,get position(){return position},
    step:()=>seek(Math.min(last,position+1))})
}
