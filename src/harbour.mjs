import {effectsLayer,waterPass,weatherPass} from './effects-view.mjs'
import {pierRenderer} from './pier-renderer.mjs'
import {dockLayer} from './harbour-physics.mjs'
import {particleLayer} from './particle-view.mjs'
import {box,line,oval,glow,layer,random,ink} from './pixels.mjs'
import {bitmap} from './sprite-view.mjs'
import {scenery,gulls,water} from './harbour-art.mjs'
import {
  W,H,strip,tile,sea,deck,cols,rows,tileCount,offset,tileId,tilePhase,
  pierMap,framePixels,spriteSource,waterShift,deckWidth
} from './graphics.mjs'

const top=deck-2*tile
const placement=effect=>effect==='rain'?'front':effect==='dust'||effect==='trail'?'runner':'water'
function atlas(g) {
  const r=random(11)
  for(let i=0;i<tileCount;i++) {
    const x=i*tile
    if(i<4) {
      for(let j=0;j<7;j++) box(g,x+r(8),r(16),1+r(7),1,j%3?'#89f6e49b':'#ffdf9faf')
    } else if(i<8) {
      box(g,x,0,16,16,'#542d46')
      for(let j=0;j<4;j++) {
        const y=j*4
        box(g,x,y,15,3,['#b85e49','#cf7649','#bb6540','#974451'][j])
        box(g,x,y,15,1,j===0?'#ffda81':'#ec9a58')
        box(g,x+r(8),y+1,r(7),1,'#8a4246')
        box(g,x+1,y+1,1,1,'#673a40')
      }
    } else if(i<10) {
      box(g,x,0,16,16,'#3c233d')
      box(g,x,0,16,2,'#ed925a')
      for(let j=0;j<3;j++) box(g,x,j*4+4,16,3,j===1?'#75374a':'#8a4347')
      if(i===9) {
        box(g,x+1,0,14,16,ink)
        box(g,x+3,1,10,15,'#475271')
        for(let j=0;j<2;j++) for(let k=0;k<2;k++) box(g,x+4+j*6,3+k*9,2,2,'#af95a5')
      } else box(g,x+4,6,7,1,'#bb6543')
    } else {
      box(g,x,0,16,16,i>=14?'#111b37a1':'#21193f8a')
      if(i===10||i===14) {
        box(g,x+2,0,12,16,ink)
        box(g,x+3,0,3,16,'#553049')
        box(g,x+8,0,4,16,'#352341')
      }
      if(i===11 || i===12) {
        for(let k=0;k<16;k++) box(g,x+(i===11?k:15-k),0,1,16-k,ink)
      }
    }
  }
}
export function drawTiles(g,bank,ids,phase) {
  ids.forEach((id,i)=>{
    const x=tile*(i%cols), y=tile*Math.floor(i/cols)
    g.drawImage(bank,tileId(id,phase)*tile,0,tile,tile,x,y,tile,tile)
  })
}

// Both buoy paths use the same local coordinates. One is rasterised once
// at 24 × 32, the other is re-tessellated at the actual draw size.
function buoy(g) {
  g.save()
  g.lineJoin='round'
  g.lineWidth=1.5
  g.strokeStyle=ink
  g.fillStyle='#eb4140'
  g.beginPath()
  g.moveTo(-9,8)
  g.bezierCurveTo(-9,2,-3,3,-3,-8)
  g.lineTo(3,-8)
  g.bezierCurveTo(3,3,9,2,9,8)
  g.closePath()
  g.fill()
  g.stroke()
  g.fillStyle='#fff2c6'
  g.beginPath()
  g.moveTo(-3,-3)
  g.lineTo(3,-3)
  g.lineTo(4.5,1)
  g.lineTo(-4.5,1)
  g.fill()
  g.fillStyle='#ff9473'
  g.fillRect(-6,5,3,2)
  g.fillStyle='#313457'
  g.beginPath()
  g.roundRect(-11,8,22,5,2)
  g.fill()
  g.stroke()
  g.fillStyle='#f78844'
  g.fillRect(-9,9,18,1)
  g.fillStyle='#ed583a'
  g.beginPath()
  g.arc(0,-11,3.5,0,2*Math.PI)
  g.fill()
  g.stroke()
  g.fillStyle='#fff6ac'
  g.beginPath()
  g.arc(-.6,-11.5,1.9,0,2*Math.PI)
  g.fill()
  g.restore()
}

const surface=(w,h)=>layer(w,h,()=>{})
// Repeat at the far edge. A single, full-width texture is shared by all
// depth settings. The two adjacent copies use exactly the same offset.
function scroll(g,image,x,y) {
  g.drawImage(image,-x,y)
  if(x+W>=strip) g.drawImage(image,strip-x,y)
}

export function harbour(sprite,map,previousPier,invalidate) {
  const paintParticles=particleLayer(),dock=dockLayer(),mix=effectsLayer()
  const art=scenery(map),ocean=layer(W,H-sea,water)
  const bank=layer(tile*tileCount,tile,atlas),ids=pierMap()
  const pier=previousPier??pierRenderer(bank,ids,invalidate)
  const sheets=Array.from({length:4},(_,p)=>layer(strip,rows*tile,g=>drawTiles(g,bank,ids,p)))
  const scratch=surface(strip,rows*tile),ground=surface(W,rows*tile)
  const raster=layer(24,32,g=>{g.translate(12,16);buoy(g)})
  const source=spriteSource(sprite)
  const cache=new Map()
  const upper=surface(W,sea)
  const crt=layer(W,H,g=>{for(let y=1;y<H;y+=2) box(g,0,y,W,1,'#0c0e29')})

  function character(frame,o) {
    const index=source.clock.at(frame*1000/60)
    const phase=o.encoding==='indexed'&&o.cycle?Math.floor(frame/8)%(sprite.recipe.palette.length-1):0
    const key=[index,phase,o.encoding,o.bits,o.dither].join('/')
    if(!cache.has(key)) {
      const pixels=framePixels(source,index,o,phase)
      if(cache.size>=48) cache.delete(cache.keys().next().value)
      cache.set(key,{image:bitmap(source.size,source.size,pixels),index,pixels})
    }
    return cache.get(key)
  }
  function paintBuoy(g,x,y,scale,kind,frame,o) {
    const angle=o.angle*Math.PI/180+(o.bob ? .11*Math.sin(frame*.057) : 0)
    g.save()
    g.translate(x,y)
    g.rotate(angle)
    g.scale(scale,scale)
    g.imageSmoothingEnabled=false
    if(kind==='path') buoy(g)
    else g.drawImage(raster,-12,-16)
    g.restore()
  }

  function drawPier(g,frame,o) {
    const phase=tilePhase(frame,o.waves)
    let image=o.surface==='flat'?sheets[phase]:pier.render(o,phase)
    if(!image) {
      const a=scratch.getContext('2d')
      a.clearRect(0,0,strip,rows*tile)
      drawTiles(a,pier.atlas(o.tint??'original'),ids,phase)
      image=scratch
    }
    const p=ground.getContext('2d')
    p.clearRect(0,0,W,rows*tile)
    p.imageSmoothingEnabled=!o.snap
    const x=offset(frame,o.pier,o)
    scroll(p,image,x,0)
    if(o.grid) {
      for(let i=0;i<rows;i++) for(let j=0;j<=W/tile;j++) {
        const col=Math.floor(x/tile)+j, id=tileId(ids[i*cols+col%cols],phase)
        const u=j*tile-x%tile, v=i*tile
        p.strokeStyle='#affff3b0'
        p.strokeRect(Math.round(u)+.5,v+.5,16,16)
        p.font='bold 9px monospace'
        box(p,u+2,v+2,12,11,'#12122dcc')
        p.fillStyle='#c8fff4'
        p.fillText(id.toString(16).toUpperCase(),u+5,v+11)
      }
    }
    if(!o.depth) g.drawImage(ground,0,top)
    else {
      const start=deck-top
      g.drawImage(ground,0,0,W,start,0,top,W,start)
      for(let j=0;j<tile;j++) {
        const w=deckWidth(j,o)
        g.drawImage(ground,Math.floor((W-w)/2),start+j,w,1,0,deck+j,W,1)
      }
      g.drawImage(ground,0,start+tile,W,H-deck-tile,0,deck+tile,W,H-deck-tile)
    }
  }

  function render(g,frame,o) {
    const u=upper.getContext('2d')
    u.imageSmoothingEnabled=!o.snap
    u.drawImage(art.sky,0,0)
    for(const name of ['clouds','hills','quay']) scroll(u,art[name],offset(frame,o[name],o),0)
    gulls(u,frame)
    g.imageSmoothingEnabled=false
    g.drawImage(upper,0,0)
    g.drawImage(ocean,0,sea)
    if(o.reflect) {
      for(let i=0;i<deck-sea;i++) {
        const shift=waterShift(i,frame,o)
        const v=Math.max(0,sea-1-Math.floor(i*1.45))
        g.globalAlpha=(i%3===0 ? .45 : .26)*(1-i/100)
        g.drawImage(upper,0,v,W,1,shift,sea+i,W,1)
        if(shift) g.drawImage(upper,0,v,W,1,shift+(shift>0?-W:W),sea+i,W,1)
      }
      g.globalAlpha=1
    }
    for(let i=0;i<73;i++) {
      const y=(i*33)%66
      const x=166+Math.cos(i*3)*(.6*y+6)+waterShift(y,frame,o)
      box(g,x,sea+y,1+(i*13)%10,1,i%3?'#ffcc7785':'#fff2b8')
    }
    const state=mix(frame,o)
    if(state) waterPass(g,o,state)
    const bx=343,by=195+(o.bob?2*Math.sin(frame*.053):0)
    oval(g,bx,by+11*o.size,Math.ceil(o.size*14),2,'#182c5399')
    paintBuoy(g,bx,by,o.size,o.beacon,frame,o)
    glow(g,bx,by-11*o.size,9,'#ffd05f90')
    let particles=null
    function paintAt(pass) {
      if(o.effect&&o.effect!=='off'&&placement(o.effect)===pass)
        particles=paintParticles(g,frame,o,bx,by,deck+6,state?.primary)
      if(state?.secondary?.live&&placement(o.second)===pass)
        paintParticles(g,frame,o,bx,by,deck+6,state.secondary,o.second)
    }
    paintAt('water')
    drawPier(g,frame,o)
    paintAt('runner')
    const actor=character(frame,o)
    const side=32*o.scale
    g.imageSmoothingEnabled=o.smooth
    oval(g,154,deck+6,Math.round(side*.35),2,'#3c203766')
    g.drawImage(actor.image,Math.round(154-side/2),deck+6-Math.round(side*source.inset/source.size),side,side)
    if(o.rig&&o.rig!=='off') dock.paint(g,o,frame)
    g.imageSmoothingEnabled=!o.snap
    scroll(g,art.near,offset(frame,o.near,o),0)
    paintAt('front')
    if(state) weatherPass(g,o,state)
    if(o.lines) {
      g.globalAlpha=o.lines/100
      g.drawImage(crt,0,0)
      g.globalAlpha=1
    }
    return state??particles
  }
  return {render,character,paintBuoy,bank,ids,source,dock,pier}
}
