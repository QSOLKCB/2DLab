import {ramps,at} from './terrain.mjs'

// One set of vertices drives drawing, picking and route positions.
// Corners run clockwise, starting at the north-west corner in map space.
const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
const level=t=>t==='#'||t==='~'?0:t==='H'?11:3
function inside(poly,x,y,winding=1) {
  return poly.every(([u,v],i)=>{
    const [a,b]=poly[(i+1)%poly.length]
    return winding*((a-u)*(y-v)-(b-v)*(x-u))>=-1e-7
  })
}

export function projection(map,iso) {
  const w=map.rows[0].length,h=map.rows.length
  const width=iso?(w+h)*24:w*32,height=iso?(w+h)*12:h*32
  const project=(x,y,z=0)=>iso?[(x-y+h)*24,(x+y+1)*12-z]:[(x+.5)*32,(y+.5)*32]
  const cells=[]
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const t=at(map,x,y), ramp=ramps.indexOf(t)
    function point(u=0,v=0) {
      const z=ramp<0?level(t):7+8*[-v,u,v,-u][ramp]
      return project(x+u,y+v,z)
    }
    const top=corners.map(([u,v])=>point(u,v))
    const base=corners.map(([u,v])=>project(x+u,y+v))
    const faces=[1,2].map(i=>[top[i],top[i+1],base[i+1],base[i]])
    cells.push({t,x,y,point,top,faces})
  }
  const order=iso?cells.slice().sort((a,b)=>a.x+a.y-b.x-b.y):cells
  function pick(u,v) {
    for(let i=order.length-1;i>=0;i--) {
      const cell=order[i]
      if(inside(cell.top,u,v) || (iso && cell.t!=='#' && cell.t!=='~' &&
        cell.faces.some(face=>inside(face,u,v,-1)))) return cell
    }
    return null
  }
  return {width,height,iso,order,cell:(x,y)=>cells[y*w+x],pick}
}

export function segment(start,end) {
  const {x,y}=start??end, dx=end.x-x,dy=end.y-y
  const n=Math.max(1,Math.abs(dx),Math.abs(dy))
  return Array.from({length:n},(_,i)=>[Math.round(x+dx*(i+1)/n),Math.round(y+dy*(i+1)/n)])
}
