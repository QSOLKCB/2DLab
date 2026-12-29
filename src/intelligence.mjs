import {routingGraph} from './routing-graph.mjs'
import {field} from './field-paths.mjs'

// Distinct positions, minimum total travel, then lexicographically first
// vector of slot indices. A mask identifies exactly which slots are free.
function match(costs) {
  const n=costs.length,full=(1<<n)-1
  const work=new Float64Array(full+1).fill(Infinity)
  const pick=new Uint8Array(full+1)
  work[0]=0
  for(let mask=1;mask<=full;mask++) {
    let i=n
    for(let m=mask;m;m&=m-1) i--
    for(let j=0;j<n;j++) {
      const bit=1<<j
      if(!(mask&bit)||costs[i][j]<0) continue
      const cost=costs[i][j]+work[mask^bit]
      if(cost<work[mask]) {
        work[mask]=cost
        pick[mask]=j
      }
    }
  }
  if(!Number.isFinite(work[full])) return null
  const slots=[]
  for(let mask=full;mask;mask^=1<<pick[mask]) slots.push(pick[mask])
  return {slots,cost:work[full]}
}

// Build reverse fields once. The caller can keep using them for movement.
export function assignSlots(edges,starts,goals) {
  const reverse=routingGraph(edges,starts,goals)
  const stats={searches:0,visited:0}
  const distances=goals.map(g=>field(reverse,[g],new Set(),stats))
  const assignment=match(starts.map(p=>distances.map(d=>d[p])))
  return assignment&&{...assignment,distances,stats}
}
