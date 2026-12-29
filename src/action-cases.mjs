import {starter,putInput} from './actions.mjs'

// Standalone examples for the inspector. Never install these in edit history.
export function example(name) {
  const p=starter()
  if(name==='fast') {
    const frames=p.moves[0].frames
    frames[4].hit=[5,-33,6,12]
    for(const i of [5,6]) frames[i].hit=[53,-33,6,12]
    return {project:p,tick:6}
  }
  if(name==='throw') {
    putInput(p,8,0,3)
    putInput(p,42,0,0)
    return {project:p,tick:13}
  }
  if(name==='priority') {
    putInput(p,1,1,0)
    return {project:p,tick:5}
  }
  p.distance=name==='edge'?47:48
  return {project:p,tick:6}
}
