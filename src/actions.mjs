// Action Editor. Coordinates are sprite pixels relative to a fighter's feet.
// Move frames, cancel windows and replay ticks are all one-based and inclusive.
export const format='qsol.2dlab.actions.v1', keys='JKLIUONM', limit=180
export const conditions=['hit','block','contact','always']
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const copy=value=>structuredClone(value)
export const compareInput=(a,b)=>a.tick-b.tick||a.side-b.side
export const firstActive=m=>m.frames.findIndex(f=>f.live)+1
export const lastActive=m=>m.frames.findLastIndex(f=>f.live)+1
export function phase(m,n) {
  if(m.frames[n-1].live) return m.kind==='throw'?'Grab':'Active'
  if(n<firstActive(m)) return 'Startup'
  return n>lastActive(m)?'Recovery':'Gap'
}

export function starter() {
  const body=[-11,-42,22,42]
  function action(name,kind,total,first,last,hit,damage,stun,push,cancels) {
    const frames=Array.from({length:total},(_,i)=>{
      const live=i+1>=first&&i+1<=last
      return {live,hit:[...hit],hurt:live?[-9,-42,24,42]:[...body]}
    })
    return {name,kind,damage,stun,push,flight:14,frames,cancels}
  }
  return {
    format,body,distance:40,guard:false,
    moves:[
      action('Spark jab','strike',18,5,7,[21,-33,15,12],6,14,2,[
        {to:1,from:6,until:11,when:'hit'},{to:3,from:6,until:10,when:'contact'}
      ]),
      action('Drive cross','strike',24,7,10,[22,-32,21,14],10,16,3,[
        {to:2,from:8,until:14,when:'hit'}
      ]),
      action('Arc uppercut','strike',28,8,12,[19,-43,22,22],16,20,14,[]),
      action('Pivot throw','throw',22,6,8,[13,-34,21,21],18,17,10,[])
    ],
    inputs:[{tick:1,side:0,id:0},{tick:8,side:0,id:1},{tick:18,side:0,id:2}]
  }
}

function check(ok,message) {if(!ok) throw new Error(message)}
function record(value,fields) {
  const names=fields.split(' ')
  check(value && typeof value==='object' && !Array.isArray(value) &&
    Object.keys(value).length===names.length && names.every(k=>Object.hasOwn(value,k)),
    'Unexpected or missing action fields.')
}
function integer(n,min,max,title) {
  check(Number.isInteger(n)&&n>=min&&n<=max,title+' must be '+min+'–'+max+'.')
}
function rect(r) {
  check(Array.isArray(r)&&r.length===4,'Expected X, Y, width and height.')
  const [x,y,w,h]=r
  integer(x,-28,57,'X')
  integer(y,-54,-3,'Y')
  integer(w,3,60-x,'Width')
  integer(h,3,-y,'Height')
}
export function validate(p) {
  record(p,'format moves body distance guard inputs')
  check(p.format===format,'Open a 2D Lab actions.v1 project.')
  integer(p.distance,24,74,'Spacing')
  check(typeof p.guard==='boolean','Invalid guard setting.')
  rect(p.body)
  check(Array.isArray(p.moves)&&p.moves.length>=1&&p.moves.length<=keys.length,'Use 1–8 moves.')
  for(const m of p.moves) {
    record(m,'name kind damage stun push flight frames cancels')
    check(typeof m.name==='string'&&m.name.trim()&&m.name.length<=28&&!/[\x00-\x1f]/.test(m.name),'Use a move name of 1–28 characters.')
    check(['strike','throw'].includes(m.kind),'Choose strike or throw.')
    integer(m.damage,1,99,'Damage')
    integer(m.stun,0,60,'Stun')
    integer(m.push,0,36,'Push')
    integer(m.flight,6,30,'Throw flight')
    check(Array.isArray(m.frames)&&m.frames.length>=1&&m.frames.length<=60,'Use 1–60 move frames.')
    for(const f of m.frames) {
      record(f,'live hit hurt')
      check(typeof f.live==='boolean','Invalid active frame.')
      rect(f.hit)
      rect(f.hurt)
    }
    check(firstActive(m)>0,'Keep at least one active frame.')
    check(Array.isArray(m.cancels)&&m.cancels.length<=12,'Use up to 12 cancel windows.')
    for(const c of m.cancels) {
      record(c,'to from until when')
      integer(c.to,0,p.moves.length-1,'Cancel target')
      integer(c.from,1,m.frames.length,'Opening frame')
      integer(c.until,c.from,m.frames.length,'Closing frame')
      check(conditions.includes(c.when),'Unknown cancel condition.')
    }
  }
  check(Array.isArray(p.inputs)&&p.inputs.length<=limit*2,'Too many inputs.')
  p.inputs.forEach((e,i)=>{
    record(e,'tick side id')
    integer(e.tick,1,limit,'Input tick')
    integer(e.side,0,1,'Fighter')
    integer(e.id,0,p.moves.length-1,'Move')
    if(i) check(compareInput(p.inputs[i-1],e)<0,'Sort inputs by tick and fighter, one per fighter per tick.')
  })
  return p
}
export function parse(raw) {
  check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=131072,'Use an action file up to 128 KiB.')
  return validate(JSON.parse(raw))
}

export function putInput(p,tick,side,id) {
  p.inputs=p.inputs.filter(e=>e.tick!==tick||e.side!==side)
  if(id!==null) p.inputs.push({tick,side,id})
  p.inputs.sort(compareInput)
}
export function removeMove(p,id) {
  check(p.moves.length>1,'Keep at least one move.')
  p.moves.splice(id,1)
  p.inputs=p.inputs.filter(e=>e.id!==id)
  for(const e of p.inputs) if(e.id>id) e.id--
  for(const m of p.moves) {
    m.cancels=m.cancels.filter(c=>c.to!==id)
    for(const c of m.cancels) if(c.to>id) c.to--
  }
}
export function resize(m,length) {
  integer(length,1,60,'Length')
  if(length<m.frames.length) {
    check(length>=lastActive(m),'Move active frames inside the new length first.')
    check(m.cancels.every(c=>c.until<=length),'Move cancel windows inside the new length first.')
    m.frames.length=length
  }
  while(m.frames.length<length) m.frames.push({...copy(m.frames.at(-1)),live:false})
}
export function history() {
  let project=starter(),saved=project
  const undo=[],redo=[]
  function commit(next) {
    validate(next)
    if(JSON.stringify(next)===JSON.stringify(project)) return
    undo.push(project)
    if(undo.length>64) undo.shift()
    redo.length=0
    project=next
  }
  return {
    get project(){return project},get dirty(){return project!==saved},
    get canUndo(){return !!undo.length}, get canRedo(){return !!redo.length},
    edit(fn){const next=copy(project);fn(next);commit(next)},
    open(raw){commit(parse(raw));saved=project},
    save(){saved=project},
    undo(){if(undo.length){redo.push(project);project=undo.pop()}},
    redo(){if(redo.length){undo.push(project);project=redo.pop()}}
  }
}

// Rectangles use half-open bounds. Touching only at an edge is a miss.
export function world([x,y,w,h],actor) {
  return [actor.x+(actor.dir===1?x:-x-w),actor.y+y,w,h]
}
export function overlap([x,y,w,h],[a,b,c,d]) {
  return x<a+c&&x+w>a&&y<b+d&&y+h>b
}
export function boxes(p,a) {
  const pose=p.moves[a.id]?.frames[a.frame-1]
  return {hurt:world(pose?.hurt??p.body,a),hit:pose?.live?world(pose.hit,a):null}
}
export function canCancel(move,frame,result,to) {
  return move.cancels.some(c=>c.to===to&&frame>=c.from&&frame<=c.until&&
    (c.when==='always'||c.when===result||(c.when==='contact'&&['hit','block'].includes(result))))
}
export function fighters(p) {
  return [0,1].map(i=>({
    x:i*p.distance,y:0,dir:i?-1:1,id:-1,frame:0,result:'',stun:0,rotation:0,
    guard:i===1&&p.guard,hits:0,damage:0,combo:0,peak:0
  }))
}
function idle(a) {a.id=-1;a.frame=0;a.result=''}
function face(pair) {
  pair[0].dir=pair[0].x<pair[1].x?1:-1
  pair[1].dir=-pair[0].dir
}

// Inputs arrive before collision on their tick. A hit-confirm cancel can
// therefore start on the tick after contact. Each move spends one contact.
export function replay(p) {
  return simulate(p)
}

// The optional probe observes both poses before priority, pushback or interruption.
export function simulate(p,probe) {
  const pair=fighters(p),log=[]
  let carry=null,cursor=0
  for(let tick=1;tick<=limit;tick++) {
    const events=[]
    let contact=null
    const emit=(side,type,id)=>events.push({side,type,id})
    const score=(i,m,chain)=>{
      const a=pair[i],b=pair[1-i]
      a.hits++
      a.combo=chain?a.combo+1:1
      a.peak=Math.max(a.peak,a.combo)
      a.damage+=m.damage
      b.stun=m.stun
      b.combo=0
      idle(b)
      b.guard=false
    }
    const held=!!carry
    if(!held) for(const a of pair) {
      if(a.id>=0&&++a.frame>p.moves[a.id].frames.length) idle(a)
    }
    while(p.inputs[cursor]?.tick===tick) {
      const {side,id}=p.inputs[cursor++],a=pair[side]
      const cancel=a.id>=0
      if(held) emit(side,'Locked',id)
      else if(a.stun) emit(side,'Stunned',id)
      else if(cancel&&!canCancel(p.moves[a.id],a.frame,a.result,id)) emit(side,'Denied',id)
      else {
        a.id=id
        a.frame=1
        a.result=''
        emit(side,cancel?'Cancel':'Start',id)
      }
    }
    if(held) {
      const {owner:i,from,dir,chain}=carry
      const a=pair[i],b=pair[1-i],m=p.moves[a.id]
      const progress=++carry.age/m.flight
      const landing=a.x-dir*(24+m.push)
      b.x=from+(landing-from)*progress
      b.y=-32*4*progress*(1-progress)
      b.rotation=dir*Math.PI*2*progress
      if(carry.age===m.flight) {
        b.x=landing
        b.y=b.rotation=0
        a.frame=lastActive(m)
        a.result='hit'
        score(i,m,chain)
        face(pair)
        emit(i,'Slam',a.id)
        carry=null
      }
    } else {
      const stunned=pair.map(a=>a.stun>0)
      for(const [i,a] of pair.entries()) {
        a.guard=i===1&&p.guard&&a.id<0&&!stunned[i]
        if(!stunned[1-i]) a.combo=0
      }
      const extra=probe?.(tick,pair)
      for(const [i,a] of pair.entries()) {
        if(a.id<0||a.result) continue
        const b=pair[1-i],m=p.moves[a.id],attack=boxes(p,a).hit
        if(!attack) continue
        if(!overlap(attack,boxes(p,b).hurt)&&!extra?.[i]) {
          if(a.frame===lastActive(m)) {a.result='miss';emit(i,'Miss',a.id)}
          continue
        }
        // Keep the receiving pose for this tick, before interruption or push.
        contact={side:1-i,pose:{...b}}
        if(m.kind==='throw') {
          carry={owner:i,from:b.x,dir:a.dir,age:0,chain:stunned[1-i]}
          idle(b)
          b.guard=false
          b.stun=0
          a.result='grab'
          emit(i,'Grab',a.id)
          break
        }
        if(b.guard) {
          a.result='block'
          b.x+=a.dir*Math.min(3,m.push)
          emit(i,'Block',a.id)
        } else {
          a.result='hit'
          score(i,m,stunned[1-i])
          b.x+=a.dir*m.push
          emit(i,'Hit',a.id)
        }
        break
      }
    }
    log.push({tick,pair:pair.map(a=>({...a})),held:carry?.owner??-1,events,contact})
    // A fresh stun blocks the NEXT N inputs. Show the final locked tick as 1.
    for(const [i,a] of pair.entries()) {
      if(a.stun && contact?.side!==i && !held) a.stun--
    }
  }
  return log
}
export function firstDifference(a,b) {
  return a.findIndex((state,i)=>JSON.stringify(state)!==JSON.stringify(b[i]))+1
}
