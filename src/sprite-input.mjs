import {fillSpritePixels} from '../vendor/sprite2d.mjs'
import {stroke,withPixels} from './sprites.mjs'

// Each drag owns one draft. Only the matching pointer-up can commit it.
export function drawing(model, {colour,pick,change,repaint}) {
  const canvas=document.getElementById('pixels')
  const paper=document.getElementById('paper')
  const viewport=document.getElementById('viewport')
  const cursor=document.getElementById('cellCursor')
  const coords=document.getElementById('coords')
  const zoom=document.getElementById('zoom')
  const tools=document.querySelectorAll('[data-tool]')
  let gesture=null, tool='pencil', focus={x:0,y:0}
  const size=()=>model.project.recipe.size
  function layout() {
    const n=size()
    const {clientWidth:w,clientHeight:h}=viewport
    if(!w || !h) return
    const side=Math.max(1,Math.floor((Math.min(w,h)-16)/n))*n*Number(zoom.value)
    paper.style.width=paper.style.height=side+'px'
    paper.style.left=Math.max(0,(w-side)/2)+'px'
    paper.style.top=Math.max(0,(h-side)/2)+'px'
    paper.style.setProperty('--unit',100/n+'%')
    viewport.scrollLeft=(side-w)/2
    viewport.scrollTop=(side-h)/2
    if(focus.x>=n || focus.y>=n) focus={x:0,y:0}
    highlight(null)
  }
  new ResizeObserver(layout).observe(viewport)
  zoom.onchange=layout

  function choose(name) {
    tool=name
    for(const el of tools) el.setAttribute('aria-pressed',String(el.dataset.tool===name))
    canvas.classList.toggle('pan',name==='pan')
  }
  for(const el of tools) el.onclick=()=>choose(el.dataset.tool)
  function point(e) {
    const r=canvas.getBoundingClientRect(), n=size()
    const x=Math.floor((e.clientX-r.left)*n/r.width)
    const y=Math.floor((e.clientY-r.top)*n/r.height)
    return x>=0 && y>=0 && x<n && y<n ? {x,y} : null
  }
  function highlight(cell) {
    cursor.hidden=!cell || tool==='pan'
    if(!cell) {coords.textContent='X –  Y –';return}
    focus=cell
    coords.textContent='X '+cell.x+'  Y '+cell.y
    cursor.style.left=100*cell.x/size()+'%'
    cursor.style.top=100*cell.y/size()+'%'
  }
  function use(name,cell) {
    const {project,frame}=model
    const selected=project.frames[frame].pixels[cell.y*size()+cell.x]
    if(name==='sample') {
      pick(selected)
      choose('pencil')
    } else if(name==='fill' && selected!==colour()) {
      change(()=>model.commit(fillSpritePixels(project,frame,cell.x,cell.y,colour())))
    }
  }
  function cancel() {
    if(!gesture) return
    const {id}=gesture
    gesture=null
    if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    repaint()
  }
  function finish(draft) {
    const {project,frame}=model
    if(draft.pixels.some((v,i)=>v!==project.frames[frame].pixels[i])) {
      change(()=>model.commit(withPixels(project,frame,draft.pixels)))
    } else repaint()
  }

  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(gesture || e.button>2) return
    const cell=point(e)
    if(!cell) return
    e.preventDefault()
    canvas.focus({preventScroll:true})
    highlight(cell)
    const name=e.button===2?'eraser':e.button===1?'pan':tool
    if(name==='sample' || name==='fill') {use(name,cell);return}
    canvas.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,left:viewport.scrollLeft+e.clientX,top:viewport.scrollTop+e.clientY}
    if(name!=='pan') {
      const draft=stroke(model.project,model.frame,name==='eraser'?0:colour())
      gesture.draft=draft
      draft.to(cell)
      repaint(draft.pixels)
    }
  }
  canvas.onpointermove=e=>{
    if(gesture && gesture.id!==e.pointerId) return
    const cell=point(e)
    highlight(cell)
    if(!gesture) return
    if(gesture.draft) {
      gesture.draft.to(cell)
      repaint(gesture.draft.pixels)
    } else {
      viewport.scrollLeft=gesture.left-e.clientX
      viewport.scrollTop=gesture.top-e.clientY
    }
  }
  canvas.onpointerup=e=>{
    if(gesture?.id!==e.pointerId) return
    const {draft}=gesture
    gesture=null
    if(draft) {draft.to(point(e)); finish(draft)}
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(gesture?.id===e.pointerId) cancel()}
  canvas.onpointerleave=()=>highlight(null)
  canvas.onblur=()=>highlight(null)
  canvas.onfocus=()=>highlight(focus)
  canvas.onkeydown=e=>{
    if(gesture || e.metaKey || e.ctrlKey || e.altKey) return
    const movement={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(movement) {
      e.preventDefault()
      const constrain=n=>Math.max(0,Math.min(size()-1,n))
      highlight({x:constrain(focus.x+movement[0]),y:constrain(focus.y+movement[1])})
      cursor.scrollIntoView({block:'nearest',inline:'nearest'})
    } else if(e.code==='Space') {
      e.preventDefault()
      if(tool==='pencil' || tool==='eraser') {
        const draft=stroke(model.project,model.frame,tool==='eraser'?0:colour())
        draft.to(focus)
        finish(draft)
      } else use(tool,focus)
    }
  }
  return {choose,layout,cancel,get active(){return !!gesture},get tool(){return tool}}
}
