import {routingGraph} from '../../src/routing-graph.mjs'
import {act,copy,living,onZone,teams} from '../../src/tactical.mjs'
import {recommendations,decide,doctrines} from '../../src/tactical-ai.mjs'
export {create as battle} from '../../src/tactical.mjs'

// Search (tick,cell), including waits. Earlier arrivals reserve their goal
// through the horizon. Following a vacating scout is legal, swapping is not.
function path(edges,start,goal,horizon,reserved) {
  const n=edges.length
  const parent=new Int32Array(n*(horizon+1)).fill(-1)
  const queue=[start]
  let last=-1
  for(const p of reserved) for(let t=0;t<=horizon;t++)
    if(p[t]===goal) last=t
  for(let k=0;k<queue.length;k++) {
    const key=queue[k],at=key%n,t=Math.floor(key/n)
    if(at===goal&&t>last) {
      const cells=Array(horizon+1).fill(goal)
      for(let i=t,v=key;i>=0;i--,v=parent[v]) cells[i]=v%n
      return {cells,arrival:t}
    }
    if(t===horizon) continue
    for(const to of [...edges[at],at]) {
      const next=(t+1)*n+to
      if(parent[next]!==-1) continue
      if(reserved.some(p=>p[t+1]===to||(p[t]===to&&p[t+1]===at))) continue
      parent[next]=key
      queue.push(next)
    }
  }
  return null
}

// A priority order can fail when both agents must yield. On small graphs
// search pairs of positions, including moves away from an occupied goal.
function joint(edges,[a,b],[x,y],limit) {
  const n=edges.length,start=a*n+b
  const parent=new Int32Array(n*n).fill(-1)
  const depth=new Int32Array(n*n)
  const queue=[start]
  parent[start]=start
  for(let i=0;i<queue.length;i++) {
    const pair=queue[i],left=Math.floor(pair/n),right=pair%n
    if(left===x&&right===y) {
      const paths=[[],[]]
      for(let v=pair;;v=parent[v]) {
        paths[0].push(Math.floor(v/n))
        paths[1].push(v%n)
        if(v===start) break
      }
      const arrivals=paths.map(path=>{
        path.reverse()
        let t=path.length-1
        while(t>0&&path[t-1]===path[t]) t--
        return t
      })
      return {duration:depth[pair],paths,arrivals,first:null}
    }
    if(depth[pair]===limit) continue
    for(const u of [...edges[left],left]) for(const v of [...edges[right],right]) {
      const next=u*n+v
      if(u===v||(u===right&&v===left)||parent[next]!==-1) continue
      parent[next]=pair
      depth[next]=depth[pair]+1
      queue.push(next)
    }
  }
  return null
}

export function convoy(edges,starts,goals,horizon=48) {
  routingGraph(edges,starts,goals)
  if(!Number.isInteger(horizon)||horizon<0||horizon>96) throw new RangeError('Expected 0–96 steps.')
  const direct=starts.map((v,i)=>path(edges,v,goals[i],horizon,[]))
  if(direct.includes(null)) return null
  let conflicts=0
  for(let t=1;t<=horizon;t++) for(let i=0;i<starts.length;i++) for(let j=0;j<i;j++) {
    const a=direct[i].cells,b=direct[j].cells
    if(a[t]===b[t]||(a[t]===b[t-1]&&b[t]===a[t-1])) conflicts++
  }
  const independent=direct.map(r=>r.cells.slice(0,r.arrival+1))
  for(let first=0;first<starts.length;first++) {
    const reserved=[],routes=[]
    for(let j=0;j<starts.length;j++) {
      const i=(first+j)%starts.length
      const result=reserved.length?path(edges,starts[i],goals[i],horizon,reserved):direct[i]
      if(!result) break
      routes[i]=result
      reserved.push(result.cells)
    }
    if(reserved.length===starts.length) {
      const duration=Math.max(...routes.map(r=>r.arrival))
      return {duration,conflicts,first,arrivals:routes.map(r=>r.arrival),
        paths:routes.map(r=>r.cells.slice(0,duration+1)),independent}
    }
  }
  if(starts.length===2&&edges.length<=64) {
    const pair=joint(edges,starts,goals,horizon)
    if(pair) return {...pair,conflicts,independent}
  }
  return null
}

// Synchronous behaviour tree. Validate skipped branches too, including cycles.
export function behaviour(root,facts) {
  let count=0
  function check(node,depth) {
    if(++count>128||depth>16||!node||typeof node!=='object'||Array.isArray(node)||
      Object.keys(node).length!==1) throw new TypeError('Invalid behaviour tree.')
    const key=Object.keys(node)[0],value=node[key]
    if(key==='sequence'||key==='selector') {
      if(!Array.isArray(value)||!value.length||value.length>128) throw new TypeError('Expected children.')
      for(const child of value) check(child,depth+1)
    } else if(!['test','action'].includes(key)||typeof value!=='string'||!value||
      (key==='test'&&(!facts||!Object.hasOwn(facts,value)||typeof facts[value]!=='boolean')))
      throw new TypeError('Expected a named action or boolean fact.')
  }
  check(root,1)
  const trace=[],actions=[]
  function visit(node) {
    if(Object.hasOwn(node,'test')) {
      const pass=facts[node.test]
      trace.push({test:node.test,pass})
      return pass
    }
    if(Object.hasOwn(node,'action')) {
      actions.push(node.action)
      return true
    }
    const mark=actions.length
    const ok=Object.hasOwn(node,'sequence')?node.sequence.every(visit):node.selector.some(visit)
    if(!ok) actions.length=mark
    return ok
  }
  return {ok:visit(root),actions,trace}
}

const priorities={selector:[
  {sequence:[{test:'Knockout available'},{action:'Finish target'}]},
  {sequence:[{test:'Ahead on uplink'},{action:'Protect lead'}]},
  {action:'Contest uplink'}
]}

export function after(state,action) {
  const s=copy(state)
  const error=act(s,action)
  if(error) throw new RangeError(error)
  return s
}

// Try up to four ranked openings and four continuations per opening.
// End the hypothetical turn and resolve the configured opponent's first order.
export function plan(state,enemy='Vanguard') {
  if(!doctrines.includes(enemy)) throw new RangeError('Unknown doctrine.')
  if(state.result) return null
  const side=state.side,other=1-side
  const ranked=recommendations(state)
  const lethal=ranked.filter(r=>r.action.kind==='fire'&&r.factors.damage>=r.factors.hp)
  const tree=behaviour(priorities,{'Knockout available':!!lethal.length,
    'Ahead on uplink':onZone(state,side)>onZone(state,other)})
  const [intent]=tree.actions
  const doctrine=intent==='Protect lead'?'Warden':'Vanguard'
  const openings=lethal.length?lethal:doctrine==='Warden'?recommendations(state,doctrine):ranked
  if(!openings.length) return null
  const lines=[]
  for(const {action} of openings.slice(0,4)) {
    const next=after(state,action)
    const follow=recommendations(next,doctrine).slice(0,4)
    for(const continuation of [...follow,null]) {
      const orders=continuation?[action,continuation.action]:[action]
      let s=continuation?after(next,continuation.action):next
      if(!s.result) s=after(s,{kind:'end'})
      const reply=s.result?null:decide(s,enemy)
      if(reply) s=after(s,reply)
      function value(id) {
        const squad=living(s,id)
        return 80*s.score[id]+20*squad.length+12*onZone(s,id)+
          squad.reduce((sum,u)=>sum+3*u.hp+2*Number(u.watch),0)
      }
      const score=s.result?(s.result==='Draw'?0:s.result===teams[side]+' wins'?10000:-10000):
        value(side)-value(other)
      lines.push({orders,reply,score,result:s.result})
    }
  }
  lines.sort((a,b)=>b.score-a.score)
  return {intent,trace:tree.trace,lines}
}
