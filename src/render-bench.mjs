import {W,H} from './graphics.mjs'
import {box} from './pixels.mjs'
import {compare} from '../sdk/v1/renderer.mjs'

export const rendererDefaults={batch:'384',tint:'original'}
export const surfaces={tiles:'Tilemap',flat:'Full bitmap',webgl:'WebGL 2'}
export const rendererPanel={
  title:'Pier renderer',scope:'Pier draw calls',
  tip:'Pin A on Tilemap, then choose WebGL 2 for B. Change the batch size or palette. Check B compares the whole frame with a Canvas tilemap using B’s colours. Full bitmap uses the original palette.',
  controls:[
    ['surface','Pier source',surfaces],
    ['batch','Tiles per draw',{'1':'1 · individual','16':'16','64':'64','384':'384 · all'}],
    ['tint','Pier palette',{original:'Original',cool:'Lagoon',violet:'Orchid',mono:'Silver'}]
  ]
}

function target(options) {
  const canvas=document.createElement('canvas')
  canvas.width=W
  canvas.height=H
  return {options,ctx:canvas.getContext('2d',{willReadFrequently:true}),times:[]}
}
function stats(side) {
  const sorted=side.times.slice().sort((a,b)=>a-b)
  return {...side.info,samples:side.times,median:(sorted[11]+sorted[12])/2,p95:sorted[22],worst:sorted[23]}
}

export function renderBench() {
  const root=document.getElementById('renderBench'),output=root.querySelector('output')
  const check=document.getElementById('renderCheck'),save=document.getElementById('renderSave')
  let revision=0,report,busy=false
  function clear() {
    revision++
    busy=false
    report=null
    save.disabled=true
    output.textContent=''
  }
  function scope(c,text,pier,ref,settings) {
    const current=pier.info(settings)
    const row=(o,label,y,colour)=>{
      if(!o) return text('Pin A to compare pier draws',8,y)
      const {backend,calls}=pier.info(o)
      text(label+'  '+backend+' · '+calls+' draw'+(calls===1?'':'s'),8,y,colour)
      box(c,8,y+8,304,6,'#393a48')
      if(calls) box(c,8,y+8,Math.max(1,304*calls/384),6,colour)
    }
    row(ref,'A',20,'#86e8ff')
    row(settings,'B',67,'#c2fa79')
    const reason=current.reason||(ref&&pier.info(ref).reason)
    check.disabled=busy||current.backend!=='WebGL 2'
    if(!busy&&!report) output.textContent=reason?reason+' · Canvas tilemap fallback active.':
      check.disabled?'Choose WebGL 2 to compare B with Canvas.':'Check 24 pairs at one frame · Includes pixel readback.'
    return current.backend==='Bitmap'?'Cached bitmap · No tile draws':'B · 384 tiles · '+current.calls+' pier draw'+(current.calls===1?'':'s')
  }
  function measure(scene,frame,settings) {
    clear()
    busy=check.disabled=true
    const id=revision,warmup=4
    const cpu=target({...settings,surface:'tiles'}),gpu=target({...settings})
    let index=-warmup,difference
    function run(side) {
      const start=performance.now()
      scene.render(side.ctx,frame,side.options)
      const data=side.ctx.getImageData(0,0,W,H).data
      if(index>=0) side.times.push(performance.now()-start)
      side.info=scene.pier.info(side.options)
      return data
    }
    function pair() {
      if(id!==revision) return
      let a,b
      if(index%2) {b=run(gpu);a=run(cpu)}
      else {a=run(cpu);b=run(gpu)}
      if(gpu.info.backend!=='WebGL 2') {
        clear()
        output.textContent='WebGL 2 unavailable. Comparison cancelled.'
        return
      }
      if(index>=0) {
        const diff=compare(a,b,W)
        if(!difference||diff.changed>difference.changed) difference=diff
      }
      if(++index<24) {
        output.textContent='Comparing frame '+frame+' · '+Math.max(0,index)+' / 24'
        requestAnimationFrame(pair)
        return
      }
      report={frame,settings:{...settings},warmup,units:'ms per scene.render plus RGBA readback',
        viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,agent:navigator.userAgent,canvas:[W,H],
        sprite:document.getElementById('actorSource').textContent.trim(),
        terrain:document.getElementById('coastSource').textContent.trim(),
        canvas2d:stats(cpu),webgl2:stats(gpu),difference}
      const row=s=>s.backend+' · '+[s.median,s.p95,s.worst].map(t=>t.toFixed(2)).join(' / ')+' ms'
      const {changed,pixels,maxDelta,first}=difference
      output.textContent=['Frame '+frame+' · '+changed+' / '+pixels+' pixels differ · Max Δ '+maxDelta+
        (first?' · First ('+first.x+', '+first.y+')':''),
        'Median / p95 / worst · 24 pairs with readback',row(report.canvas2d),row(report.webgl2)].join('\n')
      busy=check.disabled=save.disabled=false
    }
    requestAnimationFrame(pair)
  }
  save.onclick=()=>{
    if(!report) return
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
    link.download='Harbour-render-'+report.frame+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  return {clear,scope,measure}
}
