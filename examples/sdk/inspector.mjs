import {VERSION,engine,sprites,replay,MAX_ZIP_BYTES} from '../../sdk/v1/index.mjs'
import {example} from './trace.mjs'

const $=id=>document.getElementById(id)
function highlight({kind,data:d}) {
  switch(kind) {
    case 'replay':return d.scene+' · Tick '+d.tick+' · '+(d.cues.map(c=>c.kind).join(' + ')||d.result||'No cue')
    case 'field':return 'Ore · Flow '+d.flow.stock+' · Individual '+d.individual.stock
    case 'sprite':
    case 'sprite-atlas':return 'Cel '+(d.index+1)+' · '+d.elapsed+' ms elapsed · '+d.remaining+' ms left'
    case 'director':return 'Pose '+(d.index+1)+' · '+d.remaining+' ticks left'
    case 'effects':return d.live+' particles · '+d.drops+' drops · Crate '+d.crate
    case 'actions':return 'Tick '+d.tick+' · '+(d.contact?'Contact':d.events.length+' events')
    case 'pattern':return d.shots+' shots · '+(d.gap===null?'No gap measured':d.gap.toFixed(2)+' px clearance')
    default:return d.name+' · '+d.width+' × '+d.height
  }
}

export function inspector(current,pause) {
  const slider=$('pulse'),cards=$('tracks'),status=$('projectStatus')
  let session,report,revision=0

  function seek(value) {
    const position=Math.max(0,Math.min(session.last,value))
    report={sdk:VERSION,...session.seek(position)}
    slider.value=position
    $('pulseIndex').value=position
    $('pulseTime').textContent=(position/engine.hz).toFixed(3)+' s · '+position+' / '+session.last
    $('pulseBack').disabled=position===0
    $('pulseNext').disabled=position===session.last
    for(const [i,track] of report.tracks.entries()) {
      const card=cards.children[i]
      card.querySelector('output').textContent=track.hz?track.position+' at '+track.hz+' Hz':'Static'
      card.querySelector('strong').textContent=highlight(track)
      card.querySelector('pre').textContent=JSON.stringify(track.data,null,2)
    }
  }
  function set(inputs,names,start=0) {
    const next=engine.compose(inputs)
    const rows=next.seek(0).tracks.map(({format,kind},i)=>{
      const el=document.createElement('article')
      const name=document.createElement('h3')
      name.textContent=String.fromCharCode(65+i)+' · '+names[i]
      const label=document.createElement('span')
      label.textContent=kind
      label.title=format
      const raw=document.createElement('pre')
      raw.tabIndex=0
      el.append(name,label,document.createElement('output'),document.createElement('strong'),raw)
      return el
    })
    session=next
    cards.replaceChildren(...rows)
    $('pulseIndex').max=session.last
    slider.max=session.last
    slider.disabled=!session.last
    seek(start)
    status.textContent='Loaded '+names.length+' tracks. Shorter tracks hold their final sample.'
  }
  function demo() {
    revision++
    set([replay.serialize(example('platformer')),sprites.serialize(sprites.sample())],
      ['Skyline Relay','Relay Courier'],700)
  }
  $('projects').ontoggle=()=>{
    if(!$('projects').open) return
    pause()
    if(!session) demo()
  }
  $('inspectCurrent').onclick=()=>{
    revision++
    pause()
    const {project,time}=current()
    set([replay.serialize(project),sprites.serialize(sprites.sample())],
      ['Current replay','Relay Courier'],Math.floor(time)*engine.hz/replay.hz)
    $('projects').open=true
    $('projects').scrollIntoView({block:'nearest'})
  }
  $('loadDemo').onclick=demo
  $('openProjects').onclick=()=>$('projectFiles').click()
  $('projectFiles').onchange=async e=>{
    const files=Array.from(e.target.files)
    e.target.value=''
    if(!files.length) return
    // A queued details toggle must not supersede the first file read with the demo.
    if(!session) demo()
    const id=++revision
    try {
      if(files.length>4) throw Error('Choose up to four files.')
      if(files.some(f=>f.size>MAX_ZIP_BYTES)) throw Error('File exceeds 12 MiB.')
      const inputs=await Promise.all(files.map(f=>f.arrayBuffer()))
      if(id===revision) set(inputs,files.map(f=>f.name))
    } catch(error) {
      if(id===revision) status.textContent='Could not load projects. '+error.message
    }
  }
  $('pulseIndex').onchange=e=>{
    const n=e.target.valueAsNumber
    seek(Number.isInteger(n)?n:report.position)
  }
  slider.oninput=()=>seek(slider.valueAsNumber)
  $('pulseBack').onclick=()=>seek(report.position-engine.hz/60)
  $('pulseNext').onclick=()=>seek(report.position+engine.hz/60)
  $('saveSample').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(report)+'\n'],{type:'application/json'}))
    link.download='2DLab-sample-'+report.position+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
}
