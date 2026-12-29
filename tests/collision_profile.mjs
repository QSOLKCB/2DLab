// Run from either checkout. Report median / p95 / maximum µs per 180-tick replay.
import * as sdk from '../sdk/v1/index.mjs'
const p=sdk.actions.starter()
function profile(label,fn,n) {
  const times=[]
  for(let i=-40;i<200;i++) {
    const start=performance.now()
    for(let j=0;j<n;j++) fn()
    if(i>=0) times.push((performance.now()-start)*1000/n)
  }
  times.sort((a,b)=>a-b)
  console.log(Bun.version,label,times[99],times[189],times[199])
}
profile('reference',()=>sdk.actions.replay(p),20)
if(sdk.actions.compareCollisions) profile('comparison',()=>sdk.actions.compareCollisions(p),5)
