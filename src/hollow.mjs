import * as light from './radiance.mjs'
import {layer,random,box,line,wire,fade,oval,glow} from './pixels.mjs'
import {width,height,floor,contacts,pose,illuminate,applyRamp,rimLight} from './lighting.mjs'

const night='#100f29'
const ice=['#1d3e87','#207fc1','#28d9dd','#b4fff3']
const violet=['#422282','#8145d4','#d369ff','#ffe1ff']
const teal=['#144768','#197d97','#2fb6ba','#9effcb']

// Three planar facets, with a split point and veins cut through the stone.
function crystal(g,x,y,w,h,lean,p) {
  for(let j=0;j<h;j++) {
    const f=j/h,axis=x+lean*f
    const a=axis-w*Math.min(1,(1-f)*3.8),b=axis+w*Math.min(1,(1-f)*2.7)
    const spine=axis+w*(.38-.6*f)
    box(g,a,y-j,b-a+1,1,p[0])
    if(f>.62) box(g,a,y-j,b-a+1,1,p[2])
    if(f<.74) box(g,a,y-j,spine-a,1,p[1])
    if(f<.62) box(g,spine,y-j,Math.max(1,(b-spine)*.13),1,p[2])
    if(f>.2) box(g,a,y-j,1,1,p[f>.7?3:2])
    if(f>.74) box(g,axis-w*(1-f)*1.2,y-j,b-axis+w*(1-f)*1.2,1,p[3])
    if(f<.36) box(g,a,y-j,b-a+1,1,'#19154766')
  }
  for(const f of [.33,.5]) line(g,x+lean*f-w*.7,y-h*f,x+lean*f+w*.35,y-h*f-w*.6,p[2])
  glow(g,x+lean,y-h+4,w*3,p[2]+'4d')
}

function cavern(g) {
  const r=random(648)
  fade(g,0,height,'#10102c','#27356a','#367eb1','#4aada7','#242151','#0f0f29')
  glow(g,241,94,142,'#4ddfed94')
  // Remote columns and a disused ore lift in silhouette.
  for(let rank=0;rank<3;rank++) {
    const c=['#34467f','#253565','#191e4c'][rank]
    for(let x=-12;x<width;) {
      const w=8+r(23)
      const h=10+r(58)+Math.abs(x-260)*.38
      const top=184-h+rank*18
      box(g,x,top,w,224-top,c)
      box(g,x+2,top-6,w*.55,h,c)
      box(g,x+w-3,top+3,3,h,'#548aca70')
      for(let i=0;i<13;i++) box(g,x+r(w),top+r(h),1+r(4),1,r()<.4?'#ffb47c96':'#5da1cc7a')
      x+=w
    }
  }
  for(const d of [-1,1]) {
    g.save()
    if(d===1){g.translate(width,0);g.scale(-1,1)}
    for(let i=0;i<62;i++) {
      const x=i*4,y=(205-x)*.37+r(17)
      box(g,x,0,5,y,'#1c2051')
      if(i%3===0) {
        const n=1+r(41)
        for(let j=0;j<n;j++) box(g,x+j*.05,y-9+j,(1-j/n)*8+1,1,'#1c2051')
      }
    }
    for(const x of [79,170]) {
      box(g,x,132,4,68,'#202050')
      box(g,x+17,132,4,68,'#202050')
      for(let j=0;j<4;j++) line(g,x+2+(j%2)*16,134+j*16,x+18-(j%2)*16,150+j*16,'#202050',2)
    }
    box(g,0,131,218,5,'#171a41')
    box(g,0,131,218,1,'#935779')
    for(let x=0;x<217;x+=10) box(g,x,124,1,8,'#292359')
    box(g,0,124,211,1,'#292359')
    for(let i=0;i<18;i++) {
      const x=80+r(108),y=170+r(29)
      crystal(g,x,y,3+r(6),12+r(37),r(27)-16,i%3?teal:violet)
    }
    g.restore()
  }
  // Bright mineral seams in the walls.
  for(const d of [-1,1]) {
    g.save()
    if(d===1){g.translate(width,0);g.scale(-1,1)}
    for(let j=0;j<48;j++) {
      const x=r(86)-24,y=r(194),w=14+r(37)
      box(g,x,y,w,53,'#161434')
      box(g,x,y,w,3,'#44346b')
      box(g,x+w-4,y,5,39,'#372767')
      box(g,x+w-2,y+4,2,5+r(9),'#9557a6')
    }
    for(let i=0;i<6;i++) {
      const x=28+i*18
      box(g,x,0,4,28+i,'#12112d')
      line(g,x,30+i,x+20,5+i,'#12112d',3)
    }
    box(g,0,25,144,7,night)
    box(g,0,32,145,1,'#714474')
    g.restore()
  }
  wire(g,10,1,299,-9,40,night)
  wire(g,219,-8,507,11,51,'#171332')
  wire(g,345,-4,466,26,58,'#171332')
  for(const [x,y] of [[88,84],[387,62],[423,107]]) {
    line(g,x,0,x,y,night,2)
    box(g,x-7,y-6,16,6,night)
    box(g,x-4,y,10,5,'#ff9263')
    box(g,x-3,y+1,8,3,'#fff9b2')
    glow(g,x,y+2,23,'#ffb4588b')
  }
  fade(g,177,81,'#17173100','#141230','#171432')
  for(const [x,w,h,d,p] of [[8,29,83,21,teal],[47,16,119,18,violet],[91,20,86,29,ice],
    [130,10,49,22,teal],[59,22,62,-14,ice],[113,9,28,-5,violet],
    [487,24,138,-17,ice],[453,13,88,-33,violet],[421,20,121,-46,violet],
    [406,11,72,-49,ice],[465,18,49,-20,teal],[392,13,45,12,ice]]) {
    crystal(g,x,201,w,h,d,p)
  }
  // Dais: converging grout lines, ring inlays and copper tread plates.
  fade(g,200,88,'#424370','#25264b','#131329')
  for(let i=-13;i<=13;i++) line(g,256+23*i,200,256+i*49,288,'#181634')
  for(const y of [201,208,218,234,258,285]) {
    box(g,0,y,width,2,'#12122b')
    box(g,0,y+2,width,1,'#64608c')
  }
  for(const [rx,ry,c] of [[171,30,night],[170,27,'#526389'],[166,26,'#253258'],
    [149,21,'#48aec3'],[146,20,'#25294c'],[127,18,'#596480'],[125,17,'#414664']]) {
    oval(g,256,floor,rx,ry,c)
  }
  for(let i=0;i<420;i++) {
    const x=r(512),y=202+r(85)
    box(g,x,y,1+r(9),1,i%3?'#8789b432':'#22154447')
  }
  for(let i=-9;i<10;i++) {
    const x=248+i*25
    box(g,x,265,18,6,night)
    box(g,x+2,267,14,2,i%3?'#33608d':'#47cfdc')
    if(i%3===0) glow(g,x+9,268,15,'#38e6ff52')
  }
  for(const d of [-1,1]) {
    g.save()
    if(d===1){g.translate(width,0);g.scale(-1,1)}
    for(let i=0;i<40;i++) {
      const x=r(96),y=191+r(23)
      box(g,x-8,y,14+r(18),13,night)
      box(g,x-7,y,11,2,'#62437c')
      box(g,x-6,y,4,1,'#a271af')
    }
    crystal(g,16,270,19,98,17,violet)
    crystal(g,33,277,15,69,36,teal)
    for(let i=0;i<13;i++) box(g,i*7-5,239+i*3+r(14),20,48,night)
    g.restore()
  }
}

// The fixed light map is a separate, editable transparent layer.
export function paintedMap() {
  return layer(width,height,g=>{
    for(const [x,y,r,c] of [[95,158,98,'#16aadd83'],[422,146,106,'#b334da7a'],
      [375,180,69,'#1277c56a'],[156,207,77,'#2176c241'],[312,49,83,'#36bdee47']]) glow(g,x,y,r,c)
    for(const [x,w,y] of [[88,29,89],[387,16,67],[423,17,112]]) {
      const h=207-y
      for(let i=0;i<h;i++) box(g,x-(4+w*i/h),y+i,8+2*w*i/h,1,'#ffb66120')
    }
    g.save()
    g.translate(247,231)
    g.scale(1,.16)
    glow(g,0,0,168,'#ffb86644')
    g.restore()
    for(const x of [88,387,423]) {
      box(g,x-8,207,16,2,'#ffad8166')
      box(g,x-2,213,12,1,'#ffad81aa')
    }
  })
}

function shadow(g,s) {
  g.save()
  g.translate(s.x,s.y)
  g.scale(s.rx,s.ry)
  const mask=g.createRadialGradient(0,0,.5,0,0,1)
  mask.addColorStop(0,'#050519')
  mask.addColorStop(1,'#05051900')
  g.globalAlpha=s.alpha
  box(g,-1,-1,2,2,mask)
  g.restore()
}
function lamp(g,o) {
  const {x,y,lamp:c}=o
  glow(g,x,y,60,c+'64')
  glow(g,x,y,20,c+'ad')
  oval(g,x,y,7,7,night)
  oval(g,x,y,6,6,c)
  oval(g,x,y,3,3,'#fffbe5')
  for(const d of [-1,1]) {
    box(g,x+d*11-1,y-1,3,3,c)
    box(g,x-1,y+d*11-1,3,3,c)
  }
}

export function hollow() {
  const backdrop=layer(width,height,cavern)
  const tile=layer(1,1,()=>{})
  const pen=tile.getContext('2d')
  const field=layer(light.width,light.height,()=>{}),brush=field.getContext('2d')
  const keys=Object.keys(light.defaults)
  return function render(g,source,tick,o,map,measure) {
    if(o.radiance&&o.swing) o={...o,x:light.lampX(o.x,o.swing,tick)}
    const p=pose(source,tick,o.lift)
    const {size}=p.frame
    let lighting
    let pixels=new Uint8ClampedArray(p.frame.rgba)
    g.imageSmoothingEnabled=false
    g.drawImage(backdrop,0,0)
    for(let i=0;i<54;i++) {
      const x=(i*173+tick)%360+72,y=195-(i*131+tick*.5)%180
      box(g,x,y,i%4?1:2,1,i%3?'#c4feff94':'#ffdb78ba')
    }
    // Draw the emitter behind the sprite so it cannot cover the lit surface.
    if(o.normals&&!o.radiance) lamp(g,o)
    // Only time the enabled passes. Exclude backdrop, uploads, guides and UI.
    function pass(key,fn) {
      if(!o[key]) return
      if(!measure) return fn()
      const start=performance.now()
      fn()
      measure[key]+=performance.now()-start
    }
    pass('normals',()=>illuminate(pixels,p,o))
    pass('palette',()=>applyRamp(pixels,o))
    pass('rim',()=>rimLight(pixels,p,o))
    pass('radiance',()=>{
      const settings={}
      for(const key of keys) if(o[key]!==undefined) settings[key]=o[key]
      settings.swing=0 // Every pass uses the same resolved lamp position.
      lighting=light.render(p,settings,pixels)
      pixels=lighting.pixels
      brush.putImageData(new ImageData(lighting.field,light.width,light.height),0,0)
      g.save()
      box(g,0,0,width,height,'#08061e80')
      g.globalCompositeOperation='screen'
      g.drawImage(field,0,0,width,height)
      g.restore()
      if(o.power) lamp(g,o)
    })
    pass('shadows',()=>{for(const s of contacts(p,o)) shadow(g,s)})
    if(tile.width!==size) tile.width=tile.height=size
    pen.putImageData(new ImageData(pixels,size,size),0,0)
    g.drawImage(tile,p.x,p.y,size*p.scale,size*p.scale)
    pass('painted',()=>{
      g.save()
      g.globalCompositeOperation='screen'
      g.globalAlpha=o.opacity/100
      g.drawImage(map,0,0)
      g.restore()
    })
    return {...p,pixels,...lighting}
  }
}
