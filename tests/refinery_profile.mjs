// Pass an absolute path to an archive of the baseline. No network or DOM.
import * as sdk from '../sdk/v1/index.mjs'
import {example} from '../examples/sdk/trace.mjs'

const baseline=await import(process.argv[2]+'/sdk/v1/index.mjs')
let symbols=0,steps=0
function compareExports(old,current) {
  for(const key of Object.keys(old)) {
    symbols++
    if(!Object.hasOwn(current,key)||typeof old[key]!==typeof current[key])
      throw Error('Missing or changed export '+key)
    if(old[key]?.[Symbol.toStringTag]==='Module') compareExports(old[key],current[key])
  }
}
compareExports(baseline,sdk)
const projects=sdk.scenes.ids.map(example)
for(const p of projects) {
  const game=baseline.scenes.create(p.scene,p.settings),run=sdk.replay.player(p)
  for(const v of p.inputs) {
    if(!Bun.deepEquals(game.step(v),run.step().state,true))
      throw Error(p.scene+' differs at '+run.position)
    steps++
  }
}
console.log({symbols,steps})
const sample=projects[0],raw=sdk.replay.serialize(sample)
const player=sdk.replay.player(sample)
console.log('Skyline bytes',raw.length)
function measure(name,fn) {
  for(let i=0;i<10;i++) fn()
  const times=Array.from({length:100},()=>{
    const start=performance.now()
    fn()
    return performance.now()-start
  }).sort((a,b)=>a-b)
  console.log(name,...[49,94,99].map(i=>times[i].toFixed(3)))
}
function direct(api) {
  for(const p of projects) {
    const game=api.scenes.create(p.scene,p.settings)
    for(const v of p.inputs) game.step(v)
  }
}
measure('six live baseline',()=>direct(baseline))
measure('six live current',()=>direct(sdk))
measure('six player builds and end seeks',()=>{
  for(const p of projects) {
    const run=sdk.replay.player(p)
    run.seek(run.length)
  }
})
measure('read Skyline',()=>sdk.readProject(raw))
measure('cached Skyline 447,14,247,0',()=>{
  for(const t of [447,14,247,0]) player.seek(t)
})
const inputs=[raw,sdk.sprites.serialize(sdk.sprites.sample()),JSON.stringify({
  format:'qsol.2dlab.field.v2',raids:true,orders:[{tick:1,ids:[0,1,2,3,4],to:178,shape:'line'}]
}),JSON.stringify({format:sdk.effects.format,frame:124,settings:{
  ...sdk.effects.defaults,weather:'rain',ripples:true,smash:true}})]
measure('four track open and pulse 700',()=>sdk.engine.compose(inputs).seek(700))
const session=sdk.engine.compose(inputs)
session.seek(session.last)
measure('four cached seeks',()=>{
  for(const t of [22350,700,12350,0]) session.seek(t)
})
