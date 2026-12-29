import {expect,test} from 'bun:test'
import {engine,replay,sound,actions,patterns,director,sprites,terrain,effects,world,replayField,scenes} from '../sdk/v1/index.mjs'
import {example} from '../examples/sdk/trace.mjs'
import plan from '../vendor/cinder.mjs'

const sprite=sprites.setDuration(sprites.sample(),0,217)
const line={format:'qsol.2dlab.field.v2',raids:true,
  orders:[{tick:1,ids:[0,1,2,3,4],to:178,shape:'line'}]}
const motion={format:director.format,upper:3,lower:4,bend:1,nodes:[
  {x:7,y:0,next:1,hold:2,blend:1,ease:'linear'},
  {x:2,y:3,next:1,hold:1,blend:3,ease:'smooth'}]}
const storm={format:effects.format,settings:{...effects.defaults,smash:true,weather:'rain'},frame:124}
const encode=p=>JSON.stringify(p)

test('1,000 random absolute seeks agree with native clocks across idle, boundaries and holds',()=>{
  const project=example('platformer'),player=replay.player(project),clock=sprites.timing(sprite)
  const session=engine.compose([project,sprite,line,motion].map(encode))
  expect(session.last).toBe(270000)
  const raw=encode(line),refs=new Map()
  let seed=17
  for(let i=0;i<1000;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const t=[0,1,2,3,49,50,650,651,699,700,749,750,269999,270000][i]??seed%270001
    const [game,cel,field,rig]=session.seek(t).tracks
    const sample=Math.min(Math.floor(t/50),player.length)
    expect(game.position).toBe(sample)
    expect(game.data.stats).toEqual(player.seek(sample).stats)
    expect(cel.data).toEqual(clock.inspect(Math.min(Math.floor(t/3),clock.total-1)))
    const tick=Math.floor(t/750)
    if(!refs.has(tick)) refs.set(tick,replayField(raw,'flow',tick))
    expect(field.data.flow).toEqual(refs.get(tick))
    expect(rig.data).toEqual(director.compile(motion).sample(Math.min(6,Math.floor(t/50))))
  }
  expect(session.seek(700).tracks[0].data.cues[0].kind).toBe('jump')
  session.seek(session.last)
  expect(session.step().position).toBe(session.last)
},30000)

test('all six recordings expose the right cue interval and preserve seek position on summary',()=>{
  for(const id of scenes.ids) {
    const log=example(id),cues=sound.events(log),run=engine.open(replay.serialize(log))
    expect(run.seek(0).data.cues).toEqual([])
    for(let at=0;at<log.inputs.length;at++) {
      const sample=run.step()
      expect(sample.data.cues).toEqual(cues.filter(c=>c.at===at))
    }
    const first=run.seek(1)
    run.summary()
    expect(run.position).toBe(1)
    first.data.cues.push('fault')
    expect(run.seek(1).data.cues).not.toContain('fault')
    expect(run.step().position).toBe(2)
  }
})

test('project adapters keep native indexing and detach borrowed observations',()=>{
  const fight=actions.starter(),log=actions.replay(fight),a=engine.open(encode(fight))
  expect(a.seek(0).data.contact).toBeNull()
  expect(a.step().data).toEqual(log[0])
  expect(a.seek(a.last).data).toEqual(log.at(-1))
  const p=patterns.starter(),route=engine.open(encode(p))
  expect(route.seek(600).data.pilot).toEqual(p.route[600])
  expect(route.seek(0).data.gap).toBeNull()
  const fx=engine.open(encode(storm))
  expect(fx.summary().frame).toBe(124)
  expect(fx.seek(112).data.fragments).toBe(16)
  expect(fx.seek(111).data.crate).toBe('intact')
  const meta=sprites.atlas(sprite).metadata
  expect(engine.open(encode(meta)).seek(217).data.index).toBe(1)
  for(const p of [terrain.starter(),terrain.toLevel(terrain.starter()).map,plan,
    world.generate({seed:42,sea:48,forest:40})]) {
    const run=engine.open(encode(p))
    expect(run.format).toBe(p.format)
    expect(run.hz).toBe(0)
    expect(run.step().data.width).toBeGreaterThan(0)
  }
  const f=engine.open(encode(line)),last=f.seek(360)
  last.data.individual.positions.pop()
  expect(f.seek(360).data.individual).toEqual(replayField(encode(line),'individual'))
  expect(f.seek(0).data.flow.tick).toBe(0)
})

test('bad input, failed seeks and source mutation cannot corrupt a session',()=>{
  const raw=new TextEncoder().encode(encode(sprite)),run=engine.compose([raw])
  const before=run.seek(75)
  raw.fill(0)
  for(const n of [NaN,Infinity,-1,.1,run.last+1]) {
    expect(()=>run.seek(n)).toThrow()
    expect(run.position).toBe(75)
  }
  expect(run.seek(75)).toEqual(before)
  for(const files of [[],null,Array(5).fill(encode(sprite)),[raw],['{}'],[encode(sprite),'bad'],
    [new Uint8Array([80,75])],[new Uint8Array(262145)]]) expect(()=>engine.compose(files)).toThrow()
})
