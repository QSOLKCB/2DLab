import {test,expect} from 'bun:test'
import {sound,replay,scenes} from '../sdk/v1/index.mjs'
import {example} from '../examples/sdk/trace.mjs'
import {labs,initialise,settingsFor,tick} from '../src/labs.mjs'

const cue={at:0,x:240,y:135,kind:'hit'}

test('six replay timelines agree with live emission and preserve the original event slot',()=>{
  const counts=[17,2,7,4,3,41]
  for(const [index,id] of scenes.ids.entries()) {
    const project=example(id),lab=labs.find(l=>l.id===id),state=initialise(lab)
    const game=scenes.create(id,project.settings),actual=[]
    for(const [at,input] of project.inputs.entries()) {
      tick(lab,state,project.settings,input,(kind,x,y)=>actual.push({at,kind,x,y}))
      expect(state).toEqual(game.step(input))
      if(actual.at(-1)?.at===at) expect(state.event).toBe(actual.at(-1).kind)
    }
    expect(actual.length).toBe(counts[index])
    expect(sound.events(project)).toEqual(actual)
    expect(sound.events(JSON.parse(replay.serialize(project)))).toEqual(actual)
  }
})
test('a simultaneous shot, kill and impact all survive in resolution order',()=>{
  const lab=labs.find(l=>l.id==='shooter'),s=initialise(lab),events=[]
  s.ships[0].hp=1
  s.shots.push({x:s.ships[0].x-6,y:s.ships[0].y})
  s.bullets.push({x:s.x,y:s.y,vx:0,vy:0})
  tick(lab,s,settingsFor(lab),{fire:true},(...args)=>events.push(args))
  expect(events.map(e=>e[0])).toEqual(['shot','gem','hit'])
  expect(events[0].slice(1)).toEqual([74,140])
  expect(events[1][1]).toBeGreaterThan(240)
  expect(s.event).toBe('hit')
})
test('input silence, chronological offsets and pre-respawn position',()=>{
  const p=replay.record('platformer',[{},{},{a:true}])
  expect(sound.events(p)).toEqual([{at:2,kind:'jump',x:58,y:205}])
  const lab=labs[0],s=initialise(lab),result=[]
  Object.assign(s,{started:true,x:500,y:296,camera:365})
  tick(lab,s,settingsFor(lab),{},(...args)=>result.push(args))
  expect(result[0][1]).toBe(135)
  expect(s.x).toBe(58)
  const a=sound.mix([cue]),b=sound.mix([{...cue,at:2}])
  expect(b.left.slice(0,800).every(v=>v===0)).toBe(true)
  expect(b.left.slice(800)).toEqual(a.left)
})
test('1,000 seeded spatial positions conserve power and match reflected channels',()=>{
  let seed=16
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2**32
  }
  for(let i=0;i<1000;i++) {
    const listener=random()*480,x=random()*700-110,y=random()*500-100,volume=random()
    const a=sound.position(x,y,{listener,volume})
    const b=sound.position(2*listener-x,y,{listener,volume})
    const d=Math.hypot(x-listener,y-135)/240
    expect(Math.hypot(a.left,a.right)).toBeCloseTo(volume/(1+d*d),12)
    expect(a.left).toBeCloseTo(b.right,12)
    expect(a.right).toBeCloseTo(b.left,12)
  }
  expect(sound.position(0,135).right).toBe(0)
  expect(sound.position(480,135).left).toBe(0)
})
test('all patches are distinct, finite, bounded and reproducible in signed stereo PCM',()=>{
  const hashes=new Set()
  for(const kind of sound.kinds) {
    const events=[{...cue,kind,x:0}]
    const {left,right}=sound.mix(events)
    expect(left.length).toBe(3600)
    expect(left.every(v=>Math.abs(v)<=.125)).toBe(true)
    expect(right.every(v=>v===0)).toBe(true)
    expect(left[0]).toBe(0)
    expect(left.at(-1)).toBe(0)
    const bytes=sound.wav(events)
    const view=new DataView(bytes.buffer)
    expect(bytes.length).toBe(14444)
    expect(view.getUint32(24,true)).toBe(24000)
    for(let j=0;j<3600;j++) {
      if(view.getInt16(44+4*j,true)!==Math.round(32767*left[j])||view.getInt16(46+4*j,true)!==0)
        throw Error('Stereo packing '+kind+' '+j)
    }
    expect(sound.wav(events)).toEqual(bytes)
    hashes.add(Bun.hash(bytes))
  }
  expect(hashes.size).toBe(6)
  const mono=sound.mix([{...cue,x:0}],{spatial:false})
  expect(mono.left).toEqual(mono.right)
  expect(sound.mix([cue],{volume:0}).left.every(v=>v===0)).toBe(true)
})
test('voice expiry, saturation, invalid inputs and boundaries',()=>{
  const full=Array(8).fill(cue)
  const busy=sound.mix([...full,{...cue,at:8},{...cue,at:9}])
  expect(busy.dropped).toBe(1)
  expect(busy.left.slice(3600)).toEqual(sound.mix([cue]).left)
  expect(sound.mix(full,{volume:1}).left.every(v=>Math.abs(v)<=1)).toBe(true)
  expect(sound.wav([]).length).toBe(44)
  expect(sound.mix([{...cue,at:2399}]).left.length).toBe(2408*400)
  for(const patch of [{kind:'ambient'},{x:NaN},{at:-1},{at:.1},{at:2400},{y:Infinity},{other:true}])
    expect(()=>sound.mix([{...cue,...patch}])).toThrow()
  for(const option of [{volume:1.1},{listener:481},{spatial:1},null,{gain:0}])
    expect(()=>sound.mix([],option)).toThrow()
  expect(()=>sound.mix([{...cue,at:1},cue])).toThrow()
  expect(()=>sound.mix(Array(19201).fill(cue))).toThrow()
  expect(()=>sound.events({})).toThrow()
})

test('three-shot WAV matches the browser fixture and detects a changed sample',()=>{
  const project=replay.record('shooter',Array.from({length:15},()=>({fire:true})))
  const raw=sound.wav(sound.events(project))
  const digest=()=>new Bun.CryptoHasher('sha256').update(raw).digest('hex')
  const expected='07d5b48997668cdbcd3a9665ec52d597f2046b8d508c5c164e1e618c634160fa'
  expect(digest()).toBe(expected)
  raw[48]^=1
  expect(digest()).not.toBe(expected)
})
