import {inspector} from './inspector.mjs'
import {
  VERSION,MAX_ZIP_BYTES,MAX_JSON_BYTES,readProject,scenes,replay,sprites,patterns,turntable
} from '../../sdk/v1/index.mjs'
import {drawFacing,fromModel,fromZip} from './facing.mjs'
import {prepareAnimation,drawAnimation} from './animation.mjs'
import {drawReplay,colours} from './replay.mjs'
import {example,trace,drawTrace} from './trace.mjs'
import {sky} from './sky.mjs'

const $=id=>document.getElementById(id)
const ctx=$('screen').getContext('2d'),back=sky()
const tabs=document.querySelectorAll('[data-demo]')
let original
const sceneNames=scenes.ids.map(id=>replay.describe(id).title)
const demos={
  trace:{title:'Scene replay',file:'trace',choices:sceneNames,fn:trace,
    imports:'scenes, replay',unit:' samples',type:'replay JSON',
    tip:'Mute a sample to compare paths. The dot tracks the player or first scout.'},
  facing:{title:'Turntable atlas',file:'facing',choices:turntable.names,fn:drawFacing,
    imports:'readTurntableZip, directionFrame, drawFrame',unit:'°',type:'ZIP',
    tip:'Drag to turn. Open a Turntable ZIP to try your own model and pivot.'},
  sprite:{title:'Sprite Workshop',file:'animation',choices:['Relay Courier','Held stride','Starwake Scout'],fn:drawAnimation,
    imports:'sprites, animationFrame, drawFrame',unit:' ms',type:'sprite JSON',
    tip:'Each cel keeps its own duration. Open an editable Sprite Workshop project.'},
  pattern:{title:'Pattern Workshop',file:'replay',choices:patterns.names,fn:drawReplay,
    imports:'patterns',unit:' ticks',type:'pattern JSON',
    tip:'The green trail follows the recorded flight. Red marks contact with a shot.'}
}
let mode,asset,time,total,rate,playing,last,revision=0,pointer
const fields=[]
$('version').textContent='SDK '+VERSION
function status(text,error=false) {
  $('status').classList.toggle('error',error)
  $('status').textContent=text
}
function play(on) {
  playing=on
  last=performance.now()
  $('play').setAttribute('aria-label',on?'Pause':'Play')
}
function release(item) {
  if(item?.sheets) for(const sheet of Object.values(item.sheets)) sheet.close?.()
}
function setup(next) {
  release(asset)
  asset=next
  const facing=mode==='facing',sprite=mode==='sprite'
  original=null
  const recording=mode==='trace'
  $('branch').hidden=!recording
  $('layers').hidden=!facing
  $('spanInfo').hidden=!sprite
  $('layer').replaceChildren(...Object.keys(next.sheets??{}).map(id=>new Option(id==='normal'?'Normals':id==='colour'?'Colour':'Depth',id)))
  total=recording?asset.run.length+1:facing?360:sprite?asset.duration:patterns.duration+1
  rate=facing?20:sprite?1000:patterns.hz
  time=recording?Math.max(0,asset.project.inputs.findIndex(v=>v.a||v.b||v.fire||v.order)+1):facing?45:sprite?0:164
  $('time').max=facing?359.75:total-1
  $('time').step=facing ? .25 : 1
  fields.length=0
  $('stats').replaceChildren()
  const names=recording?['Scene','Sample','Sim tick','Outcome']:facing?['Facing','Directions','Pivot','Sheet']:sprite?['Cel','Hold','Loop','Sheet']:
    ['Live shots','Peak shots','Closest','First hit']
  for(const name of names) {
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=name
    fields.push(dd)
    $('stats').append(dt,dd)
  }
  status(demos[mode].tip)
  play(!recording&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  draw()
}
function choose() {
  revision++
  const name=$('preset').value
  if(mode==='trace') setup(trace(example(scenes.ids[sceneNames.indexOf(name)])))
  if(mode==='facing') setup(fromModel(name))
  if(mode==='sprite') {
    let sprite=sprites.sample(name==='Starwake Scout'?'ship':'courier')
    if(name==='Held stride') {
      sprite=sprites.setDuration(sprite,0,210)
      sprite=sprites.setDuration(sprite,4,210)
    }
    setup(prepareAnimation(sprite))
  }
  if(mode==='pattern') setup(patterns.compile(patterns.starter(name)))
}
function show(id) {
  mode=id
  const demo=demos[id]
  for(const tab of tabs) tab.setAttribute('aria-pressed',tab.dataset.demo===id)
  $('title').textContent=demo.title
  $('open').textContent='Open '+demo.type
  $('file').accept=id==='facing'?'.zip':'.json'
  $('preset').replaceChildren(...demo.choices.map(name=>new Option(name,name)))
  $('fileName').textContent=demo.file+'.mjs'
  const imports=document.createElement('span')
  imports.textContent="import { "+demo.imports+" } from '../../sdk/v1/index.mjs'"
  const palette=id==='pattern'?'const colours = '+JSON.stringify(colours,null,2)+'\n\n':''
  $('sample').replaceChildren(imports,'\n\n'+palette+demo.fn.toString())
  choose()
}
function values(...items) {
  items.forEach((v,i)=>{if(fields[i].textContent!==String(v)) fields[i].textContent=v})
}
function draw() {
  const t=Math.floor(time),guide=$('guide').checked
  const {atlas}=asset
  ctx.drawImage(back,0,0)
  if(mode==='trace') {
    const state=drawTrace(ctx,asset,t,guide,original)
    const input=asset.project.inputs[t-1]
    $('mute').textContent=original?'Undo mute':'Mute sample'
    $('mute').disabled=!original&&(!input||!Object.values(input).some(Boolean))
    $('command').textContent=input?JSON.stringify(input):'Initial state'
    values(asset.project.scene,t+' / '+asset.run.length,state.tick,state.result||'—')
  } else if(mode==='pattern') {
    ctx.fillStyle='#070b25aa'
    ctx.fillRect(0,0,512,288)
    if(guide) {
      ctx.beginPath()
      for(let i=Math.max(0,t-82);i<=t;i++) ctx.lineTo(...asset.route[i])
      ctx.strokeStyle='#c3fa72a8'
      ctx.stroke()
    }
    const live=drawReplay(ctx,asset,t),s=asset.stats
    values(live,s.peak,Number.isFinite(s.closest)?s.closest.toFixed(2)+' px':'—',s.first||'Clear')
  } else {
    const x=256
    let y=144
    if(mode==='facing') {
      // Keep all 192 display pixels visible even with an anchor on a cell edge.
      const frame=atlas.frames[0]
      const above=192*frame.pivot.y/frame.height
      y=Math.round(Math.max(above+8,Math.min(160,above+88)))
    }
    if(guide&&mode==='facing') {
      ctx.strokeStyle='#b5ddff50'
      ctx.beginPath()
      ctx.ellipse(x,y,121,56,0,0,Math.PI*2)
      ctx.stroke()
      for(let j=0;j<32;j++) {
        const a=j*Math.PI/16
        ctx.fillStyle=j%4?'#82aecc':'#f4feff'
        ctx.fillRect(x+Math.round(121*Math.sin(a)),y+Math.round(56*Math.cos(a)),2,2)
      }
    }
    const sheet=atlas.width+' × '+atlas.height
    if(mode==='facing') {
      const frame=drawFacing(ctx,atlas,asset.sheets[$('layer').value],time,x,y)
      values(frame.angle+'°',atlas.frames.length,frame.pivot.x+', '+frame.pivot.y,sheet)
    } else {
      const {pivot,spans}=asset.sequence
      y=64+Math.round(pivot.y*160/atlas.frames[0].height)
      const frame=drawAnimation(ctx,atlas,asset.sheet,t,x,y,pivot,guide)
      const {first,last}=spans[frame.index]
      $('spanInfo').textContent='Ticks '+first+'–'+last+' · Pivot '+pivot.x+', '+pivot.y
      values((frame.index+1)+' / '+atlas.frames.length,frame.durationMs+' ms',total+' ms',sheet)
    }
    if(guide) {
      ctx.strokeStyle='#c3fa72'
      ctx.beginPath()
      ctx.arc(x,y,5,0,Math.PI*2)
      ctx.stroke()
      ctx.fillStyle='#fff'
      ctx.fillRect(x-1,y-1,2,2)
    }
  }
  $('clock').textContent=(mode==='facing'?Math.floor(time*4)/4:t)+demos[mode].unit
  $('time').value=time
}
function seek(n) {
  play(false)
  time=(n%total+total)%total
  draw()
}
function step(by) {
  if(mode==='facing') {
    const width=360/asset.atlas.frames.length
    seek((Math.round(time/width)+by)*width)
  } else if(mode==='sprite') {
    const starts=[]
    let start=0
    for(const f of asset.atlas.frames) {starts.push(start);start+=f.durationMs}
    const i=starts.findLastIndex(ms=>ms<=time)
    seek(starts[(i+by+starts.length)%starts.length])
  } else seek(Math.floor(time)+by)
}
function advance(now) {
  if(playing) {
    time=(time+Math.min(.1,Math.max(0,now-last)/1000)*rate)%total
    draw()
  }
  last=now
  requestAnimationFrame(advance)
}
for(const button of tabs) button.onclick=()=>show(button.dataset.demo)
$('preset').onchange=()=>{
  $('preset').querySelector('[disabled]')?.remove()
  choose()
}
$('layer').onchange=$('guide').onchange=draw
$('time').oninput=e=>seek(e.target.valueAsNumber)
$('play').onclick=()=>play(!playing)
$('prev').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
$('screen').onkeydown=e=>{
  if(!['Space','ArrowLeft','ArrowRight'].includes(e.code)) return
  e.preventDefault()
  if(e.code==='Space') play(!playing)
  else step(e.code==='ArrowRight'?1:-1)
}
function scrub(e) {
  const r=$('screen').getBoundingClientRect()
  if(mode==='trace') {
    const x=(e.clientX-r.left)*512/r.width
    return seek(Math.round(Math.max(0,Math.min(1,(x-68)/428))*asset.run.length))
  }
  seek(Math.min(+$('time').max,Math.max(0,(e.clientX-r.left)*total/r.width)))
}
$('screen').onpointerdown=e=>{
  if(pointer!=null||e.button!==0) return
  pointer=e.pointerId
  $('screen').setPointerCapture(pointer)
  scrub(e)
}
$('screen').onpointermove=e=>{if(e.pointerId===pointer) scrub(e)}
$('screen').onlostpointercapture=()=>pointer=null
$('mute').onclick=()=>{
  play(false)
  const t=Math.floor(time)
  if(original) {
    asset=original
    original=null
    status('Restored the original replay.')
  } else {
    original=asset
    asset.run.seek(t-1)
    asset=trace(asset.run.branch([{},...asset.project.inputs.slice(t)]))
    status('Muted sample '+t+'. Amber shows the original path. Save keeps the edited inputs.')
  }
  draw()
}
$('save').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([replay.serialize(asset.project)],{type:'application/json'}))
  link.download=asset.project.scene+'.replay.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('open').onclick=()=>{play(false);$('file').click()}
$('file').onchange=async e=>{
  const file=e.target.files[0],id=++revision
  e.target.value=''
  if(!file) return
  try {
    if(file.size>(mode==='facing'?MAX_ZIP_BYTES:MAX_JSON_BYTES)) throw Error('File exceeds the size limit.')
    const raw=await file.arrayBuffer()
    if(id!==revision) return
    let next
    if(mode==='facing') next=await fromZip(raw)
    else {
      const {kind,data}=readProject(raw)
      if(kind!==(mode==='trace'?'replay':mode)) throw Error('Choose a '+mode+' project.')
      next=mode==='trace'?trace(data):mode==='sprite'?prepareAnimation(data):patterns.compile(data)
    }
    if(id!==revision) {release(next);return}
    setup(next)
    $('preset').querySelector('[disabled]')?.remove()
    const option=new Option(file.name,'local',false,true)
    option.disabled=true
    $('preset').add(option)
    $('preset').value='local'
    status('Loaded '+file.name+'.')
  } catch(error) {
    if(id===revision) status('Could not open file. '+error.message,true)
  }
}
inspector(()=>({project:asset.project,time}),()=>play(false))
show('facing')
requestAnimationFrame(advance)
