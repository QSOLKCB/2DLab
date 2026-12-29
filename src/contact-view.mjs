import {compareCollisions} from './action-collisions.mjs'
import {example} from './action-cases.mjs'
import {actionStage,width,height} from './action-stage.mjs'
import {overlay} from './contact-overlay.mjs'
import {limit,keys,overlap} from './actions.mjs'

const $=name=>document.getElementById('contact'+name)
const eventLabel=row=>row.events.map(e=>'P'+(e.side+1)+' '+keys[e.id]+' '+e.type).join(' · ')
const score=row=>row.pair.map(a=>a.damage).join(' / ')
const percent=n=>Number((n*100).toFixed(2))+'%'
function describe(r,part) {
  const gap=Math.max(...r.gap)
  const end=r.endpoint?'overlap':gap===0?'edge only':gap+' px gap'
  const result='P'+(r.side+1)+' end · '+end
  if(!r.linked) return result+' · new active box'
  if(!r.span) return result+' · clear path'
  const inside=part===0?overlap(r.from,r.target):part===1?r.endpoint:
    r.span.enter<part&&part<r.span.exit
  return result+' · swept '+percent(r.span.enter)+'–'+percent(r.span.exit)+
    '\nAt '+percent(part)+' · '+(inside?'overlap':'clear')
}

export function contactView() {
  const dialog=$('Lab'),time=$('Time'),part=$('Part'),source=$('Case')
  const cards=['Reference · End boxes','Experiment · Swept boxes'].map(name=>{
    const card=document.createElement('article'),canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    canvas.setAttribute('aria-label',name)
    const title=document.createElement('strong'),text=document.createElement('pre')
    card.append(title,canvas,text)
    $('Pair').append(card)
    return {name,title,canvas,text,draw:actionStage(canvas)}
  })
  let context,project,comparison,timer
  function stop() {
    clearInterval(timer)
    timer=null
    $('Play').textContent='Play ¼×'
  }
  function options() {
    return {size:Number($('Size').value),grid:$('Grid').checked,paths:$('Path').checked,
      mask:$('Mask').checked,part:part.valueAsNumber/100}
  }
  function seek(tick,playing=false) {
    if(!playing) stop()
    time.value=tick
    const i=time.valueAsNumber-1,settings=options()
    $('Tick').textContent='Tick '+(i+1)+' / '+limit
    $('Prev').disabled=i===0
    $('Next').disabled=i===limit-1
    time.style.setProperty('--fill',100*i/(limit-1)+'%')
    part.style.setProperty('--fill',percent(settings.part))
    $('Percent').textContent=percent(settings.part)
    let linked=false
    for(const button of $('Events').children)
      button.setAttribute('aria-pressed',String(Number(button.dataset.tick)===i+1))
    const branches=[comparison.reference,comparison.swept]
    cards.forEach(({name,title,canvas,text,draw},side)=>{
      const {log,samples}=branches[side],state=log[i],sample=samples[i]
      const cam=draw(project,state,{mirror:context.mirror,guides:true})
      const counts=overlay(canvas,cam,project,state,sample,settings)
      title.textContent=name+' · '+score(state)+' damage'
      const lines=[eventLabel(state)||(state.held>=0?'Throw lock':'No combat event')]
      if(sample) {
        const {attacks,grid,all}=sample
        linked||=attacks.some(r=>r.linked)
        attacks.forEach((r,k)=>{
          lines.push(describe(r,settings.part))
          if(settings.mask) lines.push('Target art inside contact · '+counts[k]+' px')
        })
        const contacts=attacks.filter(r=>r.endpoint||(side&&r.span))
        if(contacts.length>1) lines.push('Both qualify · P1 resolves first')
        if(attacks.some(r=>r.span&&!r.endpoint))
          lines.push(side?'Crossing counts at this tick':'Crossing ignored · end boxes miss')
        lines.push('All pairs '+all.pairs+' → grid '+grid.candidates+' → mask '+grid.checks+
          '\nCells '+grid.cells+' · Narrow phase overlaps '+grid.hits.length)
      } else {
        lines.push(state.events.some(e=>e.type==='Slam')?'Side switch · no sweep through throw':
          state.held>=0?'Locked · no contact check':'No unspent active attack')
      }
      text.textContent=lines.join('\n')
    })
    part.disabled=!linked
  }
  function calculate(tick) {
    comparison=compareCollisions(project,options().size)
    const {first,reference,swept}=comparison
    $('First').disabled=!first
    const labels=[]
    let changedCommand
    for(let i=0;i<limit;i++) {
      const a=eventLabel(reference.log[i]),b=eventLabel(swept.log[i])
      if(!a&&!b) continue
      const button=document.createElement('button')
      button.dataset.tick=i+1
      button.classList.toggle('changed',a!==b)
      button.textContent=(i+1)+' · '+(a===b?a:(a||'—')+' → '+(b||'—'))
      button.onclick=()=>seek(i+1)
      labels.push(button)
      if(!changedCommand&&a!==b) {
        const inputs=row=>eventLabel({events:row.events.filter(e=>
          ['Locked','Stunned','Denied','Start','Cancel'].includes(e.type))})
        const left=inputs(reference.log[i]),right=inputs(swept.log[i])
        if(left!==right) changedCommand=(i+1)+' · '+left+' → '+right
      }
    }
    $('Events').replaceChildren(...labels)
    const before=score(reference.log.at(-1)),after=score(swept.log.at(-1))
    $('Summary').textContent=(first?'First change on tick '+first:'Same combat over 180 ticks')+
      ' · Final damage P1 / P2 · '+before+' → '+after+
      (changedCommand?' · Input tick '+changedCommand:'')
    seek(tick)
  }
  function load() {
    const {p,id,frame,tick,baseline}=context
    let start=tick
    if(source.value==='combo') project=p
    else if(source.value==='pin') project={...baseline,inputs:p.inputs}
    else if(source.value==='move') {
      project={...p,inputs:[{tick:1,side:0,id}]}
      start=frame
    } else {
      const fixture=example(source.value)
      project=fixture.project
      start=fixture.tick
    }
    calculate(start)
  }
  source.onchange=load
  $('Size').onchange=()=>calculate(time.valueAsNumber)
  for(const key of ['Grid','Path','Mask']) $(key).onchange=()=>seek(time.valueAsNumber)
  time.oninput=part.oninput=()=>seek(time.valueAsNumber)
  $('Prev').onclick=()=>seek(time.valueAsNumber-1)
  $('Next').onclick=()=>seek(time.valueAsNumber+1)
  $('First').onclick=()=>seek(comparison.first)
  $('Play').onclick=()=>{
    if(timer) return stop()
    if(time.valueAsNumber===limit) seek(1)
    $('Play').textContent='Pause'
    timer=setInterval(()=>{
      seek(time.valueAsNumber+1,true)
      if(time.valueAsNumber===limit) stop()
    },1000/15)
  }
  $('Save').onclick=()=>{
    const report={project,tick:time.valueAsNumber,settings:options(),mirror:context.mirror,...comparison}
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
    link.download='Neon-Dojo-collisions.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  $('Close').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    stop()
    context=project=comparison=null
  }
  window.addEventListener('blur',stop)
  return args=>{
    context=args
    source.querySelector('[value=pin]').disabled=!args.baseline
    source.value=args.testing?'combo':'move'
    load()
    dialog.showModal()
  }
}
