// A world composes into an ordinary terrain.v1 map before navigation or export.
import {validate as terrain,format as terrainFormat,tiles,ramps,bridges} from '../../src/terrain.mjs'

export const format='qsol.2dlab.world.v1'
const alphabet=tiles+' '
function check(ok,message) {
  if(!ok) throw new RangeError(message)
}
function record(o,fields) {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==fields.length||
     fields.some(key=>!Object.hasOwn(o,key))) throw new TypeError('Expected '+fields.join(', '))
}
function integer(n,min,max) {
  check(Number.isInteger(n)&&n>=min&&n<=max,'Expected integer '+min+'…'+max)
}
function recipe(r) {
  record(r,['seed','sea','forest'])
  integer(r.seed,0,0xffffffff)
  integer(r.sea,0,100)
  integer(r.forest,0,100)
  return {seed:r.seed,sea:r.sea,forest:r.forest}
}
function merge(base,detail) {
  return terrain({...base,rows:base.rows.map((row,y)=>
    [...row].map((t,x)=>detail[y][x]===' '?t:detail[y][x]).join(''))})
}
function checked(world) {
  record(world,['format','base','detail','recipe'])
  check(world.format===format,'Expected '+format)
  const base=terrain(world.base),rows=world.detail
  const h=base.rows.length,w=base.rows[0].length
  check(Array.isArray(rows)&&rows.length===h,'Invalid detail height')
  const detail=Array.from(rows,(row,y)=>{
    check(typeof row==='string'&&row.length===w&&[...row].every((t,x)=>
      t===' '||(x>0&&x<w-1&&y>0&&y<h-1&&tiles.includes(t))),'Invalid detail row '+y)
    return row
  })
  const flat=merge(base,detail)
  return {flat,world:{format,base,detail,recipe:world.recipe===null?null:recipe(world.recipe)}}
}
export function validate(world) {return checked(world).world}
export function create(map) {
  const base=terrain(map)
  return {format,base,detail:base.rows.map(r=>' '.repeat(r.length)),recipe:null}
}
export function flatten(world) {
  return checked(world).flat
}

// Independent streams keep changes to cover from moving the coast or trail.
function stream(seed) {
  return n=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return Math.floor(seed*n/4294967296)
  }
}
export function generate(options,width=17,height=13) {
  const {seed,sea,forest}=recipe(options)
  integer(width,5,48)
  integer(height,3,32)
  const noise=stream(seed),trail=stream(seed^0x27d4eb2d),cover=stream(seed^0xa5a5a5a5)
  const w=width,h=height
  const values=Array.from({length:h},()=>Array.from({length:w},()=>noise(100)))
  const grid=Array.from({length:h},()=>Array(w).fill('#'))
  const sides=[[0,1],[0,-1],[1,0],[-1,0]]
  // Smooth a seeded height field with a separable [1,2,1] kernel.
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
    let sum=0
    for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++)
      sum+=values[y+j][x+i]*(i?1:2)*(j?1:2)
    if(sum>=sea*16) grid[y][x]='.'
  }
  // Always carve a cardinal path. Carve both cells at every turn.
  const start=1+trail(h-2)
  let row=start
  for(let x=1;x<w-1;x++) {
    grid[row][x]='.'
    if(x<w-2) {
      row=Math.max(1,Math.min(h-2,row+trail(3)-1))
      grid[row][x]='.'
    }
  }
  const exit=(w-2)+row*w
  // Keep only land accessible before entering the terminal exit.
  const queue=[start*w+1],seen=new Set(queue)
  for(const p of queue) for(const d of [1,-1,w,-w]) {
    const q=p+d
    if(seen.has(q)||grid[Math.floor(q/w)][q%w]!=='.') continue
    seen.add(q)
    if(q!==exit) queue.push(q)
  }
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++)
    if(!seen.has(y*w+x)) grid[y][x]='#'
  const base={format:terrainFormat,name:'Island '+seed,rows:grid.map(r=>r.join('')),
    marks:[[1,start,'S'],[w-2,row,'E']]}
  const detail=grid.map((line,y)=>line.map((t,x)=>{
    if(t==='#') return ' '
    if(sides.some(([a,b])=>grid[y+b][x+a]==='#')) return ':'
    return cover(100)<forest?'*':' '
  }).join(''))
  return validate({format,base,detail,recipe:{seed,sea,forest}})
}

function size(rows) {
  check(Array.isArray(rows)&&rows.length>=1&&rows.length<=46,'Invalid stamp height')
  const w=rows[0]?.length
  integer(w,1,46)
  for(const row of rows)
    check(typeof row==='string'&&row.length===w&&[...row].every(t=>alphabet.includes(t)),'Invalid stamp')
  return [w,rows.length]
}
function layer(world,key) {
  check(key==='base'||key==='detail','Select base or detail')
  return key==='base'?world.base.rows:world.detail
}
function bounds(rows,x,y,w,h) {
  integer(w,1,rows[0].length-2)
  integer(h,1,rows.length-2)
  integer(x,1,rows[0].length-1-w)
  integer(y,1,rows.length-1-h)
}
export function copy(world,key,x,y,w,h) {
  const rows=layer(validate(world),key)
  bounds(rows,x,y,w,h)
  return rows.slice(y,y+h).map(r=>r.slice(x,x+w))
}
export function rotate(rows) {
  const [w]=size(rows)
  const turn=t=>ramps.includes(t)?ramps[(ramps.indexOf(t)+1)%4]:
    bridges.includes(t)?bridges[1-bridges.indexOf(t)]:t
  return Array.from({length:w},(_,x)=>rows.map(row=>turn(row[x])).reverse().join(''))
}
export function stamp(world,key,x,y,patch) {
  const next=validate(world),rows=layer(next,key)
  const [w,h]=size(patch)
  bounds(rows,x,y,w,h)
  for(const [i,s] of patch.entries()) {
    const row=rows[y+i]
    rows[y+i]=row.slice(0,x)+s+row.slice(x+w)
  }
  return validate(next)
}
