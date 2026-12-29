import {validateSpriteProject} from '../vendor/sprite2d.mjs'
import {footLine,timing} from './sprites.mjs'

// A tick samples the loop at its start. Never add rounded per-cel tick counts.
// The last interval may end between ticks, so sample later loops in absolute time.
export function sequence(project,poses={}) {
  const p=validateSpriteProject(project),clock=timing(p)
  const fixed=Object.create(null)
  if(!poses||typeof poses!=='object'||Array.isArray(poses)) throw new TypeError('Expected pose mapping')
  for(const [name,index] of Object.entries(poses)) {
    if(!['idle','rise','fall'].includes(name)||!Number.isInteger(index)||!p.frames[index])
      throw new RangeError('Invalid pose '+name)
    fixed[name]=index
  }
  let end=0
  const spans=p.frames.map(({durationMs},index)=>{
    const start=end
    end+=durationMs
    return {index,start,end,first:Math.ceil(start*60/1000),last:Math.ceil(end*60/1000)-1}
  })
  const pivot={x:p.recipe.size/2,y:footLine(p)}
  function sample(tick,body) {
    if(!Number.isInteger(tick)||tick<0||tick>0xffffffff) throw new RangeError('Expected uint32 tick')
    let phase='loop'
    if(body!==undefined) {
      if(typeof body?.grounded!=='boolean'||!Number.isFinite(body.vx)||!Number.isFinite(body.vy))
        throw new TypeError('Invalid animation body')
      phase=body.grounded?(Math.abs(body.vx)>.2?'run':'idle'):(body.vy<0?'rise':'fall')
    }
    if(fixed[phase]!==undefined) return {phase,index:fixed[phase],elapsed:null,remaining:null}
    return {phase,...clock.inspect(tick*1000/60)}
  }
  return {pivot,spans,clock,sample}
}
