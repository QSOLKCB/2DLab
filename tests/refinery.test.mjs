import {test,expect} from 'bun:test'
import {replay,scenes,readProject,replayField,MAX_JSON_BYTES} from '../sdk/v1/index.mjs'
import {example} from '../examples/sdk/trace.mjs'

test('1,000 seeded recordings match live steps, checkpoint restores and branches',()=>{
  let seed=8008
  const roll=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*n/4294967296)
  for(let n=0;n<1000;n++) {
    const id=scenes.ids[n%6],{controls,settings}=replay.describe(id)
    const options=Object.fromEntries(settings.map(r=>[r.key,r.min===undefined?
      !!roll(2):r.min+roll(r.max-r.min+1)]))
    const game=scenes.create(id,options)
    const inputs=Array.from({length:121+roll(140)},(_,i)=>{
      const v={}
      if(i<4) return v
      for(const key of controls) {
        if(key==='order') {
          if(!roll(10)) v.order={tile:roll(130)}
        } else if(key.length===2) v[key]=roll(3)-1
        else v[key]=!roll(10)
      }
      return v
    })
    const raw=replay.serialize(replay.record(id,inputs,options))
    const {data}=readProject(new TextEncoder().encode(raw))
    expect(data.inputs).toEqual(inputs)
    const run=replay.player(data),cut=roll(inputs.length)
    let saved=structuredClone(game.state)
    for(const [i,input] of inputs.entries()) {
      game.step(input)
      if(i+1===cut) saved=structuredClone(game.state)
    }
    expect(run.seek(run.length).state).toEqual(game.state)
    expect(run.step().stats).toEqual(game.stats())
    expect(run.seek(cut).state).toEqual(saved)
    const fork=replay.player(run.branch(inputs.slice(cut)))
    expect(fork.seek(fork.length).state).toEqual(game.state)
    run.seek(0)
    for(let i=0;i<5;i++) run.step()
    expect(run.seek(run.length).state).toEqual(game.state)
  }
},30000)

test('stepping every sample, pre-start idle, terminal padding and one changed jump',()=>{
  for(const id of scenes.ids) {
    const p=example(id),run=replay.player(p),game=scenes.create(id)
    for(const v of p.inputs) expect(run.step().state).toEqual(game.step(v))
    expect(run.position).toBe(p.inputs.length)
    if(id==='tactics') expect(run.step().state.tick).toBeLessThan(run.length)
  }
  const p=example('platformer'),run=replay.player(p)
  const end=run.seek(run.length)
  expect(end.state.result).toBe('Relay reached')
  run.seek(13)
  const changed=replay.player(run.branch([{},...p.inputs.slice(14)]))
  expect(changed.seek(13)).toEqual(run.seek(13))
  expect(changed.step()).not.toEqual(run.step())
  expect(changed.seek(run.length).state).not.toEqual(end.state)
  expect(run.seek(run.length)).toEqual(end)
})

test('input and state ownership including nested boxes and cached board tiles',()=>{
  const input={order:{box:[0,0,480,270]}}
  const p=replay.record('rts',[{},input,{order:{all:true}},...Array(240).fill({})])
  input.order.box[2]=0
  expect(p.inputs[1].order.box[2]).toBe(480)
  const run=replay.player(p)
  p.inputs[1]={}
  expect(run.step().state.tick).toBe(0)
  expect(run.step().state.tick).toBe(1)
  run.seek(120).state.tiles[0]='!'
  run.seek(240)
  expect(run.seek(120).state.tiles[0]).toBe('~')
  expect(run.branch([]).inputs[1].order.box[2]).toBe(480)
  for(const t of [-1,1.5,NaN,244]) expect(()=>run.seek(t)).toThrow()
  expect(run.position).toBe(120)
  expect(()=>run.branch(Array(replay.limit).fill({}))).toThrow()
})

test('malformed projects fail before playback, including bad terminal suffixes',()=>{
  const p=example('platformer')
  const bad=[null,[],{...p,format:'other'},{...p,scene:'toString'},{...p,settings:{}},
    {...p,settings:{...p.settings,grace:-1}},{...p,settings:{...p.settings,light:0}},
    {...p,state:{}},{...p,inputs:null},{...p,inputs:Array(replay.limit+1).fill({})}]
  for(const v of [null,[],{dx:2},{dx:.1},{dx:'1'},{a:1},{fire:true},{order:{tile:0}},
    JSON.parse('{"__proto__":{}}')]) bad.push({...p,inputs:[...p.inputs,v]})
  for(const v of bad) expect(()=>readProject(JSON.stringify(v))).toThrow()
  for(const order of [{tile:130},{tile:-1},{box:[0,0,481,270]},{box:[1,2,0,2]},
    {box:[1,2,3]},{all:false},{tile:1,all:true},null])
    expect(()=>replay.record('rts',[{order}])).toThrow()
  expect(()=>replay.record('tactics',[{order:{all:true}}])).toThrow()
  expect(()=>replay.record('fighter',Array(1))).toThrow()
  expect(()=>replay.record('fighter',[{dx:NaN}])).toThrow()
  const run=replay.player(replay.record('shooter',[]))
  expect(run.step().position).toBe(0)
  const input={cx:-1,cy:-1,a:false,b:false,order:{box:[480,270,480,270]}}
  const raw=replay.serialize(replay.record('rts',Array(replay.limit).fill(input)))
  expect(raw.length).toBeLessThan(MAX_JSON_BYTES)
  expect(readProject(raw).data.inputs.length).toBe(replay.limit)
})

test('portable Field v1 and v2 logs retain their own clock and strict reader',()=>{
  const command={tick:1,ids:[0,1,2,3,4],to:178}
  const log=(v,changes={})=>JSON.stringify({format:'qsol.2dlab.field.v'+v,raids:true,orders:[{...command,...changes}]})
  for(const raw of [log(1),log(2,{shape:'line'})]) {
    expect(readProject(raw).kind).toBe('field')
    const bytes=new TextEncoder().encode(raw)
    expect(replayField(bytes.buffer).tick).toBe(251)
    expect(replayField(raw,'individual').stock).toBe(raw===log(1)?10:9)
    expect(replayField(raw,'flow',0).tick).toBe(0)
    expect(replayField(raw,'flow',12).positions).toEqual(replayField(raw,'individual',12).positions)
  }
  expect(replayField(log(2,{shape:'wedge'})).tick).toBe(339)
  for(const raw of [log(1,{shape:'line'}),log(2,{shape:'arc'}),log(1,{tick:0}),log(1)+' '.repeat(65536)]) {
    expect(()=>readProject(raw)).toThrow()
    expect(()=>replayField(raw)).toThrow()
  }
  expect(()=>replayField(log(1),'rush')).toThrow()
  expect(()=>replayField(log(1),'flow',361)).toThrow()
})
