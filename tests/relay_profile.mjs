// One sample = mean microseconds per tick over a fresh 600-tick route.
import {scenes} from '../sdk/v1/index.mjs'
const times=[]
for(let i=-100;i<500;i++) {
  const game=scenes.create('platformer')
  const start=performance.now()
  for(let j=0;j<600;j++) game.step({dx:1,a:j%61===0})
  if(i>=0) times.push((performance.now()-start)*1000/600)
}
times.sort((a,b)=>a-b)
console.log(Bun.version,times[249],times[474],times[499])
