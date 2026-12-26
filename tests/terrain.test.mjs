import {test,expect} from 'bun:test'
import Level from '../vendor/level.mjs'
import cinder from '../vendor/cinder.mjs'
import {
  starter,fromLevel,parseTerrain,validate,paint,analyse,toLevel,connects,at,history,
  ramps,tiles
} from '../src/terrain.mjs'
import {projection,segment} from '../src/terrain-grid.mjs'

test('Beacon Narrows needs its crossing and an uphill entry',()=>{
  const m=starter()
  const {report,path}=analyse(m)
  expect(report.steps).toBe(15)
  expect(report.warnings).toEqual([])
  expect(path).toContainEqual([12,4])
  expect(path).toContainEqual([8,6])
  for(const t of ['#','~','|','H']) expect(analyse(paint(m,8,6,t)).report.route).toBeNull()
  for(const t of ['.','<','v','^']) expect(analyse(paint(m,12,4,t)).report.route).toBeNull()
  expect(analyse(paint(m,8,6,':')).report.route).toBe(report.route)
  expect(at(m,8,6)).toBe('=')
})

test('ramps and bridges only meet open ends at equal heights in either direction',()=>{
  for(let d=0;d<4;d++) {
    const t=ramps[d]
    expect(connects('.',t,d)).toBe(true)
    expect(connects(t,'H',d)).toBe(true)
    expect(connects(t,'H',(d+2)%4)).toBe(false)
    expect(connects(t,'.',(d+1)%4)).toBe(false)
    expect(connects('.','H',d)).toBe(false)
    expect(connects('|','.',d)).toBe(d%2===0)
    expect(connects('=','.',d)).toBe(d%2===1)
    for(const a of tiles) for(const b of tiles) {
      expect(connects(a,b,d)).toBe(connects(b,a,(d+2)%4))
    }
  }
})

test('every centre picks its own tile in both views, including slopes and high banks',()=>{
  let m=starter('blank',25,17)
  for(let y=1;y<16;y++) for(let x=1;x<24;x++) m=paint(m,x,y,tiles[(x+3*y)%tiles.length])
  for(const iso of [true,false]) {
    const view=projection(m,iso)
    for(const cell of view.order) expect(view.pick(...cell.point())).toBe(cell)
    expect(view.pick(-1,-1)).toBeNull()
    expect(view.pick(view.width+1,view.height+1)).toBeNull()
    for(let i=1;i<view.order.length&&iso;i++) {
      const a=view.order[i-1],b=view.order[i]
      expect(a.x+a.y).toBeLessThanOrEqual(b.x+b.y)
    }
  }
  const m2=starter('blank',7,7)
  const p=projection(paint(m2,3,3,'H'),true)
  const [x,y]=p.cell(3,3).point()
  expect(p.pick(x,y+15)).toBe(p.cell(3,3))
})

test('a stroke interpolates gaps, preserves the sea border and commits once',()=>{
  const doc=history()
  const old=doc.project
  let next=old
  for(const [x,y] of segment({x:3,y:6},{x:15,y:6})) next=paint(next,x,y,'#')
  doc.commit(next)
  expect(doc.project.rows[6].slice(4,16)).toBe('#'.repeat(12))
  expect(paint(next,0,1,'.')).toBe(next)
  expect(paint(next,2,7,'#')).toBe(next)
  doc.undo()
  expect(doc.project).toBe(old)
  doc.redo()
  expect(doc.project).toEqual(next)
  doc.undo()
  doc.commit(paint(old,3,6,'*'))
  expect(doc.canRedo).toBe(false)
})

test('the original Cinder plan compiles with its relay order, rooms and survey',()=>{
  const m=fromLevel(cinder)
  expect(toLevel(m)).toEqual({map:Level.compile(cinder),scale:1})
  const {report}=analyse(m)
  expect(report.steps).toBe(76)
  expect(report.reachableCells).toBe(251)
  expect(report.checks.map(c=>c.ok)).toEqual([true,true,true])
  expect(report).toEqual(Level.check(cinder))
  expect(fromLevel(toLevel(m).map)).toEqual(m)
  expect(analyse(paint(m,3,3,'remove')).report.issues[0].code).toBe('NO_RELAY')
  expect(analyse(paint(m,4,6,'#')).report.ok).toBe(false)
})

test('gates enforce backtracking and start, exit and relay markers move safely',()=>{
  const base=fromLevel({format:'le/1',name:'Lock',rows:['#######','#S.A.E#','##a####','#######']})
  expect(analyse(base).report.route).toBe('ESNEEE')
  const m=paint(base,2,1,'S')
  expect(m.marks.filter(a=>a[2]==='S')).toEqual([[2,1,'S']])
  expect(paint(m,2,1,'remove')).toBe(m)
  expect(paint(m,2,1,'E')).toBe(m)
  expect(analyse(paint(m,4,1,'a')).report.route).toBeNull()
  expect(analyse(paint(m,1,1,'E')).report.steps).toBe(3)
})

test('an expanded export preserves the route, surveys and named rooms',()=>{
  const base=starter()
  const m=validate({...base,rooms:[[1,3,3,4,'Pines']],
    survey:{minSteps:14,optionalRooms:[[2,4,2,1]],checkpoints:[[8,6]]}})
  const {map,scale}=toLevel(m)
  expect(scale).toBe(2)
  expect(map.survey).toEqual({minSteps:28,optionalRooms:[[3,7,3,1]],checkpoints:[[15,11]]})
  expect(map.rooms).toEqual([[1,5,5,7,'Pines']])
  const report=Level.check(map)
  expect(report.ok).toBe(true)
  expect(report.route).toBe(analyse(m).report.route.replace(/./g,'$&$&'))
  expect(analyse(fromLevel(map)).report).toEqual(report)
  expect(toLevel(paint(m,8,6,'|')).map.rows[11][14]).toBe('#')
})

test('oversize expanded grids cannot silently flatten into shortcuts',()=>{
  const full=starter('blank',48,32)
  expect(toLevel(full).scale).toBe(1)
  const tall=paint(full,3,3,'H')
  expect(()=>toLevel(tall)).toThrow('25 × 17')
  expect(parseTerrain(JSON.stringify(tall))).toEqual(tall)
})

test('invalid map data never replaces the active project or redo history',()=>{
  const doc=history()
  const before=doc.project
  doc.commit(paint(before,8,6,'#'))
  doc.undo()
  const invalid=['{',' '.repeat(100001),...[
    null,{}, {...before,marks:[[2,7,'S']]}, {...before,survey:null},
    {...before,extra:0}, {...before,name:'\n'}, {...before,rows:['.']},
    {...before,marks:[...before.marks,[0,0,'A']]},
    {...before,marks:[...before.marks,[3,6,'S']]},
    {...before,marks:[...before.marks,[2,7,'a']]},
    {...cinder,links:[[1,1,2,2]]},{...cinder,size:[49,5]},
    {format:'le/1',name:'Open',rows:['#####','.S.E#','#####']}
  ].map(a=>JSON.stringify(a))]
  for(const raw of invalid) {
    expect(()=>doc.open(raw)).toThrow()
    expect(doc.project).toBe(before)
    expect(doc.canRedo).toBe(true)
  }
  doc.open(JSON.stringify(cinder))
  expect(doc.dirty).toBe(true)
  doc.markSaved()
  expect(doc.dirty).toBe(false)
  doc.open(JSON.stringify(before))
  expect(doc.dirty).toBe(false)
  expect(doc.project).toEqual(before)
})

test('1,000 edits preserve path cost and legality through native and Level-Edit exchange',()=>{
  let seed=33,m
  function draw(n) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed*n/4294967296)
  }
  for(let i=0;i<1000;i++) {
    if(i%30===0) m=starter('blank',10,8)
    m=paint(m,1+draw(8),1+draw(6),tiles[draw(tiles.length)])
    const reopened=parseTerrain(JSON.stringify(m))
    expect(reopened).toEqual(m)
    const {report}=analyse(reopened)
    const {map,scale}=toLevel(reopened)
    const external=Level.check(map)
    expect(external.ok).toBe(report.ok)
    expect(external.route).toBe(scale===2 && report.route?report.route.replace(/./g,'$&$&'):report.route)
  }
})
