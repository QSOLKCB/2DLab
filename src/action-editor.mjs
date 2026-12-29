import {contactView} from './contact-view.mjs'
import {FixedClock} from '../vendor/time.mjs'
import {icon} from './icons.mjs'
import {
  history,keys,limit,starter,clamp,copy,firstActive,lastActive,phase,resize,
  conditions,fighters,boxes,overlap,replay,firstDifference,putInput,removeMove
} from './actions.mjs'
import {actionStage,camera,width,height,dragBox,handle} from './action-stage.mjs'

const $=id=>document.getElementById(id)
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
const pad=n=>String(n).padStart(2,'0')
const hits=n=>n+(n===1?' hit':' hits')
const fill=el=>el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min||1)+'%')
const fields=['boxX','boxY','boxW','boxH']
function button(text,fn) {
  const b=document.createElement('button')
  b.textContent=text
  b.onclick=fn
  return b
}
const status=text=>{$('actionStatus').textContent=text}
function warning(text) {
  status(text)
  $('notice').textContent=text
  setTimeout(()=>{if($('notice').textContent===text) $('notice').textContent=''},3800)
}

export function actionEditor() {
  const doc=history(),canvas=$('ring'),draw=actionStage(canvas)
  const clock=new FixedClock({step:1/60,maxFrame:.1,maxSteps:6})
  let active=false,testing=false,mirror=false,guides=true,zone='hit',config='zones'
  let id=0,frame=5,tick=1,run,baseline,difference=0,drag,last=0
  const project=()=>doc.project
  const move=()=>project().moves[id]
  const title=i=>keys[i]+' · '+project().moves[i].name
  const boxOf=p=>zone==='body'?p.body:p.moves[id].frames[frame-1][zone]
  const setBox=(p,rect)=>{
    if(zone==='body') p.body=rect
    else p.moves[id].frames[frame-1][zone]=rect
  }
  const end=()=>testing?limit:move().frames.length
  const position=()=>testing?tick:frame

  function pause(on=true) {
    clock.setPaused(on)
    last=performance.now()
    icon($('actionPlay'),on?'play':'pause')
    $('actionPlay').setAttribute('aria-label',on?'Play':'Pause')
  }
  let inspect
  $('inspectContacts').onclick=()=>{
    cancelDrag()
    pause()
    inspect??=contactView()
    inspect({p:project(),id,frame,tick,testing,mirror,baseline})
  }
  function preview(p) {
    const pair=fighters(p)
    Object.assign(pair[0],{id,frame})
    return {tick:frame,pair,held:-1,events:[]}
  }
  function render(p=project()) {
    const state=testing?run[tick-1]:preview(p)
    draw(p,state,{mirror,guides,selection:testing?null:zone})
    const time=$('actionTime')
    time.max=end()
    time.value=position()
    fill(time)
    $('actionFrame').textContent=pad(position())+' / '+end()
    const [a,b]=state.pair
    if(testing) {
      const result=state.events.map(e=>'P'+(e.side+1)+' '+e.type).join(' · ')
      $('attackReadout').textContent='Tick '+pad(tick)
      $('contactReadout').textContent=result||(state.held>=0?'Throw lock':a.combo>1?a.combo+' hit combo':'Replay')
      for(const [i,fighter] of state.pair.entries()) {
        const m=p.moves[fighter.id]
        const caption=state.held>=0&&state.held!==i?'Captured':m?m.name+' · F'+pad(fighter.frame):
          fighter.stun?'Stun '+fighter.stun: fighter.guard?'Guard':'Ready'
        $('actorState'+i).textContent=caption
        $('actorScore'+i).textContent=hits(fighter.hits)+' · '+fighter.damage+' damage'
      }
      for(const b of $('combatLog').children) pressed(b,Number(b.dataset.tick)===tick)
      for(const b of $('inputList').children) pressed(b,Number(b.dataset.tick)===tick)
      $('eraseTick').disabled=!p.inputs.some(e=>e.tick===tick&&e.side===Number($('inputSide').value))
    } else {
      const m=p.moves[id],f=m.frames[frame-1]
      const attack=boxes(p,a).hit
      const hit=attack&&overlap(attack,boxes(p,b).hurt)
      $('attackReadout').textContent='F'+pad(frame)+' · '+phase(m,frame)
      $('contactReadout').textContent=!attack?'Inactive':!hit?'Out of range':m.kind==='throw'?'Grab in range':b.guard?'Blocked':'In range'
      $('frameLive').checked=f.live
      fields.forEach((key,i)=>{$(key).value=boxOf(p)[i]})
      Array.from($('frameStrip').children).forEach((b,i)=>pressed(b,i+1===frame))
    }
  }
  function jump(n) {
    cancelDrag()
    pause()
    if(testing) tick=clamp(n,1,end())
    else frame=clamp(n,1,end())
    render()
  }
  function advance(now) {
    if(clock.paused) return
    const {steps}=clock.advance(Math.max(0,now-last)/1000,()=>{
      if(testing) {
        tick=Math.min(limit,tick+1)
        if(tick===limit) pause()
      } else frame=frame%end()+1
    },Number($('actionRate').value))
    last=now
    if(steps) render()
  }
  $('actionPlay').onclick=()=>{
    cancelDrag()
    if(clock.paused&&testing&&tick===limit) jump(1)
    pause(!clock.paused)
  }
  $('actionHome').onclick=()=>jump(1)
  $('actionPrev').onclick=()=>jump(position()-1)
  $('actionNext').onclick=()=>jump(position()+1)
  $('actionTime').oninput=e=>jump(e.target.valueAsNumber)
  $('actions').addEventListener('focusin',e=>{
    if(e.target.matches('.move-config input,.move-config select,#frameLive')) pause()
  })
  $('actionMirror').onclick=()=>{
    cancelDrag()
    mirror=!mirror
    pressed($('actionMirror'),mirror)
    render()
  }
  $('actionBoxes').onclick=()=>{
    cancelDrag()
    guides=!guides
    pressed($('actionBoxes'),guides)
    render()
  }

  function mode(on,n=tick) {
    cancelDrag()
    pause()
    testing=on
    if(!on) for(const b of $('combatLog').children) pressed(b,false)
    tick=n
    pressed($('poseMode'),!on)
    pressed($('testMode'),on)
    $('poseTimeline').hidden=on
    $('testPad').hidden=!on
    $('testInfo').hidden=!on
    $('ring').classList.toggle('testing',on)
    for(const b of document.querySelectorAll('[data-config]')) {
      $(b.dataset.config).hidden=on||b.dataset.config!==config
      pressed(b,!on&&b.dataset.config===config)
    }
    render()
  }
  $('poseMode').onclick=()=>mode(false)
  $('testMode').onclick=()=>mode(true)
  for(const b of document.querySelectorAll('[data-config]')) {
    b.onclick=()=>{config=b.dataset.config;mode(false)}
  }

  function choose(name) {
    zone=name
    for(const b of document.querySelectorAll('[data-zone]')) pressed(b,b.dataset.zone===zone)
    $('copyLive').disabled=$('copyAll').disabled=zone==='body'
    $('boxHelp').textContent=zone==='body'?'Shared idle hurtbox. Drag the purple box on P2 to change the target.':
      'Drag inside to move, pull a corner to resize or draw on empty space. Edits affect this frame.'
  }
  for(const b of document.querySelectorAll('[data-zone]')) b.onclick=()=>{
    cancelDrag()
    pause()
    if(!guides) $('actionBoxes').click()
    choose(b.dataset.zone)
    render()
  }

  function configure() {
    const m=move()
    const list=$('movePick')
    list.replaceChildren(...project().moves.map((_,i)=>new Option(title(i),i)))
    list.value=id
    $('cloneMove').disabled=project().moves.length===keys.length
    $('dropMove').disabled=project().moves.length===1
    $('moveName').value=m.name
    $('moveKind').value=m.kind
    $('moveFirst').value=firstActive(m)
    $('moveLast').value=lastActive(m)
    $('moveLength').value=m.frames.length
    $('throwFields').hidden=m.kind!=='throw'
    for(const key of ['Damage','Stun','Push','Flight']) $('move'+key).value=m[key.toLowerCase()]
    document.querySelector('[data-zone="hit"]').textContent=m.kind==='throw'?'Grab box':'Hitbox'
    $('zoneTools').classList.toggle('throw',m.kind==='throw')
    const strip=$('frameStrip')
    strip.replaceChildren()
    m.frames.forEach((f,i)=>{
      const n=i+1
      const windows=m.cancels.filter(c=>c.from<=n&&n<=c.until)
      const b=button(pad(n),e=>{
        jump(n)
        if(e.shiftKey) toggleActive()
      })
      b.className=f.live?'live':n<firstActive(m)?'wind':n>lastActive(m)?'recover':'gap'
      if(windows.length) b.classList.add('window')
      b.title='Frame '+n+' · '+phase(m,n)+windows.map(c=>' · '+keys[c.to]+' on '+c.when).join('')
      b.setAttribute('aria-label',b.title)
      strip.append(b)
    })
    choose(zone)
    editRoutes()
  }
  function editRoutes() {
    const root=$('cancelList')
    // Keep focus and scroll when tabbing between fields in the same list.
    const signature=JSON.stringify([project().moves.map(m=>m.name),id,move().frames.length,move().cancels.length])
    if(root.dataset.signature===signature) {
      move().cancels.forEach((rule,i)=>{
        for(const field of root.children[i].querySelectorAll('[data-rule]')) field.value=rule[field.dataset.rule]
      })
      return
    }
    root.dataset.signature=signature
    root.replaceChildren()
    move().cancels.forEach((rule,i)=>{
      const row=document.createElement('div')
      row.className='cancel-rule'
      for(const [key,label,values] of [
        ['to','Follow-up',project().moves.map((_,j)=>[title(j),j])],
        ['when','Condition',conditions.map(c=>[c==='always'?'Always':'On '+c,c])],
        ['from','From'],['until','Through']
      ]) {
        const field=document.createElement('label')
        field.textContent=label
        const input=document.createElement(values?'select':'input')
        if(values) for(const pair of values) input.add(new Option(...pair))
        else {
          input.type='number'
          input.min=1
          input.max=move().frames.length
        }
        input.setAttribute('aria-label',label+' '+(i+1))
        input.dataset.rule=key
        input.value=rule[key]
        input.onchange=()=>{
          const value=key==='when'?input.value:values?Number(input.value):input.valueAsNumber
          edit((p,m)=>{m.cancels[i][key]=value})
        }
        field.append(input)
        row.append(field)
      }
      const remove=button('',()=>edit((p,m)=>m.cancels.splice(i,1)))
      icon(remove,'delete')
      remove.setAttribute('aria-label','Remove cancel '+(i+1))
      row.append(remove)
      root.append(row)
    })
    $('addRoute').disabled=move().cancels.length>=12
    if(!move().cancels.length) root.textContent='This move must finish before the next one starts.'
  }
  $('addRoute').onclick=()=>{
    edit((p,m)=>{
      m.cancels.push({to:(id+1)%p.moves.length,from:frame,until:m.frames.length,when:'hit'})
    })
    $('cancelList').scrollTop=$('cancelList').scrollHeight
  }

  function compare() {
    difference=0
    let hint='Pin the current rules, then edit a move. Both versions replay the same inputs.'
    if(baseline) {
      const before=replay({...baseline,inputs:project().inputs})
      difference=firstDifference(before,run)
      const damage=log=>log.at(-1).pair.map(a=>a.damage).join(' / ')
      hint=difference?'Damage P1 / P2 · '+damage(before)+' → '+damage(run)+'. Jump to the first changed tick.':
        'Identical combat results on all '+limit+' ticks with these inputs.'
    }
    $('diffMessage').textContent=hint
    $('jumpDiff').disabled=!difference
    $('jumpDiff').textContent=difference?'Tick '+difference+' ↗':baseline?'No change':'Compare'
    $('pinAction').lastChild.textContent=baseline?'Re-pin':'Pin baseline'
  }
  $('pinAction').onclick=()=>{baseline=project();compare()}
  $('jumpDiff').onclick=()=>mode(true,difference)
  function logResults() {
    run=replay(project())
    const [left,right]=run.at(-1).pair
    $('bestCombo').textContent=hits(left.peak)
    $('comboDamage').textContent=left.damage
    $('rivalDamage').textContent=right.damage
    const count=project().inputs.length
    $('tickSummary').textContent=count+(count===1?' input':' inputs')
    const root=$('combatLog')
    root.replaceChildren()
    for(const s of run) for(const e of s.events) {
      const b=button(pad(s.tick)+' · P'+(e.side+1)+' '+keys[e.id]+' '+e.type,()=>mode(true,s.tick))
      b.dataset.tick=s.tick
      b.className=['Hit','Slam','Grab'].includes(e.type)?'landed':['Start','Cancel'].includes(e.type)?'accepted':'rejected'
      root.append(b)
    }
    if(!root.childElementCount) root.textContent='Choose Combo test and add a command.'
    compare()
  }
  function pads() {
    $('keyPad').replaceChildren(...project().moves.map((m,i)=>button(title(i),()=>command(i))))
    $('inputList').replaceChildren(...project().inputs.map(e=>{
      const b=button(pad(e.tick)+' · P'+(e.side+1)+' '+keys[e.id],()=>{
        $('inputSide').value=e.side
        jump(e.tick)
      })
      b.dataset.tick=e.tick
      return b
    }))
    $('clearLog').disabled=!project().inputs.length
  }
  function refresh() {
    id=Math.min(id,project().moves.length-1)
    frame=Math.min(frame,move().frames.length)
    $('spacing').value=project().distance
    $('gapValue').value=project().distance+' px'
    fill($('spacing'))
    $('dummyGuard').checked=project().guard
    $('actionDirty').hidden=!doc.dirty
    $('actionUndo').disabled=!doc.canUndo
    $('actionRedo').disabled=!doc.canRedo
    configure()
    pads()
    logResults()
    render()
  }
  function change(apply,{keepPlaying=false,resetPin=false}={}) {
    cancelDrag()
    if(!keepPlaying) pause()
    const count=project().moves.length
    try {
      apply()
      if(resetPin||count!==project().moves.length) baseline=null
      status(doc.dirty?'Unsaved changes · Save actions before closing this tab.':'Action set ready')
    } catch(error) {warning(error instanceof SyntaxError?'Invalid JSON. Your project is unchanged.':error.message)}
    refresh()
  }
  function edit(fn,options) {
    change(()=>doc.edit(p=>fn(p,p.moves[id])),options)
  }
  function command(i) {
    const when=clock.paused?tick:Math.min(tick+1,limit)
    edit(p=>putInput(p,when,Number($('inputSide').value),i),{keepPlaying:true})
  }
  $('inputSide').onchange=()=>render()
  $('eraseTick').onclick=()=>edit(p=>putInput(p,tick,Number($('inputSide').value),null))
  $('clearLog').onclick=()=>{edit(p=>{p.inputs=[]});jump(1)}
  $('actionUndo').onclick=()=>change(doc.undo)
  $('actionRedo').onclick=()=>change(doc.redo)
  $('movePick').onchange=e=>{
    id=Number(e.target.value)
    frame=firstActive(move())
    configure()
    mode(false)
  }
  $('cloneMove').onclick=()=>{
    edit((p,m)=>{
      const duplicate=copy(m)
      duplicate.name=m.name.slice(0,23)+' copy'
      p.moves.push(duplicate)
    })
    id=project().moves.length-1
    config='timing'
    configure()
    mode(false)
  }
  $('dropMove').onclick=()=>{edit(p=>removeMove(p,id));mode(false)}
  const toggleActive=()=>edit((p,m)=>{m.frames[frame-1].live=!m.frames[frame-1].live})
  $('frameLive').onchange=toggleActive
  $('moveKind').onchange=e=>edit((p,m)=>{m.kind=e.target.value})
  $('moveName').onchange=e=>edit((p,m)=>{m.name=e.target.value.trim()})
  for(const key of ['Damage','Stun','Push','Flight']) {
    $('move'+key).onchange=e=>edit((p,m)=>{m[key.toLowerCase()]=e.target.valueAsNumber})
  }
  $('moveLength').onchange=e=>edit((p,m)=>resize(m,e.target.valueAsNumber))
  $('moveFirst').onchange=$('moveLast').onchange=()=>edit((p,m)=>{
    const a=$('moveFirst').valueAsNumber,b=$('moveLast').valueAsNumber
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>m.frames.length)
      throw Error('Use an ordered range inside the move.')
    m.frames.forEach((f,i)=>{f.live=i+1>=a&&i+1<=b})
  })
  fields.forEach((key,i)=>{$(key).onchange=e=>edit(p=>{boxOf(p)[i]=e.target.valueAsNumber})})
  $('copyAll').onclick=$('copyLive').onclick=e=>edit((p,m)=>{
    for(const f of m.frames) if(f.live||e.currentTarget.id==='copyAll') f[zone]=[...boxOf(p)]
  })
  $('dummyGuard').onchange=e=>edit(p=>{p.guard=e.target.checked})
  $('spacing').oninput=e=>{
    pause()
    fill(e.target)
    $('gapValue').value=e.target.value+' px'
    if(!testing) render({...project(),distance:e.target.valueAsNumber})
  }
  $('spacing').onchange=e=>edit(p=>{p.distance=e.target.valueAsNumber})

  function local(e) {
    const r=canvas.getBoundingClientRect()
    const pair=fighters(project())
    return camera(pair,mirror).local(pair[zone==='body'?1:0],
      (e.clientX-r.left)*width/r.width,(e.clientY-r.top)*height/r.height)
  }
  function cancelDrag() {
    if(!drag) return
    const {pointer}=drag
    drag=null
    if(canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
    render()
  }
  canvas.onpointerdown=e=>{
    if(testing||drag||e.button!==0||!guides) return
    e.preventDefault()
    pause()
    canvas.focus({preventScroll:true})
    const start=local(e),original=boxOf(project())
    const kind=handle(original,start,e.pointerType==='touch'?4:2)
    if(kind==='draw'&&(start[0]<-28||start[0]>60||start[1]<-54||start[1]>0)) return
    canvas.setPointerCapture(e.pointerId)
    drag={pointer:e.pointerId,kind,start,original,draft:copy(project())}
  }
  function dragTo(e) {
    const point=local(e)
    const {draft,original,start,kind}=drag
    if(kind==='draw'&&(Math.abs(start[0]-point[0])<2||Math.abs(start[1]-point[1])<2)) setBox(draft,original)
    else setBox(draft,dragBox(original,start,point,kind))
    render(draft)
  }
  canvas.onpointermove=e=>{if(e.pointerId===drag?.pointer) dragTo(e)}
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.pointer) return
    dragTo(e)
    const rect=boxOf(drag.draft)
    drag=null
    edit(p=>setBox(p,rect))
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.pointer) cancelDrag()}

  function startOver() {
    id=0
    frame=firstActive(move())
    tick=1
    config='zones'
    zone='hit'
    testing=false
    $('inputSide').value='0'
    mirror=false
    guides=true
    pressed($('actionMirror'),mirror)
    pressed($('actionBoxes'),guides)
  }
  $('actionReset').onclick=()=>{
    change(()=>{doc.edit(p=>Object.assign(p,starter()));startOver()},{resetPin:true})
    mode(false)
  }
  $('actionSave').onclick=()=>{
    cancelDrag()
    const a=document.createElement('a')
    a.download='Neon-Dojo.actions.json'
    a.href=URL.createObjectURL(new Blob([JSON.stringify(project())+'\n'],{type:'application/json'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    doc.save()
    $('actionDirty').hidden=true
    status('Saved moves and inputs as an editable action set.')
  }
  $('actionOpen').onclick=()=>$('actionFile').click()
  $('actionFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file) return
    const before=project()
    $('actionOpen').disabled=true
    try {
      if(file.size>131072) throw Error('Use an action file up to 128 KiB.')
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(!active||before!==project()||drag) throw Error('Project changed. Open the file again.')
      doc.open(raw)
      baseline=null
      startOver()
      refresh()
      mode(false)
      status('Opened action set.')
    } catch(error) {warning(error instanceof SyntaxError?'Invalid JSON. Your work is unchanged.':error.message)}
    finally {$('actionOpen').disabled=false}
  }
  function key(e) {
    if($('actionHelp').open||$('contactLab').open||e.altKey) return
    if(e.code==='Escape'){cancelDrag();return}
    if(e.target.matches('select:not(#inputSide),input[type=number],input[type=text]')) {
      if(e.key==='Enter') e.target.blur()
      return
    }
    if(drag) return
    if(e.ctrlKey||e.metaKey) {
      if(e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'actionRedo':'actionUndo').click()}
      return
    }
    if(e.code==='KeyP'&&!e.repeat) $('actionPlay').click()
    if(e.code==='Comma'||e.code==='Period') jump(position()+(e.code==='Comma'?-1:1))
    const slot=keys.indexOf(e.key.toUpperCase())
    if(testing&&!e.repeat&&slot>=0&&slot<project().moves.length) command(slot)
    const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.code]
    if(e.target!==canvas||testing||!delta||!guides) return
    e.preventDefault()
    const [x,y,w,h]=boxOf(project()),[dx,dy]=delta
    edit(p=>setBox(p,e.shiftKey?[x,y,clamp(w+dx,3,60-x),clamp(h+dy,3,-y)]:
      dragBox([x,y,w,h],[0,0],[dx*(mirror?-1:1)*(zone==='body'?-1:1),dy],'move')))
  }
  function suspend(){cancelDrag();pause()}
  window.addEventListener('blur',()=>{if(active) suspend()})
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden) suspend()})
  window.addEventListener('beforeunload',e=>{if(doc.dirty){e.preventDefault();e.returnValue=true}})
  return {
    enter(){active=true;pause();refresh();mode(testing)},
    leave(){active=false;suspend();$('contactLab').close();$('actionHelp').close()},
    key,advance
  }
}
