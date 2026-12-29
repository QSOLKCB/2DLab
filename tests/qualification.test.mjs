import {test,expect} from 'bun:test'
import {FixedClock,readProject,replay,scenes,sprites,terrain,patterns,actions} from '../sdk/v1/index.mjs'
import {example} from '../examples/sdk/trace.mjs'

test('all six recordings agree across display cadences, pauses and cached reverse seeks',()=>{
  for(const id of scenes.ids) {
    const project=example(id),direct=scenes.create(id),states=[structuredClone(direct.state)]
    for(const input of project.inputs) states.push(structuredClone(direct.step(input)))
    for(const rate of [24,30,60,90,120,144]) {
      const game=scenes.create(id),clock=new FixedClock({step:1/60,maxSteps:6,maxFrame:.1})
      let i=0
      for(let frameIndex=0;i<project.inputs.length;frameIndex++) {
        if(frameIndex>project.inputs.length*4) throw Error(id+" stalled at "+rate+" Hz")
        const frame=clock.advance(1/rate,()=>{
          if(i>=project.inputs.length) return
          game.step(project.inputs[i++])
          expect(game.state).toEqual(states[i])
        })
        expect(frame.dropped).toBe(0)
        if(frame.steps&&i%47===0) {
          clock.setPaused(true)
          expect(clock.advance(20,()=>{throw Error('paused update')}).steps).toBe(0)
          clock.setPaused(false)
        }
      }
    }
    const run=replay.player(project)
    for(let i=run.length;i>=0;i-=7) expect(run.seek(i).state).toEqual(states[i])
  }
},30000)

test('1,000 seeded corruptions fail closed across project families',()=>{
  let seed=9009
  const roll=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*n/4294967296)
  const cases=[
    [sprites.sample('courier'),p=>p.frames[roll(p.frames.length)].pixels[0]=255],
    [terrain.starter(),p=>p.rows[roll(p.rows.length)]='?'],
    [patterns.starter('Helix'),p=>p.route[roll(p.route.length)][0]=-1],
    [actions.starter(),p=>p.moves[roll(p.moves.length)].damage=0],
    [{format:'qsol.2dlab.field.v2',raids:true,orders:[{tick:1,ids:[0,1],shape:'line',to:178}]},
      p=>p.orders[0].ids[1]=0],
    ...scenes.ids.map(id=>[example(id),p=>p.inputs[roll(p.inputs.length)].unknown=true])
  ]
  const encode=p=>new TextEncoder().encode(JSON.stringify(p))
  for(const [p] of cases) expect(readProject(encode(p)).format).toBe(p.format)
  for(let i=0;i<1000;i++) {
    const [source,breakRule]=cases[roll(cases.length)]
    const p=structuredClone(source)
    if(i%4===0) delete p.format
    else if(i%4===1) p.format='unsupported.'+i
    else if(i%4===2) breakRule(p)
    const bytes=encode(p)
    if(i%4===3) bytes[roll(bytes.length)]=255
    expect(()=>readProject(bytes)).toThrow()
  }
},30000)
