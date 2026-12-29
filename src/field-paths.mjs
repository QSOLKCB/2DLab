import * as terrain from '../sdk/v1/terrain.mjs'

// Every edge is one step. Use the same bridge, wall and elevation rules as
// the Terrain Workshop, then remove the footprints of buildings and mines.
export function graph(map,footprints,origin) {
  const w=map.rows[0].length, cells=map.rows.join('')
  const edges=Array.from(cells,(tile,i)=>{
    if(footprints.includes(i)) return []
    return [i-w,i+1,i+w,i-1].filter((j,d)=>!footprints.includes(j)&&terrain.connects(tile,cells[j],d))
  })
  // A plateau can be internally connected but inaccessible from the depot.
  const connected=new Set([origin])
  for(const i of connected) for(const j of edges[i]) connected.add(j)
  return edges.map((adjacent,i)=>connected.has(i)?adjacent:[])
}

// A move targets a neighbourhood, so the first arrival leaves space for
// the rest of the squad. A singleton order always targets the precise cell.
export function formation(edges,target,count) {
  const cells=new Set([target])
  for(const i of cells) {
    for(const j of edges[i]) {
      if(cells.size>=count*2-1) return cells
      cells.add(j)
    }
  }
  return cells
}

function search(edges,seeds,blocked,stats,stop) {
  const dist=new Int16Array(edges.length).fill(-1)
  const prev=new Int16Array(edges.length).fill(-1)
  const queue=[]
  for(const i of seeds) if(!blocked.has(i)) {dist[i]=0;queue.push(i)}
  stats.searches++
  for(let k=0;k<queue.length;k++) {
    const i=queue[k]
    stats.visited++
    if(stop?.has(i)) {
      const path=[]
      for(let n=i;prev[n]!==-1;n=prev[n]) path.push(n)
      return path.reverse()
    }
    for(const j of edges[i]) {
      if(dist[j]>=0||blocked.has(j)) continue
      dist[j]=dist[i]+1
      prev[j]=i
      queue.push(j)
    }
  }
  return stop?[]:dist
}

// Individual search stops on the first reachable goal. A flow field floods
// the component once, from all goals, and is sampled by every group member.
export const route=(edges,from,goals,blocked,stats)=>search(edges,[from],blocked,stats,goals)
export const field=(edges,goals,blocked,stats)=>search(edges,goals,blocked,stats)
export function downhill(edges,dist,i) {
  return edges[i].filter(j=>dist[j]>=0&&dist[j]<dist[i])
}
