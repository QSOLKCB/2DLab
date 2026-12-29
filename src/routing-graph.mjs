export function routingGraph(edges,starts,goals) {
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
  return reverse
}
