// Island cells are row-major. The same projection drives paint, box selection and picking.
export const W=13, H=10
export const cell=(x,y)=>y*W+x
export const col=i=>i%W, row=i=>Math.floor(i/W)
export const project=(x,y)=>[210+20*(x-y), 39+9*(x+y)]
export const centre=i=>project(col(i),row(i))
export function pick(px,py) {
  const a=(px-210)/20, b=(py-39)/9
  const x=Math.round((a+b)/2), y=Math.round((b-a)/2)
  return x>=0 && x<W && y>=0 && y<H ? cell(x,y) : -1
}
export function distance(i,j) {
  return Math.abs(col(i)-col(j))+Math.abs(row(i)-row(j))
}
export function neighbours(i) {
  return [i+1,i+W,i-1,i-W].filter(j=>j>=0 && j<W*H && distance(i,j)===1)
}
export function board(rts) {
  // # is tall cover, ~ is open water. B = post, S = scout, E = exit.
  const map = rts ? [
    '~~~...###..~~','~...#....B..~','..#....#...#.', '.B...~~..##..',
    '...#..~~.....','..###.....#..','~.....#...#B.', '~..SS.##.....',
    '~~.SS....##.~','~~~~...~~~~~~'
  ] : [
    '~~...##...~~~','~..#....#..E~','..##.~~..#...','.....~.....#.',
    '.##..~.##..#.', '...#...##....','~..#.#....##.', '~.S..###....~',
    '~~.....#..#~~','~~~...~~~~~~~'
  ]
  const tiles=map.join('').split('')
  const find=t=>tiles.flatMap((v,i)=>v===t?[i]:[])
  const units=find('S').map(at=>({at, path:[], progress:0, selected:true}))
  return {tiles, units, rts, posts:find('B'), exit:tiles.indexOf('E'), cursor:units[0].at,
    turn:1, steps:0, hull:3, orders:0, warning:'', until:0, owned:0}
}
export function open(s,i) {
  return i>=0 && i<W*H && !['~','#'].includes(s.tiles[i])
}
// Unweighted shortest paths. An empty route means the start, null means unreachable.
export function routes(s,from) {
  const paths=new Map([[from,[]]])
  for (const [at,path] of paths) {
    for (const n of neighbours(at)) {
      if (open(s,n) && !paths.has(n)) paths.set(n,[...path,n])
    }
  }
  return paths
}
export function location(u) {
  const [x,y]=centre(u.at)
  if (!u.path.length) return [x,y]
  const [tx,ty]=centre(u.path[0])
  return [x+(tx-x)*u.progress/60,y+(ty-y)*u.progress/60]
}
// Tap the lower half of a scout or the base of a flag. Keyboard orders
// always use the exact tile, even if an object overhangs that tile.
export function target(s,point) {
  const [x,y]=point
  if(s.rts) {
    for(const u of s.units) {
      const [a,b]=location(u)
      if(Math.abs(a-x)<7 && y>=b-12 && y<=b+2) return u.at
    }
  }
  return pick(x,y)
}
export function danger(i,turn) {
  return ((col(i)*2+row(i)+turn*2)%7)<2
}
export function command(s,order,opt) {
  const warn=msg=>{s.warning=msg; s.until=s.tick+80}
  if (order.all && s.rts) {
    s.units.forEach(u=>u.selected=true)
    return
  }
  if (order.box && s.rts) {
    const [l,t,r,b]=order.box
    const inside=s.units.filter(u=>{
      const [x,y]=location(u)
      return x>=l && x<=r && y-6>=t && y-6<=b
    })
    if (inside.length) s.units.forEach(u=>u.selected=inside.includes(u))
    else warn('No scouts inside')
    return
  }
  const to=order.tile
  if (!open(s,to)) return warn('Choose open ground')
  s.cursor=to
  const active=s.units.filter(u=>u.selected)
  const unit=active[0]
  if (!s.rts) {
    const path=routes(s,unit.at).get(to)
    if (!path || path.length>opt.range) return warn('Outside move range')
    s.steps+=path.length
    unit.at=to
    if (danger(to,s.turn)) {
      s.hull--
      s.event='hit'
      warn('Barrage hit')
    } else s.event='gem'
    if (!s.hull) s.result='Scout lost'
    else if (to===s.exit) s.result='Pass crossed'
    else s.turn++
    return
  }
  const hit=s.units.find(u=>u.at===to)
  if (hit && !order.force) {
    s.units.forEach(u=>u.selected=u===hit)
    return
  }
  // Distinct landing slots. Scouts may cross one another en route.
  const slots=[...routes(s,to).keys()]
  const occupied=s.units.filter(u=>!u.selected).map(u=>u.path.at(-1)??u.at)
  const free=slots.filter(i=>!occupied.includes(i))
  for (const u of active) {
    const next=u.path[0]
    const dest=free.shift()
    // Complete the current edge before starting the replacement route.
    const path=routes(s,next??u.at).get(dest)
    if (!path) return warn('No route')
    u.path=next===undefined?path:[next,...path]
  }
  s.orders++
  s.event='gem'
}
export function advanceBoard(s,input,opt,_probe,emit) {
  const {cx=0,cy=0,a,b}=input
  if (cx || cy) {
    const next=cell(col(s.cursor)+cx,row(s.cursor)+cy)
    if (next>=0 && next<W*H && col(next)===col(s.cursor)+cx) s.cursor=next
  }
  if (input.order || a || b) {
    command(s,input.order??{tile:s.cursor,all:b},opt)
    if(s.event) emit?.(s.event,...centre(s.cursor))
  }
  if (!s.rts) return
  for (const u of s.units) {
    if (!u.path.length) continue
    u.progress+=opt.speed
    if (u.progress>=60) {
      u.at=u.path.shift()
      u.progress=u.path.length ? u.progress-60 : 0
    }
  }
  s.owned=s.posts.filter(i=>s.units.some(u=>u.at===i && !u.path.length)).length
  if (s.owned===s.posts.length) s.result='All posts held'
}
