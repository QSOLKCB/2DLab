// Original hard-surface meshes. Y up, +Z forward. All dimensions are in
// model units. Faces carry a flat RGB material, with no external textures.
const ink=0x21223b,steel=0x545778,silver=0x96afca,white=0xe5f2f3
const ember=0xff5b32,gold=0xffb438,teal=0x188698,ice=0x57fcff,blue=0x3e68ab

function builder() {
  const faces=[]
  function cap(ring,c) {
    for(let i=2;i<ring.length;i++) faces.push([ring[0],ring[i-1],ring[i],c])
  }
  function loft(rings,c) {
    cap(rings[0],c)
    for(let n=1;n<rings.length;n++) {
      const a=rings[n-1],b=rings[n]
      for(let i=0;i<a.length;i++) {
        const j=(i+1)%a.length
        faces.push([a[i],a[j],b[j],c],[a[i],b[j],b[i],c])
      }
    }
    cap(rings.at(-1),c)
  }
  // Successive bevelled cross sections along the fuselage.
  function hull(c,...sections) {
    loft(sections.map(([z,x,y,w,h])=>{
      const a=w/2,b=h/2,r=Math.min(a,b)*.48
      return [[-a+r,b],[a-r,b],[a,b-r],[a,-b+r],[a-r,-b],[-a+r,-b],[-a,-b+r],[-a,b-r]]
        .map(([u,v])=>[x+u,y+v,z])
    }),c)
  }
  function block(c,x,y,z,w,h,d) {
    loft([-1,1].map(k=>[[-1,-1],[-1,1],[1,1],[1,-1]]
      .map(([u,v])=>[x+u*w/2,y+v*h/2,z+k*d/2])),c)
  }
  function drum(c,axis,x,y,z,r,len,sides=10) {
    loft([-1,1].map(k=>Array.from({length:sides},(_,i)=>{
      const a=i*Math.PI*2/sides,u=r*Math.cos(a),v=r*Math.sin(a),w=k*len/2
      if(axis==='x') return [x+w,y+u,z+v]
      if(axis==='y') return [x+u,y+w,z+v]
      return [x+u,y+v,z+w]
    })),c)
  }
  return {block,hull,drum,faces}
}

function kestrel({block,hull,drum}) {
  hull(blue,[-3.8,0,1,1,.8],[-1.4,0,1,2.4,1.5],[2.6,0,1,1.65,1.2],[4.9,0,.91,.34,.36])
  hull(white,[-3,0,1.47,.9,.4],[-.4,0,1.62,1.8,.87],[2.8,0,1.38,1.42,.7],[5,0,1,.26,.24])
  hull(ink,[-.5,0,1.85,1.47,.58],[.55,0,2,1.55,1.25],[2.5,0,1.65,1,.46])
  hull(teal,[-.28,0,2.1,1.45,.65],[.64,0,2.22,1.46,.95],[2.34,0,1.8,1,.42])
  hull(ice,[.62,-.14,2.69,.75,.04],[2,-.06,2.13,.48,.08])
  block(ember,0,1.82,-1.93,.57,.4,2.16)
  for(const d of [-1,1]) {
    hull(blue,[-3.4,d*2.85,1.1,2.5,.38],[-1.5,d*2,1.2,4.42,.72],[1.5,d*.86,.98,1.04,.35])
    hull(white,[-2.3,d*2.68,1.42,3.15,.18],[-1.18,d*2.38,1.55,3.33,.24],[1,d*1.2,1.28,.5,.12])
    hull(ember,[-2.6,d*3.95,1.45,.52,.27],[-1.36,d*3.67,1.5,.93,.36],[-.5,d*3.21,1.41,.21,.35])
    hull(steel,[-4.2,d*2.18,1.35,1.31,1.32],[-1.1,d*2.18,1.49,1.74,1.66],[1,d*2.18,1.22,1,1.1])
    hull(white,[-3.52,d*2.18,1.8,1.43,1],[-1.24,d*2.18,1.9,1.64,1],[.92,d*2.18,1.5,1,.6])
    hull(ember,[-4.12,d*2.55,2.96,.24,.5],[-3.43,d*2.4,2.56,.31,1.55],[-1.43,d*2.23,2.17,.32,.2])
    for(let i=0;i<3;i++) block(ink,d*2.18,2.39,-1.3+i*.31,.69,.07,.14)
    drum(ink,'z',d*2.18,1.37,-4.2,.61,.73)
    drum(ice,'z',d*2.18,1.37,-4.58,.46,.06)
    drum(white,'z',d*2.18,1.37,-4.62,.22,.04)
    drum(ink,'z',d*2.18,1.23,1.08,.52,.21)
    drum(teal,'z',d*2.18,1.23,1.2,.36,.07)
    block(ink,d*4.25,1.23,-1.75,.36,.49,3.74)
    block(ember,d*4.25,1.33,-.44,.39,.54,1.22)
    drum(silver,'z',d*4.25,1.27,.63,.12,1.15,6)
    block(gold,d*.7,1.4,2.57,.23,.26,.69)
  }
}
function breaker({block,hull,drum}) {
  hull(steel,[-3,0,1,3.6,1.6],[1.8,0,1.21,4,1.7],[3.42,0,.95,3.15,1.01])
  for(const d of [-1,1]) {
    block(ink,d*2.08,1,0,1.27,1.52,5.7)
    for(let i=-2;i<=2;i++) {
      drum(ink,'x',d*2.1,.79,i*1.28,.78,1.35)
      drum(steel,'x',d*2.1,.79,i*1.28,.5,1.44)
      drum(gold,'x',d*2.1,.79,i*1.28,.2,1.53)
    }
    hull(ember,[-3.4,d*2,1.57,1.28,.52],[-2.61,d*2,1.8,1.54,1.14],
      [2.12,d*2,1.87,1.54,1.15],[3.38,d*2,1.54,1.32,.42])
    for(let i=-3;i<=3;i++) block(ink,d*2.68,1.89,i*.77,.21,.92,.14)
    for(let i=0;i<4;i++) block(steel,d*2,2.38,-2.46+i*.32,1,.08,.18)
    block(white,d*2,2.45,1.4,1.21,.08,.54)
    block(ice,d*2,1.56,3.37,.7,.33,.19)
  }
  drum(ink,'y',0,2,-.44,1.84,.7)
  hull(ember,[-2.33,0,2.68,2.48,1.14],[-1.69,0,2.79,3.4,1.64],[.86,0,2.67,3.16,1.5],[1.59,0,2.51,1.95,.96])
  drum(steel,'y',-.5,3.62,-.75,.74,.32)
  drum(silver,'y',-.5,3.8,-.75,.49,.14)
  block(ink,.83,3.51,.27,.8,.44,.81)
  block(ice,.83,3.5,.69,.67,.23,.08)
  block(steel,0,2.65,1.66,1.35,1.21,.98)
  drum(ink,'z',0,2.66,3.16,.32,3.93)
  drum(gold,'z',0,2.66,2.62,.43,.88)
  block(steel,0,2.66,4.86,.96,.86,1.42)
  block(ink,0,2.66,5.58,.67,.61,.08)
  block(steel,1.18,4,-1.41,.09,2.21,.09)
}
function mantis({block,hull,drum}) {
  const leaf=0x82ba5e
  for(const d of [-1,1]) {
    const x=d*1.24
    hull(steel,[-1,x,.37,1.42,.74],[.67,x,.42,1.75,.84],[1.63,x,.27,1.51,.51])
    block(gold,x,.36,1.57,1.25,.36,.29)
    hull(ink,[-1.2,x,1.32,.86,.96],[.34,x,1.51,1.15,2.2],[1,x,1.76,.9,.85])
    block(leaf,x,1.27,.84,1.41,1.54,.67)
    drum(steel,'x',x,2.46,.63,.77,1.63)
    drum(gold,'x',x,2.46,.63,.44,1.77)
    block(silver,x,3.12,.19,.83,1.69,.96)
    drum(ink,'x',d*2.16,5.26,0,.79,1.63)
    hull(leaf,[-1.3,d*2.77,5.36,1.4,1.41],[-.48,d*2.77,5.66,1.87,1.83],[1.2,d*2.77,5.38,1.43,1.37])
    block(white,d*2.77,6.54,-.41,1.46,.13,.46)
    block(steel,d*2.8,4,0,.98,2.24,1.06)
    block(ink,d*2.8,3.45,.68,1.51,1.46,2.21)
    block(leaf,d*2.8,3.74,.6,1.7,1,1.66)
    for(const side of [-1,1]) {
      drum(silver,'z',d*2.8+side*.35,3.42,2.07,.29,.95,8)
      drum(ink,'z',d*2.8+side*.35,3.42,2.57,.16,.07,8)
    }
    block(steel,d*1.03,5.32,-1.62,1,2.74,1)
    block(ember,d*1.03,6.65,-1.62,.96,.31,.93)
  }
  drum(ink,'y',0,4,0,1.33,1.44)
  hull(leaf,[-1.47,0,5.28,2.8,2.23],[.14,0,5.41,3.81,2.51],[1.75,0,5.1,2.49,1.52])
  block(ink,0,5.23,1.72,2.17,.83,.34)
  block(ice,0,5.28,1.92,1.8,.32,.13)
  block(gold,0,4.51,1.6,.68,.53,.36)
  block(steel,-.98,6.98,-.38,.15,1.92,.15)
  block(ember,-.98,7.98,-.38,.22,.24,.22)
}

export const models={'Kestrel VTOL':kestrel,'Breaker tank':breaker,'Mantis walker':mantis}
export function model(name) {
  if(!Object.hasOwn(models,name)) throw Error('Unknown model.')
  const parts=builder()
  models[name](parts)
  return mesh(name,parts.faces)
}

// Centre one sphere on the bounding box for the entire sweep. The ground
// anchor is directly beneath its centre, independent of the viewing azimuth.
function mesh(name,faces) {
  const min=[Infinity,Infinity,Infinity],max=min.map(n=>-n)
  const vertices=[...new Set(faces.flatMap(f=>f.slice(0,3)))]
  for(const p of vertices) for(let k=0;k<3;k++) {
    min[k]=Math.min(min[k],p[k])
    max[k]=Math.max(max[k],p[k])
  }
  const centre=max.map((v,i)=>(v+min[i])/2)
  let radius=0
  for(const p of vertices) {
    for(let k=0;k<3;k++) p[k]-=centre[k]
    radius=Math.max(radius,Math.hypot(...p))
  }
  if(radius<1e-100) throw Error('The mesh has no usable extent.')
  const indices=new Map(vertices.map((p,i)=>[p,i]))
  const triangles=faces.map(([a,b,c,colour])=>[indices.get(a),indices.get(b),indices.get(c),colour])
  return {name,vertices,triangles,radius,ground:(max[1]-min[1])/2}
}

// Local OBJ subset. Positions and convex faces only. Texture coordinates,
// groups and material references are never followed or loaded.
export const objLimit=512*1024
export function readOBJ(text) {
  if(typeof text!=='string'||new TextEncoder().encode(text).length>objLimit)
    throw Error('Use an OBJ up to 512 KiB.')
  const points=[],faces=[]
  const number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
  for(const line of text.split(/\r\n?|\n/)) {
    const [tag,...args]=line.split('#',1)[0].trim().split(/\s+/)
    if(tag==='v') {
      if(points.length===8192||args.length<3||args.slice(0,3).some(s=>!number.test(s)||Math.abs(Number(s))>1e8))
        throw Error('Invalid position or more than 8,192 vertices.')
      points.push(args.slice(0,3).map(Number))
    }
    if(tag!=='f') continue
    if(args.length<3||args.length>32||faces.length+args.length-2>4096)
      throw Error('Use convex faces of 3–32 corners and at most 4,096 triangles.')
    const ring=args.map(token=>{
      if(!/^-?\d+(?:\/-?\d+|\/(?:-?\d+)?\/-?\d+)?$/.test(token)) throw Error('Invalid OBJ face.')
      const index=Number(token.split('/')[0])
      const p=points[index<0?points.length+index:index-1]
      if(!p) throw Error('Missing OBJ vertex.')
      return p
    })
    if(ring.length>3) checkConvex(ring)
    for(let i=2;i<ring.length;i++) faces.push([ring[0],ring[i-1],ring[i],silver])
  }
  if(!faces.length) throw Error('No OBJ faces found.')
  const result=mesh('Local mesh',faces)
  // Bound repeated overdraw as well as file size for the live CPU preview.
  let area=0,work=0
  for(const [a,b,c] of faces) {
    const u=b.map((x,i)=>(x-a[i])/result.radius),v=c.map((x,i)=>(x-a[i])/result.radius)
    area+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
    work+=Math.hypot(...u)**2+Math.hypot(...v)**2
  }
  if(!area||work>1600) throw Error('Degenerate or overly dense mesh. Simplify the geometry.')
  return result
}

// A triangle fan needs a convex boundary. Drop the axis with the greatest
// signed projected area, then require every vertex to lie inside each edge.
function checkConvex(ring) {
  const n=ring.length
  const areas=[0,1,2].map((x)=>{
    const y=(x+1)%3
    return ring.reduce((sum,a,i)=>{
      const b=ring[(i+1)%n]
      return sum+(a[x]-ring[0][x])*(b[y]-ring[0][y])-(a[y]-ring[0][y])*(b[x]-ring[0][x])
    },0)
  })
  const x=areas.map(Math.abs).indexOf(Math.max(...areas.map(Math.abs))),y=(x+1)%3
  for(let i=0;i<n;i++) {
    const a=ring[i],b=ring[(i+1)%n]
    for(const c of ring) {
      const cross=(b[x]-a[x])*(c[y]-a[y])-(b[y]-a[y])*(c[x]-a[x])
      if(cross/areas[x]< -1e-9) throw Error('Triangulate concave OBJ faces before loading.')
    }
  }
}
