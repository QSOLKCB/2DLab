import * as world from '../sdk/v1/world.mjs'
import {tiles,names,analyse} from './terrain.mjs'
import {projection} from './terrain-grid.mjs'
import {landscape,overlay} from './terrain-art.mjs'

const $=key=>document.getElementById('world'+key)
const status=text=>{$('Status').textContent=text}
const clamp=(x,max)=>Math.max(1,Math.min(x,max-2))
const moves=report=>report.route?report.steps+' steps':'blocked'

export function worldBuilder(source,apply,download) {
  const dialog=$('Builder'),canvas=$('View'),ctx=canvas.getContext('2d')
  const cache=document.createElement('canvas'),g=cache.getContext('2d')
  cache.width=canvas.width
  cache.height=canvas.height
  const past=[],future=[]
  let doc,saved,map,view,frame,summary,stamp,anchor,drag,epoch=0,iso=true
  let cursor={x:1,y:1}
  const key=()=>$('Layer').value
  const tool=()=>$('Tool').value
  const fields=['Width','Height','Seed','Sea','Forest']
  for(const [i,t] of [...tiles].entries()) $('Tile').append(new Option(names[i],t))
  $('Tile').append(new Option('Reveal base',' '))
  $('Tile').value='*'

  function highlight(c,colour) {
    ctx.beginPath()
    for(const [x,y] of c.top) ctx.lineTo(x,y)
    ctx.closePath()
    ctx.fillStyle=colour
    ctx.fill()
    ctx.strokeStyle='#fffacc'
    ctx.stroke()
  }
  function rect() {
    const a=anchor??cursor,b=cursor
    if(tool()==='paste'&&stamp) return [b.x,b.y,stamp[0].length,stamp.length]
    return [Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x)+1,Math.abs(a.y-b.y)+1]
  }
  function draw() {
    ctx.resetTransform()
    ctx.drawImage(cache,0,0)
    ctx.setTransform(frame.k,0,0,frame.k,frame.x,frame.y)
    const [x,y,w,h]=rect()
    if($('Tint').checked&&key()==='detail')
      for(const c of view.order) if(doc.detail[c.y][c.x]!==' ') highlight(c,'#92ffce44')
    for(const c of view.order)
      if(c.x>=x&&c.y>=y&&c.x<x+w&&c.y<y+h) highlight(c,'#ffcc4270')
    $('Report').textContent=summary+'\n('+x+', '+y+') · '+w+' × '+h+
      (stamp?' · Stamp '+stamp[0].length+' × '+stamp.length:'')
  }
  function render() {
    const flat=world.flatten(doc)
    map=key()==='base'?doc.base:flat
    const analysis=analyse(map)
    const merged=map===flat?analysis:analyse(flat)
    summary=map.rows[0].length+' × '+map.rows.length+' · Base '+
      moves(map===flat?analyse(doc.base).report:analysis.report)+' · Merged '+moves(merged.report)
    view=projection(map,iso)
    const w=canvas.width,h=canvas.height,k=Math.min(w/(view.width+16),h/(view.height+60))
    frame={w,h,k,x:(w-view.width*k)/2,y:(h-view.height*k)/2+9*k}
    g.resetTransform()
    landscape(g,map,view,true,frame)
    g.setTransform(k,0,0,k,frame.x,frame.y)
    overlay(g,map,view,analysis,0,$('Route').checked)
    $('Undo').disabled=!past.length
    $('Redo').disabled=!future.length
    $('Dirty').hidden=doc===saved
    $('Iso').setAttribute('aria-pressed',String(iso))
    $('Top').setAttribute('aria-pressed',String(!iso))
    $('Tint').disabled=key()==='base'
    $('Tile').lastElementChild.disabled=key()==='base'
    if(key()==='base'&&$('Tile').value===' ') $('Tile').value='.'
    $('Tile').disabled=tool()!=='fill'
    $('Tool').lastElementChild.disabled=!stamp
    $('Turn').disabled=!stamp
    cursor={x:clamp(cursor.x,map.rows[0].length),y:clamp(cursor.y,map.rows.length)}
    draw()
  }
  function cancel() {
    const id=drag?.id
    drag=anchor=null
    if(id!==undefined&&canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    if(dialog.open&&view) draw()
  }
  function loadControls() {
    $('Width').value=doc.base.rows[0].length
    $('Height').value=doc.base.rows.length
    if(doc.recipe) for(const id of ['Seed','Sea','Forest']) $(id).value=doc.recipe[id.toLowerCase()]
  }
  function commit(next,message,reset=false) {
    cancel()
    epoch++
    if(JSON.stringify(doc)===JSON.stringify(next)) {status('No tiles changed.');return}
    past.push(doc)
    if(past.length>32) past.shift()
    future.length=0
    doc=next
    if(reset) {
      $('Layer').value='detail'
      $('Tool').value='fill'
      loadControls()
    }
    render()
    status(message)
  }
  for(const [id,from,to] of [['Undo',past,future],['Redo',future,past]]) $(id).onclick=()=>{
    cancel()
    epoch++
    to.push(doc)
    doc=from.pop()
    loadControls()
    render()
    status(id+' · '+doc.base.name)
  }
  function attempt(fn) {
    try {fn()} catch(error) {cancel();status(error.message)}
  }
  function finish() {
    const [x,y,w,h]=rect()
    const mode=tool()
    cancel()
    attempt(()=>{
      if(mode==='copy') {
        stamp=world.copy(doc,key(),x,y,w,h)
        $('Tool').value='paste'
        render()
        status('Copied '+w+' × '+h+'. Place the top-left corner. Blank detail clears overrides.')
        return
      }
      if(x+w>=map.rows[0].length||y+h>=map.rows.length) throw Error('Keep the whole selection inside the sea border.')
      const patch=mode==='paste'?stamp:Array(h).fill($('Tile').value.repeat(w))
      if(key()==='base'&&patch.some(r=>r.includes(' '))) throw Error('Only detail can contain transparent tiles.')
      commit(world.stamp(doc,key(),x,y,patch),'Edited '+w+' × '+h+' on '+key()+'.')
    })
  }
  function pick(e) {
    const r=drag?.bounds??canvas.getBoundingClientRect()
    const x=((e.clientX-r.left)*canvas.width/r.width-frame.x)/frame.k
    const y=((e.clientY-r.top)*canvas.height/r.height-frame.y)/frame.k
    const c=view.pick(x,y)
    if(c&&c.x>0&&c.y>0&&c.x<map.rows[0].length-1&&c.y<map.rows.length-1) return {x:c.x,y:c.y}
  }
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0) return
    canvas.focus({preventScroll:true})
    const cell=pick(e)
    if(!cell) {status('Choose a tile inside the sea border.');return}
    epoch++
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,bounds:canvas.getBoundingClientRect()}
    anchor=cursor=cell
    draw()
  }
  canvas.onpointermove=e=>{
    if(drag?drag.id!==e.pointerId:anchor) return
    const cell=pick(e)
    if(cell&&(cell.x!==cursor.x||cell.y!==cursor.y)) {cursor=cell;draw()}
  }
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.id) return
    const cell=pick(e)
    if(!cell) {cancel();status('Outside the map. Edit cancelled.');return}
    cursor=cell
    finish()
  }
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id) cancel()}
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code]
    if(!d&&e.code!=='Space') return
    e.preventDefault()
    if(drag) return
    if(d) {
      cursor={x:clamp(cursor.x+d[0],map.rows[0].length),y:clamp(cursor.y+d[1],map.rows.length)}
      draw()
    } else if(!e.repeat) {
      epoch++
      if(anchor||tool()==='paste') finish()
      else {anchor=cursor;status('Move to the opposite corner and press Space.')}
    }
  }
  dialog.oncancel=e=>{if(anchor){e.preventDefault();cancel();status('Selection cancelled.')}}
  dialog.addEventListener('pointerdown',e=>{if(e.target!==canvas&&anchor) cancel()},true)
  for(const id of ['Layer','Tool','Route','Tint','Tile']) $(id).onchange=()=>{cancel();render()}
  for(const id of ['Iso','Top']) $(id).onclick=()=>{cancel();iso=id==='Iso';render()}
  $('Turn').onclick=()=>{cancel();stamp=world.rotate(stamp);$('Tool').value='paste';render();status('Stamp rotated clockwise.')}
  $('Use').onclick=()=>commit(world.create(source()),'Copied the workshop terrain onto the base.',true)
  $('Generate').onclick=()=>attempt(()=>{
    for(const id of fields) if(!$(id).value||!$(id).validity.valid)
      throw Error(id+' must be a whole number from '+$(id).min+' to '+$(id).max+'.')
    const [w,h,seed,sea,forest]=fields.map(id=>$(id).valueAsNumber)
    commit(world.generate({seed,sea,forest},w,h),'Generated island '+seed+'. Sand and pines are on detail.',true)
  })
  $('Save').onclick=()=>{
    download('terrain.world.json',new Blob([JSON.stringify(doc)+'\n'],{type:'application/json'}))
    saved=doc
    $('Dirty').hidden=true
    status('World exported with both layers.')
  }
  $('Open').onclick=()=>$('File').click()
  $('File').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file) return
    const id=++epoch
    try {
      if(file.size>262144) throw Error()
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(id!==epoch||!dialog.open) return
      const next=world.validate(JSON.parse(raw))
      commit(next,'World loaded.',true)
      saved=doc
      $('Dirty').hidden=true
    } catch {if(id===epoch) status('Invalid world file (256 KiB maximum). No changes made.')}
  }
  $('Apply').onclick=()=>{
    cancel()
    apply(world.flatten(doc))
    dialog.close()
  }
  $('Close').onclick=()=>dialog.close()
  dialog.onclose=()=>{epoch++;cancel()}
  window.addEventListener('blur',()=>{if(dialog.open) cancel()})
  window.addEventListener('beforeunload',e=>{if(doc!==saved){e.preventDefault();e.returnValue=true}})
  return {
    open() {
      if(!doc) {
        saved=doc=world.create(source())
        loadControls()
      }
      dialog.showModal()
      render()
    },
    close:()=>dialog.close()
  }
}
