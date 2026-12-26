import {layer,random,box,glow,oval,line,fade} from './pixels.mjs'

// Dock scenery and alignment marks live on the preview canvases only.
const w=384,h=320
export const edge=256,left=(w-edge)/2,top=(h-edge)/2
function dock(g,accent) {
  const r=random(204)
  fade(g,0,201,'#080e21','#1e204b','#62457d','#eca383')
  glow(g,172,132,164,'#356ece59')
  for(let i=0;i<410;i++) box(g,r(w),r(168),1,1,i%3?'#8b87ba':'#d3ddff')
  for(let i=0;i<38;i++) {
    const y=101+r(85)
    box(g,r(w),y,r(119),1+r(3),'#ac83bc42')
  }
  for(let i=0;i<50;i++) {
    const x=r(w),y=120+r(72),size=8+r(21)
    box(g,x,y,size,201-y,'#202043')
    box(g,x+3,y-6,size-7,8,'#202043')
    if(i%4===0) {
      box(g,x+5,y-23,1,19,'#181930')
      box(g,x+5,y-24,2,2,'#ff9978')
    }
    for(let j=y+4;j<195;j+=6) box(g,x+2,j,size-6,1,j%3?'#565283':'#e79e9d')
  }
  for(let i=0;i<5;i++) {
    const x=i*96
    box(g,x-6,0,12,201,'#13162f')
    box(g,x-2,0,3,201,'#2d2c50')
  }
  box(g,0,0,w,201,'#12132c73')
  fade(g,190,130,'#292947','#191d35','#090d20')
  for(let x=-800;x<1100;x+=52) line(g,192+(x-192)*.32,190,x,320,'#48406a77')
  for(let j=0;j<10;j++) box(g,0,190+1.6*j*j,w,1,'#7870b63c')
  for(const dir of [-1,1]) {
    g.save()
    if(dir===1) {g.translate(w,0);g.scale(-1,1)}
    box(g,0,0,22,214,'#101226')
    box(g,2,3,13,200,'#222647')
    for(let i=0;i<32;i++) {
      box(g,19+i*2,73-i*2,28,8,'#12132b')
      box(g,22+i*2,81-i*2,22,2,'#3a3957')
    }
    box(g,17,81,2,68,accent)
    for(let j=0;j<8;j++) box(g,5,107+j*8,6,3,'#575c83')
    box(g,0,179,54,42,'#12162b')
    box(g,0,180,53,2,'#4a4b71')
    for(let j=0;j<5;j++) box(g,7+j*9,188,5,2,j%2?accent:'#686589')
    glow(g,20,154,60,accent+'2e')
    g.restore()
  }
  const cy=222
  oval(g,192,cy+27,180,57,'#0b0c1e')
  oval(g,192,cy+18,178,59,'#393755')
  oval(g,192,cy+16,178,59,'#181930')
  oval(g,192,cy+9,178,60,accent)
  oval(g,192,cy+7,178,60,'#292947')
  oval(g,192,cy,176,60,'#545078')
  oval(g,192,cy,172,57,'#191c37')
  for(let i=0;i<96;i++) {
    const a=i*Math.PI/48,c=Math.cos(a),s=Math.sin(a),d=i%4?3:10
    line(g,192+167*c,cy+55*s,192+(167-d)*c,cy+(55-d/3)*s,i%4?'#66608c':accent,1)
  }
  oval(g,192,cy,148,48,accent+'a6')
  oval(g,192,cy,146,47,'#272745')
  for(let i=0;i<3;i++) {
    oval(g,192,cy,122-i*24,39-i*8,'#7168a2')
    oval(g,192,cy,121-i*24,38-i*8,'#21223e')
  }
  glow(g,192,cy,125,accent+'28')
  for(const x of [46,322]) box(g,x,cy+44,17,3,accent)
  for(let j=0;j<16;j++) box(g,131+j*8,cy+72,4,2,j%4?accent:'#5c5b8b')
}

export function bitmap(bytes,width,height=width) {
  return layer(width,height,g=>g.putImageData(new ImageData(bytes,width,height),0,0))
}
export function preview(canvas,accent) {
  const back=layer(w,h,g=>dock(g,accent))
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  return (image,pivot)=>{
    g.drawImage(back,0,0)
    oval(g,192,220,86,18,'#05051c76')
    g.drawImage(image,left,top,edge,edge)
    if(!pivot) return
    const x=left+pivot.x*edge/image.width,y=top+pivot.y*edge/image.height
    const unit=edge/image.width
    g.strokeStyle='#cedfff69'
    g.setLineDash([3,5])
    g.strokeRect(left+.5,top+.5,edge,edge)
    g.beginPath()
    g.moveTo(left,y+.5)
    g.lineTo(left+edge,y+.5)
    g.moveTo(x+.5,top)
    g.lineTo(x+.5,top+edge)
    g.stroke()
    g.setLineDash([])
    g.strokeStyle='#11152c'
    g.lineWidth=3
    g.beginPath()
    g.arc(x,y,6,0,Math.PI*2)
    g.stroke()
    g.strokeStyle=accent
    g.lineWidth=1.5
    g.stroke()
    g.lineWidth=1
    box(g,x-1,y-1,2,2,'#ffffff')
    for(const i of [0,image.width]) for(const j of [0,image.width]) {
      box(g,left+i*unit-2,top+j*unit-2,4,4,accent)
    }
  }
}
