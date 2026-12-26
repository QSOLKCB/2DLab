// Pixel primitives. Positions round at draw time, never in the model.
export const ink='#13132c', mint='#9affce', sun='#fff0a0', cyan='#68efff'
export function random(seed) {
  return (limit=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296*limit
  }
}
export function layer(w,h,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  paint(g)
  return canvas
}
export function box(g,x,y,w,h,c) {
  g.fillStyle=c
  g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
export function fade(g,y,h,...cols) {
  const grad=g.createLinearGradient(0,y,0,y+h)
  cols.forEach((c,i)=>grad.addColorStop(i/(cols.length-1),c))
  box(g,0,y,g.canvas.width,h,grad)
}
export function line(g,x,y,ex,ey,c,w=1) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(ex-x),Math.abs(ey-y))))
  for(let i=0;i<=n;i++) box(g,x+(ex-x)*i/n,y+(ey-y)*i/n,w,w,c)
}
export function oval(g,x,y,rx,ry,c) {
  for(let j=-ry;j<=ry;j++){
    const r=Math.round(rx*Math.sqrt(1-(j/ry)**2))
    box(g,x-r,y+j,r*2+1,1,c)
  }
}
export function glow(g,x,y,r,col) {
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,col)
  grad.addColorStop(1,col.slice(0,7)+'00')
  box(g,x-r,y-r,2*r,2*r,grad)
}
export function frame(g,x,y,w,h,c) {
  box(g,x,y,w,1,c)
  box(g,x,y+h,w+1,1,c)
  box(g,x,y,1,h,c)
  box(g,x+w,y,1,h,c)
}
export function sprite(g,rows,palette,x,y,dir=1) {
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++) {
      const c=palette[row[i]]
      if(c) box(g,x+i*dir,y+j,1,1,c)
    }
  })
}
export function burst(g,x,y,age,c) {
  for (let i=0;i<11;i++) {
    const t=i*2.4, d=(age+1)*(i%3+1)*.7
    line(g,x+d*Math.cos(t),y+d*Math.sin(t)+age*.4,
      x+d*.52*Math.cos(t),y+d*.52*Math.sin(t)+age*.4,i%2?sun:c,age<6?2:1)
  }
}
export function wire(g,x,y,x2,y2,sag,c) {
  for(let i=x;i<x2;i++) {
    const a=(i-x)/(x2-x)
    box(g,i,y+(y2-y)*a+4*sag*a*(1-a),1,1,c)
  }
}
export function mote(g,t,c,count=44) {
  for(let i=1;i<=count;i++) {
    const x=(i*151.2+t*(.09+i%4*.08))%490, y=(i*73.3+t*.13)%280
    box(g,x,y+Math.sin(t*.02+i)*4,i%5===0?2:1,1,c)
  }
}
