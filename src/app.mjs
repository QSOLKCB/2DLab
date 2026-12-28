import {inspect,record,resetTrace} from './relay-view.mjs'
import {FixedClock} from '../vendor/time.mjs'
import {labs,settingsFor,initialise,tick} from './labs.mjs'
import {skyline} from './skyline.mjs'
import {islands} from './islands.mjs'
import {target} from './board.mjs'
import {arena,orbit} from './arenas.mjs'
import {courier,fighter,ship} from './actors.mjs'
import {layer} from './pixels.mjs'
import {icon,stamp} from './icons.mjs'
import {tacticalCommand} from './tactical-command.mjs'
import {baseCommand} from './base-command.mjs'
import {fieldCommand} from './field-command.mjs'
import {turntable} from './turn-workshop.mjs'
import {patternWorkshop} from './pattern-workshop.mjs'
import {lightWorkshop} from './light-workshop.mjs'
import {actionEditor} from './action-editor.mjs'
import {graphicsWorkshop} from './graphics-workshop.mjs'
import {terrainWorkshop} from './terrain-workshop.mjs'
import {workshop} from './workshop.mjs'

const $=id=>document.getElementById(id)
const screen=$('screen'), stage=$('stage'), manual=$('manual')
const ctx=screen.getContext('2d',{alpha:false})
ctx.imageSmoothingEnabled=false
const draw={rts:islands,tactics:islands,brawler:arena,fighter:arena,shooter:orbit}
const clock=new FixedClock({step:1/60,maxFrame:.1,maxSteps:6})
let lab,s,opt,time,last,hover,drag,start,order,dirty,noticeTimer,wasPlaying
let studio,terrain,graphics,actions,lighting,patterns,turn,command,base,tactical,editing,customCourier
const held=new Map(), pending=new Map(), pressed=new Set()
const board=()=>lab.id==='rts'||lab.id==='tactics'

function message(text) {
  $('notice').textContent=text
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$('notice').textContent='',2700)
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))
labs.forEach((item,i)=>{
  const link=document.createElement('a')
  link.href='#'+item.id
  link.append(stamp(i),item.genre)
  $('labs').append(link)
})
function url() {
  const params=new URLSearchParams()
  const defaults=settingsFor(lab)
  for(const [k,v] of Object.entries(opt)) {
    if(v!==defaults[k]) params.set(k,Number(v))
  }
  return '#'+lab.id+(params.size?'?'+params:'')
}
function reflect() {
  if(location.protocol!=='file:') history.replaceState(null,'',url())
  dirty=true
}
function controls() {
  const root=$('controls')
  root.replaceChildren()
  for(const [key,title,min,max,,unit] of lab.settings) {
    const label=document.createElement('label')
    const input=document.createElement('input')
    input.id=key
    input.setAttribute('aria-label',title)
    label.append(title)
    if(typeof min==='boolean') {
      label.className='switch'
      input.type='checkbox'
      input.checked=opt[key]
      input.onchange=()=>{opt[key]=input.checked;reflect()}
    } else {
      label.className='slider'
      input.type='range'
      input.min=min
      input.max=max
      input.value=opt[key]
      const out=document.createElement('output')
      out.htmlFor=key
      label.append(out)
      const refresh=()=>{
        out.value=input.value+(unit==='%'?'':' ')+unit
        input.style.setProperty('--fill',(input.value-min)/(max-min)*100+'%')
        input.setAttribute('aria-valuetext',out.value)
      }
      refresh()
      input.oninput=()=>{opt[key]=Number(input.value);refresh();reflect()}
    }
    label.append(input)
    root.append(label)
  }
}
const workshops=[
  ['workLink','workshop','Sprite','pencil','workHelp',()=>studio??=workshop((paint,name)=>{
    customCourier=paint
    $('guestName').textContent='Workshop sprite · '+name
    location.hash='platformer'
  })],
  ['terrainLink','terrain','Terrain','layers','terrainHelp',()=>terrain??=terrainWorkshop()],
  ['graphicsLink','graphics','Graphics','anchor','graphicsHelp',()=>graphics??=graphicsWorkshop(
    ()=>({sprite:studio?.project,map:terrain?.project})
  )],
  ['actionLink','actions','Action','bounds','actionHelp',()=>actions??=actionEditor(),'Editor'],
  ['lightLink','lighting','Light','sun','lightHelp',()=>lighting??=lightWorkshop(()=>studio?.project),'& Colour Workshop'],
  ['patternLink','patterns','Pattern','barrage','patternHelp',()=>patterns??=patternWorkshop()],
  ['tacticalLink','tactical','Tactical','tactics','tcHelp',()=>tactical??=tacticalCommand(),'Command'],
  ['baseLink','base','Base','fort','bcHelp',()=>base??=baseCommand(),'Command'],
  ['commandLink','command','Field','flag','fcHelp',()=>command??=fieldCommand(),'Command'],
  ['turnLink','turntable','Turntable','cube','turnHelp',()=>turn??=turntable(),'']
]
let guide
function route() {
  $('relay').close()
  const page=location.hash.slice(1).split('?')[0]
  const selected=workshops.find(([,id])=>id===page)
  editing?.leave()
  $('games').hidden=!!selected
  for(const [id,hash,title,glyph,,,type='Workshop'] of workshops) {
    const open=page===hash, link=$(id)
    $(hash).hidden=!open
    link.href=open?(lab?url():'#platformer'):'#'+hash
    link.textContent=open?'Back to labs':title
    if(!open&&type) {
      const suffix=document.createElement('span')
      suffix.textContent=type
      link.append(suffix)
    }
    link.setAttribute('aria-label',open?'Back to labs':(title+' '+type).trim())
    icon(link,open?'back':glyph)
  }
  if(selected) {
    pause(true)
    const [,,title,,help,create,type='Workshop']=selected
    guide=$(help)
    editing=create()
    document.title=(title+' '+type).trim()+' · 2D Lab'
    editing.enter()
  } else {
    editing=null
    load()
  }
  window.scrollTo(0,0)
}
$('restoreActor').onclick=()=>{
  customCourier=undefined
  $('guest').hidden=true
  render()
}
function load() {
  const [id,query]=location.hash.slice(1).split('?')
  lab=labs.find(item=>item.id===id)??labs[0]
  $('inspectJump').hidden=lab.id!=='platformer'
  $('guest').hidden=lab.id!=='platformer'||!customCourier
  const index=labs.indexOf(lab)
  opt=settingsFor(lab,new URLSearchParams(query))
  Array.from($('labs').children).forEach((a,i)=>{
    if(i===index) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  document.title=lab.title+' · 2D Lab'
  document.querySelector('h1').textContent=lab.title
  screen.classList.toggle('board',board())
  screen.setAttribute('aria-label',lab.title+' • '+lab.genre+' game')
  $('number').textContent='LAB 0'+(index+1)
  $('manualTitle').textContent=lab.genre+' · '+lab.title
  $('goal').textContent=$('lesson').textContent=lab.goal
  $('note').textContent=$('tip').textContent=lab.note
  $('bindings').replaceChildren()
  for(const [keys,action] of lab.keys) {
    const group=document.createElement('span')
    for(const k of keys.split(' ')) {
      const cap=document.createElement('kbd')
      cap.textContent=k
      group.append(cap)
    }
    group.append(action)
    $('bindings').append(group)
  }
  $('stats').replaceChildren()
  for(const [name] of lab.stats(initialise(lab))) {
    const pair=document.createElement('div')
    const term=document.createElement('dt')
    term.textContent=name
    pair.append(term,document.createElement('dd'))
    $('stats').append(pair)
  }
  controls()
  touchKeys()
  $('rate').value='1'
  restart()
}
function clear() {
  held.clear()
  pressed.clear()
  pending.clear()
  start=drag=order=null
  hover=-1
  dirty=true
  for(const el of $('touch').children) el.classList.remove('down')
}
function pause(value) {
  clear()
  clock.setPaused(value)
  last=performance.now()
  icon($('pause'),value?'play':'pause')
  $('pause').setAttribute('aria-label',value?'Resume':'Pause')
}
function restart() {
  resetTrace()
  s=initialise(lab)
  time=0
  clock.reset()
  pause(false)
  $('banner').hidden=true
  $('pause').disabled=$('step').disabled=false
  render()
}
function press(source,code) {
  held.set(source,code)
  pending.set(source,code)
}
function update() {
  time++
  for(const code of pending.values()) pressed.add(code)
  const active=new Set([...held.values(),...pressed])
  const axis=(pos,neg,keys=active)=>Number(keys.has(pos))-Number(keys.has(neg))
  const input={dx:axis('right','left'),dy:axis('down','up'),a:pressed.has('a'),b:pressed.has('b'),
    guard:active.has('guard'),fire:active.has('a'),order}
  if(board()) {
    input.cx=axis('right','left',pressed)
    input.cy=axis('down','up',pressed)
    if(input.cx || input.cy) hover=-1
  }
  if(lab.id==='platformer' && (s.started||Object.values(input).some(Boolean))) record(s,input,opt,time)
  tick(lab,s,opt,input)
  pressed.clear()
  pending.clear()
  order=null
  if(s.event) sound(s.event)
  if(s.result) {
    pause(true)
    $('banner').hidden=false
    $('banner').firstElementChild.textContent=s.result
    $('pause').disabled=$('step').disabled=true
  }
  dirty=true
}
function render() {
  if(lab.id==='platformer') skyline(ctx,s,opt,time,customCourier?.courier)
  else draw[lab.id](ctx,s,opt,time,hover,drag)
  $('clock').textContent=(clock.paused?'Paused · ':'')+'Frame '+String(time).padStart(4,'0')
  $('warning').textContent=s.tick<s.until?s.warning:''
  lab.stats(s).forEach(([,v],i)=>{
    const el=$('stats').children[i].lastElementChild
    if(el.textContent!==String(v)) el.textContent=v
  })
  dirty=false
}
function cycle(now) {
  if(editing) editing.advance(now)
  else {
    clock.advance(Math.max(0,now-last)/1000,update,Number($('rate').value))
    if(dirty) render()
  }
  last=now
  requestAnimationFrame(cycle)
}
$('inspectJump').onclick=()=>{pause(true);inspect(opt,customCourier)}
$('pause').onclick=()=>pause(!clock.paused)
$('step').onclick=()=>{
  if(!clock.paused) pause(true)
  update()
  render()
}
$('retry').onclick=$('restart').onclick=restart
$('defaults').onclick=()=>{opt=settingsFor(lab);controls();reflect()}
$('help').onclick=()=>{
  if(editing) return guide.showModal()
  wasPlaying=!clock.paused
  pause(true)
  manual.showModal()
}
manual.onclose=()=>{if(!editing && wasPlaying && !s.result) pause(false)}
$('full').onclick=async()=>{
  if(document.fullscreenElement) return document.exitFullscreen()
  if(!stage.classList.contains('expanded') && stage.requestFullscreen) {
    try {await stage.requestFullscreen();return} catch {}
  }
  stage.classList.toggle('expanded')
}
$('share').onclick=async()=>{
  const base=location.protocol==='file:'?'https://qsolkcb.github.io/2DLab/':location.href
  const link=new URL(url(),base).href
  try {
    await navigator.clipboard.writeText(link)
    message(customCourier && lab.id==='platformer'?'Settings copied · sprite stays local':'Settings link copied')
  } catch {prompt('Copy settings link',link)}
}
function download(canvas,filename) {
  const a=document.createElement('a')
  a.download=filename+'.png'
  a.href=canvas.toDataURL()
  a.click()
}
$('png').onclick=()=>download(screen,'2DLab-'+lab.id+'-'+time)
$('atlas').onclick=()=>{
  const atlas=layer(256,320,g=>{
    for(let j=0;j<4;j++) {
      const x=j*64+32
      courier(g,x,45,j*5,1,true,false)
      for(let i=0;i<2;i++) {
        const move=j?{start:4,frame:[0,1,4,11][j],reach:34}:null
        fighter(g,{x:x-9,y:118+i*64,dir:1,move,hp:1},j*8,i)
      }
      ship(g,x,224,j,false,true)
      ship(g,x,288,j,true,true)
    }
  })
  download(atlas,'2DLab-sprites')
}

// A short, gesture-enabled oscillator envelope per event. No music or external audio.
let audio
$('sound').onclick=async()=>{
  try {
    audio??=new AudioContext()
    if(audio.state==='suspended' || $('sound').getAttribute('aria-pressed')==='false') {
      await audio.resume()
      sound('gem')
    } else await audio.suspend()
    const on=audio.state==='running'
    icon($('sound'),on?'sound':'mute')
    $('sound').setAttribute('aria-pressed',String(on))
  } catch {message('Audio unavailable')}
}
function sound(event) {
  if(audio?.state!=='running') return
  const [from,to]={jump:[260,550],gem:[760,1300],fall:[220,60],shot:[420,90],hit:[146,35],guard:[90,230]}[event]
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
  osc.type=event==='hit'?'sawtooth':'triangle'
  osc.frequency.setValueAtTime(from,now)
  osc.frequency.exponentialRampToValueAtTime(to,now+.11)
  gain.gain.setValueAtTime(.065,now)
  gain.gain.exponentialRampToValueAtTime(.0001,now+.14)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(now+.15)
}

function touchKeys() {
  const keys=board()?{}:{left:'←',right:'→'}
  if(board()) {
    if(lab.id==='rts') keys.b='Select all'
  } else {
    if(['brawler','shooter'].includes(lab.id)) Object.assign(keys,{up:'↑',down:'↓'})
    if(lab.id==='platformer') keys.a='Jump'
    else if(lab.id==='shooter') Object.assign(keys,{a:'Fire',guard:'Focus'})
    else Object.assign(keys,{a:'Strike',b:'Heavy',guard:'Guard'})
  }
  $('touch').replaceChildren()
  for(const [code,name] of Object.entries(keys)) {
    const el=document.createElement('button')
    el.textContent=name
    el.onpointerdown=e=>{
      el.setPointerCapture(e.pointerId)
      press(e.pointerId,code)
      el.classList.add('down')
    }
    el.onpointerup=e=>{
      if(pending.delete(e.pointerId)) pressed.add(code)
    }
    el.onpointercancel=e=>{
      held.delete(e.pointerId)
      pending.delete(e.pointerId)
      el.classList.remove('down')
    }
    el.onlostpointercapture=e=>{held.delete(e.pointerId);el.classList.remove('down')}
    el.onclick=e=>{if(e.detail===0) pressed.add(code)}
    $('touch').append(el)
  }
}
const bindings={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',
  ArrowUp:'up',KeyS:'down',ArrowDown:'down',Space:'a',KeyJ:'a',KeyK:'b',ShiftLeft:'guard',ShiftRight:'guard'}
// Pointer clicks should leave Space available for jumping. Keyboard
// navigation retains normal button activation.
document.addEventListener('mousedown',e=>{
  if(!editing && !manual.open && e.target.closest('button')) {
    e.preventDefault()
    if(document.activeElement.matches('input,select,button')) document.activeElement.blur()
  }
})
window.addEventListener('keydown',e=>{
  if($('relay').open) return
  if(editing) return editing.key(e)
  if(e.code==='Escape' && stage.classList.contains('expanded')) {stage.classList.remove('expanded');return}
  if(manual.open || e.metaKey || e.ctrlKey || e.altKey) return
  if(e.target.matches('input,select') && ['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) return
  if(e.code==='Space' && e.target.matches('button,summary')) return
  const btn={KeyP:'pause',Period:'step',KeyF:'full',KeyR:'restart',Escape:'pause'}[e.code]
  if(btn) {
    e.preventDefault()
    if(!e.repeat || e.code==='Period') $(btn).click()
    return
  }
  const code=lab.id==='rts' && e.code==='KeyQ'?'b':bindings[e.code]
  if(!code) return
  e.preventDefault()
  if(!e.repeat) press(e.code,code)
})
window.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('blur',()=>{
  if(editing) return
  if(s.started && !s.result) pause(true)
  else clear()
})
document.addEventListener('visibilitychange',()=>{
  if(!editing && document.hidden && !s.result) pause(true)
})
function point(e) {
  const r=screen.getBoundingClientRect()
  return [(e.clientX-r.left)*480/r.width,(e.clientY-r.top)*270/r.height]
}
function rectangle([x,y],[a,b]) {
  return [Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)]
}
screen.onpointerdown=e=>{
  screen.focus({preventScroll:true})
  if(!board() || start || (e.button!==0 && e.button!==2)) return
  screen.setPointerCapture(e.pointerId)
  start={id:e.pointerId,point:point(e)}
}
screen.onpointermove=e=>{
  if(!board()) return
  const p=point(e)
  hover=target(s,p)
  if(start?.id===e.pointerId) drag=rectangle(start.point,p)
  dirty=true
}
screen.onpointerleave=()=>{hover=-1;dirty=true}
screen.onpointerup=e=>{
  if(start?.id!==e.pointerId) return
  const p=point(e)
  const [l,t,r,b]=rectangle(start.point,p)
  order=s.rts && Math.max(r-l,b-t)>5 ? {box:[l,t,r,b]}:{tile:target(s,p),force:e.button===2}
  start=drag=null
}
screen.onlostpointercapture=e=>{if(start?.id===e.pointerId) start=drag=null}
screen.oncontextmenu=e=>{if(board()) e.preventDefault()}
window.addEventListener('hashchange',route)
route()
requestAnimationFrame(cycle)
