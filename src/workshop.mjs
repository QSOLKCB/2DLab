import {director} from './director.mjs'
import {
  SPRITE_KINDS,SPRITE_MAX_BYTES,serializeSpriteProject,
  setSpriteDuration,setSpritePalette,buildSpriteAtlas
} from '../vendor/sprite2d.mjs'
import {
  editor,newSprite,sampleSprite,schemes,hex,rgb,recolour,swap,nudge,flipPixels,withPixels
} from './sprites.mjs'
import {animation,bitmap,paintBoard,preview,thumbnail} from './sprite-view.mjs'
import {drawing} from './sprite-input.mjs'
import {icon} from './icons.mjs'

const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
function save(filename,blob) {
  const a=document.createElement('a')
  a.download=filename
  a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

export function workshop(tryInGame) {
  const model=editor()
  let clip,visible=false,playing=true,origin=0,shown=-1,selected=9,swapping=false
  const motion=director(()=>clip,json)
  let importing=false,position=0
  $('openDirector').onclick=()=>{suspend();motion.open()}
  const phases=['idle','rise','fall']
  const scrub=$('celScrub')
  const opacity=()=>$('onion').checked?Number($('opacity').value)/100:0
  function thumbnails() {
    for(const [i,button] of Array.from($('film').children).entries())
      thumbnail(button.firstChild,clip,i,opacity(),$('footGuide').checked)
  }
  function clearPoses() {
    for(const phase of phases) $(phase+'Pose').value=''
  }
  function packing() {
    return {columns:Number($('sheetColumns').value),padding:Number($('sheetPad').value)}
  }
  function sheetSize() {
    const {columns,padding}=packing(),count=model.project.frames.length
    const stride=model.project.recipe.size+2*padding
    const width=Math.min(count,columns)*stride,height=Math.ceil(count/columns)*stride
    const oversized=width>1024||height>1024
    $('sheetPNG').disabled=$('atlasJSON').disabled=oversized
    $('sheetSize').textContent=width+' × '+height+' px'+(oversized?
      ' · Limit 1024 px per side. Use 4 columns or zero padding.':'')
  }
  for(const [key,min,max,value] of [['sheetColumns',1,16,4],['sheetPad',0,8,1]]) {
    for(let i=min;i<=max;i++) $(key).append(new Option(i,i))
    $(key).value=value
    $(key).onchange=sheetSize
  }
  const pen=drawing(model,{colour:()=>selected,pick,change,repaint})
  const palette=()=>model.project.recipe.palette

  function status(text,error=false) {
    $('workStatus').textContent=text
    $('workStatus').classList.toggle('error',error)
    if(error) {
      $('notice').textContent=text
      setTimeout(()=>{if($('notice').textContent===text) $('notice').textContent=''},4200)
    }
  }
  function repaint(draft) {
    paintBoard($('pixels'),model.project,model.frame,clip,draft,opacity())
  }
  function show(index) {
    const buttons=$('film').children
    buttons[shown]?.classList.remove('playing')
    const bars=$('holds').children
    bars[shown]?.classList.remove('current')
    bars[index].classList.add('current')
    shown=index
    buttons[index].classList.toggle('playing',playing)
    $('playhead').textContent=pad(index+1)+' / '+pad(buttons.length)
    preview($('preview'),clip,index,$('backdrop').value==='skyline',$('footGuide').checked)
  }
  function readTime(ms,tick) {
    position=ms%clip.clock.total
    scrub.value=Math.floor(position)
    scrub.setAttribute('aria-valuetext',Number(position.toFixed(2))+' milliseconds')
    scrub.style.setProperty('--fill',position/clip.clock.total*100+'%')
    $('sampleTime').textContent=(tick===undefined?'':'Tick '+tick+' · ')+Number(position.toFixed(2))+' ms'
    const {index,elapsed,remaining}=clip.clock.inspect(ms)
    $('celTime').textContent=Math.floor(elapsed)+' ms in · '+Math.ceil(remaining)+' ms left · foot y '+clip.baseline
    return index
  }
  function startAt(index) {
    const ms=clip.spans[index].start
    origin=performance.now()-ms
    readTime(ms)
    show(index)
  }
  function playback(on) {
    playing=on
    icon($('animate'),on?'pause':'play')
    $('animate').setAttribute('aria-label',on?'Pause animation':'Play animation')
    if(on) origin=performance.now()-position
    show(shown)
  }
  function advance(now) {
    if(visible) motion.advance(now)
    if(!playing || !visible) return
    const index=readTime(Math.max(0,now-origin))
    if(index!==shown) show(index)
  }
  $('animate').onclick=()=>playback(!playing)
  function seek(ms,tick) {
    if(playing) playback(false)
    pen.cancel()
    const index=clip.clock.at(ms)
    if(index!==model.frame) {
      model.select(index)
      timeline(false)
      repaint()
    }
    show(readTime(ms,tick))
  }
  scrub.oninput=()=>seek(scrub.valueAsNumber)
  for(const edge of ['first','last']) $(edge+'CelTick').onclick=()=>{
    const tick=clip.spans[model.frame][edge]
    seek(tick*1000/60,tick)
  }
  $('footGuide').onchange=()=>{show(shown);thumbnails()}
  $('backdrop').onchange=()=>show(shown)
  $('onion').onchange=()=>{
    $('opacity').disabled=!$('onion').checked
    thumbnails()
    repaint()
  }
  $('opacity').oninput=()=>{
    thumbnails()
    $('opacity').style.setProperty('--fill',(($('opacity').value-10)/80)*100+'%')
    repaint()
  }
  $('grid').onclick=()=>{
    const active=$('paper').classList.toggle('grid')
    $('grid').setAttribute('aria-pressed',String(active))
  }
  $('paper').classList.add('grid')

  function timeline(rebuild=true) {
    const {project,frame}=model, count=project.frames.length
    const strip=$('film')
    const scroll=strip.scrollLeft
    if(rebuild) {
      scrub.max=clip.clock.total-1
      sheetSize()
      $('holds').replaceChildren(...project.frames.map(f=>{
        const bar=document.createElement('i')
        bar.style.flex=f.durationMs
        return bar
      }))
      for(const phase of phases) {
        const field=$(phase+'Pose'),value=field.value
        if(field.options.length===count+1) continue
        field.replaceChildren(new Option('Loop',''),...clip.spans.map(s=>new Option(s.index+1,s.index)))
        field.value=Number(value)<count?value:''
      }
      $('countTag').textContent=count+(count===1?' frame':' frames')+' · '+clip.clock.total+' ms'
    }
    $('duration').value=project.frames[frame].durationMs
    $('earlier').disabled=frame===0
    $('later').disabled=frame===count-1
    $('duplicate').disabled=$('addFrame').disabled=count===16
    $('removeFrame').disabled=count===1
    while(strip.children.length>count) strip.lastElementChild.remove()
    project.frames.forEach((f,i)=>{
      let button=strip.children[i]
      if(!button) {
        button=document.createElement('button')
        button.className='cel'
        button.onclick=()=>{
          pen.cancel()
          model.select(i)
          timeline(false)
          repaint()
        }
        strip.append(button)
      }
      button.setAttribute('aria-pressed',String(i===frame))
      if(!rebuild) return
      const {first,last}=clip.spans[i]
      button.setAttribute('aria-label','Frame '+(i+1)+', '+f.durationMs+' milliseconds, ticks '+first+' to '+last)
      const thumb=document.createElement('canvas')
      thumb.className='checker'
      const info=document.createElement('span')
      info.textContent=pad(i+1)+' · '+f.durationMs+'ms\nT'+first+'–'+last
      button.replaceChildren(thumb,info)
    })
    if(rebuild) thumbnails()
    strip.scrollLeft=scroll
    const current=strip.children[frame].getBoundingClientRect(), view=strip.getBoundingClientRect()
    if(current.left<view.left) strip.scrollLeft+=current.left-view.left-10
    if(current.right>view.right) strip.scrollLeft+=current.right-view.right+10
    startAt(frame)
  }
  function pick(index) {
    selected=index
    swapping=false
    const col=palette()[index]
    $('paintColour').value=$('hex').value=hex(col)
    $('alpha').value=col[3]
    for(const id of ['paintColour','hex','alpha','swap']) $(id).disabled=index===0
    $('swap').setAttribute('aria-pressed','false')
    $('selection').textContent=index===0?'Index 0 is locked to transparent black.':
      'Index '+index+' · '+palette().length+' entries · shared by all frames'
    Array.from($('swatches').children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  }
  function swatches() {
    const root=$('swatches')
    while(root.children.length>palette().length) root.lastElementChild.remove()
    palette().forEach((c,i)=>{
      let btn=root.children[i]
      if(!btn) {
        btn=document.createElement('button')
        btn.className='swatch checker'
        btn.append(document.createElement('span'))
        btn.onclick=()=>{
          if(swapping && i && i!==selected) change(()=>model.commit(swap(model.project,selected,i)))
          else {
            pick(i)
            if(pen.tool!=='fill') pen.choose('pencil')
          }
        }
        root.append(btn)
      }
      btn.title=i?'Colour '+i+' · '+hex(c)+' · alpha '+c[3]:'Transparent'
      btn.setAttribute('aria-label',btn.title)
      btn.firstElementChild.style.backgroundColor='rgba('+c.slice(0,3).join(',')+','+c[3]/255+')'
    })
    $('addColour').disabled=palette().length===16
    pick(Math.min(selected,palette().length-1))
  }
  $('swap').onclick=()=>{
    if(swapping) return pick(selected)
    swapping=true
    $('swap').setAttribute('aria-pressed','true')
    $('selection').textContent='Choose a second colour to swap with index '+selected+'.'
  }
  for(const scheme of Object.keys(schemes)) $('scheme').add(new Option(scheme,scheme))
  $('scheme').onchange=()=>{
    const scheme=$('scheme').value
    if(scheme) change(()=>model.commit(recolour(model.project,scheme)))
    $('scheme').value=''
  }
  function colourEdit(value,alpha) {
    if(!/^#?[\da-f]{6}$/i.test(value) || !Number.isInteger(alpha) || alpha<0 || alpha>255) {
      pick(selected)
      return status('Use six hex digits and alpha from 0 to 255.',true)
    }
    const colors=palette().slice()
    colors[selected]=[...rgb(value),alpha]
    change(()=>model.commit(setSpritePalette(model.project,colors)))
  }
  $('paintColour').onchange=e=>colourEdit(e.target.value,palette()[selected][3])
  $('hex').onchange=e=>colourEdit(e.target.value,palette()[selected][3])
  $('alpha').onchange=e=>colourEdit(hex(palette()[selected]),e.target.valueAsNumber)
  $('addColour').onclick=()=>{
    change(()=>model.commit(setSpritePalette(model.project,[...palette(),[255,255,255,255]])))
    pick(palette().length-1)
  }

  function refresh() {
    const {project}=model
    clip=animation(project)
    $('spriteName').value=project.name
    $('licence').value=project.license
    $('sizeTag').textContent=project.recipe.size+' × '+project.recipe.size
    $('dirty').hidden=!model.dirty
    $('undo').disabled=!model.canUndo
    $('redo').disabled=!model.canRedo
    swatches()
    timeline()
    repaint()
  }
  function change(apply) {
    pen.cancel()
    const size=model.project.recipe.size
    try {
      apply()
      refresh()
      if(size!==model.project.recipe.size) pen.layout()
      status(model.dirty?'Unsaved changes · Save project before closing this tab.':'Project ready')
    } catch(error) {
      refresh()
      status(error.message,true)
    }
  }
  for(const button of document.querySelectorAll('[data-nudge]')) button.onclick=()=>change(()=>{
    model.commit(nudge(model.project,model.frame,...button.dataset.nudge.split(',').map(Number)))
  })
  $('matchDuration').onclick=()=>change(()=>{
    const p=model.project,durationMs=p.frames[model.frame].durationMs
    model.commit({...p,frames:p.frames.map(f=>({...f,durationMs}))})
  })
  $('undo').onclick=()=>change(model.undo)
  $('redo').onclick=()=>change(model.redo)
  $('addFrame').onclick=()=>change(()=>model.insert(true))
  $('duplicate').onclick=()=>change(()=>model.insert(false))
  $('removeFrame').onclick=()=>change(model.remove)
  $('earlier').onclick=()=>change(()=>model.move(-1))
  $('later').onclick=()=>change(()=>model.move(1))
  $('flipX').onclick=()=>change(()=>model.commit(flipPixels(model.project,model.frame,false)))
  $('flipY').onclick=()=>change(()=>model.commit(flipPixels(model.project,model.frame,true)))
  $('clearFrame').onclick=()=>change(()=>model.commit(withPixels(model.project,model.frame,
    Array(model.project.recipe.size**2).fill(0))))
  $('duration').onchange=e=>change(()=>model.commit(setSpriteDuration(model.project,model.frame,e.target.valueAsNumber)))
  $('spriteName').onchange=e=>change(()=>model.commit({...model.project,name:e.target.value.trim()}))
  $('licence').onchange=e=>change(()=>model.commit({...model.project,license:e.target.value}))

  // A slow local file read cannot silently overwrite newer artwork.
  $('openProject').onclick=()=>$('spriteFile').click()
  $('spriteFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file || importing) return
    const initial=model.project
    importing=$('openProject').disabled=true
    try {
      if(file.size>SPRITE_MAX_BYTES) throw new Error('Use a sprite project up to 256 KiB.')
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if(initial!==model.project || pen.active || !visible) throw new Error('Project changed. Open the file again.')
      model.open(raw)
      clearPoses()
      refresh()
      pen.layout()
      status('Opened VANILLAJS sprite project.')
    } catch(error) {
      status(error instanceof SyntaxError?'Invalid JSON. Your work is unchanged.':error.message,true)
    } finally {
      importing=$('openProject').disabled=false
    }
  }
  for(const kind of SPRITE_KINDS) $('generators').append(new Option(kind[0].toUpperCase()+kind.slice(1),kind))
  $('newProject').onclick=()=>$('newSprite').showModal()
  $('cancelNew').onclick=()=>$('newSprite').close()
  function templateControls() {
    const kind=$('template').value
    const sample=['courier','ship'].includes(kind)
    $('recipe').disabled=$('recipe').hidden=sample
    $('seed').disabled=$('symmetry').disabled=kind==='blank'
  }
  $('template').onchange=templateControls
  templateControls()
  $('creation').onsubmit=e=>{
    e.preventDefault()
    const kind=$('template').value
    change(()=>{
      const next=['courier','ship'].includes(kind)?sampleSprite(kind):newSprite({
        kind,name:'Untitled '+(kind==='blank'?'sprite':kind),size:Number($('newSize').value),
        seed:kind==='blank'?0:$('seed').valueAsNumber,frameCount:$('newFrames').valueAsNumber,
        symmetry:kind!=='blank' && $('symmetry').checked,license:'OWNER-LOCAL-ONLY'
      })
      model.commit(next,0)
      clearPoses()
      selected=kind==='courier'?9:5
      pen.choose('pencil')
      $('newSprite').close()
    })
  }
  function filename() {
    return model.project.name.replace(/[^a-z0-9_-]+/gi,'-').slice(0,64)||'sprite'
  }
  function json(suffix,raw) {
    save(filename()+suffix,new Blob([raw],{type:'application/json'}))
  }
  $('saveProject').onclick=()=>{
    json('.sprite.json',serializeSpriteProject(model.project))
    model.markSaved()
    $('dirty').hidden=true
    status('Editable project exported.')
  }
  function png(canvas,suffix) {
    const name=filename()+suffix
    canvas.toBlob(blob=>{
      if(blob) save(name,blob)
      else status('PNG export failed.',true)
    })
  }
  $('framePNG').onclick=()=>png(clip.frames[model.frame],'-frame-'+(model.frame+1)+'.png')
  $('sheetPNG').onclick=()=>{
    const {metadata,rgba}=buildSpriteAtlas(model.project,packing())
    png(bitmap(metadata.width,metadata.height,rgba),'-sheet.png')
  }
  $('atlasJSON').onclick=()=>json('-atlas.json',JSON.stringify(buildSpriteAtlas(model.project,packing()).metadata)+'\n')
  $('trySprite').onclick=()=>{
    const poses={}
    for(const phase of phases) {
      const value=$(phase+'Pose').value
      if(value!=='') poses[phase]=Number(value)
    }
    tryInGame(animation(model.project,poses),model.project.name)
  }

  function key(e) {
    if(document.querySelector('dialog[open]') || e.altKey) return
    if(e.target.matches('input[type=text],input[type=number]') && e.key==='Enter') {
      e.target.blur()
      return
    }
    if(e.target.matches('input,select,textarea')) return
    if(e.code==='Escape') {
      pen.cancel()
      pick(selected)
      return
    }
    if(pen.active) return
    if(e.ctrlKey || e.metaKey) {
      if(e.code==='KeyZ') {
        e.preventDefault()
        $(e.shiftKey?'redo':'undo').click()
      }
      return
    }
    const name={KeyB:'pencil',KeyE:'eraser',KeyF:'fill',KeyI:'sample',KeyH:'pan'}[e.code]
    if(name) pen.choose(name)
    if(e.code==='KeyG' && !e.repeat) $('grid').click()
    if(e.code==='KeyD' && !e.repeat) $('duplicate').click()
  }
  function suspend() {
    motion.suspend()
    pen.cancel()
    if(playing) playback(false)
  }
  window.addEventListener('blur',()=>{if(visible) suspend()})
  document.addEventListener('visibilitychange',()=>{if(visible && document.hidden) suspend()})
  window.addEventListener('beforeunload',e=>{
    if(model.dirty) {e.preventDefault();e.returnValue=true}
  })
  return {
    get project(){return model.project},
    enter() {
      visible=true
      refresh()
      pen.layout()
    },
    leave() {
      visible=false
      motion.close()
      suspend()
      $('newSprite').close()
      $('workHelp').close()
    },
    key,advance
  }
}
