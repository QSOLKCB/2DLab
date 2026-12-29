// Compare the same six Replay v1 inputs against a local baseline archive.
import {example} from '../examples/sdk/trace.mjs'
import {scenes,sound} from '../sdk/v1/index.mjs'

const old=await import(process.argv[2]+'/sdk/v1/index.mjs')
const logs=scenes.ids.map(example)
function run(api) {
  for(const log of logs) {
    const game=api.scenes.create(log.scene,log.settings)
    for(const input of log.inputs) game.step(input)
  }
}
const events=logs.map(sound.events)
console.log('Cues',events.map(list=>list.length))
function measure(label,fn) {
  for(let i=0;i<20;i++) fn()
  const samples=Array.from({length:200},()=>{
    const start=performance.now()
    fn()
    return performance.now()-start
  }).sort((a,b)=>a-b)
  console.log(label,...[(samples[99]+samples[100])/2,samples[189],samples[199]].map(v=>v.toFixed(3)))
}
measure('Baseline scenes',()=>run(old))
measure('Current scenes',()=>run({scenes}))
measure('Validate and collect',()=>logs.map(sound.events))
measure('Mix',()=>events.map(list=>sound.mix(list)))
measure('WAV including mix',()=>events.map(list=>sound.wav(list)))
