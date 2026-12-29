import {test,expect} from 'bun:test'
import {terrain as t} from '../sdk/v1/index.mjs'
import {journal} from '../src/terrain-journal.mjs'
import {tiles} from '../src/terrain.mjs'

test('Beacon Narrows cut, draft, branching, saved state and bounded attribution',()=>{
  const j=journal(),h=j.model,original=h.project
  const cut=t.paint(original,8,6,'#'),note=j.preview(cut,'Sea')
  expect(h.project).toBe(original)
  expect(h.canUndo).toBe(false)
  expect(note.change.lost).toHaveLength(47)
  expect(note.field.count).toBe(51)
  expect(note.change.cut).toBe(true)
  expect(note.edited).toEqual([110])
  j.commit(cut,'Sea')
  h.markSaved()
  j.commit(t.paint(h.project,12,4,'.'),'Grass')
  expect(j.current.cut.title).toBe('#1 Sea')
  h.seek(0)
  expect(j.current.field.steps).toBe(15)
  h.seek(1)
  expect(h.dirty).toBe(false)
  expect(()=>j.open('{"rows":[]}')).toThrow()
  expect(()=>h.seek(3)).toThrow()
  expect(h.canRedo).toBe(true)
  j.commit(t.paint(h.project,8,6,'='),'Repair')
  expect(h.canRedo).toBe(false)
  expect(j.current.change.restored).toBe(true)
  expect(j.current.cut).toBeNull()
  h.undo()
  for(let i=0;i<70;i++) j.commit({...h.project,name:'Rename '+i},'Rename')
  expect(j.entries).toHaveLength(65)
  expect(j.current.cut.title).toBe('#1 Sea')
  j.open(JSON.stringify(cut))
  expect(j.current.cut).toBeUndefined()
  h.undo()
  expect(j.current.cut.title).toBe('#1 Sea')
})

test('autotile bits, orientation, bounded material fill and locked markers',()=>{
  const m=t.starter(),n=t.fill(m,8,6,'#')
  expect(n.rows[6].slice(7,10)).toBe('###')
  expect(t.edges(m,8,6)).toEqual({links:10,shore:5,sand:0})
  expect(t.edges(n,7,6).links).toBe(0)
  expect(t.edges(m,12,4).links).toBe(10)
  expect(t.edges(t.paint(m,12,4,'^'),13,4).links&8).toBe(0)
  const b=t.starter('blank',7,5)
  expect(t.edges(t.paint(b,3,2,':'),2,2).sand).toBe(2)
  expect(t.fill(b,0,0,'.')).toBe(b)
  expect(t.fill(b,1,1,'~')).toBe(b)
  const diagonal=t.paint(t.paint(b,2,2,':'),3,3,':')
  expect(t.fill(diagonal,2,2,'*').rows[3][3]).toBe(':')
  expect(t.validate(t.fill(b,2,2,'#')).rows[1]).toBe('#.#####')
  expect(()=>t.fill(b,2,2,'S')).toThrow(RangeError)
  expect(()=>t.fill(b,.5,1,'.')).toThrow(RangeError)
  expect(()=>t.edges(b,7,1)).toThrow(RangeError)
  expect(()=>t.compareReach(t.navigation(b),t.navigation(m))).toThrow(RangeError)
  expect(t.navigation(t.starter('blank',48,32)).count).toBe(1380)
})

test('terminal exit, survey failure and missing relay are different diagnoses',()=>{
  const b=t.fromLevel({format:'le/1',name:'End',rows:['#######','#S.E..#','#######']})
  expect(t.navigation(b).count).toBe(3)
  const short={...b,survey:{minSteps:4}}
  expect(t.analyse(short).report.ok).toBe(false)
  expect(t.navigation(short).steps).toBe(2)
  const invalid=t.paint(b,4,1,'A')
  expect(t.analyse(invalid).report.issues[0].code).toBe('NO_RELAY')
  expect(t.navigation(invalid).steps).toBe(2)
})

// Reference uses only the exported wall grid. No terrain edge, movement or
// route helpers. Explore after picking up a key, but never beyond the exit.
function reference({rows}) {
  const s=rows.join(''),w=rows[0].length,n=s.length
  const need=(s.includes('a')?1:0)+(s.includes('b')?2:0)
  const queue=[[s.indexOf('S'),0,0]],dist=new Int32Array(n).fill(-1)
  const seen=new Set()
  for(const [p,keys,d] of queue) {
    if(seen.has(p+n*keys)) continue
    seen.add(p+n*keys)
    if(dist[p]<0) dist[p]=d
    if(s[p]==='E') continue
    for(const q of [p-1,p+1,p-w,p+w]) {
      const c=s[q]
      if('#~'.includes(c)||(c==='E'&&keys!==need)||(c==='A'&&!(keys&1))||(c==='B'&&!(keys&2))) continue
      queue.push([q,keys|(c==='a'?1:c==='b'?2:0),d+1])
    }
  }
  return dist
}

test('1,000 seeded edits match exported distances, both projections and undo',()=>{
  let seed=501
  const draw=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n)
  let j
  for(let i=0;i<1000;i++) {
    if(i%25===0) j=journal(t.fromLevel({format:'le/1',name:'Grid',rows:[
      '#########','#S..A..E#','#..a....#','#.b..B..#','#.......#','#########']}))
    const h=j.model,x=1+draw(7),y=1+draw(4),tool=tiles[draw(tiles.length)]
    const original=h.project,m=t.paint(original,x,y,tool)
    const field=t.navigation(m),{map,scale}=t.toLevel(m),dist=reference(map)
    const expected=Array.from(field.distance,(_,p)=>{
      const a=(p%field.w-1)*scale+1,b=(Math.floor(p/field.w)-1)*scale+1
      if(a<0||b<0||b>=map.rows.length||a>=map.rows[0].length) return -1
      const d=dist[b*map.rows[0].length+a]
      return d<0?-1:d/scale
    })
    expect([...field.distance]).toEqual(expected)
    expect(field.count).toBe(expected.filter(d=>d>=0).length)
    if(i===0) {
      const faulty=field.distance.slice()
      faulty[field.w+1]++
      expect([...faulty]).not.toEqual(expected)
    }
    for(const iso of [true,false]) {
      const view=t.projection(m,iso)
      expect(view.pick(...view.cell(x,y).point())).toBe(view.cell(x,y))
    }
    if(m!==original) {
      j.commit(m,tool)
      h.undo()
      expect(h.project).toBe(original)
      h.redo()
      expect(j.current.field.distance).toEqual(field.distance)
    }
  }
},30000)

test('each bridge draws exactly two open spokes along its own axis in both projections',async()=>{
  const {overlay}=await import('../src/terrain-art.mjs')
  for(const iso of [false,true]) for(const tool of ['=','|']) {
    const map=t.paint(t.starter('blank',7,7),3,3,tool)
    const view=t.projection(map,iso),field=t.navigation(map)
    const c=view.cell(3,3),lines=[]
    const g={
      beginPath(){this.points=[]},
      moveTo(x,y){this.points.push([x,y])},
      lineTo(x,y){this.points.push([x,y])},
      stroke(){if(this.strokeStyle==='#95fff2') lines.push(this.points)}
    }
    overlay(g,{marks:[]},view,{path:[]},0,false,null,{field},'edges')
    const [x,y]=c.point()
    expect(lines.filter(([[a,b]])=>a===x&&b===y)).toEqual(
      (tool==='='?[[.5,0],[-.5,0]]:[[0,-.5],[0,.5]]).map(([u,v])=>[[x,y],c.point(u,v)]))
  }
})
