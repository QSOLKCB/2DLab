// Bun supplies local file I/O. Every format decision is made by the SDK.
import {
  VERSION, readProject, replayField, readTurntableZip, MAX_JSON_BYTES, MAX_ZIP_BYTES,
  sprites, terrain, actions, patterns, replay, director, world, effects
} from '../sdk/v1/index.mjs'

function inspect({kind,format,data}) {
  const info={sdk:VERSION,kind,format}
  if(kind==='effects') {
    const s=effects.create(data.settings).sample(data.frame)
    return {...info,frame:s.frame,live:s.live,drops:s.drops.length,crate:s.crate,fragments:s.fragments.length}
  }
  if(kind==='world') {
    const {width,height,steps,ok}=terrain.analyse(world.flatten(data)).report
    return {...info,name:data.base.name,width,height,steps,ok,recipe:data.recipe}
  }
  if(kind==='director') {
    const {loop,period}=director.compile(data)
    return {...info,poses:data.nodes.length,loop,period}
  }
  if(kind==='field') {
    const log=JSON.stringify(data)
    return {...info,orders:data.orders.length,flow:replayField(log),individual:replayField(log,'individual')}
  }
  if(kind==='replay') {
    const run=replay.player(data),{state,stats}=run.seek(run.length)
    return {...info,scene:data.scene,samples:run.length,ticks:state.tick,result:state.result,stats}
  }
  if(kind==='sprite') {
    const clip=sprites.compile(data)
    return {...info,name:data.name,size:clip.size,frames:clip.frames.length,durationMs:clip.durationMs}
  }
  if(kind==='terrain') {
    const {width,height,ok,steps,issues}=terrain.analyse(data).report
    return {...info,name:data.name,width,height,ok,steps,issues}
  }
  if(kind==='actions') {
    const log=actions.replay(data)
    return {...info,ticks:log.length,contacts:log.filter(t=>t.contact).map(t=>t.tick)}
  }
  if(kind==='pattern') {
    const {peak,closest,first,hits}=patterns.compile(data).stats
    return {...info,ticks:patterns.duration,peak,closest,first,hits}
  }
  const {name,width,height,frames,files}=data
  return {...info,name,width,height,frames:frames.length,layers:files&&Object.keys(files),pivot:frames[0].pivot}
}

async function load(path) {
  if(!path) return readProject(sprites.serialize(sprites.sample()))
  const file=Bun.file(path)
  const zip=path.toLowerCase().endsWith('.zip')
  if(file.size>(zip?MAX_ZIP_BYTES:MAX_JSON_BYTES)) throw Error('File exceeds the size limit.')
  const bytes=await file.bytes()
  if(!zip) return readProject(bytes)
  const {metadata}=readTurntableZip(bytes)
  return {kind:'directional-atlas',format:metadata.format,data:metadata}
}

try {
  console.log(JSON.stringify(inspect(await load(Bun.argv[2]))))
} catch(error) {
  console.error(JSON.stringify({error:error.message}))
  process.exitCode=1
}
