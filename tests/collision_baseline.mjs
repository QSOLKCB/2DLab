// Optional independent comparison against an extracted, unmodified main.
import {actions} from '../sdk/v1/index.mjs'
import {putInput} from '../src/actions.mjs'

if(!process.argv[2]) throw Error('Pass the path to the baseline source directory.')
const base=await import(Bun.pathToFileURL(process.argv[2]+"/sdk/v1/index.mjs").href)
let seed=3003,changed=0
const roll=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n
for(let i=0;i<1000;i++) {
  const p=base.actions.starter()
  p.distance=24+roll(51)
  p.guard=!!roll(2)
  for(const m of p.moves) for(const f of m.frames) if(f.live) {
    f.hit=[roll(70)-20,-40+roll(20),9,10]
    f.hurt=[roll(8)-14,-42,22,42]
  }
  for(let j=0;j<12;j++) putInput(p,roll(180)+1,roll(2),roll(4))
  const original=base.actions.replay(p)
  const {reference,first}=actions.compareCollisions(p)
  const diff=actions.firstDifference(original,reference.log)
  if(diff) throw Error(JSON.stringify({i,diff,p}))
  if(first) changed++
}
console.log('1,000 unchanged reference fights. Swept branch diverged in',changed)
