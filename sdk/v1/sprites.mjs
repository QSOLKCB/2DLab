import {validateSpriteProject} from '../../vendor/sprite2d.mjs'
import {spriteSource} from '../../src/graphics.mjs'
export {
  parseSpriteProject as parse,serializeSpriteProject as serialize,generateSprite as generate,
  buildSpriteAtlas as atlas,rgbaFrame as rgba,spriteFrameAt as frameAt,
  paintSpritePixel as paint,fillSpritePixels as fill,setSpritePalette as setPalette,
  setSpriteDuration as setDuration,duplicateSpriteFrame as duplicate
} from '../../vendor/sprite2d.mjs'
export {sampleSprite as sample} from '../../src/sprites.mjs'

// Compile once when the project changes. Sampling no longer validates or
// copies a whole project in the render loop.
export function compile(project) {
  const {clock,size,rgba}=spriteSource(validateSpriteProject(project))
  return {size,frames:rgba,durationMs:clock.total,at(ms) {
    if(!Number.isFinite(ms)||ms<0) throw new RangeError('Expected non-negative milliseconds.')
    return clock.at(ms)
  }}
}
export {timing,footLine} from '../../src/sprites.mjs'
export {sequence} from '../../src/sequence.mjs'
