import {convoy} from '../sdk/v1/ai.mjs'
import {edges,col,row} from './field.mjs'

const colours=['#a6f177','#6de2ff','#ffb673','#eb97ff','#ffe777']
const x=p=>col(p)*20+10,y=p=>row(p)*20+10

export function convoyView($,state,pause) {
  const panel=$('Schedule'),slider=$('Future'),map=$('RouteMap')
  const g=map.getContext('2d')
  let plan,ids,targets
  function draw() {
    const t=slider.valueAsNumber
    const direct=$('Direct').checked
    const paths=direct?plan.independent:plan.paths
    const positions=paths.map(path=>path[Math.min(t,path.length-1)])
    const clashes=new Set()
    if(t) for(let i=0;i<ids.length;i++) for(let j=0;j<i;j++) {
      if(positions[i]===positions[j]||(positions[i]===paths[j][t-1]&&positions[j]===paths[i][t-1])) {
        clashes.add(i)
        clashes.add(j)
      }
    }
    g.fillStyle='#101421'
    g.fillRect(0,0,460,300)
    g.fillStyle='#293044'
    edges.forEach((list,p)=>{if(list.length) g.fillRect(x(p)-9,y(p)-9,18,18)})
    paths.forEach((path,i)=>{
      g.strokeStyle=colours[i]
      g.lineWidth=2
      g.strokeRect(x(targets[i])-8,y(targets[i])-8,16,16)
      g.beginPath()
      for(const p of path.slice(t)) g.lineTo(x(p),y(p))
      g.stroke()
    })
    g.font='bold 13px monospace'
    g.textAlign='center'
    positions.forEach((p,i)=>{
      g.fillStyle=clashes.has(i)?'#ff687c':colours[i]
      g.beginPath()
      g.arc(x(p),y(p),8,0,Math.PI*2)
      g.fill()
      g.fillStyle='#101421'
      g.fillText(clashes.has(i)?'!':ids[i]+1,x(p),y(p)+4)
    })
    $('RouteStats').textContent='Step '+t+' / '+plan.duration+' · '+clashes.size+' scouts in conflict · '+
      positions.filter((p,i)=>p===targets[i]).length+' / '+ids.length+' at goal'
    $('Arrival').textContent=paths.map((p,i)=>'S'+(ids[i]+1)+' → '+(direct?p.length-1:plan.arrivals[i])).join('   ')
    map.setAttribute('aria-label',positions.map((p,i)=>'Scout '+(ids[i]+1)+' at '+col(p)+', '+row(p)+
      (clashes.has(i)?' conflict':'')).join('. '))
  }
  slider.oninput=$('Direct').onchange=draw
  $('Reserve').onclick=()=>{
    pause(false)
    const s=state(),group=s.group
    ids=group.ids.filter(id=>s.units[id].hp)
    targets=group.targets.filter((_,i)=>s.units[group.ids[i]].hp)
    plan=convoy(edges,ids.map(id=>s.units[id].at),targets)
    panel.hidden=!plan
    $('Traffic').textContent=plan?'Independent routes have '+plan.conflicts+
      ' pair conflicts. Reservations have 0. Arrival steps below. Scouts only, no live orders.':
      'No schedule found within 48 steps. Try another tick.'
    if(!plan) return
    slider.max=plan.duration
    slider.value=0
    slider.disabled=!plan.duration
    $('Direct').checked=false
    draw()
  }
  return group=>{
    panel.hidden=true
    $('Reserve').disabled=!group?.targets||!group.ids.some(id=>state().units[id].hp)
    $('Traffic').textContent=$('Reserve').disabled?'Use Line or Wedge and advance one tick to preview traffic.':
      'Pause and compare routes to the assigned slots.'
  }
}
