import {icon} from './icons.mjs'
import {hz,buildings,units,tech,catalog,type,isBuilding,friendly,reason} from './base-rules.mjs'

export const $=name=>document.getElementById('bc'+name)
export const timer=ticks=>{
  const sec=Math.ceil(ticks/hz)
  return [Math.floor(sec/60),sec%60].map(v=>String(v).padStart(2,'0')).join(':')
}
const tabs=[...document.querySelectorAll('[data-bc]')]
const glyph={drills:'gem',optics:'pivot',assembly:'tune',siege:'barrage'}
const hint={
  build:'Place a factory on green snow. A reactor lets you power more buildings.',
  train:'HQ trains harvesters. Each factory has its own queue of four combat units.',
  tech:'Build a tech lab. Follow either branch down or research both.'
}
const stats={plant:'+8 power',relay:'+6 supply',refinery:'+8 per load',drills:'+8 per load',
  optics:'+1 damage',assembly:'2× speed',siege:'Unlock Mantis'}
const quick=(kind,d)=>stats[kind]||(d.space?d.space+' supply':d.draw+' power')
const seconds=(n,rate=1)=>Math.ceil(n/(hz*rate))+' s'

export function panel(portrait,choose,remove) {
  let tab,tip,latest
  const lines=new Map()
  function open(name) {
    tab=name
    tip=null
    for(const el of tabs) el.setAttribute('aria-pressed',el.dataset.bc===name)
    const cards=$('Cards')
    cards.classList.toggle('tree',name==='tech')
    cards.replaceChildren()
    const options={build:buildings,train:units,tech}[name]
    for(const [kind,d] of Object.entries(options)) {
      if(kind==='hq') continue
      const btn=document.createElement('button')
      btn.dataset.kind=kind
      if(glyph[kind]) icon(btn,glyph[kind])
      else {
        const c=document.createElement('canvas')
        c.width=c.height=44
        btn.append(c)
        portrait(c,kind)
      }
      btn.insertAdjacentHTML('beforeend','<span><b>'+d.name+'</b><small></small><em>'+quick(kind,d)+'</em></span>')
      btn.onclick=()=>choose(kind)
      btn.onmouseenter=btn.onfocus=()=>{tip=kind;$('Tip').textContent=btn.title}
      cards.append(btn)
    }
  }
  function cards(s,build) {
    for(const btn of $('Cards').children) {
      const k=btn.dataset.kind,d=catalog[k],block=reason(s,0,k)
      const done=s.teams[0].tech.includes(k)
      const fast=d.source==='factory'&&s.teams[0].tech.includes('assembly')
      btn.title=block&&!d.info.includes(block)?block+' '+d.info:d.info
      btn.classList.toggle('done',done)
      if(buildings[k]) btn.setAttribute('aria-pressed',k===build)
      btn.setAttribute('aria-disabled',!!block||s.auto)
      btn.querySelector('small').textContent=done?'Complete':block==='Research queued.'?'Queued':
        d.cost+' ore · '+d.time/(fast?2:1)+' s'
      if(k===tip) $('Tip').textContent=btn.title
    }
    if(!tip) $('Tip').textContent=hint[tab]
  }

  // Key each row by the actual job. A tick between press and release
  // must never make the cancel button act on a different queue entry.
  function queue(s) {
    const jobs=new Set()
    function show(e,job,index) {
      jobs.add(job)
      const d=type(job)
      let line=lines.get(job)
      if(!line) {
        line=document.createElement('div')
        line.className='bc-line'
        line.innerHTML='<span>'+d.name+'</span><i></i><span></span><button aria-label="Cancel '+d.name+'"></button>'
        const btn=line.lastElementChild
        icon(btn,'close')
        btn.title='Cancel for '+d.cost+' ore'
        btn.onclick=()=>remove(e.id,job===e?undefined:e.queue.indexOf(job))
        lines.set(job,line)
        $('Queue').append(line)
      }
      const fast=e.kind==='factory'&&s.teams[0].tech.includes('assembly')&&job!==e
      line.children[1].style.setProperty('--progress',100*(1-job.left/(d.time*hz))+'%')
      line.children[2].textContent=job!==e&&!e.online?'No power':index?'Waiting':!job.left?'Exit blocked':
        seconds(job.left,fast?2:1)
      line.lastElementChild.disabled=s.auto||!!s.result
    }
    for(const e of friendly(s,0)) {
      if(e.left) show(e,e)
      e.queue.forEach((job,i)=>show(e,job,i))
    }
    for(const [job,line] of lines) if(!jobs.has(job)) {
      line.remove()
      lines.delete(job)
    }
    $('Jobs').textContent=jobs.size||'Idle'
    $('Queue').hidden=!jobs.size
  }
  function update(s,build) {
    const [t,enemy]=s.teams
    $('Ore').textContent=t.ore
    $('Ore').title=t.mined+' mined · '+t.spent+' spent · '+t.refund+' refunded'
    $('Power').textContent=t.load+' / '+t.power
    $('Power').classList.toggle('short',t.load>t.power)
    $('Supply').textContent=t.used+' / '+t.cap
    $('Supply').classList.toggle('short',t.used>t.cap)
    cards(s,build)
    queue(s)
    for(const [side,id] of ['Blue','Red'].entries()) {
      const hp=s.entities.find(e=>e.kind==='hq'&&e.side===side)?.hp||0
      $(id).style.setProperty('--hp',100*hp/buildings.hq.hp+'%')
      $(id+'HP').textContent=hp+' HP'
    }
    $('Doctrine').textContent=s.enemy
    const foe=friendly(s,1),n=foe.filter(isBuilding).length
    $('Assets').textContent=enemy.ore+' ore · '+n+' structure'+(n===1?'':'s')+' · '+(foe.length-n)+' units · '+enemy.tech.length+' tech'
    if(!s.news.length) $('News').textContent=s.enemy==='Rush'?'Expect an early wave of scouts.':'Expect refineries, research and heavy armour.'
    else if(latest!==s.news[0]) {
      $('News').replaceChildren()
      for(const item of s.news.slice(0,2)) {
        const el=document.createElement('div')
        if(item.side) el.className='enemy'
        el.innerHTML='<time>'+timer(item.tick)+'</time><b>'+(item.side?'Ember':'Aurora')+'</b>'
        el.append(item.text)
        $('News').append(el)
      }
    }
    latest=s.news[0]
  }
  return {open,update,tabs}
}
