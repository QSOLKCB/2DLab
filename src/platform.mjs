// Feet are the origin. One-way platforms test the crossed edge, not the final overlap.
export const roofs = [
  [0, 205, 122], [167, 173, 69], [282, 141, 74], [401, 184, 114],
  [578, 154, 65], [686, 118, 75], [821, 174, 65], [936, 146, 110],
  [1098, 111, 62], [1214, 165, 116]
]
export const finish = 1280
export function platform() {
  return { x: 58, y: 205, vx: 0, vy: 0, dir: 1, grounded: true, air: 0,
    camera: 0, grace: 0, queued: 0, falls: 0, gems: roofs.slice(1,-1).map(
      ([x,y,w]) => ({x: x + Math.floor(w/2), y: y-26, got: false})) }
}
export function run(s, input, opt, probe, emit) {
  const {dx, a} = input
  s.vx = dx ? Math.max(-2.75, Math.min(2.75, s.vx + dx*.55)) : s.vx*.63
  if (Math.abs(s.vx)<.05) s.vx = 0
  if (dx) s.dir = dx
  if (a) s.queued = opt.buffer + 1
  if (s.queued && (s.grounded || s.grace)) {
    if(probe) probe.accepted=s.grounded?'ground':'grace'
    s.vy = -6.2
    s.grounded = false
    s.queued = s.grace = 0
    s.event = 'jump'
    emit?.('jump',s.x-s.camera,s.y)
  }
  if (s.queued) s.queued--
  if (s.grace) s.grace--
  const old = s.y
  s.x = Math.max(6, Math.min(1324, s.x+s.vx))
  s.vy = Math.min(9,s.vy+.27)
  s.y += s.vy
  if(probe) Object.assign(probe,{x:s.x,y:s.y})
  const was = s.grounded
  s.grounded = false
  for (const [x,y,w] of roofs) {
    if(probe) probe.checks++
    if (s.x+4>=x && s.x-4<x+w && old<=y && s.y>=y) {
      if(probe) probe.roof=probe.checks
      s.y=y
      s.vy=s.grace=0
      s.grounded=true
      break
    }
  }
  if (was && !s.grounded) s.grace=opt.grace
  s.air = s.grounded ? 0 : s.air+1
  s.camera = Math.round(Math.max(0,Math.min(850, s.x-135)))
  for (const gem of s.gems) {
    if (!gem.got && Math.abs(gem.x-s.x)<13 && Math.abs(gem.y-s.y+13)<18) {
      gem.got=true
      gem.time=s.tick
      s.event='gem'
      emit?.('gem',gem.x-s.camera,gem.y)
    }
  }
  if (s.y>295) {
    emit?.('fall',s.x-s.camera,s.y)
    const fresh=platform()
    Object.assign(s, fresh, {gems:s.gems, falls:s.falls+1, event:'fall'})
  }
  if (s.grounded && s.x>=finish) s.result='Relay reached'
}
