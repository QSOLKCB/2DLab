import {convoyView} from './convoy-view.mjs'
import {FixedClock} from '../sdk/v1/index.mjs'
import {icon} from './icons.mjs'
import {create,step,parse,logFor,demo,base,camp,edges,ore,quota,hz,limit,cell,col,row} from './field.mjs'
import {centre,pick,view} from './field-art.mjs'
import {stage} from './field-stage.mjs'

const $=name=>document.getElementById('fc'+name)
const pressed=(el,value)=>el.setAttribute('aria-pressed',value)
const pad=n=>String(n).padStart(2,'0')
const captions=['Searches','Cells visited','Blocked ticks','Squad arrival','In sight','Ore delivered']
function measures(s) {
  const {searches,visited,blocked}=s.stats
  const arrival=s.group?.arrival
  return [searches,visited,blocked,arrival?arrival/hz+' s':'—',
    Math.round(s.visible.size*100/edges.length)+'%',s.stock]
}

export function fieldCommand() {
  const clock=new FixedClock({step:1/hz,maxSteps:4})
  const canvas=$('Map')
  const paint=stage(canvas,{scout:$('Scouts').firstElementChild,hauler:$('Haulers').firstElementChild})
  const ui={positions:new Map(),fog:true,routes:true,arrows:false,ids:[],hover:-1,drag:null,target:null}
  let split,runs,mode='flow',tick,orders=[],pending=false,playing=false,last,active=false,start,revision=0
  let dirty=true,animated=false
  const state=()=>runs[mode]
  const members=role=>state().units.filter(u=>u.hp&&!u.enemy&&(!role||u.role===role)).map(u=>u.id)
  function status(text,error=false) {
    $('Status').textContent=text
    $('Status').classList.toggle('error',error)
  }
  for(const label of captions) {
    const tr=$('Stats').insertRow()
    const th=document.createElement('th')
    th.textContent=label
    th.scope='row'
    tr.append(th)
    tr.insertCell()
    tr.insertCell()
  }
  const resetSchedule=convoyView($,state,play)
  function refresh() {
    dirty=true
    const s=state()
    const ids=ui.ids.filter(id=>s.units[id].hp)
    const scouts=members('scout'),haulers=members('hauler')
    for(const [button,group] of [[$('Scouts'),scouts],[$('Haulers'),haulers]]) {
      button.disabled=!group.length
      button.lastElementChild.textContent=group.length
      pressed(button,group.length>0&&group.every(id=>ids.includes(id)))
    }
    const group=s.group
    resetSchedule(group)
    $('Split').disabled=!split
    $('Split').textContent=split?'First split · '+split.tick:'No split yet'
    const placed=group?.targets?.filter((p,i)=>{
      const u=s.units[group.ids[i]]
      return u.hp&&u.at===p
    }).length
    $('Formation').textContent=group?.targets?
      (group.shape==='line'?'Line':'Wedge')+' · '+placed+' / '+group.ids.length+' in position · '+group.cost+' planned steps':
      group?'Rally area · '+group.ids.length+' ordered':'Choose a formation, then Run example or order a group.'
    const trucks=s.units.filter(u=>u.role==='hauler'&&u.hp)
    $('Freight').textContent=trucks.length+' trucks · '+trucks.filter(u=>u.cargo).length+' loaded · '+s.remaining+' west ore'+
      (split?' · '+(split.id<5?'Scout '+(split.id+1):'Truck '+(split.id-4))+' diverged first':'')
    $('Count').textContent=ids.length+' selected'
    $('Hint').textContent=!ids.length?'Select a squad above or drag a box on the map.':
      ids.every(id=>id>=5)?'Tap gold crystals to assign a mine. Tap the cyan depot to recall loaded harvesters.':
      'Tap land to rally scouts. Drag a box to select units. Scouts fire automatically.'
    pressed($('Flow'),mode==='flow')
    pressed($('Individual'),mode==='individual')
    $('Arrows').disabled=mode!=='flow'
    $('Arrows').checked=mode==='flow'&&ui.arrows
    $('Stats').closest('table').dataset.mode=mode
    for(const [n,run] of [runs.individual,runs.flow].entries()) {
      measures(run).forEach((v,i)=>$('Stats').rows[i].cells[n+1].textContent=v)
    }
    const left=Math.ceil((limit-s.tick)/hz)
    $('Timer').textContent=pad(Math.floor(left/60))+':'+pad(left%60)
    $('Ore').textContent=s.stock+' / '+quota+' ore'
    $('Meter').style.setProperty('--ore',Math.min(100,s.stock*100/quota)+'%')
    $('Orders').textContent=orders.length+(orders.length===1?' order':' orders')
    $('Replay').disabled=!orders.length&&!tick
    $('End').hidden=!s.result
    $('End').firstElementChild.textContent=s.result
    if(s.result) {
      const other=mode==='flow'?'individual':'flow'
      $('Finish').textContent=(mode==='flow'?'Flow field':'Individual')+' · '+s.tick/hz+' s · Tick '+s.tick
      $('Other').textContent=(runs[other].result?'View ':'Finish ')+(other==='flow'?'flow field':'individual run')
    }
    $('Step').disabled=$('Play').disabled=!!s.result
    $('Tick').textContent='Tick '+String(tick).padStart(3,'0')
    $('Time').value=tick
    $('Time').style.setProperty('--fill',tick*100/limit+'%')
  }
  function play(on) {
    playing=on&&!state().result
    if(playing) resetSchedule(state().group)
    clock.setPaused(!playing)
    animated=false
    last=performance.now()
    dirty=true
    icon($('Play'),playing?'pause':'play')
    $('Play').setAttribute('aria-label',playing?'Pause':'Play')
  }
  function next() {
    if(tick>=limit) return
    tick++
    const commands=orders.filter(o=>o.tick===tick)
    step(runs.individual,commands)
    step(runs.flow,commands)
    if(!split) {
      const unit=runs.flow.units.find(u=>!u.enemy&&u.at!==runs.individual.units[u.id].at)
      if(unit) split={tick,id:unit.id}
    }
    pending=false
    ui.target=null
  }
  function forward() {
    next()
    animated=playing
    if(state().result) play(false)
    refresh()
  }
  function seek(to,select=false) {
    clear()
    const raids=$('Raids').checked
    runs={individual:create('individual',raids),flow:create('flow',raids)}
    split=null
    tick=0
    pending=false
    ui.target=null
    while(tick<to&&!(runs.individual.result&&runs.flow.result)) next()
    if(select) ui.ids=members('scout')
    play(false)
    refresh()
  }
  function replay() {
    seek(0,true)
    status('Replaying from tick zero. Give a new order to branch the log.')
    play(true)
  }
  function select(ids) {
    ui.ids=ids
    refresh()
  }
  function switchTo(which) {
    mode=which
    if(state().result) play(false)
    refresh()
  }
  function shaped(command) {
    const shape=$('Shape').value
    return shape&&command.ids.filter(id=>id<5).length>1?{...command,shape}:command
  }
  function issue(to) {
    if(state().result) return
    const ids=ui.ids.filter(id=>state().units[id].hp)
    if(!ids.length) return status('Select a squad first.',true)
    if(!(edges[to]?.length||[base,camp,...ore].includes(to)))
      return status('Choose open ground, a bridge or a mine.',true)
    if(!ids.some(id=>id<5)&&!ore.includes(to)&&to!==base)
      return status('Choose gold crystals or the cyan depot for harvesters.',true)
    if(to===ore[0]&&!state().remaining&&!ids.some(id=>id<5))
      return status('The western seam is empty. Use the eastern crystals.',true)
    const kept=orders.filter(o=>o.tick<=tick+(pending?1:0))
    if(kept.length>=512) return status('The log holds 512 orders. Rewind or reset to continue.',true)
    revision++
    orders=[...kept,shaped({tick:tick+1,ids,to})]
    pending=true
    ui.target=to
    if(!tick) play(true)
    status('Order '+orders.length+' · '+ids.length+(ids.length===1?' unit':' units')+
      ' to '+(col(to)+1)+', '+(row(to)+1)+' at tick '+(tick+1)+'.')
    refresh()
  }
  function tap(i,force,shift,chosen) {
    const unit=chosen===undefined?state().units.find(u=>u.hp&&!u.enemy&&u.at===i):chosen
    if(!force&&unit) {
      const id=unit.id
      select(!shift?[id]:ui.ids.includes(id)?ui.ids.filter(v=>v!==id):[...ui.ids,id])
    } else issue(i)
  }
  const point=e=>{
    const r=canvas.getBoundingClientRect()
    return [(e.clientX-r.left)*view.width/r.width,(e.clientY-r.top)*view.height/r.height]
  }
  function drag(e) {
    const [x,y]=point(e)
    ui.hover=pick(x,y)
    if(start?.id===e.pointerId) {
      const w=Math.abs(x-start.x),h=Math.abs(y-start.y)
      ui.drag=Math.max(w,h)>9?[Math.min(start.x,x),Math.min(start.y,y),w,h]:null
    }
    dirty=true
  }
  function clear() {
    start=null
    ui.drag=null
    ui.hover=-1
    dirty=true
  }
  canvas.onpointerdown=e=>{
    if(start||![0,2].includes(e.button)) return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    const [x,y]=point(e)
    // Pick the unit under the pointer at press time, even midway through a step.
    const chosen=members().find(id=>{
      const pos=ui.positions.get(id)
      return pos&&Math.hypot(x-pos[0],y-pos[1])<16
    })
    start={id:e.pointerId,x,y,chosen:state().units[chosen]??null}
    drag(e)
  }
  canvas.onpointermove=drag
  canvas.onpointerup=e=>{
    if(start?.id!==e.pointerId) return
    drag(e)
    if(ui.drag) {
      const [x,y,w,h]=ui.drag
      const group=members().filter(id=>{
        const [a,b]=ui.positions.get(id)??centre(state().units[id].at)
        return a>=x&&a<=x+w&&b>=y&&b<=y+h
      })
      select(e.shiftKey?[...new Set([...ui.ids,...group])]:group)
    } else if(ui.hover>=0) tap(ui.hover,e.button===2,e.shiftKey,start.chosen)
    clear()
  }
  canvas.onlostpointercapture=e=>{if(e.pointerId===start?.id) clear()}
  canvas.onpointerleave=()=>{if(!start) clear()}
  canvas.oncontextmenu=e=>e.preventDefault()
  $('Scouts').onclick=()=>select(members('scout'))
  $('Haulers').onclick=()=>select(members('hauler'))
  $('Other').onclick=()=>{
    switchTo(mode==='flow'?'individual':'flow')
    if(!state().result) play(true)
  }
  $('Flow').onclick=()=>switchTo('flow')
  $('Individual').onclick=()=>switchTo('individual')
  $('Play').onclick=()=>play(!playing)
  $('Step').onclick=()=>{play(false);forward()}
  $('Split').onclick=()=>{if(split) seek(split.tick)}
  $('Reset').onclick=()=>{revision++;orders=[];seek(0,true);status('')}
  $('Replay').onclick=$('Again').onclick=replay
  $('Example').onclick=()=>{
    revision++
    $('Raids').checked=true
    orders=structuredClone(demo).map(shaped)
    replay()
    status('Bridge escort · Compare both runs as the scouts cross to guard the eastern seam.')
  }
  $('Time').oninput=e=>{seek(e.target.valueAsNumber);status('Paused. A new order replaces later commands.')}
  $('Raids').onchange=()=>{revision++;seek(0,true);status('Raid setting changed. Play to run the same orders from the start.')}
  for(const key of ['Fog','Routes','Arrows']) $(key).onchange=e=>{
    ui[key.toLowerCase()]=e.target.checked
    if(key==='Arrows'&&ui.arrows) {
      ui.routes=$('Routes').checked=true
      status('Arrows follow the first selected unit with a planned route. Order scouts to a destination or press play.')
    }
    if(key==='Routes'&&!ui.routes) ui.arrows=$('Arrows').checked=false
    dirty=true
  }
  $('Full').onclick=async()=>{
    const panel=$('Stage')
    if(document.fullscreenElement) return document.exitFullscreen()
    if(!panel.classList.contains('expanded')&&panel.requestFullscreen) {
      try {await panel.requestFullscreen();return} catch {}
    }
    panel.classList.toggle('expanded')
  }
  $('Save').onclick=()=>{
    const raw=JSON.stringify(logFor($('Raids').checked,orders))
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
    link.download='copper-strait.field.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  $('Open').onclick=()=>{play(false);$('File').click()}
  $('File').onchange=async e=>{
    const file=e.target.files[0],id=++revision
    e.target.value=''
    if(!file) return
    try {
      if(file.size>65536) throw Error('Use a log up to 64 KiB.')
      const log=parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
      if(id!==revision) return
      orders=log.orders
      $('Shape').value=''
      $('Raids').checked=log.raids
      seek(0,true)
      status('Loaded '+file.name+'. Press play to replay the orders.')
    } catch(error) {
      if(id===revision) status('Could not open log. '+error.message,true)
    }
  }
  function key(e) {
    if(e.target===$('Shape')) return
    if($('Help').open||e.ctrlKey||e.altKey||e.metaKey) return
    if(e.code==='Escape') {$('Stage').classList.remove('expanded');return}
    if(e.target.matches('input,select')&&['Space','Enter','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(e.code)) return
    if(e.code==='Space'&&e.target.matches('button')) return
    const button={KeyP:'Play',Space:'Play',KeyR:'Reset',Period:'Step',Digit1:'Scouts',Digit2:'Haulers',KeyF:'Full'}[e.code]
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code]
    if(button) {if(!e.repeat||e.code==='Period') $(button).click()}
    else if(e.code==='KeyA') select(members())
    else if(direction) {
      canvas.focus({preventScroll:true})
      const i=ui.hover<0?cell(7,7):ui.hover
      const [x,y]=centre(i)
      const j=pick(x+direction[0]*32,y+direction[1]*32)
      if(j>=0) ui.hover=j
      dirty=true
    } else if(e.code==='Enter'&&e.target===canvas&&ui.hover>=0) tap(ui.hover,e.shiftKey,false)
    else return
    e.preventDefault()
  }
  function suspend() {
    if(!active) return
    play(false)
    clear()
  }
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) suspend()})
  document.getElementById('help').addEventListener('click',suspend)
  function advance(now) {
    if(!dirty&&!playing) return
    const result=clock.advance(Math.max(0,now-last)/1000,forward,Number($('Speed').value))
    last=now
    const alpha=animated?result.alpha:1
    paint(state(),ui,alpha,(tick+alpha)/hz)
    dirty=false
  }
  seek(0,true)
  return {advance,key,enter() {active=true;dirty=true;last=performance.now()},leave() {
    suspend()
    active=false
    revision++
    $('Help').close()
    $('Stage').classList.remove('expanded')
  }}
}
