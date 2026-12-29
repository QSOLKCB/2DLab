import {boxes,validate,simulate,firstDifference,overlap} from './actions.mjs'
import {scan} from './collision.mjs'

// Each side can hit only the other fighter's hurtbox. Measure both broad
// phases before the original P1-first resolution consumes the contact.
function trace(p,size,continuous) {
  const samples=[]
  function inspect(tick,pair) {
    const previous=samples[tick-2],bodies=[],attacks=[]
    const poses=pair.map(a=>boxes(p,a))
    for(const [side,a] of pair.entries()) {
      if(a.result||!poses[side].hit) continue
      const old=previous?.attacks.find(r=>r.side===side)
      const linked=old&&old.id===a.id&&old.frame+1===a.frame&&old.dir===a.dir
      const hit=poses[side].hit,hurt=poses[1-side].hurt
      const from=linked?old.hit:hit,target=linked?old.hurt:hurt
      const layer=1<<(side*2)
      bodies.push({from,to:hit,layer,mask:layer*2},{from:target,to:hurt,layer:layer*2,mask:layer})
      const gap=[0,1].map(k=>Math.max(hurt[k]-hit[k]-hit[k+2],hit[k]-hurt[k]-hurt[k+2]))
      attacks.push({side,id:a.id,frame:a.frame,dir:a.dir,from,hit,target,hurt,
        linked:!!linked,gap,endpoint:overlap(hit,hurt)})
    }
    if(!attacks.length) return
    const grid=scan(bodies,size),all=scan(bodies,0)
    if(JSON.stringify(grid.hits)!==JSON.stringify(all.hits)) throw Error('Grid disagreement at tick '+tick)
    const extra=[false,false]
    for(const [i,r] of attacks.entries()) {
      r.span=r.linked?grid.hits.find(h=>h.i===i*2)??null:null
      extra[r.side]=continuous&&!!r.span
    }
    samples[tick-1]={attacks,grid,all}
    return extra
  }
  const log=simulate(p,inspect)
  return {log,samples:log.map((_,i)=>samples[i]??null)}
}

export function compareCollisions(project,cellSize=16) {
  validate(project)
  if(![8,16,32,64].includes(cellSize)) throw new RangeError('Choose an 8, 16, 32 or 64 px grid')
  const reference=trace(project,cellSize,false),swept=trace(project,cellSize,true)
  const first=firstDifference(reference.log,swept.log)
  return {reference,swept,first}
}
