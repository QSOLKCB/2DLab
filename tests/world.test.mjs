import {test,expect} from 'bun:test'
import {terrain,world,readProject} from '../sdk/v1/index.mjs'
import Level from '../vendor/level.mjs'

const recipe={seed:42,sea:48,forest:40}
test('1,000 generated islands agree with independent cell distances and Level-Edit',()=>{
  let seed=1200
  for(let i=0;i<1000;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const w=5+i%44,h=3+(seed>>>16)%30
    const args={seed,sea:i%101,forest:seed%101}
    const doc=world.generate(args,w,h),map=world.flatten(doc)
    expect(world.generate(args,w,h)).toEqual(doc)
    const [[sx,sy],[ex,ey]]=map.marks
    const queue=[[sx,sy,0]],dist=new Map([[sy*w+sx,0]])
    for(const [x,y,d] of queue) {
      if(x===ex&&y===ey) continue
      for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
        const p=v*w+u
        if(dist.has(p)||!'.:*'.includes(map.rows[v][u])) continue
        dist.set(p,d+1)
        queue.push([u,v,d+1])
      }
    }
    expect(dist.size).toBe(map.rows.join('').replaceAll('#','').length)
    const steps=dist.get(ey*w+ex)
    expect(steps).toBeGreaterThan(0)
    const {report}=terrain.analyse(map)
    expect(report.ok).toBe(true)
    expect(report.steps).toBe(steps)
    const flat=terrain.toLevel(map)
    expect(flat.scale).toBe(1)
    expect(Level.check(flat.map).steps).toBe(steps)
  }
},30000)

test('generation streams, boundary sizes and the reference coast',()=>{
  const a=world.generate(recipe)
  expect(terrain.analyse(world.flatten(a)).report.route).toBe('EESEEEESSSSEESEEEEEE')
  expect(world.generate({...recipe,forest:0}).base).toEqual(a.base)
  expect(world.generate({...recipe,sea:100}).base.marks).toEqual(a.base.marks)
  expect(world.generate({...recipe,seed:0xffffffff},5,3).base.rows).toEqual(['#####','#...#','#####'])
  expect(world.generate({...recipe,seed:0,sea:0},48,32).base.rows[1]).toBe('#'+'.'.repeat(46)+'#')
})

test('layer composition, erased overrides, route restoration and isolated snapshots',()=>{
  const m=terrain.starter(),a=world.create(m)
  const b=world.stamp(a,'detail',8,6,['#'])
  expect(terrain.analyse(world.flatten(b)).report.route).toBeFalsy()
  expect(world.copy(b,'base',7,6,3,1)).toEqual(['==='])
  const c=world.stamp(b,'base',8,6,['*'])
  expect(world.flatten(c).rows[6][8]).toBe('#')
  expect(world.flatten(world.stamp(c,'detail',8,6,[' '])).rows[6][8]).toBe('*')
  expect(world.flatten(world.stamp(b,'detail',8,6,[' ']))).toEqual(m)
  const data=readProject(JSON.stringify(b))
  expect(data.kind).toBe('world')
  expect(data.data).toEqual(b)
  b.base.marks[0][0]=10
  expect(world.flatten(a)).toEqual(m)
  const survey=terrain.starter('cinder')
  expect(world.flatten(world.create(survey))).toEqual(survey)
})

test('clockwise rotation preserves ramp and bridge axes across rectangular copies',()=>{
  const patch=['^>|','v<=']
  expect(world.rotate(patch)).toEqual(['<>','^v','|='])
  let s=patch
  for(let i=0;i<4;i++) s=world.rotate(s)
  expect(s).toEqual(patch)
  const strip=['='.repeat(46)]
  expect(world.rotate(world.rotate(strip))).toEqual(strip)
  const doc=world.create(terrain.starter())
  const b=world.stamp(doc,'detail',2,2,patch)
  expect(world.copy(b,'detail',2,2,3,2)).toEqual(patch)
})

test('corrupt inputs, partial pastes and covered objectives fail atomically',()=>{
  const a=world.create(terrain.starter()),raw=JSON.stringify(a)
  for(const r of [{seed:NaN},{seed:2**32},{forest:101},{sea:-1},{unknown:0}])
    expect(()=>world.generate({...recipe,...r})).toThrow()
  for(const [w,h] of [[4,3],[49,3],[5,33],[5,2],[5.5,4]])
    expect(()=>world.generate(recipe,w,h)).toThrow()
  for(const patch of [{detail:[]},{detail:['#'.repeat(17),...a.detail.slice(1)]},{extra:1},
    {base:null},{recipe:{seed:0}},{detail:Array(13)}])
    expect(()=>world.validate({...a,...patch})).toThrow()
  for(const args of [['detail',1,0,['.']],['detail',15,2,['..']],['base',1,1,[' ']],
    ['detail',2,7,['#']],['detail',1,7,['.~']],['bad',1,1,['.']],['base',1,1,['.','..']]])
    expect(()=>world.stamp(a,...args)).toThrow()
  expect(JSON.stringify(a)).toBe(raw)
})
