import {compile,format,hz} from '../sdk/v1/director.mjs'
import {layer,line,box,oval,ink,cyan,sun} from './pixels.mjs'
import {skyline} from './skyline.mjs'
import {platform} from './platform.mjs'

const $=id=>document.getElementById('dir'+id)
const names=['A','B','C','D']
const root={x:240,y:147}
function initial() {
  const nodes=[[-95,37],[-42,-75],[79,-34],[82,54]].map(([x,y],i)=>
    ({x,y,next:(i+1)%4,hold:18,blend:36,ease:'smooth'}))
  return {format,upper:62,lower:48,bend:1,nodes}
}
function read(raw) {
  const data=JSON.parse(raw)
  compile(data)
  if(data.upper!==62||data.lower!==48||data.nodes.length!==4||
     data.nodes.some(n=>n.x< -240||n.x>239||n.y< -147||n.y>122))
    throw new RangeError('Expected the four-pose workshop rig')
  return data
}

function stage(canvas) {
  const g=canvas.getContext('2d')
  const sky=layer(480,270,c=>{
    skyline(c,platform(),{parallax:100,light:true},0,()=>{})
    box(c,0,0,480,270,'#16132a42')
    for(let i=0;i<12;i++) {
      const y=147+11*i
      box(c,229,y,23,12,ink)
      box(c,232,y,17,9,'#474671')
      line(c,232,y,247,y+8,'#9997c0',2)
    }
  })
  function beam(a,b,colour) {
    for(const [w,c] of [[12,ink],[8,colour],[3,'#ffeac3']])
      line(g,a.x-w/2,a.y-w/2,b.x-w/2,b.y-w/2,c,w)
  }
  return (clip,graph,state,cel,selected)=>{
    g.drawImage(sky,0,0)
    g.save()
    g.translate(root.x,root.y)
    const base={x:0,y:0},j=state.joint,t=state.tip
    if($('Guide').checked) {
      for(const r of [14,110]) {
        g.beginPath()
        g.strokeStyle='#c8fbff99'
        g.arc(0,0,r,0,2*Math.PI)
        g.stroke()
      }
      for(const [i,n] of graph.nodes.entries()) {
        const c=selected===i?sun:cyan
        oval(g,n.x,n.y,6,6,ink)
        oval(g,n.x,n.y,3,3,c)
        box(g,n.x+7,n.y-7,12,14,ink)
        g.fillStyle=c
        g.font='bold 11px monospace'
        g.fillText(names[i],n.x+10,n.y+4)
      }
    }
    beam(base,j,'#f78741')
    beam(j,t,'#42a9b9')
    for(const p of [base,j,t]) {
      oval(g,p.x,p.y,9,9,ink)
      oval(g,p.x,p.y,6,6,'#8986af')
      oval(g,p.x,p.y,3,3,sun)
    }
    box(g,t.x-20,t.y,40,6,ink)
    box(g,t.x-18,t.y+1,36,2,cyan)
    clip.paint(g,t.x,t.y,cel)
    g.restore()
  }
}

export function director(getClip,save) {
  const dialog=document.getElementById('director'),canvas=$('Scene')
  const history=[],redo=[]
  let graph=initial(),selected=0,run,tick=0,paint,origin,playing=false,drag,request=0
  const fields={X:'x',Y:'y',Hold:'hold',Blend:'blend',To:'next',Ease:'ease'}
  function draw() {
    const s=run.sample(tick),clip=getClip(),cel=clip.sample(tick).index
    paint(clip,graph,s,cel,selected)
    $('Time').value=tick
    $('Time').style.setProperty('--fill',tick/4095*100+'%')
    $('Tick').textContent='Tick '+tick
    const angle=v=>Math.round(v*180/Math.PI)+'°'
    $('Read').textContent=names[s.index]+' → '+names[s.next]+' · '+(s.weight?'Blend '+Math.round(s.weight*100)+'%':'Hold')+
      ' · '+s.remaining+' ticks to entry · Cel '+(cel+1)+'\nShoulder '+angle(s.shoulder)+' · Elbow '+angle(s.elbow)+
      ' · '+names[s.index]+(s.error?' clamped by '+s.error.toFixed(2)+' px':' in reach')
    for(const [i,btn] of Array.from($('Nodes').children).entries())
      btn.classList.toggle('active',s.index===i)
    $('Prev').disabled=tick===0
    $('Next').disabled=tick===4095
  }
  function pause() {
    playing=false
    $('Play').textContent='Play'
  }
  function seek(n) {
    pause()
    tick=n
    draw()
  }
  function rebuild() {
    request++ // A pending file read must never replace a newer edit.
    run=compile(graph,selected)
    for(const [id,key] of Object.entries(fields)) $(id).value=graph.nodes[selected][key]
    for(const [i,btn] of Array.from($('Nodes').children).entries())
      btn.setAttribute('aria-pressed',String(i===selected))
    const path=[]
    let i=selected
    while(!path.includes(i)) {
      path.push(i)
      i=graph.nodes[i].next
    }
    $('Route').textContent=path.map(n=>names[n]).join(' → ')+' ↻ '+names[i]+' · '+run.period+' ticks'
    $('Undo').disabled=!history.length
    $('Redo').disabled=!redo.length
    seek(0)
  }
  function snapshot() {return {graph:structuredClone(graph),selected}}
  function remember(before) {
    if(JSON.stringify(before.graph)===JSON.stringify(graph)) return
    history.push(before)
    if(history.length>32) history.shift()
    redo.length=0
    $('Status').textContent='Motion edited · Save graph to keep changes.'
  }
  function edit(fn) {
    const before=snapshot()
    fn()
    remember(before)
    rebuild()
  }
  for(const [button,from,to] of [['Undo',history,redo],['Redo',redo,history]]) {
    $(button).onclick=()=>{
      to.push(snapshot())
      const old=from.pop()
      graph=old.graph
      selected=old.selected
      $('Status').textContent=button+' · Motion restored.'
      rebuild()
    }
  }
  for(const [i,name] of names.entries()) {
    const btn=document.createElement('button')
    btn.textContent=name
    btn.onclick=()=>{selected=i;rebuild()}
    $('Nodes').append(btn)
    $('To').append(new Option(name,i))
  }
  for(const [id,key] of Object.entries(fields)) {
    const field=$(id)
    field.onchange=()=>{
      if(!field.value||!field.validity.valid) {
        field.value=graph.nodes[selected][key]
        $('Status').textContent='Enter a whole number from '+field.min+' to '+field.max+'.'
        return
      }
      edit(()=>{graph.nodes[selected][key]=id==='Ease'?field.value:Number(field.value)})
    }
  }
  $('Guide').onchange=draw
  $('Bend').onclick=()=>edit(()=>{graph.bend*=-1})
  $('Reset').onclick=()=>edit(()=>{graph=initial();selected=0})
  $('Home').onclick=()=>seek(0)
  $('Next').onclick=()=>seek(Math.min(4095,tick+1))
  $('Prev').onclick=()=>seek(Math.max(0,tick-1))
  $('Time').oninput=()=>seek($('Time').valueAsNumber)
  const rate=()=>hz*Number($('Speed').value)/1000
  function start() {
    if(tick===4095) seek(0)
    playing=true
    origin=performance.now()-tick/rate()
    $('Play').textContent='Pause'
  }
  $('Play').onclick=()=>playing?pause():start()
  $('Speed').onchange=()=>{if(playing) start()}
  $('Save').onclick=()=>{
    save('.director.json',JSON.stringify(graph,null,2)+'\n')
    $('Status').textContent='Graph exported. Save the sprite separately.'
  }
  $('Open').onclick=()=>$('File').click()
  $('File').onchange=async e=>{
    const file=e.target.files[0]
    if(!file) return
    e.target.value=''
    const token=++request
    try {
      if(file.size>16384) throw new RangeError()
      const data=read(await file.text())
      if(token!==request) return
      edit(()=>{graph=data;selected=0})
      $('Status').textContent='Graph loaded.'
    } catch {
      if(token===request) $('Status').textContent='Invalid workshop graph (16 KiB maximum). Motion unchanged.'
    }
  }
  function move(e) {
    if(drag?.id!==e.pointerId) return
    const r=drag.rect,node=graph.nodes[selected]
    node.x=Math.min(479,Math.max(0,Math.floor((e.clientX-r.left)*480/r.width)))-root.x
    node.y=Math.min(269,Math.max(0,Math.floor((e.clientY-r.top)*270/r.height)))-root.y
    rebuild()
  }
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,before:snapshot(),rect:canvas.getBoundingClientRect()}
    move(e)
  }
  canvas.onpointermove=move
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId) return
    move(e)
    remember(drag.before)
    drag=null
    rebuild()
  }
  function suspend() {
    pause()
    if(drag) {
      graph=drag.before.graph
      drag=null
      rebuild()
    }
  }
  // Cancel an unfinished gesture before another control edits its snapshot.
  dialog.addEventListener('pointerdown',e=>{if(drag&&e.target!==canvas) suspend()},true)
  dialog.addEventListener('keydown',()=>{if(drag) suspend()},true)
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId) suspend()
  }
  $('Close').onclick=()=>dialog.close()
  dialog.onclose=()=>{request++;suspend()}
  return {
    open() {
      paint??=stage(canvas)
      dialog.showModal()
      rebuild()
    },
    suspend,
    close:()=>dialog.close(),
    advance(now) {
      if(!playing||!dialog.open) return
      const next=Math.min(4095,Math.floor(Math.max(0,now-origin)*rate()))
      if(next!==tick) {tick=next;draw()}
      if(tick===4095) pause()
    }
  }
}
