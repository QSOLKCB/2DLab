import {FixedClock} from '../vendor/time.mjs'
import {icon} from './icons.mjs'
import {starveil,colours} from './starveil.mjs'
import {W,H,hz,duration,layers,controls,presets,starter,field,analyse,analysis,sample,
  follow,move,clamp,maxBytes,parsePattern} from './patterns.mjs'

const $=id=>document.getElementById(id)
const message=text=>$('pMessage').textContent=text
const tips={
  fan:'Aim steers the whole fan. Sweep rocks it from side to side every four seconds.',
  spiral:'Try Helix at 14° per volley, then jump to First hit to see where the old route fails.',
  corridor:'All layers leave this lane clear below the green markers. Follow gap flies down its centre.',
  bloom:'Petals vary the speed around each ring. Set variation to zero for a circular wave.'
}
function fill(input) {
  input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%')
}
const pad=t=>String(t).padStart(3,'0')

export function patternWorkshop() {
  const clock=new FixedClock({step:1/hz,maxFrame:.1,maxSteps:6})
  const stage=$('pStage'),draw=starveil(stage),graph=$('pGraph').getContext('2d')
  const tabs=[...document.querySelectorAll('[data-pattern]')]
  const time=$('pTime'),preset=$('pPreset'),held=new Set()
  const undo=[],redo=[]
  let project=starter(),name='Nova lattice',selected='spiral',saved=project
  let frames=field(project),stats=analyse(frames,project.route)
  let tick=164,last,active=false,dirty=true,loop=true,firstVisit=true
  let draft,pointer,gesture,revision=0
  const slow=()=>held.has('ShiftLeft')||held.has('ShiftRight')||$('pFocus').checked
  function clearInput() {
    held.clear()
    if(pointer&&stage.hasPointerCapture(pointer.id)) stage.releasePointerCapture(pointer.id)
    pointer=null
  }
  function pause(stop=true) {
    if(stop) clearInput()
    clock.setPaused(stop)
    last=performance.now()
    const label=stop?'Play':'Pause'
    $('pPlay').title=label
    $('pPlay').setAttribute('aria-label',label)
    icon($('pPlay'),stop?'play':'pause')
    dirty=true
  }
  function seek(t) {
    if(draft) return
    pause()
    tick=clamp(t,0,duration)
  }
  function play() {
    if(clock.paused&&tick===duration) tick=0
    pause(!clock.paused)
  }
  function metric(id,text,at) {
    const button=$(id)
    button.querySelector('b').textContent=text
    button.disabled=!!draft||!at
    button.onclick=()=>seek(at)
  }
  function report(s) {
    const verdict=$('pVerdict')
    verdict.textContent=draft?'Recording':s.hits?s.hits+' hit ticks':'Clear route'
    verdict.classList.toggle('danger',s.hits>0)
    metric('pPeak',s.peak,s.peakTick)
    metric('pClosest',s.closestTick?s.closest.toFixed(2)+' px':'—',s.closestTick)
    metric('pFirst',s.first?pad(s.first):'—',s.first)
  }
  function paint() {
    const s=draft?.stats??stats
    draw({tick,project,shots:frames[tick],route:draft?.route??project.route,stats:s,
      guides:$('pGuides').checked,ghost:draft&&project.route})
    $('pShots').textContent=frames[tick].length+' shots'
    $('pTick').textContent=pad(tick)+' / '+duration
    time.value=tick
    fill(time)
    if(draft) report(s)
    graph.clearRect(0,0,duration,48)
    const peak=Math.max(1,stats.peak)
    graph.fillStyle='#7562ad'
    for(let i=1;i<=duration;i++) graph.fillRect(i-1,48,1,-Math.ceil(45*frames[i].length/peak))
    graph.fillStyle='#ff6779'
    for(let i=1;i<s.trace.length;i++) if(s.trace[i].gap<=0) graph.fillRect(i-1,0,2,48)
    graph.fillStyle='#e3ffb9'
    graph.fillRect(clamp(tick-1,0,duration-3),0,3,48)
    dirty=false
  }

  // Keep range inputs mounted through a drag, including the first edit
  // that switches a previously disabled layer on.
  function sync() {
    preset.value=name
    for(const tab of tabs) {
      const key=tab.dataset.pattern
      tab.classList.toggle('enabled',project[key].on)
      tab.setAttribute('aria-pressed',selected===key)
      tab.setAttribute('aria-label',tab.textContent+(project[key].on?', on':', off'))
    }
    $('pOn').checked=project[selected].on
    for(const [field,[,,,,unit]] of Object.entries(controls[selected])) {
      const input=$('pattern-'+field)
      input.value=project[selected][field]
      input.previousElementSibling.textContent=input.value+unit
      fill(input)
    }
    for(const id of ['pOpen','pSave','pPrev','pNext','pHome','pTime','pPreset','pOn','pSolo']) $(id).disabled=!!draft
    for(const el of [...tabs,...$('pControls').querySelectorAll('input')]) el.disabled=!!draft
    for(const id of ['flyRoute','replayRoute','followGap']) $(id).hidden=!!draft
    for(const id of ['finishRoute','cancelRoute']) $(id).hidden=!draft
    stage.classList.toggle('flying',!!draft)
    $('followGap').disabled=!project.corridor.on
    $('pUndo').disabled=!!draft||!undo.length
    $('pRedo').disabled=!!draft||!redo.length
    report(draft?.stats??stats)
    dirty=true
  }
  function select(key) {
    selected=key
    const tab=tabs.find(el=>el.dataset.pattern===key)
    $('pLayer').textContent=tab.textContent
    icon($('pLayer'),tab.dataset.icon)
    $('pLayer').style.setProperty('--ink',colours[key])
    $('pTip').textContent=tips[key]
    $('pControls').replaceChildren()
    for(const [field,[label,min,max,step]] of Object.entries(controls[key])) {
      const row=document.createElement('label'),input=document.createElement('input')
      Object.assign(input,{type:'range',id:'pattern-'+field,min,max,step})
      input.setAttribute('aria-label',label)
      row.append(label,document.createElement('output'),input)
      $('pControls').append(row)
      input.oninput=()=>edit({...project,[key]:{...project[key],on:true,[field]:Number(input.value)}},input)
      input.onchange=input.onblur=()=>gesture=null
    }
    sync()
  }
  // History shares immutable layer records and complete routes. A live
  // flight is a separate draft until the last sample has been written.
  function install(next,title,chooseLayer) {
    pause()
    revision++
    const changed=layers.some(k=>project[k]!==next[k])
    project=next
    name=title
    if(changed) frames=field(project)
    stats=analyse(frames,project.route)
    if(chooseLayer) select(layers.find(k=>project[k].on)??'fan')
    else sync()
    message('Fly with WASD, arrows or a drag. Click a route metric to inspect that tick.')
  }
  function edit(next,input=null,title='') {
    if(draft) return
    if(!input||input!==gesture) {
      undo.push({project,name})
      if(undo.length>32) undo.shift()
    }
    gesture=input
    redo.length=0
    install(next,title,!!title)
  }
  function travel(from,to) {
    if(draft||!from.length) return
    gesture=null
    to.push({project,name})
    const entry=from.pop()
    install(entry.project,entry.name,false)
  }
  $('pUndo').onclick=()=>travel(undo,redo)
  $('pRedo').onclick=()=>travel(redo,undo)
  for(const tab of tabs) {
    tab.style.setProperty('--ink',colours[tab.dataset.pattern])
    tab.onclick=()=>select(tab.dataset.pattern)
  }
  $('pOn').onchange=e=>edit({...project,[selected]:{...project[selected],on:e.target.checked}})
  $('pSolo').onclick=()=>{
    const next={...project}
    for(const key of layers) next[key]={...project[key],on:key===selected}
    edit(next)
  }
  preset.add(new Option('Custom',''))
  preset.options[0].disabled=true
  for(const key of Object.keys(presets)) preset.add(new Option(key,key))
  preset.onchange=()=>{
    tick=164
    edit(starter(preset.value),null,preset.value)
    loop=true
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) pause(false)
  }
  $('followGap').onclick=()=>edit({...project,route:follow(project.corridor)})
  $('pGuides').onchange=()=>dirty=true
  $('pPlay').onclick=play
  $('pHome').onclick=()=>seek(0)
  $('pPrev').onclick=()=>seek(tick-1)
  $('pNext').onclick=()=>seek(tick+1)
  time.oninput=()=>seek(Number(time.value))
  $('replayRoute').onclick=()=>{
    tick=0
    loop=false
    pause(false)
    message('Replaying all 600 ticks. Pause or scrub to inspect a close pass.')
  }

  $('flyRoute').onclick=()=>{
    pause()
    revision++
    draft={route:[project.route[0]],stats:analysis(),before:tick}
    tick=0
    sync()
    paint()
    stage.focus({preventScroll:true})
    message('Move with WASD, arrows or drag to start. Shift slows. Finish holds position. Esc cancels.')
  }
  function finish() {
    const route=draft.route
    while(route.length<=duration) route.push(route.at(-1))
    draft=null
    loop=false
    edit({...project,route})
    message('Route recorded. Replay it, change a layer or save this flight with the pattern.')
  }
  function cancel() {
    pause()
    tick=draft.before
    draft=null
    sync()
    message('Recording cancelled. Previous route restored.')
  }
  $('finishRoute').onclick=finish
  $('cancelRoute').onclick=cancel
  function aim(e) {
    const r=stage.getBoundingClientRect()
    pointer={id:e.pointerId,x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}
  }
  stage.onpointerdown=e=>{
    if(!draft||pointer||e.button!==0) return
    e.preventDefault()
    stage.setPointerCapture(e.pointerId)
    aim(e)
    if(clock.paused) pause(false)
  }
  stage.onpointermove=e=>{if(pointer?.id===e.pointerId) aim(e)}
  stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=e=>{
    if(pointer?.id===e.pointerId) pointer=null
  }
  function key(e) {
    if($('patternHelp').open||e.altKey) return
    const k=e.code
    if(e.ctrlKey||e.metaKey) {
      if((k==='KeyZ'||k==='KeyY')&&!draft) {
        e.preventDefault()
        $(k==='KeyY'||e.shiftKey?'pRedo':'pUndo').click()
      }
      return
    }
    if(draft&&(k==='ShiftLeft'||k==='ShiftRight')) held.add(k)
    if(draft&&/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(k)) {
      e.preventDefault()
      if(e.repeat) return
      held.add(k)
      if(clock.paused) pause(false)
    } else if(draft&&k==='Escape') cancel()
    else if(k==='KeyP'||(k==='Space'&&!e.target.matches('select,input[type=checkbox],button'))) {
      e.preventDefault()
      if(!e.repeat) play()
    } else if(!draft&&(k==='Comma'||k==='Period')) {
      e.preventDefault()
      seek(tick+(k==='Comma'?-1:1))
    }
  }
  window.addEventListener('keyup',e=>held.delete(e.code))
  const down=(a,b)=>Number(held.has(a)||held.has(b))
  function step() {
    tick=tick===duration?0:tick+1
    if(draft) {
      const prev=draft.route.at(-1)
      const dx=pointer?pointer.x-prev[0]:3*(down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'))
      const dy=pointer?pointer.y-prev[1]:3*(down('ArrowDown','KeyS')-down('ArrowUp','KeyW'))
      draft.route.push(move(prev,dx,dy,slow()))
      sample(draft.stats,frames,draft.route,tick)
      if(tick===duration) finish()
    } else if(tick===duration&&!loop) {
      pause()
      message('Replay complete. Select a metric or step back to inspect the route.')
    }
    dirty=true
  }
  function advance(now) {
    if(!clock.paused) clock.advance(Math.max(0,now-last)/1000,step,Number($('pRate').value))
    last=now
    if(dirty) paint()
  }
  $('pSave').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(project)],{type:'application/json'}))
    a.download='Starveil.pattern.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    saved=project
    message('Saved the pattern and ten-second dodge route together.')
  }
  $('pOpen').onclick=()=>{pause();$('pFile').click()}
  $('pFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file||draft) return
    const request=++revision
    try {
      if(file.size>maxBytes) throw Error('Use a pattern file up to 32 KiB.')
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      const next=parsePattern(text)
      if(request!==revision) return
      tick=0
      edit(next)
      saved=project
      select(layers.find(k=>project[k].on)??'fan')
      message('Pattern opened. Replay to inspect the saved flight.')
    } catch(error) {
      if(request===revision) message('Could not open file. '+(error instanceof SyntaxError?'Invalid JSON.':error.message))
    }
  }
  window.addEventListener('beforeunload',e=>{
    if(draft||(!name&&saved!==project)) {e.preventDefault();e.returnValue=true}
  })
  function suspend() {if(active) pause()}
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) suspend()})
  $('help').addEventListener('click',suspend)
  select(selected)
  message('Fly with WASD, arrows or a drag. Click a route metric to inspect that tick.')
  return {key,advance,enter() {
    active=true
    pause(!firstVisit||matchMedia('(prefers-reduced-motion: reduce)').matches)
    firstVisit=false
  },leave() {
    active=false
    revision++
    pause()
    $('patternHelp').close()
  }}
}
