// No DOM or clock here. The only persisted document is a VANILLAJS sprite project.
import {
  generateSprite, validateSpriteProject, parseSpriteProject, setSpritePalette,
  duplicateSpriteFrame, moveSpriteFrame, removeSpriteFrame
} from '../vendor/sprite2d.mjs'
import {courier, ship} from './actors.mjs'

export const schemes = {
  Relay:  '13132c 414269 8583ac b0b5ce fffde1 188aae 68efff b02f47 ed4f35 ff5931 fd9a45 ffb438 ffbd4c 8bd270 ffffff',
  Arctic: '0d1b36 1b4061 467fb0 9db9fa f2ffff 4278c7 7cffff 15489a 1a8fd7 25c0de 69f7e7 b9ffeb d8ffff c991ff ffffff',
  Ember:  '30122e 772253 ab4160 ff8872 ffebaa e75c47 fff99f 5f348c 9963ff b987ff ef9fd9 fdcaf6 ffe6fb 2ee8df ffffff',
  Moss:   '101f24 284b48 417763 73aa68 d6ed9f a26a39 ffcd66 166668 25a187 59de98 a1e66a daff75 edffa5 f48658 ffffff'
}
export const hex = channels => '#'+channels.slice(0,3).map(n=>n.toString(16).padStart(2,'0')).join('')
export const rgb = value => value.match(/[a-f\d]{2}/gi).map(pair=>parseInt(pair,16))

function colours(scheme) {
  return [[0,0,0,0], ...schemes[scheme].split(' ').map(value=>[...rgb(value),255])]
}

// The original 2D Lab actors emit solid rectangles. Capture them directly as
// indices so import, preview and export never depend on browser colour readback.
export function sampleSprite(which='courier') {
  const runner=which==='courier'
  // Starwake uses the last entry for the white core of its exhaust.
  const palette=colours('Relay').slice(0,runner?14:16)
  const index=new Map(palette.map((c,i)=>[hex(c),i]))
  const p=generateSprite({kind:runner?'character':'weapon',size:32,seed:1,
    symmetry:false,frameCount:runner?8:4,palette},
    {name:runner?'Relay Courier':'Starwake Scout'})
  p.frames.forEach(({pixels},i)=>{
    pixels.fill(0)
    const brush={
      fillRect(x,y,w,h) {
        const colour=index.get(this.fillStyle)
        if (colour===undefined) throw new Error('Unknown actor colour')
        for(let row=y;row<y+h;row++) {
          if(row<0 || row>=32) continue
          for(let col=Math.max(0,Math.min(x,x+w));col<Math.min(32,Math.max(x,x+w));col++) {
            pixels[row*32+col]=colour
          }
        }
      }
    }
    if(runner) courier(brush,20,29,i*5,1,true,false)
    else ship(brush,17,16,4+i,false,false)
    p.frames[i].durationMs=runner?90:70
  })
  return validateSpriteProject(p)
}

export function newSprite({name,size,kind,seed,frameCount,symmetry,license}) {
  const relay=colours('Relay')
  const palette=[0,2,4,12,5,7,9,14].map(i=>relay[i])
  const p=generateSprite({size,seed,frameCount,symmetry,kind:kind==='blank'?'character':kind,
    palette},{name,license})
  if(kind==='blank') for(const frame of p.frames) frame.pixels.fill(0)
  return p
}

export function recolour(p,scheme) {
  const next=colours(scheme)
  return setSpritePalette(p,p.recipe.palette.map((entry,i)=>[...next[i].slice(0,3),entry[3]]))
}
export function swap(p,a,b) {
  const entries=p.recipe.palette.slice()
  if(!entries[a] || !entries[b] || !a || !b) throw new RangeError('Select two nonzero swatches')
  ;[entries[a],entries[b]]=[entries[b],entries[a]]
  return setSpritePalette(p,entries)
}

// Work on one local copy per gesture. Points outside the board break the
// segment, so re-entering the board cannot draw a line across the sprite.
export function stroke(p,index,color) {
  const size=p.recipe.size
  const pixels=p.frames[index].pixels.slice()
  let last=null
  return {
    pixels,
    to(point) {
      if(!point) {last=null;return}
      const {x,y}=point
      if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=size||y>=size) {
        throw new RangeError('Outside sprite')
      }
      const start=last??point
      const dx=x-start.x,dy=y-start.y
      const n=Math.max(1,Math.abs(dx),Math.abs(dy))
      for(let j=1;j<=n;j++) {
        const cx=Math.round(start.x+dx*j/n),cy=Math.round(start.y+dy*j/n)
        pixels[cy*size+cx]=color
      }
      last=point
    }
  }
}

export function withPixels(p,index,pixels) {
  const frames=p.frames.slice()
  frames[index]={...frames[index],pixels}
  return {...p,frames}
}

export function flipPixels(p,index,vertical) {
  const size=p.recipe.size
  const next=p.frames[index].pixels.map((_,i,source)=>{
    const x=i%size, y=Math.floor(i/size)
    return source[vertical?(size-1-y)*size+x:y*size+(size-1-x)]
  })
  return withPixels(p,index,next)
}

// Keep unmodified revisions by reference. A new revision takes ownership of
// fresh validated data. A failed edit never evicts an undo or redo entry.
export function editor(initial=sampleSprite()) {
  let state={project:validateSpriteProject(initial),frame:0}
  const past=[],future=[]
  let saved=state.project
  function commit(next,frame=state.frame) {
    const project=validateSpriteProject(next)
    if (!Number.isInteger(frame) || !project.frames[frame]) throw new RangeError('Invalid frame')
    past.push(state)
    if(past.length>32) past.shift()
    future.length=0
    state={project,frame}
  }
  return {
    get project(){return state.project},
    get frame(){return state.frame},
    get dirty(){return state.project!==saved},
    get canUndo(){return !!past.length},
    get canRedo(){return !!future.length},
    markSaved(){saved=state.project},
    commit,
    open(raw){commit(parseSpriteProject(raw),0);saved=state.project},
    select(frame) {
      if(Number.isInteger(frame) && state.project.frames[frame]) state={...state,frame}
    },
    insert(blank) {
      const {project,frame}=state
      const next=duplicateSpriteFrame(project,frame)
      if(blank) next.frames[frame+1].pixels.fill(0)
      commit(next,frame+1)
    },
    move(delta) {
      const {project,frame}=state
      commit(moveSpriteFrame(project,frame,frame+delta),frame+delta)
    },
    remove() {
      const next=removeSpriteFrame(state.project,state.frame)
      commit(next,Math.min(state.frame,next.frames.length-1))
    },
    undo(){if(past.length) {future.push(state);state=past.pop()}},
    redo(){if(future.length) {past.push(state);state=future.pop()}}
  }
}

export function footLine(project) {
  const {palette,size}=project.recipe
  return Math.max(...project.frames.map(({pixels})=>
    Math.floor(pixels.findLastIndex(n=>palette[n][3]>0)/size)+1))
}

// Fast path for validated documents. Avoid traversing pixels every preview tick.
export function timing(project) {
  let total=0
  const ends=project.frames.map(frame=>total+=frame.durationMs)
  const at=ms=>ends.findIndex(end=>ms%total<end)
  return {total,at,inspect(ms) {
    if(!Number.isFinite(ms)||ms<0) throw new RangeError("Invalid animation time")
    const index=at(ms), elapsed=ms%total
    return {index,elapsed:elapsed-(ends[index-1]??0),remaining:ends[index]-elapsed}
  }}
}

export function neighbours(index,count) {
  if(count<2) return []
  const prev=(index+count-1)%count
  return count===2?[prev]:[prev,(index+1)%count]
}

// Reject lossy moves, including hidden colour indices in transparent pixels.
export function nudge(p,index,dx,dy) {
  const size=p.recipe.size,pixels=Array(size*size).fill(0)
  if(!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)+Math.abs(dy)!==1)
    throw new RangeError('Move one pixel at a time')
  p.frames[index].pixels.forEach((slot,i)=>{
    if(!slot) return
    const x=i%size+dx,y=Math.floor(i/size)+dy
    if(x<0||x>=size||y<0||y>=size) throw new RangeError('Move would crop the pose')
    pixels[y*size+x]=slot
  })
  return withPixels(p,index,pixels)
}
