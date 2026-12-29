// Same recorded input prefixes across engine revisions, excluding post-result calls.
import {example} from '../examples/sdk/trace.mjs'
import {scenes} from '../sdk/v1/index.mjs'

const old=await import(process.argv[2]+'/sdk/v1/index.mjs')
for(const id of scenes.ids) {
  const {inputs}=example(id)
  const reference=old.scenes.create(id),game=scenes.create(id)
  let count=0
  for(const v of inputs) {
    if(!Bun.deepEquals(reference.step(v),game.step(v),true))
      throw Error(id+' differs after sample '+(count+1))
    count++
    if(game.state.result) break
  }
  if(count!==game.state.tick) throw Error('Unexpected idle prefix')
  function measure(api) {
    const times=[]
    for(let n=-20;n<100;n++) {
      const run=api.create(id)
      const start=performance.now()
      for(let i=0;i<count;i++) run.step(inputs[i])
      times.push((performance.now()-start)*1000/count)
    }
    const sorted=times.slice(20).sort((a,b)=>a-b)
    return [49,94,99].map(i=>sorted[i].toFixed(3)).join(' / ')
  }
  console.log(id,count,measure(old.scenes),measure(scenes))
}
