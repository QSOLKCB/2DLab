import {FixedClock} from '../sdk/v1/index.mjs'
import {icon} from './icons.mjs'
import {create,step,buy,cancel,order,forecast} from './base-sim.mjs'
import {hz,limit,buildings,catalog,type,cell,homes,at,army,friendly,isBuilding,reason} from './base-rules.mjs'
import {battlefield} from './base-stage.mjs'
import {point,pick} from './base-art.mjs'
import {$,timer,panel} from './base-panel.mjs'

export function baseCommand() {
  const clock=new FixedClock({step:1/hz,maxSteps:4})
  const canvas=$('Map'),stage=battlefield(canvas)
  const sidebar=panel(stage.portrait,choose,remove)
  const ui={ids:[],build:null,hover:-1,drag:null,positions:new Map()}
  let s,start,last,active=false,dirty=true,alpha=0
  const selected=()=>s.entities.filter(e=>ui.ids.includes(e.id))
  const manual=()=>!s.auto&&!s.result
  function say(message,error=false) {
    $('Message').textContent=message
    $('Message').classList.toggle('error',error)
  }
  function play(on) {
    clock.setPaused(!on||!!s.result)
    last=performance.now()
    dirty=true
    icon($('Play'),clock.paused?'play':'pause')
    $('Play').setAttribute('aria-label',clock.paused?'Play':'Pause')
  }
  function selection() {
    const group=selected(),e=group[0]
    ui.ids=group.map(v=>v.id)
    $('Sell').hidden=true
    if(ui.build) $('Selected').textContent='Place '+catalog[ui.build].name+' · '+catalog[ui.build].cost+' ore'
    else if(!e) $('Selected').textContent='Frostline · '+(s.auto?'AI duel':'Aurora command')
    else if(group.length>1) $('Selected').textContent=group.length+' units selected'
    else {
      const d=type(e)
      const state=e.left?' · Building':!e.online?' · No power':e.kind==='miner'?' · '+e.cargo+' ore':
        e.queue.length?' · '+type(e.queue[0]).name:''
      $('Selected').textContent=(e.side?'Ember':'Aurora')+' · '+d.name+' · '+e.hp+'/'+d.hp+' HP'+state
      if(manual()&&!e.side&&isBuilding(e)&&e.kind!=='hq') {
        $('Sell').hidden=false
        $('Sell').disabled=!!e.queue.length
        $('Sell').textContent=e.left?'Cancel · '+d.cost+' ore':'Sell · '+Math.floor(d.cost/2)+' ore'
      }
    }
  }
  function refresh() {
    dirty=true
    selection()
    sidebar.update(s,ui.build)
    $('Forecast').disabled=!!s.result
    $('Projection').hidden=true
    $('Clock').textContent=timer(limit-s.tick)
    $('State').textContent=s.result||((clock.paused?'Paused':'Live')+' · '+s.tick)
    $('Play').disabled=$('Step').disabled=$('Auto').disabled=!!s.result
    $('Home').disabled=$('Attack').disabled=$('Army').disabled=!manual()||!army(s,0).length
    $('End').hidden=!s.result
    if(s.result) {
      $('End').querySelector('strong').textContent=s.result
      $('End').querySelector('span').textContent=timer(s.tick)+' · '+s.teams[0].mined+' ore mined · '+s.teams[0].trained+' trained'
    }
  }
  function clear() {start=ui.build=ui.drag=null;ui.ids=[];dirty=true}
  function auto(on,policy) {
    s.ally=policy
    clear()
    s.auto=on
    $('Auto').textContent=on?'Take command':'Watch AI duel'
    icon($('Auto'),on?'flag':'play')
    play(on)
    say(on?'Aurora is running '+(policy??(s.enemy==='Industry'?'Rush':'Industry'))+'. Take command to pause and give orders.':
      'You have command. Give orders and press play to resume.')
    refresh()
  }
  function reset() {
    s=create($('Enemy').value)
    ui.hover=-1
    ui.positions.clear()
    alpha=0
    sidebar.open('build')
    auto(false)
    say('Destroy Ember’s red HQ. Choose Factory, then tap a green tile to start.')
  }
  function finish(error,message) {
    say(error||message,!!error)
    if(!error&&!s.tick&&clock.paused) play(true)
    refresh()
  }
  function choose(kind) {
    if(!manual()) return say(s.result?'Start a new match.':'Take command to give orders.',true)
    const stop=reason(s,0,kind)
    if(stop) {
      ui.build=null
      say(stop,true)
      refresh()
      return
    }
    const name=catalog[kind].name
    if(buildings[kind]) {
      ui.build=ui.build===kind?null:kind
      ui.ids=[]
      say(ui.build?'Tap a green tile to start building. Choose '+name+' again to cancel.':'Placement cancelled.')
      refresh()
    } else finish(buy(s,0,kind),name+' queued.')
  }
  function remove(id,index) {
    if(!manual()) return
    const error=cancel(s,0,id,index)
    say(error||'Ore recovered.',!!error)
    refresh()
  }
  function issue(i) {
    const target=at(s,i)
    finish(order(s,0,ui.ids,i),target?.side?'Attack order sent.':'Orders received.')
  }
  function select(ids) {
    ui.build=null
    ui.ids=ids
    say(ids.length?'Tap ground to move, an enemy to attack, or gold crystals to send harvesters.':'Select a unit or drag a box around a group.')
    refresh()
  }
  function tap(i,shift,hit) {
    if(i<0||s.result) return
    if(ui.build) {
      const kind=ui.build,error=buy(s,0,kind,i)
      if(!error) {ui.build=null;ui.ids=[at(s,i).id]}
      return finish(error,catalog[kind].name+' under construction.')
    }
    const e=hit||at(s,i)
    const group=selected().filter(u=>!u.side&&!isBuilding(u))
    if(manual()&&group.length&&(!e||e.side)) return issue(e?.at??i)
    if(!e) return select([])
    if(!e.side&&!isBuilding(e)&&manual()) {
      const ids=new Set(shift?group.map(u=>u.id):[])
      if(ids.has(e.id)) ids.delete(e.id)
      else ids.add(e.id)
      return select([...ids])
    }
    ui.ids=[e.id]
    say(e.side?'Inspecting Ember. Select a combat unit, then tap this target.':
      s.auto?'Take command to give orders.':type(e).info||'Headquarters trains harvesters and receives ore.')
    refresh()
  }
  for(const el of sidebar.tabs) el.onclick=()=>{
    if(ui.build) {ui.build=null;say('Placement cancelled.')}
    sidebar.open(el.dataset.bc)
    refresh()
  }
  $('Army').onclick=()=>select(army(s,0).map(u=>u.id))
  $('Home').onclick=()=>{$('Army').click();issue(cell(5,6))}
  $('Attack').onclick=()=>{$('Army').click();issue(homes[1])}
  $('Sell').onclick=()=>remove(ui.ids[0])
  $('Forecast').onclick=()=>{
    play(false)
    refresh()
    const plans=['Manual','Industry','Rush'].map(policy=>forecast(s,policy))
    const rows=$('ForecastRows')
    rows.replaceChildren()
    const line=(label,get)=>{
      const row=rows.insertRow(),head=document.createElement('th')
      head.scope='row'
      head.textContent=label
      row.append(head)
      for(const plan of plans) row.insertCell().textContent=get(plan)
    }
    line('Mined',p=>'+'+p.mined)
    line('Spent',p=>p.spent)
    line('Ore left',p=>p.ore)
    line('First ore @ tick',p=>p.first?p.first.cost+' @ '+p.first.tick:'—')
    line('Army',p=>p.army)
    line('Power',p=>p.load+' / '+p.power)
    line('Supply',p=>p.used+' / '+p.cap)
    line('HQ · us / foe',p=>p.home+' / '+p.enemy)
    line('Elapsed',p=>(p.tick-s.tick)/hz+' s')
    if(plans.some(p=>p.result)) line('Outcome',p=>p.result||'Live')
    $('ForecastNote').textContent='From tick '+s.tick+' · '+s.teams[0].ore+' ore · Manual keeps existing orders. Ember runs '+s.enemy+'.'
    $('Projection').hidden=false
  }
  for(const policy of ['Industry','Rush']) $(policy).onclick=()=>auto(true,policy)
  $('Auto').onclick=()=>auto(!s.auto)
  $('Enemy').onchange=$('Again').onclick=$('New').onclick=reset
  $('Play').onclick=()=>{play(clock.paused);refresh()}
  $('Step').onclick=()=>{play(false);step(s);alpha=0;refresh()}

  function coords(e) {
    const r=canvas.getBoundingClientRect()
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
  }
  function inside(e) {
    const [x,y,w,h]=ui.drag,p=ui.positions.get(e.id)
    return p&&p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h
  }
  function updatePointer(e) {
    const [x,y]=coords(e)
    ui.hover=pick(x,y)
    dirty=true
    if(!start||ui.build||!manual()) return
    const w=Math.abs(x-start.x),h=Math.abs(y-start.y)
    if(w+h>8) ui.drag=[Math.min(x,start.x),Math.min(y,start.y),w,h]
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button||s.result) return
    canvas.setPointerCapture(e.pointerId)
    const [x,y]=coords(e)
    start={x,y,id:e.pointerId}
    updatePointer(e)
  }
  canvas.onpointermove=e=>{if(e.isPrimary) updatePointer(e)}
  canvas.onpointerleave=()=>{ui.hover=-1;dirty=true}
  canvas.onpointerup=e=>{
    if(start?.id!==e.pointerId) return
    updatePointer(e)
    if(ui.drag) {
      select(friendly(s,0).filter(u=>!isBuilding(u)&&inside(u)).map(u=>u.id))
    } else {
      const [x,y]=coords(e)
      const hit=s.entities.find(u=>{
        const p=ui.positions.get(u.id)
        return p&&Math.abs(p[0]-x)<14&&Math.abs(p[1]-y)<14
      })
      tap(ui.hover,e.shiftKey,hit)
    }
    start=ui.drag=null
    dirty=true
  }
  canvas.onpointercancel=()=>{start=ui.drag=null;dirty=true}
  canvas.oncontextmenu=e=>{e.preventDefault();clear();select([])}
  function key(e) {
    if($('Help').open||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('select,input')) return
    if(e.code==='Space'&&e.target.matches('button')) return
    const action={KeyP:'Play',Space:'Play',Period:'Step',KeyA:'Army'}[e.code]
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code]
    if(action) {if(!e.repeat||e.code==='Period') $(action).click()}
    else if(e.code==='Escape') {clear();select([])}
    else if(dir) {
      const [x,y]=point(ui.hover<0?homes[0]:ui.hover)
      const i=pick(x+32*dir[0],y+32*dir[1])
      canvas.focus({preventScroll:true})
      if(i>=0) ui.hover=i
      dirty=true
    } else if(e.code==='Enter'&&e.target===canvas) tap(ui.hover,e.shiftKey)
    else return
    e.preventDefault()
  }
  function suspend() {
    if(!active) return
    start=ui.drag=null
    play(false)
    refresh()
  }
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) suspend()})
  document.getElementById('help').addEventListener('click',suspend)
  function advance(now) {
    if(!dirty&&clock.paused) return
    if(!clock.paused) {
      const result=clock.advance(Math.max(0,now-last)/1000,()=>step(s),Number($('Speed').value))
      last=now
      alpha=result.alpha
      if(s.result) play(false)
      if(result.steps) refresh()
    }
    stage.paint(s,ui,alpha,clock.paused)
    dirty=false
  }
  reset()
  return {advance,key,enter() {active=true;dirty=true;last=performance.now()},leave() {
    suspend()
    active=false
    $('Help').close()
  }}
}
