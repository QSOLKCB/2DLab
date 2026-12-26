// Original pixel backdrop for the three SDK clients.
export function sky() {
  const c=document.createElement('canvas')
  c.width=512
  c.height=288
  const g=c.getContext('2d')
  let seed=343
  const random=n=>{
    seed=Math.imul(seed,1664525)+1013904223|0
    return (seed>>>0)%n
  }
  function box(x,y,w,h,colour) {
    g.fillStyle=colour
    g.fillRect(Math.round(x),Math.round(y),w,h)
  }
  function glow(x,y,r,colour) {
    const grad=g.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,colour+'66')
    grad.addColorStop(1,colour+'00')
    box(x-r,y-r,r*2,r*2,grad)
  }
  const grad=g.createLinearGradient(0,0,0,288)
  for(const [p,col] of [[0,'#0a0f29'],[.54,'#322451'],[.79,'#6d407c'],[1,'#d57876']])
    grad.addColorStop(p,col)
  box(0,0,512,288,grad)
  for(let i=0;i<114;i++) {
    const x=random(512)
    glow(x,240-x*.35+random(60),16+random(64),i%3?'#272269':'#7c449c')
  }
  for(let i=0;i<1130;i++) {
    const x=random(512),y=random(288)
    box(x,y,1,1,['#a1b2e7','#f7dbea','#807ba7','#533c81'][random(4)])
    if(!(i%61)) {
      glow(x,y,12,'#7adaff')
      box(x-1,y,3,1,'#c6f4ff')
      box(x,y-1,1,3,'#e8e5ff')
    }
  }
  const cx=81,cy=92
  glow(cx,cy,105,'#fd8c73')
  for(const sign of [-1,1]) {
    if(sign===1) for(let j=-48;j<=48;j++) {
      const a=Math.floor(Math.sqrt(48*48-j*j))
      const cut=Math.round(a*.58-j*.43)
      const band=['#e88664','#f6a96b','#fdb671','#e98264','#d96b63'][Math.floor((j+48)/5)%5]
      for(let i=-a;i<=a;i++) {
        const rim=i*i+j*j>2180
        box(cx+i,cy+j,1,1,i<-cut?(rim?'#ffdc99':band):rim?'#b55879':i<4-cut?'#9e4e6a':'#592f61')
      }
    }
    for(let r=68;r<89;r++) for(let j=-r;j<=r;j++) {
      const y=sign*Math.sqrt(r*r-j*j)*.13-j*.32
      box(cx+j,cy+y,1,1,r===79?'#ffcc88':r<75?'#f3936870':r>82?'#fcb07466':'#63295777')
    }
  }
  for(let n=0;n<3;n++) {
    for(let i=0;i<512;i+=2) {
      const y=219+n*23+Math.sin(i*.032+n)*9+Math.sin(i*.089+n)*5+random(5)
      box(i,y,2,100,['#302543','#1b1935','#11152e'][n])
    }
    if(n===2) continue
    for(let i=0;i<65;i++) {
      const x=random(512),y=192+random(57)+n*24
      if(x>152&&x<364) continue
      const col=n?'#16172f':'#2c2346'
      box(x,y,9+random(16),105,col)
      box(x+3,y-6,6,10,col)
      if(i%3===0) {
        box(x+6,y-22,1,17,col)
        box(x+6,y-22,1,2,'#ff6587')
      }
      for(let k=y+2;k<269;k+=5) box(x+2,k,random(9),1,random(3)?'#674876':'#ffb279')
    }
  }
  return c
}
