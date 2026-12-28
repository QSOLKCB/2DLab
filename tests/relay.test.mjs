import {test,expect} from 'bun:test'
import {relay,scenes,sprites,FixedClock} from '../sdk/v1/index.mjs'
import {roofs} from '../src/platform.mjs'

const input=(dx=0,a=false,n=6)=>({dx,a,grace:n,buffer:n})
const start=()=>scenes.create('platformer').state
test('last grace tick and earliest queued edge ±1 for every legal window',()=>{
  for(let n=0;n<=12;n++) for(const offset of [-1,0,1]) {
    const press=27+n+offset,early=46-n+offset
    const late=relay.replay(Array.from({length:96},(_,i)=>input(+(i<52),i+1===press,n)))
    expect(!!late[press-1].accepted).toBe(offset<=0)
    if(n===6&&offset===0) expect(late.find(r=>r.landing).tick).toBe(70)
    const run=relay.replay(Array.from({length:60},(_,i)=>input(0,i===0||i+1===early,n)))
    expect(run[44].landing).toBeTrue()
    expect(!!run[Math.max(46,early)-1].accepted).toBe(offset>=0)
  }
  const repeated=relay.replay(Array.from({length:46},()=>input(0,true)))
  expect(repeated[43].outcome).toBe('Replaced on 45')
  expect(repeated.filter(r=>r.accepted).map(r=>r.tick)).toEqual([1,46])
})

test('high speed, exact half-open edge, one pixel gap and corner disagreement',()=>{
  const fall=(x,vx=0)=>relay.replay([input(vx?1:0)],{...start(),x,y:172,grounded:false,vy:10000,vx})[0]
  for(const [x,hit] of [[162,false],[163,true],[239,true],[240,false],[241,false]]) {
    expect(fall(x).roof).toBe(hit?2:null)
    expect(fall(x).y).toBe(181)
  }
  const grazing=fall(239,2.75)
  expect(grazing.sweep.roof).toBe(2)
  expect(grazing.roof).toBeNull()
  expect(relay.crossing(58,205,58,200)).toBeNull()
  expect(relay.crossing(58,205,58,206).fraction).toBe(0)
  expect(relay.crossing(300,141,450,184)?.roof).toBe(3)
})

// Independent reference: intersect a vertical ray at the final centre with
// each expanded roof. No dependence on the production loop or its order.
function contact(before,row) {
  const candidates=roofs.map(([l,y,w],i)=>({l:l-4,r:l+w+4,y,i}))
    .filter(p=>row.x>=p.l&&row.x<p.r&&before.y<=p.y&&p.y<=row.y)
  return candidates.length?candidates[0].i+1:null
}
function mismatch(before,r) {
  return contact(before,r)!==r.roof||!!r.accepted!==!!((before.queued||r.input.a)&&(before.grace||before.grounded))
}
test('1,000 seeded traces agree with manual steps, JSON restore and geometric oracle',()=>{
  for(let seed=1;seed<=1000;seed++) {
    let v=seed
    const random=n=>((v=(Math.imul(v,1664525)+1013904223)>>>0)>>>8)%n
    const n=random(13),game=scenes.create('platformer',{grace:n,buffer:n})
    const log=Array.from({length:96},(_,i)=>input(i<36?1:random(3)-1,random(17)===0,n))
    const rows=relay.replay(log)
    const restored=relay.replay(log.slice(48),JSON.parse(JSON.stringify(rows[47].state)))
    for(const [i,row] of rows.entries()) {
      if(mismatch(game.state,row)) throw Error('seed '+seed+' tick '+(i+1))
      expect(row.state).toEqual(game.step(log[i]))
      if(i>=48) expect(row.state).toEqual(restored[i-48].state)
    }
  }
  const [r]=relay.replay([input(1)])
  expect(mismatch(start(),{...r,roof:null})).toBeTrue()
  expect(mismatch(start(),{...r,accepted:'grace'})).toBeTrue()
})
test('fixed-rate accumulation and held cels leave gameplay untouched',()=>{
  for(const hz of [30,60,120,144]) {
    const clock=new FixedClock({step:1/60}),game=scenes.create('platformer')
    for(let i=0;i<hz;i++) clock.advance(1/hz,()=>game.step({a:!game.state.tick}))
    expect(game.state.tick).toBe(60)
    expect(game.state.grounded).toBeTrue()
  }
  for(const hold of [40,160]) {
    const p=sprites.setDuration(sprites.sample('courier'),0,hold)
    const clock=sprites.timing(p)
    for(let i=0;i<clock.total;i++) expect(clock.inspect(i).index).toBe(clock.at(i))
    expect(clock.inspect(hold-1).remaining).toBe(1)
    expect(clock.inspect(hold).elapsed).toBe(0)
    expect(()=>clock.inspect(NaN)).toThrow()
  }
})
test('reject malformed commands and out-of-range geometry',()=>{
  for(const bad of [null,{},input(2),input(0,1),input(0,true,13),input(0,false,-1)])
    expect(()=>relay.replay([bad])).toThrow()
  expect(()=>relay.replay(Array(601).fill(input()))).toThrow()
  expect(()=>relay.crossing(0,0,Infinity,2)).toThrow()
})

test('a lifted foot and a transparent frame share one loop pivot',()=>{
  const p=sprites.sample('courier')
  for(const f of p.frames) f.pixels.fill(0)
  expect(sprites.footLine(p)).toBe(0)
  p.frames[1].pixels[19*32]=1
  p.frames[0].pixels[12*32]=1
  expect(sprites.footLine(p)).toBe(20)
})
