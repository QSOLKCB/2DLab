import Level from '../vendor/level.mjs'
import {
  history,starter,at,analyse,toLevel,tiles,names,bridges,ramps,paint,solid,symbols
} from './terrain.mjs'
import {projection,segment} from './terrain-grid.mjs'
import {landscape,overlay,swatch} from './terrain-art.mjs'
import {icon} from './icons.mjs'

const $=id=>document.getElementById(id)
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on))
const label=t=>names[tiles.indexOf(t)]
const hints={
  '.':'Drag to extend the coast. Right-drag to cut water. The outer sea border is fixed.',
  ':':'Paint low beaches at the water’s edge. Sand costs one step, just like grass.',
  '*':'Plant a walkable grove. The trees leave room for a scout to pass.',
  '#':'Cut a channel or remove a crossing. Move any objectives off the tile first.',
  H:'Raise a plateau. Link it to low ground with a ramp pointing uphill.',
  '~':'Paint an impassable hazard. Level-Edit keeps magma separate from walls.',
  S:'Move the starting flag to an open tile.', E:'Move the finish flag. Collect every relay to exit.',
  remove:'Tap a gate or relay to remove it. Move the start and exit with their own tools.'
}
function download(name,blob) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

export function terrainWorkshop() {
  const model=history(), canvas=$('land'), base=document.createElement('canvas')
  const g=canvas.getContext('2d'), bg=base.getContext('2d')
  let active=false,iso=true,grid=true,route=true,pan=false,brush='.',direction=1
  let map,view,analysis,level,frame,hover,gesture,reading=false,paintBase=true,dirty=true
  let step=0,playing=false,last=0,dx=0,dy=0
  const status=message=>{$('terrainStatus').textContent=message}
  function warn(message) {
    status(message)
    $('notice').textContent=message
    setTimeout(()=>{if($('notice').textContent===message) $('notice').textContent=''},4000)
  }
  const request=(baseToo=false)=>{dirty=true;paintBase||=baseToo}

  function fit() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h) return
    const k=Math.min(w/(view.width+12),h/(view.height+22))*Number($('mapZoom').value)
    const clamp=(delta,bound)=>Math.sign(delta)*Math.min(Math.abs(delta),Math.max(0,bound))
    dx=clamp(dx,((view.width+12)*k-w)/2)
    dy=clamp(dy,((view.height+22)*k-h)/2)
    frame={w,h,x:(w-view.width*k)/2+dx,y:(h-view.height*k)/2+dy,k}
    if(canvas.width!==w*2||canvas.height!==h*2) {
      base.width=canvas.width=w*2
      base.height=canvas.height=h*2
    }
    request(true)
  }
  new ResizeObserver(()=>{if(active) fit()}).observe(canvas)
  function render(cursor=hover) {
    if(!frame) return
    if(paintBase) {
      bg.setTransform(2,0,0,2,0,0)
      landscape(bg,map,view,grid,frame)
      paintBase=false
    }
    g.resetTransform()
    g.drawImage(base,0,0)
    g.setTransform(2*frame.k,0,0,2*frame.k,frame.x*2,frame.y*2)
    overlay(g,map,view,analysis,step,route,cursor)
    dirty=false
  }

  function play(on) {
    playing=on
    last=performance.now()
    icon($('walk'),on?'pause':'play')
    $('walk').setAttribute('aria-label',on?'Pause route':'Play route')
  }
  function seek(index) {
    const end=Math.max(0,analysis.path.length-1)
    step=Math.min(end,index)
    $('routeTime').max=end
    $('routeTime').value=step
    $('routeTime').style.setProperty('--fill',(end?step*100/end:0)+'%')
    $('steps').textContent=end?step+' / '+end:'—'
    if(step===end && playing) play(false)
    request()
  }
  function advance(now) {
    if(playing&&now-last>=240) {
      last=now
      seek(step+1)
    }
    if(dirty) render()
  }
  $('walk').onclick=()=>{
    if(step===analysis.path.length-1) seek(0)
    play(!playing)
  }
  $('rewind').onclick=()=>{play(false);seek(0)}
  $('nextTile').onclick=()=>{play(false);seek((step+1)%analysis.path.length)}
  $('routeTime').oninput=e=>{play(false);seek(e.target.valueAsNumber)}

  function reportRoute() {
    const {report,world}=analysis
    const issue=report.issues[0]
    $('routeStatus').textContent=report.route?report.steps+' steps':'Blocked'
    $('routeStatus').classList.toggle('blocked',!report.route)
    $('landCount').textContent=(report.reachableCells??0)+' / '+(report.walkableCells??world.cells.replace(/[#~]/g,'').length)+' reached'
    for(const id of ['walk','nextTile','rewind','routeTime']) $(id).disabled=!report.route
    seek(0)
    level=null
    let message
    try {
      if(!report.ok) throw Error(issue.message)
      const {map:flat,scale}=toLevel(map)
      const test=Level.check(flat)
      if(!test.ok || test.steps!==report.steps*scale) throw Error('Export would change the route. Save terrain instead.')
      level=flat
      message=scale===1?'Same grid · '+test.steps+' steps. Rooms and survey rules carry over.':
        'Expanded grid · '+test.steps+' steps. Two steps per move keep cliffs and bridge edges closed.'
    } catch(error) {message=error.message}
    $('levelCheck').textContent=message
    $('saveLevel').disabled=!level
  }

  function point(cell) {
    hover=cell
    if(cell) {
      const {x,y}=cell
      const objective=map.marks.find(([a,b])=>a===x&&b===y)
      $('location').textContent=x+', '+y+' · '+label(at(map,x,y))+(objective?' · '+objective[2]:'')
    } else $('location').textContent=iso?'X ↘  Y ↙':'X →  Y ↓'
    request()
  }
  function project(next) {
    map=next
    view=projection(map,iso)
    analysis=analyse(map)
    request(true)
  }
  function refresh(reset=false) {
    play(false)
    project(model.project)
    if(reset) {
      dx=dy=0
      $('mapZoom').value='1'
      hover=null
    }
    fit()
    $('mapName').value=map.name
    $('mapSize').textContent=analysis.world.w+' × '+analysis.world.h
    $('mapDirty').hidden=!model.dirty
    $('undoMap').disabled=!model.canUndo
    $('redoMap').disabled=!model.canRedo
    point(hover)
    reportRoute()
  }
  function change(action,reset=false) {
    cancel()
    const before=model.project
    try {
      action()
      status(model.dirty?'Unsaved changes · Save terrain before closing this tab.':'Terrain ready')
    } catch(error) {warn(error.message)}
    refresh(reset||before.rows.length!==model.project.rows.length||before.rows[0].length!==model.project.rows[0].length)
  }
  $('undoMap').onclick=()=>change(model.undo)
  $('redoMap').onclick=()=>change(model.redo)
  $('mapName').onchange=e=>change(()=>model.commit({...model.project,name:e.target.value}))
  function switchView(value) {
    cancel()
    iso=value
    pressed('isometric',iso)
    pressed('topDown',!iso)
    view=projection(map,iso)
    dx=dy=0
    fit()
    point(hover)
  }
  $('isometric').onclick=()=>switchView(true)
  $('topDown').onclick=()=>switchView(false)
  $('landGrid').onclick=()=>{grid=!grid;pressed('landGrid',grid);request(true)}
  $('showPath').onclick=()=>{route=!route;pressed('showPath',route);request()}
  $('mapZoom').onchange=()=>{cancel();dx=dy=0;fit()}
  function setPan(on) {
    pan=on
    pressed('panMap',pan)
    canvas.classList.toggle('panning',on)
    if(on && $('mapZoom').value==='1') {$('mapZoom').value='2';fit()}
  }
  $('panMap').onclick=()=>setPan(!pan)

  const brushes=['.',':','#','*','H','>','=','~']
  function choose(value) {
    setPan(false)
    brush=value
    const ramp=ramps.includes(value),bridge=bridges.includes(value)
    $('rotate').disabled=!ramp&&!bridge
    $('objective').value=symbols.includes(value)||value==='remove'?value:''
    Array.from($('brushList').children).forEach((b,i)=>{
      const type=brushes[i]
      const t=type==='>'?ramps[direction]:type==='='?bridges[direction%2]:type
      swatch(b.firstChild,t)
      b.lastChild.textContent=label(t)
      b.setAttribute('aria-pressed',String(t===value))
    })
    $('brushHint').textContent=hints[value]??(ramp?'The arrow points uphill. Rotate to match the cliff. Both sides are closed.':
      bridge?'Place across water. Only the two ends connect to low ground. Rotate to change axis.':
      'Visit a relay to open its matching gates. Every placed relay is required at the exit.')
  }
  for(const type of brushes) {
    const b=document.createElement('button'), sample=document.createElement('canvas')
    sample.width=60
    sample.height=50
    sample.setAttribute('aria-hidden','true')
    b.append(sample,document.createElement('span'))
    b.onclick=()=>choose(type==='>'?ramps[direction]:type==='='?bridges[direction%2]:type)
    $('brushList').append(b)
  }
  $('rotate').onclick=()=>{
    direction=(direction+1)%4
    choose(ramps.includes(brush)?ramps[direction]:bridges[direction%2])
  }
  $('objective').onchange=e=>choose(e.target.value||'.')
  choose('.')

  // Keep picking against the initial surface for the entire stroke. Raising a
  // plateau under the pointer cannot move the next sample onto a different cell.
  function hit(e) {
    const rect=canvas.getBoundingClientRect()
    return (gesture?.view??view).pick((e.clientX-rect.left-frame.x)/frame.k,(e.clientY-rect.top-frame.y)/frame.k)
  }
  function dab(cell) {
    const {tool,prev}=gesture
    gesture.prev=cell
    if(!cell) return
    let draft=map
    for(const [x,y] of segment(prev,cell)) draft=paint(draft,x,y,tool)
    if(draft!==map) {
      project(draft)
      reportRoute()
    } else if(!prev) {
      if(cell.x===0||cell.y===0||cell.x===map.rows[0].length-1||cell.y===map.rows.length-1) status('The sea border is fixed.')
      else if(solid(cell.t)&&!tiles.includes(tool)) status('Choose dry land for an objective.')
      else if(solid(tool)||!tiles.includes(tool)) status('Move any start or exit and clear other markers first.')
    }
  }
  function cancel() {
    if(!gesture) return
    const {id}=gesture
    gesture=null
    if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    if(map!==model.project) refresh()
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(gesture||e.button>2) return
    e.preventDefault()
    canvas.focus({preventScroll:true})
    const cell=hit(e)
    const drag=e.button===1||pan
    if(!drag&&!cell) return
    play(false)
    canvas.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,tool:e.button===2?'#':brush,view,drag,x:e.clientX-dx,y:e.clientY-dy}
    if(!drag){dab(cell);point(cell)}
  }
  canvas.onpointermove=e=>{
    if(gesture&&gesture.id!==e.pointerId) return
    if(gesture?.drag) {
      dx=e.clientX-gesture.x
      dy=e.clientY-gesture.y
      fit()
      return
    }
    const cell=hit(e)
    if(gesture && tiles.includes(gesture.tool)) dab(cell)
    point(cell)
  }
  canvas.onpointerup=e=>{
    if(e.pointerId!==gesture?.id) return
    if(!gesture.drag&&tiles.includes(gesture.tool)) dab(hit(e))
    gesture=null
    if(map!==model.project) change(()=>model.commit(map))
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===gesture?.id) cancel()}
  canvas.onpointerleave=()=>point(null)
  canvas.onfocus=()=>point(hover??view.cell(...map.marks.find(m=>m[2]==='S')))
  canvas.onblur=()=>point(null)

  function key(e) {
    if(document.querySelector('dialog[open]')||e.altKey) return
    if(e.target.matches('input,select')) {
      if(e.key==='Enter'&&e.target.id==='mapName') e.target.blur()
      return
    }
    if(e.code==='Escape'){cancel();setPan(false);return}
    if(gesture) return
    if(e.ctrlKey||e.metaKey) {
      if(e.code==='KeyZ') {
        e.preventDefault()
        $(e.shiftKey?'redoMap':'undoMap').click()
      }
      return
    }
    if(!e.repeat) {
      if(e.code==='KeyV') switchView(!iso)
      if(e.code==='KeyR') $('rotate').click()
      if(e.code==='KeyG') $('landGrid').click()
      if(e.code==='KeyH') $('panMap').click()
    }
    if(e.target!==canvas) return
    const [x,y]=map.marks.find(m=>m[2]==='S')
    const pos=hover??{x,y}
    const dir=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.code)
    if(dir!==-1) {
      e.preventDefault()
      const [u,v]=Level.directions[dir]
      const a=pos.x+u,b=pos.y+v
      if(at(map,a,b)) {
        const cell=view.cell(a,b)
        point(cell)
        const [sx,sy]=cell.point()
        dx+=frame.w/2-frame.x-sx*frame.k
        dy+=frame.h/2-frame.y-sy*frame.k
        fit()
      }
    }
    if(e.code==='Space'&&!pan) {
      e.preventDefault()
      change(()=>model.commit(paint(map,pos.x,pos.y,brush)))
    }
  }

  $('newMap').onclick=()=>$('terrainNew').showModal()
  $('cancelMap').onclick=()=>$('terrainNew').close()
  $('mapPreset').onchange=e=>{
    $('landSize').hidden=$('landSize').disabled=e.target.value!=='blank'
  }
  $('mapDraft').onsubmit=e=>{
    e.preventDefault()
    change(()=>{
      model.commit(starter($('mapPreset').value,$('mapWidth').valueAsNumber,$('mapHeight').valueAsNumber))
      $('terrainNew').close()
      choose('.')
    },true)
  }
  $('openMap').onclick=()=>$('mapFile').click()
  $('mapFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file||reading) return
    const previous=model.project
    reading=$('openMap').disabled=true
    try {
      if(file.size>100000) throw Error('Map exceeds 100,000 bytes.')
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(!active||previous!==model.project||gesture) throw Error('Map changed. Open the file again.')
      model.open(raw)
      choose('.')
      refresh(true)
      status(model.dirty?'Level-Edit map loaded. Save terrain to keep your new project.':'Terrain opened.')
    } catch(error) {
      warn(error instanceof SyntaxError?'Invalid JSON. Your work is unchanged.':error.message)
    } finally {reading=$('openMap').disabled=false}
  }
  const filename=()=>model.project.name.replace(/[^a-z0-9_-]+/gi,'-')
  function save(suffix,data) {
    download(filename()+suffix,new Blob([JSON.stringify(data)+'\n'],{type:'application/json'}))
  }
  $('saveMap').onclick=()=>{
    cancel()
    save('.terrain.json',model.project)
    model.markSaved()
    $('mapDirty').hidden=true
    status('Editable terrain exported.')
  }
  $('saveLevel').onclick=()=>{
    cancel()
    if(level) save('.le.json',level)
  }
  $('mapPNG').onclick=()=>{
    const name=filename()+(iso?'-iso':'-top')+'.png'
    render(null)
    canvas.toBlob(blob=>blob?download(name,blob):status('PNG export failed.'))
    request()
  }
  function suspend(){cancel();play(false)}
  window.addEventListener('blur',()=>{if(active) suspend()})
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden) suspend()})
  window.addEventListener('beforeunload',e=>{if(model.dirty){e.preventDefault();e.returnValue=true}})
  return {
    get project(){return model.project},
    enter(){active=true;refresh()},
    leave(){active=false;suspend();$('terrainNew').close();$('terrainHelp').close()},
    key,advance
  }
}
