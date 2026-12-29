// Compare the public checkout with the actual extracted module in one Bun process.
import * as source from '../sdk/v1/index.mjs'
import {example} from '../examples/sdk/trace.mjs'

const kit=await import(process.argv[2])
function compare(label,read) {
  if(!Bun.deepEquals(read(source),read(kit),true)) throw Error('Kit mismatch at '+label)
}

let steps=0
for(const scene of source.scenes.ids) {
  const project=example(scene)
  const a=source.scenes.create(scene,project.settings),b=kit.scenes.create(scene,project.settings)
  for(const input of project.inputs) {
    if(!Bun.deepEquals(a.step(input),b.step(input),true)) throw Error(scene+' differs at '+a.state.tick)
    steps++
  }
  compare(scene+' WAV',api=>api.sound.wav(api.sound.events(project)))
}
compare('pier batches',api=>api.renderer.plan(api.graphics.pierMap(),64,16,16,64))
compare('tactical plan',api=>api.ai.plan(api.ai.battle()))

const inputs=[example('platformer'),source.sprites.sample(),
  {format:source.effects.format,settings:{...source.effects.defaults,smash:true,weather:'rain'},frame:124}
].map(p=>JSON.stringify(p))
const left=source.engine.compose(inputs),right=kit.engine.compose(inputs)
let seed=18
const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0
for(let i=0;i<1000;i++) {
  const pulse=next()%(left.last+1)
  if(!Bun.deepEquals(left.seek(pulse),right.seek(pulse),true)) throw Error('Mixed seek '+pulse)
  const bodies=[{x:200,y:80,radius:10,vx:1+next()%400},{x:220,y:80,radius:10,vx:-(next()%400)}]
  const restitution=next()/4294967296
  compare('contact '+i,api=>api.physics.create({bodies,restitution}).step())
}
console.log('Kit parity:',steps,'steps, six WAVs, pier batches, tactical plan, 1000 seeks and contacts')
