import {patterns} from '../../sdk/v1/index.mjs'

export const colours={spiral:'#ff618c',fan:'#ffae67',corridor:'#48e4ff',bloom:'#ffdf73'}

export function drawReplay(ctx,run,tick) {
  for(const shot of run.frames[tick]) {
    const [x,y]=patterns.position(shot,tick)
    ctx.fillStyle=colours[shot.kind]
    ctx.beginPath()
    ctx.arc(x,y,shot.r,0,2*Math.PI)
    ctx.fill()
    ctx.fillStyle='#fffae4'
    ctx.fillRect(Math.round(x)-1,Math.round(y)-1,2,2)
  }
  const [x,y]=run.route[tick]
  const hit=run.stats.trace[tick]?.gap<=0
  ctx.fillStyle=hit?'#ff5c69':'#c3fa72'
  ctx.fillRect(x-3,y-3,6,6)
  ctx.strokeStyle=ctx.fillStyle
  ctx.beginPath()
  ctx.arc(x,y,10,0,2*Math.PI)
  ctx.stroke()
  return run.frames[tick].length
}
