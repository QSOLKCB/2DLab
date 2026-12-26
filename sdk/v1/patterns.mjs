import {parsePattern,field,analyse,presets} from '../../src/patterns.mjs'
export {starter,parsePattern as parse,position,move,follow,hz,duration} from '../../src/patterns.mjs'

export const names=Object.freeze(Object.keys(presets))

export function compile(project) {
  // Validate after edits, before scheduling a single potentially zero interval.
  const copy=parsePattern(JSON.stringify(project))
  const frames=field(copy)
  return {frames,route:copy.route,stats:analyse(frames,copy.route)}
}
