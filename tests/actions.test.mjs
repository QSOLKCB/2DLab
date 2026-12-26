import {test,expect} from 'bun:test'
import {
  starter,validate,parse,history,putInput,removeMove,resize,firstActive,lastActive,phase,
  world,overlap,boxes,canCancel,fighters,replay,firstDifference,limit
} from '../src/actions.mjs'
import {camera,handle,dragBox} from '../src/action-stage.mjs'

function single(id=0,side=0) {
  const p=starter()
  p.inputs=[{tick:1,side,id}]
  return p
}
const eventList=p=>replay(p).flatMap(s=>s.events.map(e=>[s.tick,e.type]))

test('a recorded jab, cross and uppercut land once each, with stun linking the combo',()=>{
  const p=starter(),run=replay(p)
  expect(eventList(p)).toEqual([[1,'Start'],[5,'Hit'],[8,'Cancel'],[14,'Hit'],[18,'Cancel'],[25,'Hit']])
  expect(run.length).toBe(limit)
  expect(run.at(-1).pair[0]).toMatchObject({peak:3,hits:3,damage:32,combo:0})
  p.moves[0].stun=8
  expect(replay(p).at(-1).pair[0].peak).toBe(2)
  p.moves[0].stun=9
  expect(replay(p).at(-1).pair[0].peak).toBe(3)
})

test('local rectangles reflect horizontally and mere edge contact misses',()=>{
  const p=single(),[a,b]=fighters(p)
  expect(world([3,-10,7,6],b)).toEqual([30,-10,7,6])
  expect(boxes(p,a).hit).toBeNull()
  expect(overlap([2,-8,4,5],[3,-3,6,3])).toBe(false)
  expect(overlap([2,-8,4,5],[3,-4,6,3])).toBe(true)
  p.distance=47
  expect(eventList(p).at(-1)).toEqual([7,'Miss'])
  p.distance=46
  p.moves[0].push=36
  const s=replay(p)[4]
  expect(s.pair[1].x).toBe(82)
  expect(s.contact.pose.x).toBe(46)
  expect(overlap(boxes(p,s.pair[0]).hit,boxes(p,s.contact.pose).hurt)).toBe(true)
  expect(eventList(single(0,1)).at(-1)).toEqual([5,'Hit'])
})

test('mirrored picking, bounded nudges, anchors and drawing share sprite coordinates',()=>{
  const pair=fighters(starter()),r=[21,-33,15,12]
  for(const flip of [false,true]) for(const a of pair) {
    const c=camera(pair,flip),[x,y,w,h]=c.rect(world(r,a))
    const u=a.dir*c.sign===1?x:x+w
    expect(c.local(a,u,y)).toEqual([21,-33])
    expect(c.local(a,u+a.dir*c.sign*w,y+h)).toEqual([36,-21])
  }
  const anchor=handle(r,[22,-32],2)
  expect(anchor).toEqual([36,-21])
  expect(dragBox(r,[22,-32],[22,-32],anchor)).toEqual(r)
  expect(dragBox(r,[22,-32],[47,-10],anchor)).toEqual([33,-24,3,3])
  expect(dragBox(r,[0,0],[-400,200],'move')).toEqual([-28,-12,15,12])
  expect(dragBox(r,[10,-8],[-50,-90],'draw')).toEqual([-28,-54,38,46])
})

test('only live frames collide, a gap can delay contact and one move spends one hit',()=>{
  const p=single(),m=p.moves[0]
  m.frames[4].hit=[-8,-18,7,6]
  m.frames[5].live=false
  m.frames[10].live=true
  expect([firstActive(m),lastActive(m)]).toEqual([5,11])
  expect([1,5,6,11,12].map(n=>phase(m,n))).toEqual(['Startup','Active','Gap','Active','Recovery'])
  expect(eventList(p)).toEqual([[1,'Start'],[7,'Hit']])
  m.frames[6].live=false
  expect(eventList(p).at(-1)).toEqual([11,'Hit'])
})

test('an attacking defender uses its own frame hurtbox, including simultaneous attacks',()=>{
  const p=single()
  putInput(p,1,1,0)
  expect(replay(p)[4].pair.map(a=>a.damage)).toEqual([6,0])
  // P2 can evade the jab on just one startup frame.
  putInput(p,1,1,1)
  p.moves[1].frames[4].hurt=[-14,-15,11,15]
  const run=replay(p)
  expect(run[4].events).toEqual([])
  expect(run[5].contact.pose).toMatchObject({id:1,frame:6})
  expect(run[5].pair[1].id).toBe(-1)
  expect(run.at(-1).pair[1].damage).toBe(0)
})

test('cancel boundaries include both endpoints and check target and earlier result',()=>{
  const p=single(),m=p.moves[0]
  for(const n of [5,6,11,12]) expect(canCancel(m,n,'hit',1)).toBe(n>=6&&n<=11)
  expect(canCancel(m,8,'hit',2)).toBe(false)
  expect(canCancel(m,8,'block',1)).toBe(false)
  expect(canCancel(m,8,'block',3)).toBe(true)
  putInput(p,5,0,1)
  m.cancels[0].from=5
  expect(eventList(p).slice(1)).toEqual([[5,'Denied'],[5,'Hit']])
  p.guard=true
  putInput(p,6,0,1)
  m.cancels[0].when='block'
  expect(eventList(p).slice(2,4)).toEqual([[5,'Block'],[6,'Cancel']])
  expect(replay(p).at(-1).pair[0].damage).toBe(0)
  p.distance=74
  putInput(p,8,0,3)
  expect(eventList(p).at(-1)).toEqual([8,'Denied'])
  m.cancels[1].when='always'
  expect(eventList(p).at(-1)).toEqual([15,'Miss'])
})

test('the final stunned tick rejects input and the next one allows a fresh move',()=>{
  const p=single()
  putInput(p,19,1,0)
  putInput(p,20,1,0)
  expect(replay(p)[18].pair[1].stun).toBe(1)
  expect(eventList(p).slice(2,4)).toEqual([[19,'Stunned'],[20,'Start']])
  p.moves[0].stun=0
  expect(eventList(p)[2]).toEqual([19,'Start'])
})

test('a throw can catch guard, locks both fighters through the landing and swaps sides',()=>{
  for(const i of [0,1]) {
    const p=single(3,i)
    p.guard=true
    p.moves[3].flight=10
    putInput(p,7,0,1)
    putInput(p,16,1,0)
    const run=replay(p)
    expect(eventList(p)).toEqual([[1,'Start'],[6,'Grab'],[7,'Locked'],[16,'Locked'],[16,'Slam']])
    expect(run[10].held).toBe(i)
    expect(run[10].pair[1-i].y).toBe(-32)
    expect(run[14].pair[i].damage).toBe(0)
    expect(run[15].held).toBe(-1)
    expect(run[15].pair[i].damage).toBe(18)
    expect(run[15].pair.map(a=>a.dir)).toEqual([-1,1])
    expect(run[15].pair[1-i]).toMatchObject({y:0,stun:17,rotation:0})
  }
  const p=starter()
  putInput(p,8,0,3)
  expect(eventList(p).slice(-3)).toEqual([[13,'Grab'],[18,'Locked'],[27,'Slam']])
  expect(replay(p).at(-1).pair[0]).toMatchObject({damage:24,peak:2})
})

test('input replacement, erasure, removal and move length preserve references',()=>{
  const p=starter()
  putInput(p,8,1,0)
  putInput(p,8,0,2)
  expect(p.inputs[1]).toEqual({tick:8,side:0,id:2})
  putInput(p,8,1,null)
  removeMove(p,1)
  expect(p.inputs.map(e=>e.id)).toEqual([0,1,1])
  const m=p.moves[0]
  expect(m.cancels.map(c=>c.to)).toEqual([2])
  expect(()=>resize(m,9)).toThrow()
  expect(()=>resize(m,6)).toThrow()
  resize(m,10)
  resize(m,11)
  m.frames[10].hit[0]=18
  expect(m.frames[9].hit[0]).toBe(21)
  expect(validate(p)).toBe(p)
})

test('invalid files and edits leave history intact, including redo and the saved state',()=>{
  const doc=history(),p=doc.project
  doc.edit(q=>{q.distance=51})
  doc.undo()
  for(const s of ['{',' '.repeat(131073),JSON.stringify({...p,format:'qsol.2dlab.actions.v2'})])
    expect(()=>doc.open(s)).toThrow()
  for(const change of [
    q=>q.inputs.reverse(),q=>q.inputs.push(q.inputs.at(-1)),q=>q.inputs[0].id=5,
    q=>q.moves[0].frames.forEach(f=>{f.live=false}),q=>q.moves[0].frames[3].hurt=[0,-3,3,4],
    q=>q.moves[0].cancels[0].from=12,q=>q.moves[0].flight=0,q=>q.guard=1,
    q=>q.distance=29.5,q=>q.moves[0].name='',q=>q.extra=0
  ]) expect(()=>doc.edit(change)).toThrow()
  expect(doc.project).toBe(p)
  expect(doc.dirty).toBe(false)
  doc.redo()
  expect(doc.project.distance).toBe(51)
  doc.save()
  doc.open(JSON.stringify(p))
  doc.undo()
  expect(doc.dirty).toBe(true)
  for(let i=0;i<70;i++) doc.edit(q=>{q.distance=30+i%2})
  for(let i=0;i<64;i++) doc.undo()
  expect(doc.canUndo).toBe(false)
})

test('first changed tick compares combat, ignoring purely descriptive edits',()=>{
  const p=starter(),base=replay(p)
  p.moves[1].name='Heavy'
  expect(firstDifference(base,replay(p))).toBe(0)
  p.moves[1].damage++
  expect(firstDifference(base,replay(p))).toBe(14)
  p.moves[0].frames[4].live=false
  expect(firstDifference(base,replay(p))).toBe(5)
})

test('1,000 edited action sets replay identically across a JSON round trip',()=>{
  for(let n=0;n<1000;n++) {
    const p=starter()
    p.guard=n%2===1
    p.distance=24+n%51
    p.moves[3].flight=6+n%25
    p.moves[0].frames[4].live=n%5!==0
    p.moves[1].stun=n%61
    for(let i=0;i<14;i++) putInput(p,1+((n*17+i*13)%limit),(n+i)%2,(n+i*3)%4)
    const restored=parse(JSON.stringify(p))
    expect(firstDifference(replay(p),replay(restored))).toBe(0)
  }
},30000)
