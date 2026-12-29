import {replay as simulate,validate} from '../../src/actions.mjs'
export {starter,parse,phase,boxes,overlap,canCancel,firstDifference} from '../../src/actions.mjs'

export function replay(project) {
  return simulate(validate(project))
}
export {compareCollisions} from '../../src/action-collisions.mjs'
