import {labs,initialise,tick} from '../../src/labs.mjs'
import {create} from './scenes.mjs'

export const format='qsol.2dlab.replay.v1'
export const limit=2400
export const hz=60
const stride=120
const controls={
  platformer:['dx','a'],
  rts:['cx','cy','a','b','order'],
  tactics:['cx','cy','a','order'],
  brawler:['dx','dy','a','b','guard'],
  fighter:['dx','a','b','guard'],
  shooter:['dx','dy','a','fire','guard']
}

export function describe(scene) {
  const lab=labs.find(item=>item.id===scene)
  if(!lab) throw new RangeError('Unknown scene.')
  const settings=lab.settings.map(([key,label,min,max,value,unit])=>
    typeof min==='boolean'?{key,label,default:min}:{key,label,min,max,default:value,unit})
  return {scene,title:lab.title,controls:[...controls[scene]],settings}
}

function object(value,path) {
  if(!value||typeof value!=='object'||Array.isArray(value)||
    ![null,Object.prototype].includes(Object.getPrototypeOf(value)))
    throw new TypeError('Expected an object at '+path)
}
function checkOrder(value,id,path) {
  object(value,path)
  if(Object.keys(value).length===1) {
    const {tile,box,all}=value
    if(Number.isInteger(tile)&&tile>=0&&tile<130) return {tile:tile||0}
    if(id==='rts') {
      if(all===true) return {all:true}
      if(Array.isArray(box)&&box.length===4&&Array.from(box).every((v,i)=>
        Number.isInteger(v)&&v>=0&&v<=(i%2?270:480))&&box[0]<=box[2]&&box[1]<=box[3])
        return {box:box.map(v=>v||0)}
    }
  }
  throw new RangeError('Invalid order at '+path)
}

function sample(id,input,n) {
  const path='inputs['+n+']'
  object(input,path)
  const out={}
  for(const [key,value] of Object.entries(input)) {
    if(!controls[id].includes(key)) throw new RangeError('Unknown '+path+'.'+key)
    if(key==='order') out.order=checkOrder(value,id,path+'.order')
    else if(['dx','dy','cx','cy'].includes(key)) {
      if(![-1,0,1].includes(value)) throw new RangeError('Invalid axis at '+path+'.'+key)
      out[key]=value||0
    } else {
      if(typeof value!=='boolean') throw new TypeError('Expected boolean at '+path+'.'+key)
      out[key]=value
    }
  }
  return out
}

// Use the live scene schema to validate and materialise every default.
export function record(scene,inputs,settings={}) {
  if(typeof scene!=='string') throw new TypeError('Expected a scene ID.')
  object(settings,'settings')
  const game=create(scene,settings)
  if(!Array.isArray(inputs)||inputs.length>limit) throw new RangeError('Expected up to 2400 samples.')
  return {format,scene,settings:{...game.settings},inputs:Array.from(inputs,(v,i)=>sample(scene,v,i))}
}
export function validate(project) {
  object(project,'project')
  if(project.format!==format||Object.keys(project).length!==4||
    !['format','scene','settings','inputs'].every(key=>Object.hasOwn(project,key)))
    throw new TypeError('Expected a Replay v1 project.')
  object(project.settings,'settings')
  const copy=record(project.scene,project.inputs,project.settings)
  if(Object.keys(copy.settings).length!==Object.keys(project.settings).length)
    throw new RangeError('Missing scene setting.')
  return copy
}
export const serialize=project=>JSON.stringify(validate(project))

// A sample counts one call, including pre-start idle and post-result input.
// Checkpoints only come from the simulation, never from a project file.
export function player(project) {
  const {scene,settings,inputs}=validate(project)
  const lab=labs.find(item=>item.id===scene)
  let position=0,state=initialise(lab)
  const cache=[structuredClone(state)]
  function snapshot() {
    return {position,state:structuredClone(state),stats:Object.fromEntries(lab.stats(state))}
  }
  function seek(to) {
    if(!Number.isInteger(to)||to<0||to>inputs.length) throw new RangeError('Sample outside replay.')
    const index=Math.min(Math.floor(to/stride),cache.length-1)
    if(to<position||position<index*stride) {
      position=index*stride
      state=structuredClone(cache[index])
    }
    while(position<to) {
      tick(lab,state,settings,inputs[position++])
      if(position===cache.length*stride) cache.push(structuredClone(state))
    }
    return snapshot()
  }
  return {
    get position(){return position},
    length:inputs.length,
    seek,
    step:()=>seek(Math.min(position+1,inputs.length)),
    branch(extra) {
      if(!Array.isArray(extra)||extra.length>limit-position) throw new RangeError('Invalid branch length.')
      return record(scene,inputs.slice(0,position).concat(extra),settings)
    }
  }
}
