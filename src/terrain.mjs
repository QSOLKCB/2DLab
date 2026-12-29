// The project is the source of truth. Projection never enters movement rules.
import Level from '../vendor/level.mjs'
import cinder from '../vendor/cinder.mjs'

export const format='qsol.2dlab.terrain.v1'
export const ramps='^>v<', bridges='|=', symbols='SEabAB'
export const tiles='#.:*H~'+ramps+bridges
export const names=['Sea','Grass','Sand','Pines','Cliff','Magma',
  'Ramp N','Ramp E','Ramp S','Ramp W','Bridge N–S','Bridge E–W']
export const solid=t=>t==='#'||t==='~'
export const at=(m,x,y)=>m.rows[y]?.[x]
const interior=(m,x,y)=>x>0&&y>0&&x<m.rows[0].length-1&&y<m.rows.length-1
const check=(ok,msg)=>{if(!ok) throw new Error(msg)}
const sizeOf=raw=>new TextEncoder().encode(raw).length

// Edges meet only at equal elevation. Ramps have one high edge, an opposite
// low edge and no side exits. A bridge also has only two open ends.
export function edgeHeight(t,d) {
  if(!t || solid(t)) return null
  if(t==='H') return 1
  const up=ramps.indexOf(t)
  if(up!==-1) return up===d?1:(up+2)%4===d?0:null
  if(bridges.includes(t) && bridges[d%2]!==t) return null
  return 0
}
export function connects(a,b,d) {
  const height=edgeHeight(a,d)
  return height!==null && height===edgeHeight(b,(d+2)%4)
}

export function floorMap(m) {
  const rows=m.rows.map(row=>[...row].map(c=>solid(c)?c:'.'))
  for(const [x,y,t] of m.marks) rows[y][x]=t
  return {format:'le/1',name:m.name,rows:rows.map(row=>row.join('')),
    ...(m.rooms?{rooms:m.rooms}:{}),...(m.survey?{survey:m.survey}:{})}
}

export function validate(m) {
  check(m?.format===format && Object.keys(m).every(k=>
    ['format','name','rows','marks','rooms','survey'].includes(k)),'Expected a 2D Lab terrain project.')
  const w=m.rows?.[0]?.length
  check(Array.isArray(m.rows) && m.rows.length>=3 && m.rows.length<=32 && w>=5 && w<=48,
    'Use 5–48 columns and 3–32 rows.')
  m.rows.forEach((row,y)=>{
    check(typeof row==='string' && row.length===w &&
      [...row].every((t,x)=>tiles.includes(t)&&(interior(m,x,y)||t==='#')),
      'Invalid terrain or open border in row '+y+'.')
  })
  const seen=new Set(), unique=new Set()
  check(Array.isArray(m.marks) && m.marks.length<=w*m.rows.length,'Expected a list of objectives.')
  for(const mark of m.marks) {
    check(Array.isArray(mark)&&mark.length===3,'Invalid objective.')
    const [x,y,t]=mark
    check(Number.isInteger(x)&&Number.isInteger(y)&&interior(m,x,y)&&!solid(at(m,x,y))&&
      typeof t==='string'&&t.length===1&&symbols.includes(t),'Place objectives on land.')
    check(!seen.has(y*w+x)&&(!'SEab'.includes(t)||!unique.has(t)),'Duplicate objective.')
    seen.add(y*w+x)
    unique.add(t)
  }
  check(unique.has('S')&&unique.has('E'),'Place one start and one exit.')
  for(const k of ['rooms','survey']) if(Object.hasOwn(m,k)) check(m[k],'Invalid '+k+'.')
  const {name,rooms,survey}=Level.compile(floorMap(m))
  return {format,name,rows:m.rows.slice(),marks:m.marks.map(a=>a.slice()),
    ...(rooms?{rooms}:{}),...(survey?{survey}:{})}
}
export function fromLevel(source) {
  const {name,rows,rooms,survey}=Level.compile(source)
  const marks=[]
  const ground=rows.map((row,y)=>row.replace(/[SEabAB]/g,(t,x)=>{
    marks.push([x,y,t])
    return '.'
  }))
  return validate({format,name,rows:ground,marks,...(rooms?{rooms}:{}),...(survey?{survey}:{})})
}
function readMap(raw) {
  check(typeof raw==='string'&&sizeOf(raw)<=100000,'Use a JSON map up to 100,000 bytes.')
  const value=JSON.parse(raw)
  const native=value?.format===format
  return {native,project:native?validate(value):fromLevel(value)}
}
export const parseTerrain=raw=>readMap(raw).project

export function analyse(m) {
  const flat=floorMap(m), world=Level.world(flat)
  const ground=m.rows.join('')
  const report=Level.check(flat,(a,b,d)=>connects(ground[a],ground[b],d))
  const path=report.route?Level.trace(world,report.route):[]
  return {report,path,world}
}

// A le/1 cell cannot encode a closed edge between two walkable cells.
// When necessary insert one connector per legal edge and walls elsewhere.
function needsEdges(m) {
  return m.rows.some((row,y)=>[...row].some((t,x)=>!solid(t)&&
    ((!solid(row[x+1])&&!connects(t,row[x+1],1))||
     (!solid(at(m,x,y+1))&&!connects(t,at(m,x,y+1),2)))))
}
export function toLevel(m) {
  const flat=floorMap(m)
  if(!needsEdges(m)) return {map:flat,scale:1}
  const w=m.rows[0].length*2-3,h=m.rows.length*2-3
  check(w<=48&&h<=32,'This layout needs extra cells for closed edges. Use at most 25 × 17 or remove those edges.')
  const grid=Array.from({length:h},()=>Array(w).fill('#'))
  const double=n=>n*2-1
  for(let y=1;y<m.rows.length-1;y++) {
    for(let x=1;x<m.rows[0].length-1;x++) {
      const i=double(x),j=double(y),t=at(m,x,y)
      grid[j][i]=flat.rows[y][x]
      if(connects(t,at(m,x+1,y),1)) grid[j][i+1]='.'
      if(connects(t,at(m,x,y+1),2)) grid[j+1][i]='.'
    }
  }
  const map={...flat,rows:grid.map(r=>r.join(''))}
  const expand=tuple=>tuple.map(n=>typeof n==='number'?double(n):n)
  if(map.rooms) map.rooms=map.rooms.map(expand)
  if(m.survey) {
    const rules=map.survey={...m.survey}
    if(rules.minSteps) rules.minSteps*=2
    if(rules.checkpoints) rules.checkpoints=rules.checkpoints.map(expand)
    if(rules.optionalRooms) rules.optionalRooms=rules.optionalRooms.map(expand)
  }
  return {map:Level.compile(map),scale:2}
}

export function starter(id='narrows',w=17,h=13) {
  if(id==='cinder') return fromLevel(cinder)
  if(id==='blank') {
    const rows=Array.from({length:h},(_,i)=>i===0||i===h-1?'#'.repeat(w):'#'+'.'.repeat(w-2)+'#')
    return validate({format,name:'New island',rows,marks:[[1,1,'S'],[w-2,h-2,'E']]})
  }
  return validate({format,name:'Beacon Narrows',rows:[
    '#################',
    '####::######::###',
    '##::**:###::.*:##',
    '##..*.:###.*.HHH#',
    '#:*...####..>HHH#',
    '#..*..:###...HHH#',
    '##.....===..*.:##',
    '#:....:###...:###',
    '#.*..*.:###::##*#',
    '##:.*.:####:.=::#',
    '###:.:####:*#####',
    '####:######:#####',
    '#################'
  ],marks:[[2,7,'S'],[14,4,'E']]})
}

export function paint(m,x,y,tool) {
  if(!interior(m,x,y)) return m
  const t=at(m,x,y), existing=m.marks.find(([a,b])=>x===a&&y===b)
  if(tiles.includes(tool)) {
    if(t===tool || (existing&&solid(tool))) return m
    const rows=m.rows.slice()
    rows[y]=rows[y].slice(0,x)+tool+rows[y].slice(x+1)
    return {...m,rows}
  }
  if(solid(t)||(existing && (tool!=='remove'||'SE'.includes(existing[2])))) return m
  const marks=m.marks.filter(mark=>mark!==existing&&(!'SEab'.includes(tool)||mark[2]!==tool))
  if(symbols.includes(tool)) marks.push([x,y,tool])
  else if(tool!=='remove'||!existing) return m
  return {...m,marks}
}

export function history(initial=starter()) {
  let project=initial,saved=initial
  const past=[],future=[]
  function commit(next) {
    if(next===project) return
    const checked=validate(next)
    past.push(project)
    if(past.length>64) past.shift()
    future.length=0
    project=checked
  }
  return {
    get project(){return project},
    get entries(){return [...past,project,...future.slice().reverse()]},
    get index(){return past.length},
    seek(index) {
      if(!Number.isInteger(index)||index<0||index>past.length+future.length) throw new RangeError("Unknown edit.")
      while(past.length>index) this.undo()
      while(past.length<index) this.redo()
    },
    get dirty(){return project!==saved},
    get canUndo(){return !!past.length},get canRedo(){return !!future.length},
    commit,
    open(raw) {
      const next=readMap(raw)
      commit(next.project)
      if(next.native) saved=project
    },
    markSaved(){saved=project},
    undo(){if(past.length){future.push(project);project=past.pop()}},
    redo(){if(future.length){past.push(project);project=future.pop()}}
  }
}
