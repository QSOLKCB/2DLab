import * as effects from './effects.mjs'
import * as world from './world.mjs'
import * as director from './director.mjs'
import * as convoy from '../../src/field.mjs'
import * as replay from './replay.mjs'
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
    case effects.format:return {kind:'effects',format,data:effects.validate(value)}
    case world.format:return {kind:'world',format,data:world.validate(value)}
    case director.format:
      director.compile(value)
      return {kind:'director',format,data:value}
    case convoy.format:case convoy.formationFormat:return {kind:'field',format,data:convoy.parse(raw)}
    case replay.format:return {kind:'replay',format,data:replay.validate(value)}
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

// Keep the 4 Hz Field protocol distinct from 60 Hz scene recordings.
// Only expose copied observations, never the internal navigation graph.
export function replayField(input,mode='flow',to=convoy.limit) {
  if(!['flow','individual'].includes(mode)||!Number.isInteger(to)||to<0||to>convoy.limit)
    throw new RangeError('Expected a Field planner and tick 0–360.')
  return fieldPlayer(convoy.parse(decode(input)),mode,false).seek(to)
}

// Keep only detached public observations. A backward seek never replays orders.
export function fieldPlayer({raids,orders},mode,cache=true) {
  const s=convoy.create(mode,raids)
  let i=0
  function observe() {
    const positions=s.units.filter(u=>!u.enemy).map(u=>u.hp?u.at:null)
    return {mode,tick:s.tick,stock:s.stock,result:s.result,positions,stats:{...s.stats}}
  }
  const history=cache?[observe()]:null
  return {seek(to) {
    while(s.tick<to&&!s.result) {
      const start=i
      while(orders[i]?.tick===s.tick+1) i++
      convoy.step(s,orders.slice(start,i))
      history?.push(observe())
    }
    return history?history[Math.min(to,s.tick)]:observe()
  }}
}
