import {labs,initialise,tick} from './labs.mjs'
import {roofs,run} from './platform.mjs'

const lab=labs.find(l=>l.id==='platformer')

// Intersection of the moving foot segment with a one-way roof at crossing time.
// The game instead samples x at the end of the step. Never resolve from this result.
export function crossing(x,y,endX,endY) {
  if(![x,y,endX,endY].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6)) throw new RangeError('Invalid segment')
  if(endY<=y) return null
  let hit=null
  roofs.forEach(([left,top,width],i)=>{
    if(top<y||top>endY) return
    const fraction=(top-y)/(endY-y)
    const centre=x+(endX-x)*fraction
    if(centre>=left-4 && centre<left+width+4 && (!hit||fraction<hit.fraction))
      hit={roof:i+1,fraction,x:centre}
  })
  return hit
}

export function replay(inputs,start=initialise(lab)) {
  if(!Array.isArray(inputs)||inputs.length>600) throw new RangeError('Expected up to 600 ticks')
  const s=structuredClone(start), rows=[]
  let probe,pending
  const observed={...lab,update:(state,input,opt)=>run(state,input,opt,probe)}
  for(const entry of inputs) {
    const {dx,a,grace,buffer}=entry??{}
    if(![-1,0,1].includes(dx)||typeof a!=='boolean'||
      ![grace,buffer].every(v=>Number.isInteger(v)&&v>=0&&v<=12))
      throw new RangeError('Invalid Relay input at '+(rows.length+1))
    if(s.result) break
    const {x,y,vx,vy,grounded,grace:late,queued}=s
    probe={checks:0,roof:null,accepted:null}
    // Each entry is a sampled game tick, including neutral axes after cancellation.
    s.started=true
    tick(observed,s,{grace,buffer},{dx,a})
    const sweep=crossing(x,y,probe.x,probe.y)
    const reset=s.event==='fall'
    const row={tick:s.tick,input:{dx,a,grace,buffer},late,queued,...probe,sweep,
      landing:!!probe.roof&&(!grounded||!!probe.accepted),
      ax:reset?null:s.vx-vx,ay:reset?null:s.vy-vy,state:structuredClone(s)}
    rows.push(row)
    if(a) {
      if(pending) pending.outcome='Replaced on '+row.tick
      pending=row
    }
    if(a||queued) {
      row.decision=probe.accepted?'Accepted · '+probe.accepted:
        reset?'Lost on respawn':s.queued?'Waiting · no support':'Expired · no support'
      if(!s.queued && pending) {
        pending.outcome=row.decision+' on '+row.tick
        pending=null
      }
    }
  }
  return rows
}
