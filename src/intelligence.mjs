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
  if(!Array.isArray(edges)||!edges.length||edges.length>1536) throw new RangeError('Expected 1–1536 cells.')
  const valid=i=>Number.isInteger(i)&&i>=0&&i<edges.length
  const reverse=Array.from(edges,()=>[])
  for(let i=0;i<edges.length;i++) {
    const row=edges[i]
    if(!Array.isArray(row)||row.length>8) throw new RangeError('Expected up to eight neighbours.')
    for(const j of row) {
      if(!valid(j)) throw new RangeError('Unknown neighbour.')
      reverse[j].push(i)
    }
  }
  for(const list of [starts,goals]) {
    if(!Array.isArray(list)||!list.length||list.length>8||new Set(list).size!==list.length||
      !Array.from(list).every(valid)) throw new RangeError('Expected 1–8 distinct cell indices.')
  }
  if(starts.length!==goals.length) throw new RangeError('One goal per unit required.')
  const stats={searches:0,visited:0}
  const distances=goals.map(g=>field(reverse,[g],new Set(),stats))
  const assignment=match(starts.map(p=>distances.map(d=>d[p])))
  return assignment&&{...assignment,distances,stats}
}
