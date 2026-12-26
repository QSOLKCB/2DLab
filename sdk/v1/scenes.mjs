import {labs,settingsFor,initialise,tick} from '../../src/labs.mjs'

export const ids=Object.freeze(labs.map(lab=>lab.id))

// Mutate only this instance. Consumers can inspect the current state without
// needing the page router, key bindings, canvas or requestAnimationFrame loop.
export function create(id,overrides={}) {
  const lab=labs.find(item=>item.id===id)
  if(!lab) throw new RangeError('Unknown scene '+id)
  const settings=settingsFor(lab)
  for(const [key,value] of Object.entries(overrides)) {
    const rule=lab.settings.find(([name])=>name===key)
    if(!rule||(typeof rule[2]==='boolean'?typeof value!=='boolean':
      !Number.isInteger(value)||value<rule[2]||value>rule[3])) throw new RangeError('Invalid setting '+key)
    settings[key]=value
  }
  Object.freeze(settings)
  let state=initialise(lab)
  return {
    id,title:lab.title,settings,
    get state(){return state},
    step(input={}) {
      tick(lab,state,settings,input)
      return state
    },
    reset(){state=initialise(lab);return state},
    stats(){return Object.fromEntries(lab.stats(state))}
  }
}
