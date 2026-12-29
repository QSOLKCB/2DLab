// Fresh world, uncached seek, checkpoints and final snapshot. No drawing.
import {physics} from '../sdk/v1/index.mjs'
import {defaults,setup} from '../src/harbour-physics.mjs'

console.log('µs/tick over 600 ticks | median p95 max')
for(const rig of ['transfer','swing','slide','drop']) {
  const options=setup({...defaults,rig})
  const times=[]
  for(let i=-10;i<100;i++) {
    const start=performance.now()
    physics.create(options).seek(600)
    if(i>=0) times.push((performance.now()-start)*1000/600)
  }
  times.sort((a,b)=>a-b)
  console.log(rig,...[(times[49]+times[50])/2,times[94],times[99]].map(x=>x.toFixed(3)))
}
