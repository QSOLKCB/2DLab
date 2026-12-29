import {W,H} from './graphics.mjs'

// Batch paired, full-scene renders. Keep the visible wipe and its pools intact.
export function particleBudget(root) {
  const output=root.querySelector('output'),save=root.querySelector('#saveBudget')
  let job=0,report
  function clear() {
    job++
    report=null
    output.textContent='60 pairs at one paused frame · CPU render time only'
    save.disabled=true
  }
  function view(settings) {
    const canvas=document.createElement('canvas')
    canvas.width=W
    canvas.height=H
    return {g:canvas.getContext('2d',{willReadFrequently:true}),settings:{...settings},times:[]}
  }
  function stats({settings,times,state}) {
    const sorted=times.slice().sort((a,b)=>a-b)
    return {settings,live:state?.live??0,dropped:state?.dropped??0,droppedTotal:state?.droppedTotal??0,
      weatherCount:state?.drops?.length??0,fragments:state?.fragments?.length??0,
      median:(sorted[29]+sorted[30])/2,p95:sorted[56],worst:sorted[59],samples:times}
  }
  function measure(scene,frame,a,b) {
    clear()
    const token=job,A=view(a),B=view(b),warmup=8
    let i=-warmup
    function render(side) {
      const start=performance.now()
      side.state=scene.render(side.g,frame,side.settings)
      if(i>=0) side.times.push(performance.now()-start)
    }
    function batch() {
      if(token!==job) return
      for(let j=0;j<4;j++,i++) {
        render(i%2?B:A)
        render(i%2?A:B)
      }
      if(i<60) {
        output.textContent='Measuring frame '+frame+' · '+Math.max(0,i)+' / 60 pairs'
        requestAnimationFrame(batch)
        return
      }
      report={frame,warmup,units:'ms per scene.render, CPU submission only',budget:1000/60,
        viewport:[innerWidth,innerHeight],canvas:[W,H],dpr:devicePixelRatio,agent:navigator.userAgent,
        threads:navigator.hardwareConcurrency,sprite:document.getElementById('actorSource').textContent.trim(),
        map:document.getElementById('coastSource').textContent.trim(),A:stats(A),B:stats(B)}
      const fmt=n=>n===0?'unresolved':n.toFixed(2)
      const row=(label,s)=>label+' '+[s.settings.effect,s.settings.second,s.settings.weather]
        .filter((v,i)=>!i||v&&v!=='off'&&v!=='clear').join('+')+'   '+[s.median,s.p95,s.worst].map(fmt).join(' / ')+' ms'
      output.textContent=['CPU median / p95 / worst · 60 pairs · 16.67 ms per tick',
        row('A',report.A),row('B',report.B)].join('\n')
      save.disabled=false
    }
    requestAnimationFrame(batch)
  }
  save.onclick=()=>{
    if(!report) return
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
    link.download='Harbour-budget-'+report.frame+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  clear()
  return {clear,measure}
}
