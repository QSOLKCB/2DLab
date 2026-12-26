import {parseSpriteProject,SPRITE_FORMAT} from '../../vendor/sprite2d.mjs'
import {parseTerrain,format as terrain} from '../../src/terrain.mjs'
import {parse as parseActions,format as actions} from '../../src/actions.mjs'
import {parsePattern,format as pattern} from '../../src/patterns.mjs'
import {directional,animated,validateAtlas} from './atlas.mjs'

export const MAX_JSON_BYTES=256*1024

function decode(input) {
  if(typeof input==='string') {
    if(input.length>MAX_JSON_BYTES||new TextEncoder().encode(input).length>MAX_JSON_BYTES)
      throw new RangeError('JSON exceeds 256 KiB.')
    return input.replace(/^\uFEFF/,'')
  }
  if(!(input instanceof Uint8Array||input instanceof ArrayBuffer))
    throw new TypeError('Pass JSON text, a Uint8Array or an ArrayBuffer.')
  if(input.byteLength>MAX_JSON_BYTES) throw new RangeError('JSON exceeds 256 KiB.')
  return new TextDecoder('utf-8',{fatal:true}).decode(input)
}

// Preserve the source format even when Level-Edit import yields native terrain.
// Pass original text to the editors so their format-specific byte limits apply.
export function readProject(input) {
  const raw=decode(input),value=JSON.parse(raw)
  const format=value?.format
  switch(format) {
    case SPRITE_FORMAT:return {kind:'sprite',format,data:parseSpriteProject(raw)}
    case terrain:case 'le/1':case 'plan/1':
      return {kind:'terrain',format,data:parseTerrain(raw)}
    case actions:return {kind:'actions',format,data:parseActions(raw)}
    case pattern:return {kind:'pattern',format,data:parsePattern(raw)}
    case directional:case animated:
      return {kind:format===directional?'directional-atlas':'sprite-atlas',format,data:validateAtlas(value)}
    default:throw new TypeError('Unsupported or missing 2D Lab format.')
  }
}

export function readAtlas(input) {
  return validateAtlas(JSON.parse(decode(input)))
}
