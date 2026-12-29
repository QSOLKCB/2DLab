import {scenes,replay} from '../../sdk/v1/index.mjs'

export function example(scene) {
  const inputs=Array.from({length:scene==='platformer'?447:240},(_,i)=>{
    if(scene==='platformer')
      return [14,56,99,157,204,247,300,350,392].includes(i+1)?{dx:1,a:true}:{dx:1}
    if(scene==='shooter') return {fire:true,dy:Math.floor((i+30)/60)%2?1:-1}
    if(scene==='rts') return i===0?{order:{tile:40}}:i===120?{order:{tile:22}}:{}
    if(scene==='tactics') {
      const tile=[82,70,71,46,49,36,24][i/32]
      return tile?{order:{tile}}:{}
    }
    return i<60?{dx:1}:i%30===0?{b:true}:{}
  })
  return replay.record(scene,inputs)
}

// Also shown as the portable client snippet. Keep the path and active input spans.
export function trace(project) {
  const run=replay.player(project)
  const game=scenes.create(project.scene,project.settings)
  const points=[]
  function track(state) {
    if(state.units) {
      const tile=state.units[0].at
      points.push([tile%13*40,Math.floor(tile/13)*30])
    } else {
      const {x,y}=state.player??state
      points.push([project.scene==='platformer'?x*480/1330:x,y,state.falls])
    }
  }
  track(game.state)
  for(const input of project.inputs) track(game.step(input))
  // Combine adjacent held inputs so a long recording needs one bar per span.
  const bars=[[],[],[]]
  project.inputs.forEach((v,i)=>{
    const active=[v.dx||v.dy||v.cx||v.cy,v.a||v.b||v.fire||v.order,v.guard]
    active.forEach((on,j)=>{
      if(!on) return
      const last=bars[j].at(-1)
      if(last?.[1]===i) last[1]++
      else bars[j].push([i,i+1])
    })
  })
  return {project,run,points,bars,title:game.title}
}

export function drawTrace(ctx,asset,t,guide,original) {
  const {run,points,bars,title}=asset
  const {state,stats}=run.seek(t)
  ctx.save()
  ctx.fillStyle='#0e1123eb'
  ctx.fillRect(0,0,512,288)
  ctx.font='bold 12px monospace'
  ctx.fillStyle='#e1e4ff'
  ctx.fillText(title,16,23)
  ctx.textAlign='right'
  ctx.fillStyle='#c2fa79'
  ctx.fillText(state.result||state.event||'Sample '+t+' / '+run.length,496,23)
  ctx.textAlign='left'
  if(guide) {
    ctx.fillStyle='#343956'
    for(let x=16;x<=496;x+=20) for(let y=40;y<=184;y+=12) ctx.fillRect(x,y,2,2)
  }
  function path(track,end,colour) {
    ctx.strokeStyle=colour
    ctx.beginPath()
    for(let i=0;i<=end;i++) {
      const [x,y,falls]=track[i]
      if(!i||falls!==track[i-1][2]) ctx.moveTo(16+x,40+y*.53)
      else ctx.lineTo(16+x,40+y*.53)
    }
    ctx.stroke()
  }
  ctx.lineWidth=2
  if(original) path(original.points,run.length,'#f9b762')
  path(points,run.length,'#636f98')
  path(points,t,'#76e8ff')
  const [x,y]=points[t]
  ctx.fillStyle='#c2fa79'
  ctx.fillRect(Math.round(12+x),Math.round(36+y*.53),9,9)
  ctx.font='11px monospace'
  const w=428/Math.max(1,run.length)
  for(const [j,label] of ['Motion','Action','Guard'].entries()) {
    const top=208+j*16
    ctx.fillStyle='#252842'
    ctx.fillRect(68,top,428,11)
    ctx.fillStyle=['#80cafa','#ef92ce','#ffd18d'][j]
    for(const [start,end] of bars[j])
      ctx.fillRect(68+start*w,top,Math.max(1,(end-start)*w),11)
    ctx.fillStyle='#111526'
    ctx.fillRect(16,top,48,11)
    ctx.fillStyle='#e0e3fb'
    ctx.fillText(label,17,top+10)
  }
  ctx.fillStyle='#c2fa79'
  ctx.fillRect(68+Math.round(w*t),202,2,54)
  ctx.fillText(Object.entries(stats).map(([k,v])=>k+' '+v).join('    '),16,275)
  ctx.restore()
  return state
}
