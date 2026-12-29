import {defaults as fieldDefaults} from './radiance.mjs'
import {FixedClock} from '../vendor/time.mjs'
import {icon} from './icons.mjs'
import {layer,glow} from './pixels.mjs'
import {sampleSprite} from './sprites.mjs'
import {miner} from './miner.mjs'
import {hollow,paintedMap} from './hollow.mjs'
import {defaults as initial,width,height,loopTicks,mod,clamp,workshopFrames,ramps,passes as originalPasses} from './lighting.mjs'

const defaults={...initial,...fieldDefaults,radiance:false}
const passes=[...originalPasses,'radiance']
const $=id=>document.getElementById(id)
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
const fill=input=>input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%')
const status=message=>{$('lightStatus').textContent=message}
const experiments={
  normals:{
    label:'Normal mapping',
    controls:[['lamp','Lamp colour'],['power','Light strength',0,200,'%'],['depth','Depth above sprite',24,240,' px']],
    tip:'Drag the lamp across the helmet. Watch the highlights move while the normal map below the scene stays fixed.'
  },
  painted:{
    label:'Painted lighting',
    controls:[['ink','Brush colour'],['brush','Brush radius',3,64,' px'],['opacity','Map opacity',0,100,'%']],
    tip:'Choose Paint and brush a pool of light onto the floor. Move the lamp. The painted light stays in place.'
  },
  palette:{
    label:'Palette ramps',
    controls:[['mix','Ramp mix',0,100,'%']],
    tip:'Set the mix to 100% to see five brightness bands. Change a swatch to retint its band. Rim and painted light are applied afterwards.'
  },
  rim:{
    label:'Rim lighting',
    controls:[['edge','Rim colour'],['intensity','Strength',0,100,'%'],['band','Width',1,3,' px']],
    tip:'Move the lamp to the other side. The opposing light catches the outer edges and gaps between the arms and torso.'
  },
  radiance:{
    label:'Pixel radiance',
    controls:[['occlusion','Sprite occlusion'],['swing','Lamp travel',0,144,' px'],['crystal','Crystal colour'],['strength','Crystal power',0,200,'%'],
      ['gloss','Surface gloss',0,100,'%'],['emission','Sprite emission',0,100,'%'],['threshold','Emission threshold',0,255,'']],
    tip:'Pin A, enable Radiance and drag the lamp. Add travel and press Play for a six-second sweep. Set lamp colour and power in Normals.'
  },
  shadows:{
    label:'Contact shadows',
    controls:[['lift','Sprite lift',0,54,' px'],['density','Density',0,100,'%'],['softness','Softness',0,16,' px']],
    tip:'Raise the sprite. The contact patches spread, fade and move away from the light. Switch shadows off to compare at the same height.'
  }
}

function download(blob,filename) {
  if(!blob) return status('Export failed.')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='Prism-Hollow-'+filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function surface(source) {
  return layer(width,height,g=>{if(source) g.drawImage(source,0,0)})
}

export function lightWorkshop(getSprite) {
  const screen=$('prism'),g=screen.getContext('2d'),render=hollow()
  const a=surface().getContext('2d'),b=surface().getContext('2d')
  const clock=new FixedClock({step:1/60,maxFrame:.1,maxSteps:6})
  const original=miner(),o={...defaults,stops:[...defaults.stops]}
  let source=original,map=paintedMap(),selected='normals',tool='move',drag
  let ref={options:{...o,...Object.fromEntries(passes.map(k=>[k,false]))},map}
  const undo=[],redo=[]
  let tick=0,cycle=loopTicks(source),active=false,dirty=true,compare=false,last=0
  let report,job
  const frameLabel=()=>String(tick).padStart(3,'0')

  function pause(on=true) {
    if(!on&&(report||job)) changed()
    clock.setPaused(on)
    icon($('lightPlay'),on?'play':'pause')
    $('lightPlay').setAttribute('aria-label',on?'Play lighting':'Pause lighting')
    last=performance.now()
  }
  function seek(n) {
    pause()
    if(report||job) changed()
    tick=mod(n,cycle)
    dirty=true
  }
  $('lightStart').onclick=()=>seek(0)
  $('lightNext').onclick=()=>seek(tick+1)
  $('lightPrev').onclick=()=>seek(tick-1)
  $('lightTime').oninput=e=>seek(e.target.valueAsNumber)
  $('lightPlay').onclick=()=>pause(!clock.paused)

  function setCompare(enabled) {
    compare=enabled
    pressed($('lightCompare'),enabled)
    $('lightDivider').hidden=$('lightWipe').hidden=!enabled
    dirty=true
  }
  $('lightPin').onclick=()=>{
    cancel()
    ref={options:structuredClone(o),map}
    changed()
    setCompare(true)
    status('A holds the current lighting and paint. Change B and drag the slider under the scene.')
  }
  $('lightCompare').onclick=()=>setCompare(!compare)
  $('lightSeam').oninput=()=>{dirty=true}

  $('fieldMode').onchange=()=>{dirty=true}
  $('saveField').onclick=()=>{draw();save($('fieldMap'),$('fieldMode').value)}
  function fieldMap(view) {
    const canvas=$('fieldMap'),mode=$('fieldMode').value
    const ctx=canvas.getContext('2d')
    const image=new ImageData(view.field,canvas.width,canvas.height)
    if(mode!=='light') {
      for(let p=0;p<view.mask.length;p++) {
        const value=mode==='mask'?view.mask[p]*255:Math.max(0,255-view.distance[p]*18)
        image.data.fill(value,4*p,4*p+3)
      }
    }
    ctx.putImageData(image,0,0)
    $('fieldStats').textContent='128 × 72 · '+view.blocked+' / '+view.rays+' rays blocked · '+view.emitters+' glow sources'
  }
  function maps(view) {
    $('lightField').hidden=selected!=='radiance'||!view.field
    if(!$('lightField').hidden) fieldMap(view)
    const {size,rgba,pixels}=view.frame
    for(const [id,data] of [['albedoView',rgba],['normalView',pixels],['litView',view.pixels]]) {
      const canvas=$(id)
      if(canvas.width!==size) canvas.width=canvas.height=size
      canvas.getContext('2d').putImageData(new ImageData(data,size,size),0,0)
    }
    const label=size+' × '+size+' · Cel '+(view.index+1)+' / '+source.frames.length
    if($('lightCel').textContent!==label) $('lightCel').textContent=label
  }
  function draw(pair=false) {
    const view=render(b,source,tick,o,drag?.draft??map)
    if(compare||pair) render(a,source,tick,ref.options,ref.map)
    g.drawImage(b.canvas,0,0)
    if(compare) {
      const seam=$('lightSeam'),x=seam.valueAsNumber
      if(x) g.drawImage(a.canvas,0,0,x,height,0,0,x,height)
      $('lightWipe').style.setProperty('--cut',x/width*100+'%')
      fill(seam)
    }
    maps(view)
    // A combined loop can last hours. Keep the scrubber precise, with at
    // least one complete sprite cycle (at most 32 s) in the first minute.
    const time=$('lightTime'),minute=60*60
    const start=tick-tick%minute
    time.min=start
    time.max=Math.min(start+minute,cycle)-1
    time.value=tick
    $('lightFrame').value='F '+frameLabel()
    fill(time)
    dirty=false
  }
  function save(canvas,suffix) {
    const name=frameLabel()+'-'+suffix+'.png'
    canvas.toBlob(blob=>download(blob,name))
  }
  $('savePair').onclick=()=>{
    draw(true)
    const pair=layer(width*2,height,c=>{
      c.drawImage(a.canvas,0,0)
      c.drawImage(b.canvas,width,0)
    })
    save(pair,'AB')
  }
  $('lightSave').onclick=()=>{draw();save(b.canvas,'B')}
  for(const key of ['Albedo','Normal','Lit']) {
    $('save'+key).onclick=()=>{draw();save($(key.toLowerCase()+'View'),key)}
  }
  function load(next) {
    cancel()
    source=next
    cycle=loopTicks(source)
    tick%=cycle
    $('lightSource').textContent=source.name
    changed()
  }
  $('lightLoad').onclick=()=>{
    load(workshopFrames(getSprite()??sampleSprite()))
    status('Both views now use a snapshot of the Sprite Workshop animation.')
  }
  $('lightOriginal').onclick=()=>{load(original);status('Restored Lumen 06 in both views.')}

  function tools() {
    for(const b of document.querySelectorAll('[data-brush]')) pressed(b,b.dataset.brush===tool)
    $('lightUndo').disabled=!undo.length
    $('lightRedo').disabled=!redo.length
    screen.style.cursor=tool==='move'?'grab':'crosshair'
  }
  function controls(pass) {
    cancel()
    selected=pass
    dirty=true
    tool='move'
    const {label,tip,controls:fields}=experiments[pass]
    $('lightTitle').querySelector('span').textContent=label
    $('lightTip').textContent=tip
    for(const b of document.querySelectorAll('[data-pass]')) pressed(b,b.dataset.pass===pass)
    $('brushTools').hidden=pass!=='painted'
    $('rampStops').hidden=pass!=='palette'
    tools()
    const root=$('lightControls')
    root.replaceChildren()
    for(const [key,name,min,max,unit] of [[pass,'Enabled'],...fields]) {
      const row=document.createElement('label')
      row.textContent=name
      const input=document.createElement('input')
      input.id='lit-'+key
      input.setAttribute('aria-label',name==='Enabled'?label:name)
      input.type=typeof o[key]==='boolean'?'checkbox':min===undefined?'color':'range'
      const output=document.createElement('output')
      if(input.type==='checkbox') input.checked=o[key]
      else {
        if(input.type==='range') {
          input.min=min
          input.max=max
          row.append(output)
        }
        input.value=o[key]
      }
      const update=()=>{
        if(input.type!=='range') return
        output.value=o[key]+unit
        input.setAttribute('aria-valuetext',output.value)
        fill(input)
      }
      update()
      input.oninput=()=>{
        o[key]=input.type==='checkbox'?input.checked:input.type==='range'?input.valueAsNumber:input.value
        update()
        changed()
      }
      row.append(input)
      root.append(row)
    }
    if(pass==='palette') swatches()
  }
  function swatches() {
    const row=document.createElement('label'),list=document.createElement('select')
    row.textContent='Ramp'
    list.id='lightRamp'
    for(const name of Object.keys(ramps)) list.add(new Option(name,name))
    list.add(new Option('Custom','custom'))
    list.lastChild.disabled=true
    list.value=Object.keys(ramps).find(key=>ramps[key].every((c,i)=>c===o.stops[i]))??'custom'
    list.onchange=()=>{
      o.stops=[...ramps[list.value]]
      controls('palette')
      changed()
    }
    row.append(list)
    $('lightControls').append(row)
    const stops=$('rampStops')
    stops.replaceChildren()
    o.stops.forEach((c,i)=>{
      const el=document.createElement('input')
      el.type='color'
      el.value=c
      el.setAttribute('aria-label','Ramp colour '+(i+1))
      el.oninput=()=>{o.stops[i]=el.value;list.value='custom';changed()}
      stops.append(el)
    })
  }
  for(const b of document.querySelectorAll('[data-pass]')) b.onclick=()=>controls(b.dataset.pass)
  $('lightReset').onclick=()=>{
    const fields=experiments[selected].controls
    for(const [key] of fields) o[key]=defaults[key]
    o[selected]=defaults[selected]
    if(selected==='normals') {o.x=defaults.x;o.y=defaults.y}
    if(selected==='palette') o.stops=[...defaults.stops]
    if(selected==='painted') commit(paintedMap())
    controls(selected)
    changed()
  }

  // Each gesture owns a new map. A pinned comparison never aliases a draft.
  function commit(next) {
    undo.push(map)
    if(undo.length>24) undo.shift()
    redo.length=0
    map=next
    tools()
    changed()
  }
  function restore(from,to) {
    cancel()
    if(!from.length) return
    to.push(map)
    map=from.pop()
    tools()
    changed()
  }
  $('lightUndo').onclick=()=>restore(undo,redo)
  $('lightRedo').onclick=()=>restore(redo,undo)
  $('lightClear').onclick=()=>{cancel();commit(surface())}
  for(const b of document.querySelectorAll('[data-brush]')) b.onclick=()=>{
    cancel()
    tool=b.dataset.brush
    if(tool!=='move'&&!o.painted) $('lit-painted').click()
    tools()
  }
  function cancel() {
    if(!drag) return
    const {id,x,y}=drag
    drag=null
    o.x=x
    o.y=y
    if(screen.hasPointerCapture(id)) screen.releasePointerCapture(id)
    dirty=true
  }
  function point(e) {
    const r=screen.getBoundingClientRect()
    const x=clamp(Math.floor((e.clientX-r.left)*width/r.width),0,width-1)
    const y=clamp(Math.floor((e.clientY-r.top)*height/r.height),0,height-1)
    if(tool==='move') {
      o.x=x
      o.y=y
    } else {
      const context=drag.draft.getContext('2d')
      context.globalCompositeOperation=tool==='erase'?'destination-out':'source-over'
      const [u,v]=drag.prev??[x,y]
      const count=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)/(o.brush*.25)))
      if(!drag.prev||x!==u||y!==v) for(let j=1;j<=count;j++) {
        glow(context,u+(x-u)*j/count,v+(y-v)*j/count,o.brush,o.ink+(tool==='erase'?'ff':'7f'))
      }
      drag.prev=[x,y]
    }
    changed()
  }
  screen.onpointerdown=e=>{
    if(drag||e.button!==0) return
    e.preventDefault()
    screen.focus({preventScroll:true})
    screen.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:o.x,y:o.y,draft:tool==='move'?null:surface(map)}
    point(e)
  }
  screen.onpointermove=e=>{if(e.pointerId===drag?.id) point(e)}
  screen.onpointerup=e=>{
    if(e.pointerId!==drag?.id) return
    point(e)
    if(drag.draft) commit(drag.draft)
    drag=null
  }
  screen.onpointercancel=screen.onlostpointercapture=e=>{if(e.pointerId===drag?.id) cancel()}

  // Record the actual enabled JavaScript passes, with a fixed source, frame
  // and settings. Keep samples off the live canvas and yield between batches.
  const rows=passes.map(key=>{
    const row=document.createElement('div')
    const text=document.createElement('span'),bar=document.createElement('i'),value=document.createElement('b')
    text.textContent=experiments[key].label
    row.append(text,bar,value)
    $('passTimes').append(row)
    return {key,bar,value}
  })
  function readout() {
    const ms=report?.meanMs
    const high=ms?Math.max(.001,...Object.values(ms)):1
    for(const {key,bar,value} of rows) {
      bar.style.setProperty('--fill',ms?100*(ms[key]??0)/high+'%':'0%')
      value.textContent=!o[key]?'Off':!ms?'—':ms[key]===0?'≈0 ms':ms[key].toFixed(3)+' ms'
    }
    $('saveTiming').disabled=!report||!$('lightDevice').value.trim()
    $('measureLight').disabled=!!job
  }
  function changed() {
    dirty=true
    if(report||job) {
      report=job=null
      $('timeNote').textContent='Settings changed. Measure again to update the timings.'
    }
    readout()
  }
  $('lightDevice').oninput=readout
  $('measureLight').onclick=()=>{
    cancel()
    pause()
    const frame=tick,context=surface().getContext('2d'),left=surface().getContext('2d')
    const A=[],B=[]
    function timed(target,settings,paint,times,totals) {
      const start=performance.now()
      render(target,source,frame,settings,paint,totals)
      times.push(performance.now()-start)
    }
    function stats(times) {
      const sorted=times.slice().sort((a,b)=>a-b)
      return {median:(sorted[59]+sorted[60])/2,p95:sorted[113],worst:sorted[119],times}
    }
    const total=Object.fromEntries(passes.map(key=>[key,0]))
    const reference={...total}
    const samples=120
    let count=0
    report=null
    job=sample
    readout()
    $('timeNote').textContent='Measuring frame '+frame+'…'
    for(let j=0;j<8;j++) {
      render(left,source,frame,ref.options,ref.map)
      render(context,source,frame,o,map)
    }
    function sample() {
      if(job!==sample) return
      for(let i=0;i<4;i++) {
        if(i%2===0) timed(left,ref.options,ref.map,A,reference)
        timed(context,o,map,B,total)
        if(i%2!==0) timed(left,ref.options,ref.map,A,reference)
      }
      count+=4
      if(count<samples) return requestAnimationFrame(sample)
      const mean=(settings,times)=>Object.fromEntries((settings.radiance?passes:originalPasses).map(k=>[k,times[k]/samples]))
      report={frame,sprite:source.name,size:source.size,width,height,samples,
        settings:structuredClone(o),meanMs:mean(o,total),
        reference:{settings:structuredClone(ref.options),meanMs:mean(ref.options,reference)},
        fullMs:{A:stats(A),B:stats(B)},warmup:8,agent:navigator.userAgent,
        viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
        method:'Mean pass times and paired full renders including timer overhead. Excludes GPU completion and presentation.'}
      job=null
      const summary=s=>[s.median,s.p95,s.worst].map(n=>n?n.toFixed(2):'≈0').join(' / ')
      $('timeNote').textContent='Frame '+frame+' · 120 pairs · CPU ms\nMedian / p95 / worst\nA   '+summary(report.fullMs.A)+'\nB   '+summary(report.fullMs.B)
      readout()
    }
    requestAnimationFrame(sample)
  }
  $('saveTiming').onclick=()=>{
    const data={device:$('lightDevice').value.trim(),...report}
    download(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),'timings-'+report.frame+'.json')
  }

  function advance(now) {
    if(!clock.paused) clock.advance(Math.max(0,now-last)/1000,()=>{
      tick=(tick+1)%cycle
      dirty=true
    })
    last=now
    if(dirty) draw()
  }
  function key(e) {
    if(e.metaKey||e.ctrlKey||e.altKey||$('lightHelp').open) return
    if(e.code==='Escape') {cancel();return}
    if(drag||e.target.matches('input,select')) return
    if(e.code==='Space'&&!e.target.matches('button')) {
      e.preventDefault()
      if(!e.repeat) pause(!clock.paused)
    }
    if(e.code==='Comma'||e.code==='Period') seek(tick+(e.code==='Comma'?-1:1))
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.code]
    if(e.target===screen&&dir) {
      e.preventDefault()
      const d=e.shiftKey?10:1
      o.x=clamp(o.x+dir[0]*d,0,width-1)
      o.y=clamp(o.y+dir[1]*d,0,height-1)
      changed()
    }
  }
  function suspend() {cancel();pause()}
  window.addEventListener('blur',()=>{if(active) suspend()})
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden) suspend()})
  let initial=true
  return {
    enter() {
      if(initial) {
        load(original)
        controls(selected)
        pause(matchMedia('(prefers-reduced-motion: reduce)').matches)
        initial=false
      }
      active=true
      draw()
    },
    leave(){
      active=false
      if(job) changed()
      suspend()
      $('lightHelp').close()
    },
    key,advance
  }
}
