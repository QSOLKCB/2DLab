import {plan} from '../sdk/v1/ai.mjs'
import {FixedClock} from '../sdk/v1/index.mjs'
import {icon} from './icons.mjs'
import {create,copy,act,arenas,teams,rounds,goal,spec,at,canFire,paths,sight,watchers,living,
  reactions,col,row,cell,onZone,zone} from './tactical.mjs'
import {decide,recommendations} from './tactical-ai.mjs'
import {pick,point,offset} from './tactical-art.mjs'
import {stage} from './tactical-stage.mjs'

const $=name=>document.getElementById('tc'+name)
const coord=i=>String.fromCharCode(64+col(i))+row(i)
const duration={move:7,fire:30,watch:18,score:21,turn:18}
function message(s,e) {
  const unit=s.units[e.id]
  switch(e.kind) {
    case 'fire': return (e.reaction?'Watch · ':'')+spec(unit).name+' → '+spec(s.units[e.target]).name+
      ' −'+e.damage+(e.kill?' · KO':e.cover>=0?' · cover':'')
    case 'watch': return spec(unit).name+' set overwatch'
    case 'move': return spec(unit).name+' moved to '+coord(e.to)
    case 'score': return e.winner===null?'Uplink tied · No point':teams[e.winner]+' scored +1'
    case 'turn': return teams[e.side]+' turn · Round '+s.round
  }
}

function inspect(s,ui,to) {
  const u=s.units[ui.id],target=at(s,to)
  if(to<0||to===u.at) return null
  const info={to,title:coord(to),hint:''}
  const tile=arenas[s.board].tiles[to]
  if(tile==='H'||tile==='*') {
    info.title+=tile==='H'?' · High stack':' · Low cover'
    info.hint=tile==='H'?'Blocks movement and line of sight.':'Absorbs 2 damage for an adjacent target on the far side.'
    return info
  }
  if(target?.side===0) {
    info.title+=' · '+spec(target).name
    info.hint=target.hp+' HP · '+target.ap+' AP · Tap to select.'
    return info
  }
  if(target||ui.sight) info.hit=sight(s.board,u,to)
  if(target) {
    const hit=info.hit
    info.title+=' · '+spec(target).name+' · '+target.hp+' HP'+(target.watch?' · Watching':'')
    if(hit.block>=0) info.error='Blocked by stack '+coord(hit.block)+'.'
    else if(!hit.inRange) info.error='Out of range. Advance for a clear shot.'
    else if(!canFire(u)) info.error=u.ap?'Already fired this turn.':'No action points left.'
    else {
      info.action={kind:'fire',id:u.id,to}
      info.hint=(hit.cover>=0?'Cover −2':'Clear shot')+' · '+hit.damage+' damage · '+
        (target.hp<=hit.damage?'Knockout':target.hp-hit.damage+' HP left')
    }
  } else {
    const route=ui.paths.get(to)
    if(ui.sight) info.hint=info.hit.block>=0?'Blocked at '+coord(info.hit.block)+'. ':
      !info.hit.inRange?'Outside firing range. ':info.hit.cover>=0?'In cover. ':'Clear sight. '
    if(!route) info.error=info.hint+(u.ap?'Beyond one move.':'No action points left.')
    else {
      const shots=reactions(s.board,watchers(s,0),route,u.hp)
      const damage=shots.reduce((n,e)=>n+e.hit.damage,0)
      info.action={kind:'move',id:u.id,to}
      info.route=route
      info.shots=shots
      info.title+=' · '+route.length+(route.length===1?' step':' steps')+(zone.includes(to)?' · Uplink':'')
      if(damage) info.hint+='Overwatch −'+damage+' HP'+(damage>=u.hp?' · Lethal at '+coord(shots.at(-1).to):'')
      else {
        const threats=living(s,1).map(e=>sight(s.board,e,to)).filter(h=>h.damage)
        const protectedFrom=threats.filter(h=>h.cover>=0).length
        info.hint+=threats.length?'In enemy range · Cover vs '+protectedFrom+' of '+threats.length:
          'No enemy can fire here from its current position.'
      }
    }
  }
  return info
}

export function tacticalCommand() {
  const canvas=$('Map'),art=stage(canvas)
  const clock=new FixedClock({step:1/60,maxSteps:15})
  const ui={id:0,paths:new Map(),sight:false,preview:null}
  const queue=[],undo=[],cards=[]
  let s,log,frame,pin=-1,hover=-1,active=false,last=0,painted=0
  const available=()=>!frame&&!s.result&&!s.side
  const current=()=>frame?.pose||s
  for(let id=0;id<3;id++) {
    const btn=document.createElement('button')
    btn.innerHTML='<canvas width="36" height="36" aria-hidden="true"></canvas><span><b></b><small></small></span><em></em>'
    btn.onclick=()=>select(id)
    cards.push(btn)
    $('Squad').append(btn)
  }
  function select(id) {
    if(!available()||!s.units[id].hp) return
    ui.id=id
    pin=hover=-1
    refresh()
  }
  function next() {
    for(let j=1;j<=3;j++) {
      const id=(ui.id+j)%3
      if(s.units[id].hp&&s.units[id].ap) return select(id)
    }
    if(available()) refresh()
  }
  function describe() {
    const pose=current(),u=pose.units[ui.id]
    const p=ui.preview=available()?inspect(s,ui,pin>=0?pin:hover):null
    $('Plan').textContent=frame?message(pose,frame):s.result||p?.title||
      (s.units.slice(0,3).some(e=>e.ap)?'Plan an order':'Squad orders complete')
    $('Hint').textContent=frame?'Resolving orders…':s.result?'Start a new match to play again.':
      p?.error||p?.hint||(u.ap?'Tap a tile or enemy to preview. Tap again to confirm.':
        'Choose another unit or end the turn.')
    $('Hint').classList.toggle('danger',!!(p?.error||p?.shots?.length))
    const fire=p?.action?.kind==='fire'
    const label=fire?'Fire · 1 AP':'Move · 1 AP'
    if($('Run').textContent!==label) {
      $('Run').textContent=label
      icon($('Run'),fire?'pivot':'path')
    }
    $('Run').disabled=pin<0||!p?.action
    $('Watch').disabled=!available()||!canFire(u)
    painted=0
  }
  function forecast(list) {
    const report=plan(s,$('Enemy').value)
    const describeOrder=({kind,id,to})=>kind==='end'?'End turn':spec(s.units[id]).name+
      ' '+kind+(to===undefined?'':' '+coord(to))
    if(!report) {
      $('Guide').textContent='No positive opening. Consider ending the turn.'
      $('Reasons').textContent=''
      return
    }
    $('Guide').textContent=report.trace.map(f=>f.test+'? '+(f.pass?'Yes':'No')).join(' · ')+
      ' → '+report.intent+' · '+report.lines.length+' lines scored'
    const explain=line=>'After ending turn · '+(line.reply?$('Enemy').value+' reply: '+describeOrder(line.reply):'No reply')+
      (line.result?' · '+line.result:'')+' · Score '+line.score+' (higher is better)'
    $('Reasons').textContent=explain(report.lines[0])+' · Select a line to preview its first order.'
    for(const [rank,line] of report.lines.slice(0,3).entries()) {
      const button=document.createElement('button')
      button.textContent=line.orders.map(describeOrder).join(' → ')+' · '+line.score
      button.setAttribute('aria-pressed','false')
      button.onclick=()=>{
        if(!available()) return
        const first=line.orders[0]
        ui.id=first.id
        pin=first.to??-1
        hover=-1
        refresh()
        list.children[rank].setAttribute('aria-pressed','true')
        list.children[rank].focus({preventScroll:true})
        $('Reasons').textContent=explain(line)+' · Confirm only the first order in Squad orders.'
      }
      list.append(button)
    }
  }
  function advice() {
    const policy=$('Advisor').value
    $('Suggestions').hidden=!policy||!available()
    if($('Suggestions').hidden) return
    const list=$('Choices')
    list.replaceChildren()
    if(policy==='plan') return forecast(list)
    $('Guide').textContent='Preview a ranked action, then confirm in Squad orders.'
    const ranked=recommendations(s,policy)
    $('Reasons').textContent=ranked.length?ranked.length+' positive scores · Higher is preferred.':'No positive score. Consider ending the turn.'
    for(const [rank,{action,score,factors:f}] of ranked.slice(0,3).entries()) {
      const {id,kind,to}=action
      const btn=document.createElement('button')
      const label=kind==='watch'?'Watch':(kind==='move'?'Move ':'Fire ')+coord(to)
      btn.textContent=spec(s.units[id]).name+' · '+label+' · '+score.toFixed(2)
      btn.setAttribute('aria-pressed','false')
      btn.onclick=()=>{
        if(!available()) return
        ui.id=id
        pin=to??-1
        hover=-1
        refresh()
        const current=list.children[rank]
        if(current) {
          current.setAttribute('aria-pressed','true')
          current.focus({preventScroll:true})
        }
        $('Reasons').textContent=kind==='move'?
          'Position '+f.gainFromPosition.toFixed(2)+' · Shot bonus +'+f.bonus+' · Overwatch −'+f.penalty+' ('+f.risk+' HP) · Travel −'+(f.steps*.2).toFixed(1):
          kind==='fire'?f.damage+' damage · '+f.hp+' target HP'+(f.damage>=f.hp?' · Knockout':'')+(f.control?' · On uplink':''):
          f.guard?'Last AP near the uplink. Reserve a shot.':'Reserve a reaction shot with all remaining AP.'
      }
      list.append(btn)
    }
  }
  $('Advisor').onchange=advice
  function refresh() {
    const pose=current(),u=pose.units[ui.id],d=spec(u)
    ui.paths=available()?paths(s,u):new Map()
    $('Round').textContent='Round '+pose.round+' / '+rounds
    $('Turn').textContent=pose.result||(!pose.side?'Your turn':'Enemy turn')
    $('Turn').classList.toggle('enemy',!!pose.side)
    for(const [side,key] of ['Blue','Red'].entries()) {
      $(key).textContent=pose.score[side]+' / '+goal
    }
    $('Control').textContent=onZone(pose,0)+' vs '+onZone(pose,1)
    for(const [i,b] of cards.entries()) {
      const v=pose.units[i]
      b.setAttribute('aria-pressed',i===ui.id)
      b.disabled=!available()||!v.hp
      b.querySelector('small').textContent=v.hp?v.hp+' / '+spec(v).hp+' HP':'Destroyed'
      b.querySelector('em').textContent=!v.hp?'—':v.watch?'Watch':v.ap+' AP'
    }
    $('Stats').textContent='Move '+d.move+'  ·  Range '+d.range+'  ·  Damage '+d.damage
    $('Legend').textContent=ui.sight?'In sight':'Reachable'
    $('Sight').setAttribute('aria-pressed',ui.sight)
    $('Move').setAttribute('aria-pressed',!ui.sight)
    for(const key of ['Sight','Move','Next','End']) $(key).disabled=!available()
    $('Undo').disabled=!available()||!undo.length
    $('End').hidden=!!frame
    $('Skip').hidden=!frame
    $('Finish').hidden=!!frame||!s.result
    if(s.result&&!frame) {
      $('Finish').querySelector('strong').textContent=s.result
      $('Finish').querySelector('span').textContent='Round '+s.round+' · Uplink '+s.score.join(' — ')
    }
    $('Feed').replaceChildren()
    for(const item of log) {
      const line=document.createElement('div')
      line.textContent=item.text
      line.classList.toggle('enemy',item.side===1)
      $('Feed').append(line)
    }
    describe()
    advice()
  }
  function reset() {
    s=create(Number($('Board').value))
    undo.length=queue.length=0
    frame=null
    log=[{side:0,text:'Aurora turn · Round 1'}]
    ui.id=0
    ui.sight=false
    pin=hover=-1
    for(const [i,btn] of cards.entries()) {
      const el=btn.firstElementChild
      el.getContext('2d').clearRect(0,0,el.width,el.height)
      art.portrait(el,s.units[i])
      btn.querySelector('b').textContent=spec(s.units[i]).name
    }
    refresh()
  }

  // Commit each command once. Playback consumes the intermediate poses.
  // Skipping drains the same queue and takes the same AI decisions.
  function record(action) {
    const error=act(s,action,e=>queue.push({...e,pose:copy(s),age:0,progress:0}))
    if(error) throw Error(error)
  }
  function advanceOrder(skip=false) {
    do {
      if(!queue.length&&!s.result&&s.side) record(decide(s,$('Enemy').value))
      frame=queue.shift()
      if(!frame) break
      const {pose,id,kind}=frame
      const previous=log[0]
      if(kind==='move'&&previous?.moving===id) log.shift()
      log.unshift({side:pose.units[id]?.side??frame.winner??pose.side,text:message(pose,frame),
        moving:kind==='move'?id:null})
      log.length=Math.min(4,log.length)
    } while(skip)
    if(available()&&!s.units[ui.id].ap) next()
    else refresh()
  }
  function issue(action) {
    if(!available()||!action) return
    if(action.kind==='end') undo.length=0
    else undo.push({s:copy(s),log:log.slice(),id:ui.id})
    pin=hover=-1
    record(action)
    clock.reset()
    last=performance.now()
    advanceOrder()
  }
  function tap(i) {
    if(!available()) return
    const target=at(s,i)
    if(target?.side===0) return select(target.id)
    if(pin>=0&&pin===i&&ui.preview?.action) return issue(ui.preview.action)
    pin=pin===i?-1:i
    hover=i
    refresh()
  }
  function cursor(e) {
    const r=canvas.getBoundingClientRect()
    const x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height
    const u=s.units.find(v=>{
      const [a,b]=point(s.board,v.at)
      return v.hp&&Math.abs(x-a)<12&&Math.abs(y-offset-b+4)<8
    })
    return u?.at??pick(s.board,x,y)
  }
  canvas.onclick=e=>tap(cursor(e))
  canvas.onpointermove=e=>{
    if(!available()||pin>=0||e.pointerType==='touch') return
    const i=cursor(e)
    if(i!==hover) {hover=i;describe()}
  }
  canvas.onpointerleave=()=>{if(pin<0&&available()){hover=-1;describe()}}
  canvas.oncontextmenu=e=>{e.preventDefault();pin=hover=-1;refresh()}
  $('Next').onclick=next
  $('Run').onclick=()=>issue(ui.preview?.action)
  $('Watch').onclick=()=>issue({kind:'watch',id:ui.id})
  $('End').onclick=()=>issue({kind:'end'})
  $('Skip').onclick=()=>{if(frame) advanceOrder(true)}
  $('Move').onclick=$('Sight').onclick=e=>{
    ui.sight=e.currentTarget===$('Sight')
    refresh()
  }
  $('Undo').onclick=()=>{
    const prev=undo.pop()
    s=prev.s
    log=prev.log
    select(prev.id)
  }
  $('New').onclick=$('Again').onclick=$('Board').onchange=$('Enemy').onchange=reset
  function key(e) {
    if($('Help').open||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select')||!available()) return
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code]
    const cmd={KeyN:'Next',KeyV:ui.sight?'Move':'Sight',KeyO:'Watch',KeyE:'End',KeyU:'Undo'}[e.code]
    if(e.repeat&&!dir) return
    if(cmd) $(cmd).click()
    else if(/^Digit[123]$/.test(e.code)) select(Number(e.code.at(-1))-1)
    else if(e.code==='Escape') {pin=hover=-1;refresh()}
    else if(dir) {
      canvas.focus({preventScroll:true})
      const i=pin>=0?pin:hover>=0?hover:s.units[ui.id].at
      const x=col(i)+dir[0],y=row(i)+dir[1]
      if(x>=1&&x<=11&&y>=1&&y<=11) {pin=-1;hover=cell(x,y);refresh()}
    } else if(e.code==='Enter'&&e.target===canvas) tap(pin>=0?pin:hover)
    else return
    e.preventDefault()
  }
  function advance(now) {
    const delta=Math.max(0,now-last)/1000
    last=now
    if(!active||document.hidden||$('Help').open) return
    if(frame) clock.advance(delta,()=>{
      if(!frame) return
      frame.progress=++frame.age/duration[frame.kind]
      if(frame.progress>=1) advanceOrder()
    })
    if(!frame&&painted&&now-painted<40) return
    art.paint(current(),ui,now/1000,frame)
    painted=now
  }
  reset()
  return {key,advance,enter() {active=true;last=performance.now();painted=0},leave() {
    active=false
    $('Help').close()
  }}
}
