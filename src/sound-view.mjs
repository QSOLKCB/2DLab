import {mix,wav,position,sampleRate} from '../sdk/v1/sound.mjs'
import {icon} from './icons.mjs'

const $=id=>document.getElementById(id)

export function soundView(pause,message) {
  const panel=$('soundPanel'),toggle=$('sound'),plot=$('soundPlot')
  const history=[],sources=new Set()
  let audio,enabled=false,revision=0,anchor,at=0
  const options=()=>({volume:$('soundVolume').valueAsNumber/100,
    spatial:$('soundSpatial').checked,listener:$('soundListener').valueAsNumber})
  const clip=()=>history.map(c=>({...c,at:c.at-history[0].at}))

  function status(on) {
    enabled=on
    icon(toggle,on?'sound':'mute')
    toggle.setAttribute('aria-pressed',String(on))
    $('soundEnable').textContent=on?'Mute':'Enable sound'
    $('soundMode').textContent=on?'Live':'Muted'
    $('soundReplay').disabled=!on||!history.length
  }
  function stop() {
    revision++
    anchor=null
    for(const source of sources) {
      source.stop()
      source.disconnect()
    }
    sources.clear()
  }
  function unavailable() {
    stop()
    status(false)
    message('Audio unavailable · WAV export still works')
  }
  function play(cues,when) {
    if(!enabled||audio.state!=='running'||sources.size>=8) return
    const {left,right}=mix(cues,options())
    const buffer=audio.createBuffer(2,left.length,sampleRate)
    buffer.getChannelData(0).set(left)
    buffer.getChannelData(1).set(right)
    const source=audio.createBufferSource()
    source.buffer=buffer
    source.connect(audio.destination)
    source.onended=()=>{
      sources.delete(source)
      source.disconnect()
    }
    source.start(when)
    sources.add(source)
  }
  toggle.onclick=$('soundEnable').onclick=async()=>{
    stop()
    if(enabled) {
      status(false)
      try {await audio.suspend()} catch {message('Playback stopped')}
      return
    }
    const request=revision
    try {
      if(!audio||audio.state==='closed') audio=new AudioContext()
      audio.onstatechange=()=>{
        if(enabled&&audio.state!=='running') {
          stop()
          status(false)
        }
      }
      await audio.resume()
      if(request!==revision) return
      status(audio.state==='running')
      if(enabled) play([{kind:'gem',x:240,y:135,at:0}],audio.currentTime)
    } catch {if(request===revision) unavailable()}
  }

  function draw() {
    $('soundSave').disabled=!history.length
    $('soundReplay').disabled=!history.length||!enabled
    if(!panel.open) return
    const g=plot.getContext('2d'),config=options()
    const cue=history.at(-1)
    const {left,right}=cue?position(cue.x,cue.y,config):{left:0,right:0}
    $('soundReadout').textContent=cue?'Tick '+(cue.at+1)+' · '+cue.kind+' · ('+
      Math.round(cue.x)+', '+Math.round(cue.y)+') · L '+left.toFixed(2)+' / R '+right.toFixed(2):
      'Play to capture sound events, even while muted.'
    g.fillStyle='#10111c'
    g.fillRect(0,0,480,96)
    for(const [label,value,y,colour] of [['L',left,18,'#74dffc'],['R',right,44,'#bbf774']]) {
      g.fillStyle='#2d3041'
      g.fillRect(34,y-7,430,12)
      g.fillStyle=colour
      g.font='bold 14px monospace'
      g.fillText(label,11,y+4)
      g.fillRect(34,y-7,430*value,12)
    }
    g.fillStyle='#414358'
    g.fillRect(0,76,480,1)
    for(const [i,c] of history.entries()) {
      g.fillStyle=i===history.length-1?'#bbf774':'#858cb8'
      g.fillRect(Math.min(474,Math.max(0,c.x-3)),71,6,11)
    }
    if(config.spatial) {
      g.fillStyle='#fff'
      g.fillRect(Math.min(477,Math.max(0,config.listener-1)),63,3,27)
    }
    $('soundList').textContent=history.slice(-6).map(c=>(c.at+1)+' '+c.kind).join('  ·  ')
  }
  function controls() {
    const config=options()
    $('soundListener').disabled=!config.spatial
    for(const key of ['Volume','Listener']) {
      const input=$('sound'+key)
      input.style.setProperty('--fill',100*input.valueAsNumber/Number(input.max)+'%')
      $('sound'+key+'Value').value=input.value+(key==='Volume'?'%':' px')
    }
    draw()
  }
  for(const key of ['Volume','Listener','Spatial']) $('sound'+key).oninput=()=>{stop();controls()}
  panel.ontoggle=draw
  $('soundReplay').onclick=()=>{
    pause(true)
    try {play(clip(),audio.currentTime)} catch {unavailable()}
  }
  $('soundSave').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([wav(clip(),options())],{type:'audio/wav'}))
    link.download='2DLab-effects.wav'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  function emit(kind,x,y) {
    history.push({kind,x,y,at})
    while(history.length>32||at-history[0].at>=180) history.shift()
    draw()
    if(!enabled) return
    try {
      const now=audio.currentTime,rate=Number($('rate').value)
      const offset=at/(60*rate)
      if(!anchor||anchor.rate!==rate||anchor.base+offset<now||anchor.base+offset>now+.12)
        anchor={base:now+.015-offset,rate}
      play([{kind,x,y,at:0}],anchor.base+offset)
    } catch {unavailable()}
  }
  status(false)
  controls()
  return {
    stop,
    begin(tick) {at=tick;return emit},
    reset() {stop();history.length=0;draw()}
  }
}
