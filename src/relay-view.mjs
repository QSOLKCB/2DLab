import {replay} from './relay.mjs'
import {skyline} from './skyline.mjs'
import {animation} from './sprite-view.mjs'
import {sampleSprite} from './sprites.mjs'
import {courierPose} from './actors.mjs'

const $=id=>document.getElementById(id)
const dialog=$('relay'), mode=$('relayMode'), shift=$('relayShift'), slider=$('relayTime')
const fmt=n=>n===null?'—':n.toFixed(2)
const pair=(x,y)=>fmt(x)+' / '+fmt(y)

// Two short blocks. Clone world state at block boundaries, never every live frame.
let previous,current
export function resetTrace() {
  previous=current=null
}
export function record(s,input,opt,time) {
  if(!current||current.inputs.length===120) {
    previous=current
    current={start:structuredClone(s),time,inputs:[]}
  }
  const {grace,buffer}=opt
  current.inputs.push({dx:input.dx,a:input.a,grace,buffer})
}

const cards=['A','B'].map(name=>{
  const el=document.createElement('article')
  const title=document.createElement('strong'),canvas=document.createElement('canvas')
  canvas.width=480
  canvas.height=270
  canvas.setAttribute('aria-label','Attempt '+name)
  const data=document.createElement('pre')
  el.append(title,canvas,data)
  $('relayPair').append(el)
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  return {el,title,g,data,name}
})

let options,actor,runs,clips,frame,first,interval,start
function stop() {
  clearInterval(interval)
  interval=null
  $('relayPlay').textContent='Play ¼×'
}
function prepare() {
  const live=mode.value==='live', holds=mode.value==='holds', early=mode.value==='early'
  const {grace,buffer}=options
  const saved=previous??current
  const inputs=live?[...(previous?.inputs??[]),...current.inputs]:
    Array.from({length:96},(_,i)=>({dx:early||holds||i>=52?0:1,a:(early||holds)&&i===0,grace,buffer}))
  const limit=early?46-buffer:27+grace
  shift.hidden=live||holds
  const press=live?inputs.findLastIndex(v=>v.a):limit-1+Number(shift.value)
  const extend=live&&press===inputs.length-1
  if(extend) inputs.push({...inputs[press],a:false})
  start=live?saved.start:undefined
  frame=live?saved.time:1
  runs=[0,1].map(side=>replay(inputs.map((v,i)=>{
    if(holds||press<0||i<press||i>press+1) return v
    return {...v,a:i===press+side}
  }),start))
  clips=holds?[40,160].map(durationMs=>{
    const project=actor?.project??sampleSprite()
    return animation({...project,frames:project.frames.map(f=>({...f,durationMs}))})
  }):[actor,actor]
  const length=Math.min(...runs.map(r=>r.length))
  first=runs[0].findIndex((r,i)=>i<length&&(r.input.a!==runs[1][i].input.a||
    (holds&&clips[0].clock.at((frame+i)*1000/60)!==clips[1].clock.at((frame+i)*1000/60))))
  const note=live?(press<0?'No jump recorded. Both sides show the same inputs.':
    'B delays your last press one tick.'+(extend?' One extra tick holds direction.':'')):
    holds?'Same jump and body. A holds each cel 40 ms, B holds 160 ms.':
    early?'Land on 45. The queue must survive until 46. Earliest press '+limit+'.':
    'Leave roof 1 on 27. Last eligible press '+limit+'.'
  $('relayNote').textContent=note+(first<0?'':' First '+(holds?'cel':'input')+' change on '+runs[0][first].tick+'.')
  $('relayDiff').disabled=first<0
  slider.max=length-1
  seek(live?length-1-Number(extend):Math.max(0,first))
}
function pose(clip,s,t) {
  if(clip) {
    const p=clip.sample(t,s)
    if(p.elapsed===null) return 'Cel '+(p.index+1)+' · '+p.phase+' pose'
    return 'Cel '+(p.index+1)+' · '+fmt(p.elapsed)+' ms in · '+fmt(p.remaining)+' left · '+p.phase
  }
  const walk=Math.abs(s.vx)>.2
  const index=courierPose(t,walk,!s.grounded)
  return 'Pose '+(index+1)+' · '+(!s.grounded?'airborne':walk?
    t%5+' ticks in · '+(5-t%5)+' left':'idle')
}
function seek(index,playing=false) {
  if(!playing) stop()
  slider.value=index
  const i=Number(slider.value),t=frame+i
  slider.style.setProperty('--fill',100*i/Math.max(1,slider.max)+'%')
  $('relayPrev').disabled=i===0
  $('relayNext').disabled=i===Number(slider.max)
  $('relayTick').textContent='Tick '+runs[0][i].tick+' · Frame '+t
  cards.forEach(({el,title,g,data,name},side)=>{
    const rows=runs[side],row=rows[i],s=row.state,clip=clips[side]
    const {input,late,queued,decision,roof,sweep}=row
    const edge=input.a?row:i===first&&rows[i+1]?.input.a?rows[i+1]:null
    let status=decision||(row.landing?'Landed':s.event==='fall'?'Respawn':'No jump input')
    if(edge) {
      status='Press '+edge.tick+' → '+(edge.outcome??edge.decision)
      if(mode.value==='late') status+=' · '+(edge.accepted==='ground'?'grounded':'grace '+edge.late)
      if(mode.value==='early') status+=' · need '+Math.max(0,46-edge.tick)+' / '+edge.input.buffer
    }
    title.textContent=name+' · '+status
    el.toggleAttribute('data-miss',/Expired|Lost|Replaced/.test(status))
    skyline(g,s,{...options,guides:$('relayGuides').checked},t,clip?.courier)
    const history=rows.slice(Math.max(0,i-11),i+1).map(r=>(r.input.a?'↑':'')+['←','·','→'][r.input.dx+1])
    const landing=rows.find(r=>r.landing&&r.tick>=s.tick)
    data.textContent=[
      (s.grounded?'Ground':'Air')+' · Roof '+(roof??'—')+' · Landing '+(landing?.tick??'—'),
      'Grace '+late+' → '+s.grace+' / '+input.grace+'    Buffer '+queued+' → '+s.queued+' / '+input.buffer,
      'Feet '+pair(s.x,s.y)+'    Camera '+s.camera,
      'V '+pair(s.vx,s.vy)+'    Δv '+pair(row.ax,row.ay),
      'Swept roof '+(sweep?.roof??'—')+((sweep?.roof??null)!==roof?' · differs':'')+' · '+row.checks+' checks',
      pose(clip,s,t),
      'Inputs  '+history.join(' ')+'  (↑ jump)'
    ].join('\n')
  })
}
export function inspect(opt,custom) {
  options=opt
  actor=custom
  mode.options[0].disabled=!current
  mode.value=current?'live':'late'
  shift.value='0'
  prepare()
  dialog.showModal()
}
mode.onchange=shift.onchange=prepare
slider.oninput=$('relayGuides').onchange=()=>seek(slider.value)
$('relayHome').onclick=()=>seek(0)
$('relayNext').onclick=()=>seek(+slider.value+1)
$('relayPrev').onclick=()=>seek(+slider.value-1)
$('relayDiff').onclick=()=>seek(first)
$('relayClose').onclick=()=>dialog.close()
dialog.onclose=()=>{
  stop()
  runs=clips=actor=start=null
}
window.addEventListener('blur',stop)
$('relayPlay').onclick=()=>{
  if(interval) return stop()
  if(slider.value===slider.max) seek(0)
  $('relayPlay').textContent='Pause ¼×'
  interval=setInterval(()=>{
    seek(+slider.value+1,true)
    if(slider.value===slider.max) stop()
  },1000/15)
}
$('relaySave').onclick=()=>{
  const report={mode:mode.value,start,firstTick:runs[0][first]?.tick??null,frame,index:+slider.value,runs}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
  a.download='Skyline-'+mode.value+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
