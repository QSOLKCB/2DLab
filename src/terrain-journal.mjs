import {history,starter,at} from './terrain.mjs'
import {navigation,compareReach} from './terrain-navigation.mjs'

// Metadata follows the validated snapshots through undo, redo and branching.
// A cut keeps only its own coordinates and label, never a chain of old maps.
export function journal(initial=starter()) {
  const model=history(initial)
  const notes=new WeakMap()
  let serial=0
  function start(title) {
    notes.set(model.project,{title,field:navigation(model.project)})
  }
  start(initial.name)

  function preview(next,title) {
    const before=model.project,previous=notes.get(before)
    const field=navigation(next),change=compareReach(previous.field,field)
    const edited=[]
    for(let y=0;y<field.h;y++) for(let x=0;x<field.w;x++) {
      if(at(before,x,y)!==at(next,x,y)) edited.push(y*field.w+x)
    }
    if(before.marks!==next.marks) {
      const markers=m=>new Map(m.marks.map(([x,y,t])=>[y*field.w+x,t]))
      const a=markers(before),b=markers(next)
      for(const p of new Set([...a.keys(),...b.keys()])) if(a.get(p)!==b.get(p)) edited.push(p)
    }
    const cut=change.cut?{title,edited}:field.steps<0?previous.cut:null
    return {title,field,change,edited,cut,from:previous.field.steps}
  }

  function commit(next,title) {
    if(model.project===next) return
    const note=preview(next,'#'+(serial+1)+' '+title)
    model.commit(next)
    serial++
    notes.set(model.project,note)
  }
  return {
    model,preview,commit,
    get current(){return notes.get(model.project)},
    get entries(){return model.entries.map(m=>notes.get(m))},
    open(raw){model.open(raw);start('Opened · '+model.project.name)},
    create(next){model.commit(next);start('New · '+model.project.name)}
  }
}
