import {renderBench,rendererDefaults,rendererPanel,surfaces} from './render-bench.mjs'
import {defaults as dockDefaults,experiment,setup,instruments} from './harbour-physics.mjs'
import {defaults as mixDefaults,validate,format} from '../sdk/v1/effects.mjs'
import {inspect,options,panel as mixPanel,emitters} from './effects-view.mjs'
import {particleBudget} from './particle-budget.mjs'
import {FixedClock} from '../vendor/time.mjs'
import {sampleSprite} from './sprites.mjs'
import {starter} from './terrain.mjs'
import {icon} from './icons.mjs'
import {box,line,layer} from './pixels.mjs'
import {harbour} from './harbour.mjs'
import {
  W,H,period,mod,offset,defaults as graphicsDefaults,tileBytes,tilePhase,waterShift,deckWidth,tile,deck,sea
} from './graphics.mjs'

const defaults={...graphicsDefaults,...mixDefaults,...dockDefaults,...rendererDefaults}
const $=id=>document.getElementById(id)
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on))
const experiments={
  effects:mixPanel,
  physics:experiment,
  renderer:rendererPanel,
  motion:{
    title:'Layer speeds',scope:'Layer offsets',
    tip:'Pause and step one frame. Subpixel motion is easiest to see on the hills with pixel snapping off.',
    controls:[
      ['clouds','Clouds',0,1,.125,'×'],['hills','Hills',0,1,.25,'×'],
      ['quay','Docks',0,2,.25,'×'],['pier','Pier',0,2,.25,'×'],['near','Foreground',0,3,.25,'×'],
      ['wrap','Wrap layers'],['snap','Pixel snapping']
    ]
  },
  bitmap:{
    title:'Courier bitmap',scope:'Pixel inspector',
    tip:'Tap an enlarged pixel to read its RGBA values. Try two bits per channel and toggle ordered dithering.',
    controls:[
      ['encoding','Source',{indexed:'Indexed',rgba:'RGBA'}],['scale','Sprite scale',.5,3,.25,'×'],
      ['bits','Bits per RGB channel',1,8,1,''],['dither','Ordered dithering'],
      ['cycle','Cycle palette'],['smooth','Smooth scaling']
    ]
  },
  tiles:{
    title:'Pier construction',scope:'Tile atlas',
    tip:'Turn on tile IDs to find repeated boards. The four glint tiles change every eight frames. Compare the same frame in both modes.',
    controls:[
      ['surface','Pier source',surfaces],
      ['waves','Animated water tiles'],['grid','Show tile IDs']
    ]
  },
  vector:{
    title:'Signal buoy',scope:'Path and bitmap',
    tip:'The left buoy uses curves drawn at the target size. The right uses a 24 × 32 raster. Freeze the rocking and inspect both at an angle.',
    controls:[
      ['beacon','Scene buoy',{path:'Vector path',raster:'Bitmap'}],['size','Buoy scale',.5,2,.1,'×'],
      ['angle','Rotation',-90,90,1,'°'],['bob','Wave motion']
    ]
  },
  particles:{
    title:'Particle engine',scope:'Pool occupancy',
    tip:'Pin A with the effect off, then add spray to B. Lower the limit to drop new particles. Rewind to repeat a burst. Wind adds ¼ px per tick per step.',
    controls:[
      ['effect','Effect',emitters],
      ['seed','Seed',0,9999,1,''],['limit','Particle limit',0,512,1,''],
      ['rate','Emission rate',0,16,1,'×'],['wind','Wind',-8,8,1,'']
    ]
  },
  raster:{
    title:'Scanline effects',scope:'Row offsets',
    tip:'Set displacement to zero for a still mirror. Perspective narrows the source span of each lower plank row, stretching it across the screen.',
    controls:[
      ['reflect','Water reflection'],['amplitude','Displacement',0,20,1,' px'],
      ['wavelength','Wavelength',4,64,1,' px'],['depth','Pier perspective',0,100,1,'%'],
      ['lines','CRT lines',0,80,1,'%']
    ]
  }
}
const fill=input=>input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%')
const bytes=n=>n.toLocaleString('en-US')+' B'

export function graphicsWorkshop(sources) {
  const screen=$('harbour'),g=screen.getContext('2d')
  const left=layer(W,H,()=>{}),a=left.getContext('2d')
  const scope=$('scope').getContext('2d')
  const clock=new FixedClock({step:1/60,maxFrame:.1,maxSteps:12})
  const settings={...defaults}
  let ref={...defaults},split=false,lens='motion',frame=0,scene,pixel,active=false
  let last=0,dirty=true
  const status=text=>{$('gfxStatus').textContent=text}

  const budget=particleBudget($('particleBench'))
  const renderer=renderBench()
  let revision=0
  function clearReports() {
    revision++
    budget.clear()
    renderer.clear()
  }
  $('renderCheck').onclick=()=>{
    pause(true)
    renderer.measure(scene,frame,settings)
  }
  $('measureBudget').onclick=()=>{
    pause(true)
    budget.measure(scene,frame,ref,settings)
  }

  function load({sprite=sampleSprite(),map=starter()}) {
    clearReports()
    scene=harbour(sprite,map,scene?.pier,()=>{clearReports();dirty=true})
    pixel=null
    $('actorSource').querySelector('span').textContent=sprite.name
    $('coastSource').querySelector('span').textContent=map.name
    dirty=true
  }
  $('useEdits').onclick=()=>{
    load(sources())
    status('Both views now use the latest workshop projects. Unopened workshops use their starters.')
  }
  $('portDefault').onclick=()=>{load({});status('Restored Relay Courier and Beacon Narrows.')}
  function pause(on) {
    if(!on) clearReports()
    clock.setPaused(on)
    last=performance.now()
    icon($('gfxPlay'),on?'play':'pause')
    $('gfxPlay').setAttribute('aria-label',on?'Play harbour':'Pause harbour')
  }
  function seek(n) {
    pause(true)
    clearReports()
    frame=mod(n,period)
    dirty=true
  }
  $('mixStorm').onclick=()=>{
    Object.assign(settings,mixDefaults,{effect:'spray',second:'sparks',delay:24,weather:'rain',
      density:6,wind:-5,ripples:true,smash:true,breakX:290})
    seek(124)
    panel('effects')
    status('Storm · Rewind to tick 111 to see the intact crate.')
  }
  $('mixJump').onclick=()=>seek(settings.breakAt)
  $('mixSave').onclick=()=>{
    pause(true)
    const data={format,frame,settings:options(settings)}
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data)+'\n'],{type:'application/json'}))
    link.download='Harbour.effects.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  $('mixOpen').onclick=()=>$('mixFile').click()
  $('mixFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file) return
    pause(true)
    const id=++revision
    try {
      if(file.size>16384) throw Error()
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      const mix=validate(JSON.parse(raw))
      if(id!==revision) return
      Object.assign(settings,mix.settings)
      seek(mix.frame)
      panel('effects')
      status('Effects loaded on B at tick '+mix.frame+'.')
    } catch {
      if(id===revision) status('Invalid effects mix (16 KiB maximum). Settings unchanged.')
    }
  }
  $('rigFirst').onclick=()=>{
    if(settings.rig==='off') return
    pause(true)
    const pair=['swing','transfer'].includes(settings.rig)
    for(let t=1;t<=600;t++) {
      const s=scene.dock.sample(settings,t)
      if(s.contacts.some(h=>pair?h.b!==null:h.closing>=15)) {
        seek(t)
        status('First '+(pair?'spool':'wall')+' impact in B at frame '+t+'. Step back to inspect the approach.')
        return
      }
    }
    status('No qualifying impact in the first 600 frames of B.')
  }
  $('rigSave').onclick=()=>{
    if(settings.rig==='off') return
    pause(true)
    const side=o=>o.rig==='off'?null:{rig:o.rig,world:setup(o),state:scene.dock.sample(o,frame)}
    const data={frame,hz:60,A:split?side(ref):null,B:side(settings)}
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    link.download='Harbour-physics-'+frame+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  $('gfxPlay').onclick=()=>pause(!clock.paused)
  $('gfxStart').onclick=()=>seek(0)
  $('gfxNext').onclick=()=>seek(frame+1)
  $('gfxPrev').onclick=()=>seek(frame-1)
  $('gfxTime').oninput=e=>seek(e.target.valueAsNumber)
  function compare(on) {
    split=on
    $('wipe').hidden=!on
    pressed($('gfxCompare'),on)
    dirty=true
  }
  $('pinA').onclick=()=>{
    clearReports()
    ref={...settings}
    compare(true)
    status('Pinned A on the left. Edit B on the right and drag the divider to compare.')
  }
  $('gfxCompare').onclick=()=>compare(!split)
  $('seam').oninput=()=>{dirty=true}
  $('gfxSave').onclick=()=>{
    if(dirty) draw()
    const filename='Ember-Harbour-'+String(frame).padStart(4,'0')+(split?'-AB':'')+'.png'
    screen.toBlob(blob=>{
      if(!blob) return status('PNG export failed.')
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download=filename
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    })
  }

  function dependencies() {
    $('mixJump').disabled=!settings.smash
    for(const [key,disabled] of [['delay',settings.second==='off'],['density',settings.weather==='clear'],
      ['breakAt',!settings.smash],['breakX',!settings.smash],['batch',settings.surface!=='webgl'],['tint',settings.surface==='flat'],
      ['cycle',settings.encoding==='rgba'],['dither',settings.bits===8],
      ['amplitude',!settings.reflect],['wavelength',!settings.reflect]]) {
      const input=$('fx-'+key)
      if(input) {
        input.disabled=disabled
        if(input.type==='checkbox') input.checked=!disabled&&settings[key]
      }
    }
  }
  function panel(name) {
    clearReports()
    $('renderBench').hidden=name!=='renderer'
    $('mixBench').hidden=name!=='effects'
    $('rigBench').hidden=name!=='physics'
    $('particleBench').hidden=name!=='particles'
    lens=name
    const {title,tip,scope:heading,controls}=experiments[name]
    $('gfxTitle').textContent=title
    $('gfxTip').textContent=tip
    $('scopeTitle').textContent=heading
    $('scope').setAttribute('aria-label',heading)
    $('scope').classList.toggle('inspect',name==='bitmap')
    for(const b of document.querySelectorAll('[data-lens]')) pressed(b,b.dataset.lens===name)
    const root=$('gfxControls')
    root.replaceChildren()
    for(const [key,text,low,high,step,unit] of controls) {
      const label=document.createElement('label')
      label.textContent=text
      const menu=typeof low==='object'
      const input=document.createElement(menu?'select':'input')
      input.id='fx-'+key
      input.setAttribute('aria-label',text)
      const output=document.createElement('output')
      if(menu) {
        for(const [value,name] of Object.entries(low)) input.add(new Option(name,value))
        input.value=settings[key]
      } else if(low===undefined) {
        input.type='checkbox'
        input.checked=settings[key]
      } else {
        input.type='range'
        input.min=low
        input.max=high
        input.step=step
        input.value=settings[key]
        label.append(output)
      }
      function update() {
        if(input.type!=='range') return
        output.value=settings[key]+unit
        input.setAttribute('aria-valuetext',output.value)
        fill(input)
      }
      update()
      input.oninput=()=>{
        clearReports()
        settings[key]=menu?input.value:input.type==='range'?input.valueAsNumber:input.checked
        if(key==='rig'&&settings.rig!=='off'&&!split) seek(0)
        update()
        dependencies()
        dirty=true
      }
      label.append(input)
      root.append(label)
    }
    dependencies()
    dirty=true
  }
  for(const b of document.querySelectorAll('[data-lens]')) b.onclick=()=>panel(b.dataset.lens)
  $('gfxReset').onclick=()=>{
    if(lens==='effects') Object.assign(settings,mixDefaults)
    for(const [key] of experiments[lens].controls) settings[key]=defaults[key]
    panel(lens)
  }

  function detail(A,B) {
    const c=scope,o=settings
    c.imageSmoothingEnabled=false
    c.font='12px monospace'
    const text=(s,x,y,colour='#dedeee')=>{c.fillStyle=colour;c.fillText(s,x,y)}
    box(c,0,0,320,100,'#12131e')
    let readout
    if(lens==='motion') {
      experiments.motion.controls.slice(0,5).forEach(([key,name],i)=>{
        const x=offset(frame,o[key],o),y=i*18+14
        text(name,8,y+3)
        box(c,96,y-1,145,2,'#33384d')
        box(c,96+142*x/1024,y-4,4,8,i<2?'#ceadfc':i<4?'#66dcca':'#d6fa83')
        text(x.toFixed(2),253,y+3,'#c6ef98')
      })
      readout='Camera '+frame+' px · '+(o.wrap?'1,024 px wrap':'512 px limit')
    } else if(lens==='bitmap') {
      const {size,bytes:counts,indexed}=scene.source
      const {image,index,pixels}=scene.character(frame,o)
      for(let i=0;i<12;i++) for(let j=0;j<12;j++)
        box(c,2+i*8,2+j*8,8,8,(i+j)%2?'#313449':'#202339')
      c.drawImage(image,2,2,96,96)
      const {x,y}=pixel??{x:size/2,y:size/2}
      const p=y*size+x
      c.strokeStyle='#bafd71'
      c.strokeRect(2+x*96/size,2+y*96/size,96/size,96/size)
      text(size+' × '+size+'    Frame '+(index+1),110,20)
      text('X '+x+'   Y '+y+(o.encoding==='indexed'?'   Index '+indexed[index][p]:''),110,42,'#c8fa8d')
      text('RGBA  '+pixels.slice(p*4,p*4+4).join(' '),110,63)
      text('Loop  '+bytes(counts[o.encoding]),110,85)
      readout='Indexed '+bytes(counts.indexed)+' · RGBA '+bytes(counts.rgba)
    } else if(lens==='tiles') {
      for(let i=0;i<16;i++) {
        const x=8+(i%8)*39,y=5+Math.floor(i/8)*48
        box(c,x,y,32,32,'#265375')
        c.drawImage(scene.bank,i*tile,0,tile,tile,x,y,32,32)
        text(i.toString(16).toUpperCase(),x+13,y+43,i===tilePhase(frame,o.waves)?'#c2fa79':'#c8c7d6')
      }
      const b=tileBytes()
      readout='Atlas + IDs '+bytes(b.atlas+b.indices)+' · Flat '+bytes(b.flat)
    } else if(lens==='renderer') {
      readout=renderer.scope(c,text,scene.pier,split?ref:null,settings)
    } else if(lens==='physics') {
      readout=instruments(c,text,o,frame,scene.dock,split?ref:null)
    } else if(lens==='effects') {
      readout=inspect(c,text,A,B,split)
    } else if(lens==='particles') {
      A=A?.primary??A
      B=B?.primary??B
      function row(label,s,state,y,colour) {
        const live=state?.live??0
        text(label+'  '+s.effect+'   '+live+' / '+s.limit+' live',8,y,colour)
        box(c,8,y+7,304,6,'#34344a')
        if(live) box(c,8,y+7,304*live/s.limit,6,colour)
        text('Dropped '+(state?.dropped??0)+' now · '+(state?.droppedTotal??0)+' total',8,y+28)
      }
      if(split) row('A',ref,A,15,'#78e5ff')
      else text('Compare to show pinned A',8,29)
      row('B',o,B,65,'#c4ff78')
      readout='B · '+(B?.live??0)+' live · '+(B?.spawned??0)+' new · '+(B?.droppedTotal??0)+' dropped'
      $('scope').setAttribute('aria-label',split?'A '+(A?.live??0)+' live, '+(A?.droppedTotal??0)+' dropped. '+readout:readout)
    } else if(lens==='vector') {
      for(const x of [80,240]) {
        scene.paintBuoy(c,x,51,1.46*o.size,x===80?'path':'raster',frame,o)
      }
      box(c,160,0,1,100,'#35374c')
      readout='Vector path                24 × 32 bitmap'
    } else {
      const rows=deck-sea
      box(c,160,0,1,rows,'#635777')
      for(let i=0;i<rows;i++) {
        const x=160+4*waterShift(i,frame,o)
        line(c,160,i,x,i,'#256273')
        box(c,x,i,2,1,'#74ffea')
      }
      for(let j=0;j<tile;j++) {
        const width=deckWidth(j,o)*.45
        box(c,160-width/2,j+78,width,1,'#edac6a')
      }
      readout='Water offset ×4 · Deck '+deckWidth(tile-1,o)+' → 512 px'
    }
    if($('measurement').textContent!==readout) $('measurement').textContent=readout
  }
  $('scope').onpointerdown=e=>{
    if(lens!=='bitmap') return
    const rect=$('scope').getBoundingClientRect()
    const u=((e.clientX-rect.left)*320/rect.width-2)/96,v=((e.clientY-rect.top)*100/rect.height-2)/96
    if(u<0||v<0||u>=1||v>=1) return
    pixel={x:Math.floor(u*scene.source.size),y:Math.floor(v*scene.source.size)}
    pause(true)
    dirty=true
  }
  function draw() {
    const B=scene.render(g,frame,settings)
    let A
    if(split) {
      const x=$('seam').valueAsNumber
      A=scene.render(a,frame,ref)
      if(x) g.drawImage(left,0,0,x,H,0,0,x,H)
    }
    detail(A,B)
    $('gfxTime').value=frame
    fill($('gfxTime'))
    $('gfxFrame').value='F '+String(frame).padStart(4,'0')
    dirty=false
  }
  function advance(now) {
    const rate=Number($('gfxRate').value)
    if(!clock.paused) {
      clock.advance(Math.max(0,now-last)/1000,()=>{
        frame=mod(frame+Math.sign(rate),period)
        dirty=true
      },Math.abs(rate))
    }
    last=now
    if(dirty) draw()
  }
  function key(e) {
    if(e.metaKey||e.ctrlKey||e.altKey||$('graphicsHelp').open||e.target.matches('input,select')) return
    if(e.code==='Space'&&!e.target.matches('button')) {
      e.preventDefault()
      if(!e.repeat) pause(!clock.paused)
    }
    if(e.code==='ArrowLeft'||e.code==='ArrowRight') {
      e.preventDefault()
      seek(frame+(e.code==='ArrowLeft'?-1:1))
    }
  }
  window.addEventListener('blur',()=>{if(active) pause(true)})
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden) pause(true)})
  return {
    enter() {
      if(!scene) {
        load({})
        panel(lens)
        pause(matchMedia('(prefers-reduced-motion: reduce)').matches)
      }
      active=true
      draw()
    },
    leave(){clearReports();active=false;pause(true);$('graphicsHelp').close()},
    key,advance
  }
}
