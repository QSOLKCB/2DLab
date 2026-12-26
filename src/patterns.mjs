// Starveil • One position sample per 60 Hz tick, in native scene pixels.
// The projectile field is independent of the pilot, so every route through
// the same project sees exactly the same shots.
export const W=512,H=288,hz=60,duration=600,deck=178,core=3
export const format='qsol.2dlab.pattern.v1'
export const layers=['fan','spiral','corridor','bloom']
export const radii={fan:3,spiral:2.5,corridor:3,bloom:2}
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const rad=Math.PI/180
const snap=x=>Math.round(x*16)/16
const start=[W/2,246]
const speed=['Speed',48,216,6,' px/s']
const turn=['Turn per volley',-45,45,1,'°']
const interval=(min,max)=>['Volley interval',min,max,1,' ticks']

// The editor and the local file reader share a single list of legal values.
export const controls={
  fan:{count:['Projectiles',1,21,1,''],spread:['Spread',0,180,1,'°'],
    aim:['Aim from vertical',-85,85,1,'°'],swing:['Sweep',0,60,1,'°'],
    speed,interval:interval(8,90)},
  spiral:{arms:['Arms',1,12,1,''],turn,phase:['Start angle',0,359,1,'°'],
    speed,interval:interval(4,45)},
  corridor:{width:['Clear width',12,144,2,' px'],sway:['Side travel',0,96,1,' px'],
    cycle:['Sweep period',210,600,1,' ticks'],pitch:['Row spacing',12,48,1,' px'],
    speed,interval:interval(18,90)},
  bloom:{count:['Ring density',12,60,1,''],petals:['Petals',2,9,1,''],
    ripple:['Speed variation',0,60,1,'%'],turn,speed,interval:interval(16,90)}
}
const settings={
  fan:{on:true,count:7,spread:102,aim:0,swing:18,speed:108,interval:32},
  spiral:{on:true,arms:7,turn:13,phase:0,speed:96,interval:9},
  corridor:{on:true,width:62,sway:72,cycle:300,pitch:24,speed:90,interval:46},
  bloom:{on:true,count:42,petals:6,ripple:42,turn:-11,speed:138,interval:42}
}
export const presets={
  'Nova lattice':['spiral','bloom','corridor'],
  'Solar fan':['fan'],
  'Helix':['spiral'],
  'Slalom':['corridor'],
  'Supernova':['bloom'],
  'Crossfire':layers
}

export function move([x,y],dx,dy,focus=false) {
  const scale=Math.min(1,(focus?1.25:3)/Math.hypot(dx,dy))
  return [snap(clamp(x+dx*scale,10,W-10)),snap(clamp(y+dy*scale,10,H-10))]
}
export function centre(c,t) {
  return W/2+c.sway*Math.sin(2*Math.PI*t/c.cycle)
}
export function follow(c) {
  return Array.from({length:duration+1},(_,t)=>[snap(centre(c,t)),start[1]])
}
export function starter(name='Nova lattice') {
  const p={format,...structuredClone(settings)}
  for(const key of layers) p[key].on=presets[name].includes(key)
  if(p.corridor.on) p.route=follow(p.corridor)
  else {
    // Individually tuned open-field demo paths. All use the pilot speed cap.
    const range=name==='Solar fan'?-170:name==='Helix'?170:220
    const rise=name==='Supernova'?-24:25
    p.route=[[...start]]
    for(let t=1;t<=duration;t++) {
      const a=2*Math.PI*t/820,prev=p.route[t-1]
      p.route.push(move(prev,start[0]+range*Math.sin(a)-prev[0],
        start[1]-rise*(1-Math.cos(a))/2-prev[1]))
    }
  }
  return p
}

function check(condition,text) {
  if(!condition) throw new Error(text)
}
function fields(object,keys) {
  check(object&&typeof object==='object'&&!Array.isArray(object)&&
    Object.keys(object).length===keys.length&&keys.every(k=>Object.hasOwn(object,k)),
    'Missing or unexpected pattern fields.')
}
export const maxBytes=32768
export function parsePattern(raw) {
  check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=maxBytes,'Use a pattern file up to 32 KiB.')
  const p=JSON.parse(raw)
  fields(p,['format',...layers,'route'])
  check(p.format===format,'Open a 2D Lab pattern.v1 project.')
  for(const key of layers) {
    const group=p[key]
    fields(group,['on',...Object.keys(controls[key])])
    check(typeof group.on==='boolean','Invalid layer switch.')
    for(const [field,[label,min,max,step]] of Object.entries(controls[key])) {
      const n=group[field]
      check(Number.isInteger(n)&&n>=min&&n<=max&&(n-min)%step===0,label+' is outside its range.')
    }
  }
  check(Array.isArray(p.route)&&p.route.length===duration+1,'Expected a ten-second dodge route.')
  p.route.forEach((point,t)=>{
    check(Array.isArray(point)&&point.length===2&&point.every(n=>typeof n==='number'&&Number.isInteger(n*16)),
      'Expected a route point on the 1/16 pixel grid.')
    const [x,y]=point
    check(x>=10&&x<=W-10&&y>=10&&y<=H-10,'Route leaves the arena.')
    // Nearest-sixteenth rounding can add up to sqrt(2)/32 to a step.
    const prev=t?p.route[t-1]:start
    check(Math.hypot(x-prev[0],y-prev[1])<=(t?3.045:0),'Invalid route start or movement speed.')
  })
  return p
}

// Gap boundaries interpolate linearly between ticks. Suppress a projectile
// before any part of its moving disc could reach a pilot inside the lane.
// The clearance includes both radii, even for a core on the painted edge.
function intercept(c,gaps,t,x,y,dx,dy,r) {
  if(Math.max(y,y+dy)<deck-r-core) return false
  const left=x-gaps[t-1],right=x+dx-gaps[t],pad=c.width/2+r+core
  return Math.min(left,right)<=pad&&Math.max(left,right)>=-pad
}

export function field(p) {
  const frames=Array.from({length:duration+1},()=>[])
  const gates=Array.from({length:duration+1},(_,t)=>centre(p.corridor,t))
  function emit(kind,birth,x,y,dx,dy) {
    const r=radii[kind]
    const shot={kind,birth,x,y,dx,dy,r}
    // Each frame stores references to the same constant-velocity shot.
    for(let t=birth;t<=duration;t++) {
      const a=x+dx*(t-birth),b=y+dy*(t-birth)
      if(p.corridor.on&&intercept(p.corridor,gates,t,a,b,dx,dy,r)) break
      if(a+dx< -r||a+dx>W+r||b+dy< -r||b+dy>H+r) break
      frames[t].push(shot)
    }
  }
  for(const key of layers) {
    const o=p[key]
    if(!o.on) continue
    for(let t=1,n=0;t<=duration;t+=o.interval,n++) {
      const v=o.speed/hz
      if(key==='corridor') {
        for(let x=o.pitch/2;x<W;x+=o.pitch) emit(key,t,x,0,0,v)
        continue
      }
      const count=key==='spiral'?o.arms:o.count
      for(let i=0;i<count;i++) {
        const angle=i*360/count
        let direction,speed=v
        if(key==='fan') {
          const f=count===1?0:i/(count-1)-.5
          direction=o.aim+o.swing*Math.sin((t-1)*Math.PI/120)+o.spread*f
        } else if(key==='spiral') direction=o.phase+angle+o.turn*n
        else {
          direction=angle+o.turn*n
          speed*=1+o.ripple/100*Math.cos(angle*o.petals*rad)
        }
        const theta=direction*rad
        emit(key,t,W/2,86,Math.sin(theta)*speed,Math.cos(theta)*speed)
      }
    }
  }
  return frames
}

export function position(s,t) {
  const age=t-s.birth+1
  return [s.x+s.dx*age,s.y+s.dy*age]
}

// Minimise relative squared distance across the entire tick. An endpoint
// test alone can miss a graze when the ship crosses against a fast ring.
export function approach(shots,t,from,to) {
  let gap=Infinity,nearest=null,at=0
  const ux=to[0]-from[0],uy=to[1]-from[1]
  for(const s of shots) {
    const x=s.x+s.dx*(t-s.birth)-from[0],y=s.y+s.dy*(t-s.birth)-from[1]
    const dx=s.dx-ux,dy=s.dy-uy,d2=dx*dx+dy*dy
    const u=d2?clamp(-(x*dx+y*dy)/d2,0,1):0
    const a=x+dx*u,b=y+dy*u
    const distance=Math.sqrt(a*a+b*b)-s.r-core
    if(distance<gap) {gap=distance;nearest=s;at=u}
  }
  return {gap,nearest,at}
}
export function analysis() {
  return {peak:0,peakTick:0,closest:Infinity,closestTick:0,first:0,hits:0,trace:[]}
}
export function sample(stats,frames,route,t) {
  const shots=frames[t]
  if(shots.length>stats.peak) {stats.peak=shots.length;stats.peakTick=t}
  const {gap,nearest,at}=approach(shots,t,route[t-1],route[t])
  stats.trace[t]={gap,nearest,at}
  if(gap<stats.closest) {stats.closest=gap;stats.closestTick=t}
  if(gap<=0) {
    stats.hits++
    if(!stats.first) stats.first=t
  }
}
export function analyse(frames,route) {
  const stats=analysis()
  for(let t=1;t<=duration;t++) sample(stats,frames,route,t)
  return stats
}
