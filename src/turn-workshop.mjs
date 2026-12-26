import {models,model,readOBJ,objLimit} from './turn-models.mjs'
import {bake,atlas,render,wrap,nearest,compareMasks,directions,sizes} from './turntable.mjs'
import {indexedSprite,bundle} from './turn-files.mjs'
import {preview,bitmap,left,top,edge} from './turn-stage.mjs'
import {icon} from './icons.mjs'

const $=id=>document.getElementById('turn'+id)
const value=id=>Number($(id).value)
const checked=id=>$(id).checked
const status=text=>$('Status').textContent=text
const fill=input=>input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%')
const degrees=n=>Number(n.toFixed(2))+'°'
const pressed=(button,state)=>button.setAttribute('aria-pressed',state)
function options(id,values,selected,unit='') {
  $(id).replaceChildren(...values.map(v=>new Option(v+unit,v)))
  $(id).value=selected
}
function save(file,blob) {
  const a=document.createElement('a')
  a.download=file
  a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function png(sheet,id) {
  const {width,height}=sheet.metadata
  const canvas=bitmap(sheet.images[id],width,height)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob) resolve(blob)
    else reject(Error('PNG export failed.'))
  }))
}

export function turntable() {
  const source=preview($('Source'),'#6ddafa'),sprite=preview($('Sprite'),'#c3fb76')
  const tabs=document.querySelectorAll('[data-face]')
  const strip=$('Strip')
  const live=document.createElement('canvas'),cel=document.createElement('canvas')
  live.width=live.height=edge
  let mesh,local,baked,pivot,anchor,pass,angle,last,playing,dirty,active,drag
  let request=0
  const index=()=>nearest(angle,baked.frames.length)
  const layer=()=>pass==='difference'?'colour':pass

  function spin(on) {
    playing=on
    last=performance.now()
    icon($('Play'),on?'pause':'play')
    const label=on?'Pause spin':'Spin'
    $('Play').setAttribute('aria-label',label)
    $('Play').title=label
  }
  function seek(yaw) {
    spin(false)
    angle=wrap(yaw)
    dirty=true
  }
  function step(delta) {
    seek((index()+delta)*360/baked.frames.length)
  }
  function position(x,y) {
    const limit=n=>Math.min(baked.size,Math.max(0,Math.round(n)))
    pivot={x:limit(x),y:limit(y)}
    for(const id of ['X','Y']) {
      const input=$(id)
      input.max=baked.size
      input.value=pivot[id.toLowerCase()]
      $(id+'Value').textContent=input.value+' px'
      fill(input)
    }
    pressed($('Centre'),anchor==='centre')
    pressed($('Ground'),anchor==='ground')
    dirty=true
  }
  function setAnchor(mode) {
    anchor=mode
    const c=baked.size/2
    const point=anchor==='ground'?baked.pivot:{x:c,y:c}
    position(point.x,point.y)
  }
  function layout() {
    const stride=baked.size+value('Pad')*2,cols=value('Cols')
    const width=cols*stride,height=Math.ceil(baked.frames.length/cols)*stride
    $('Dimensions').textContent=width+' × '+height+' px'
  }
  function film() {
    const count=baked.frames.length
    for(const button of tabs) pressed(button,button.dataset.face===pass)
    $('PNG').lastChild.textContent=({colour:'Colour',depth:'Depth',normal:'Normal'})[layer()]+' PNG'
    strip.style.setProperty('--count',Math.min(8,count))
    strip.replaceChildren()
    baked.frames.forEach((frame,i)=>{
      const button=document.createElement('button')
      const label=degrees(frame.angle)
      button.setAttribute('aria-label','Direction '+label)
      button.append(bitmap(frame.layers[layer()],baked.size),label)
      button.onclick=()=>seek(frame.angle)
      strip.append(button)
    })
    dirty=true
  }
  function rebuild() {
    const previous=baked?.size
    const count=value('Count'),size=value('Size')
    baked=bake(mesh,{count,size,elevation:value('Tilt'),depth:checked('Depth'),normal:checked('Normal')})
    cel.width=cel.height=size
    if(anchor==='manual') position(pivot.x*size/previous,pivot.y*size/previous)
    else setAnchor(anchor)
    $('TiltValue').textContent=degrees(baked.elevation)
    fill($('Tilt'))
    $('Tris').textContent=mesh.triangles.length+' triangles'
    if(!baked.frames[0].layers[layer()]) pass='colour'
    const cols=Math.min(value('Cols')||4,count)
    if($('Cols').length!==Math.min(count,8))
      options('Cols',Array.from({length:Math.min(8,count)},(_,i)=>i+1),cols)
    const editable=[32,64].includes(size)&&count<=16
    $('Indexed').disabled=!editable
    $('Note').textContent=editable?'Indexed copy · up to 15 colours, no maps or pivot.':'For an indexed copy, use 32 or 64 px and up to 16 directions.'
    film()
    layout()
    status(baked.frames.some(f=>!f.bounds)?'Some directions have no visible pixels. Try a different elevation.':
      'Drag the model to turn it. Drag the sprite to place its pivot. Select a direction to align both views.')
  }
  function reset() {
    anchor='ground'
    angle=36
    pass='colour'
    $('Count').value=8
    $('Size').value=64
    $('Tilt').value=30
    $('Pad').value=1
    $('Speed').value=24
    $('Depth').checked=$('Normal').checked=$('Guide').checked=true
    rebuild()
    $('Cols').value=4
    layout()
  }

  function draw() {
    const {frames,elevation,size}=baked,i=index(),frame=frames[i]
    const id=layer()
    const layers=render(mesh,angle,{size:edge,elevation,normal:id==='normal',depth:id==='depth'})
    const mask=render(mesh,angle,{size,elevation}).colour
    const {diff,missing,extra,overlap}=compareMasks(mask,frame.layers.colour)
    live.getContext('2d').putImageData(new ImageData(layers[id],edge,edge),0,0)
    const data=pass==='difference'?diff:frame.layers[id]
    cel.getContext('2d').putImageData(new ImageData(data,size,size),0,0)
    source(live)
    sprite(cel,checked('Guide')?pivot:null)
    const union=overlap+missing+extra
    $('Match').textContent=union?'Match '+(100*overlap/union).toFixed(1)+'%':'Empty masks'
    $('Error').textContent=pass==='difference'?missing+' missing · '+extra+' extra':
      'Offset '+degrees(Math.abs(wrap(angle-frame.angle+180)-180))
    $('Yaw').textContent=degrees(angle)
    $('Facing').textContent=degrees(frame.angle)
    $('Index').textContent=(i+1)+' / '+frames.length+' · '+size+' × '+size+' px'
    $('Angle').value=angle
    fill($('Angle'))
    for(let j=0;j<strip.children.length;j++) pressed(strip.children[j],j===i)
    dirty=false
  }
  function advance(now) {
    if(playing) {
      angle=wrap(angle+Math.max(0,Math.min(100,now-last))*value('Speed')/1000)
      dirty=true
    }
    last=now
    if(dirty) draw()
  }
  function key(e) {
    if($('Help').open||e.ctrlKey||e.altKey||e.metaKey) return
    if(e.code==='KeyP'||(e.code==='Space'&&!e.target.matches('input,select,button'))) {
      e.preventDefault()
      if(!e.repeat) spin(!playing)
    }
    if(!e.target.matches('input,select')&&['ArrowLeft','ArrowRight'].includes(e.code)) {
      e.preventDefault()
      step(e.code==='ArrowLeft'?-1:1)
    }
  }

  function manual(x,y) {
    anchor='manual'
    $('Guide').checked=true
    position(x,y)
  }
  function point(e) {
    const rect=e.currentTarget.getBoundingClientRect()
    if(drag.orbit) seek(drag.angle+360*(e.clientX-drag.x)/rect.width)
    else manual(((e.clientX-rect.left)*384/rect.width-left)*baked.size/edge,
      ((e.clientY-rect.top)*320/rect.height-top)*baked.size/edge)
  }
  for(const id of ['Source','Sprite']) {
    const canvas=$(id)
    canvas.onpointerdown=e=>{
      if(e.button!==0||drag) return
      spin(false)
      canvas.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,orbit:id==='Source',angle,x:e.clientX}
      point(e)
    }
    canvas.onpointermove=e=>{if(e.pointerId===drag?.id) point(e)}
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(e.pointerId===drag?.id) drag=null
    }
  }
  $('Ground').onclick=()=>setAnchor('ground')
  $('Centre').onclick=()=>setAnchor('centre')
  $('X').oninput=$('Y').oninput=()=>manual(value('X'),value('Y'))
  $('Guide').onchange=()=>dirty=true
  $('Prev').onclick=()=>step(-1)
  $('Next').onclick=()=>step(1)
  $('Snap').onclick=()=>step(0)
  $('Play').onclick=()=>spin(!playing)
  $('Angle').oninput=()=>seek(value('Angle'))
  $('Reset').onclick=()=>{spin(false);reset()}
  $('Cols').onchange=$('Pad').onchange=layout
  for(const id of ['Count','Size','Tilt','Depth','Normal']) {
    $(id).oninput=()=>{spin(false);rebuild()}
  }
  for(const tab of tabs) tab.onclick=()=>{
    pass=tab.dataset.face
    if(pass==='depth') $('Depth').checked=true
    if(pass==='normal') $('Normal').checked=true
    if(!baked.frames[0].layers[layer()]) rebuild()
    else film()
    status(pass==='difference'?'Orange pixels are missing from the sprite. Cyan pixels are extra. Snap to compare at the same angle.':
      'The selected layer is included in the atlas. The guides and hangar are preview only.')
  }

  $('Model').onchange=()=>{
    request++
    spin(false)
    mesh=$('Model').value==='local'?local:model($('Model').value)
    anchor='ground'
    rebuild()
  }
  $('Open').onclick=()=>{spin(false);$('File').click()}
  $('File').onchange=async e=>{
    const file=e.target.files[0],serial=++request
    e.target.value=''
    if(!file) return
    try {
      if(file.size>objLimit) throw Error('Use an OBJ up to 512 KiB.')
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(request!==serial) return
      const next=readOBJ(raw)
      if(!local) $('Model').add(new Option('Local mesh','local'))
      local=mesh=next
      $('Model').value='local'
      anchor='ground'
      rebuild()
    } catch(error) {
      if(serial===request) status('Could not load mesh. '+error.message)
    }
  }
  function sheet() {
    return atlas(baked,{columns:value('Cols'),padding:value('Pad'),pivot})
  }
  async function download(kind) {
    try {
      if(kind==='Indexed') {
        save('turntable.sprite.json',new Blob([indexedSprite(baked)],{type:'application/json'}))
        status('Open turntable.sprite.json in the Sprite Workshop to edit individual directions.')
        return
      }
      const result=sheet(),id=layer()
      const json=JSON.stringify(result.metadata,null,2)+'\n'
      if(kind==='JSON') save('atlas.json',new Blob([json],{type:'application/json'}))
      else if(kind==='PNG') save(result.metadata.files[id],await png(result,id))
      else {
        const files={'atlas.json':new TextEncoder().encode(json)}
        for(const [key,file] of Object.entries(result.metadata.files))
          files[file]=new Uint8Array(await (await png(result,key)).arrayBuffer())
        save('turntable.zip',bundle(files))
        status('Exported '+Object.keys(files).join(', ')+'.')
      }
    } catch(error) {status('Export failed. '+error.message)}
  }
  for(const kind of ['Zip','PNG','JSON','Indexed']) $(kind).onclick=()=>download(kind)
  function suspend() {
    if(active) {drag=null;spin(false)}
  }
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) suspend()})
  document.getElementById('help').addEventListener('click',suspend)
  options('Model',Object.keys(models),'Kestrel VTOL')
  options('Count',directions,8)
  options('Size',sizes,64,' px')
  options('Pad',[0,1,2,3,4,5,6,7,8],1,' px')
  mesh=model($('Model').value)
  reset()
  spin(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  return {key,advance,enter() {
    active=true
    last=performance.now()
    dirty=true
  },leave() {
    suspend()
    request++
    active=false
    $('Help').close()
  }}
}
