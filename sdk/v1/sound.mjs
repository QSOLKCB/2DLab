// Event time is an input index at 60 Hz. No device clock enters this module.
import {labs,initialise,tick} from '../../src/labs.mjs'
import {validate,limit} from './replay.mjs'

export const sampleRate=24000
export const framesPerTick=400
export const tail=9
const size=framesPerTick*tail
const voices=8
const patches={
  jump:[260,550,0],gem:[760,1300,0],fall:[220,60,.12],
  shot:[420,90,.22],hit:[146,35,.5],guard:[90,230,.15]
}
export const kinds=Object.freeze(Object.keys(patches))

export function events(project) {
  const {scene,inputs,settings}=validate(project)
  const lab=labs.find(l=>l.id===scene),s=initialise(lab),out=[]
  for(const [at,input] of inputs.entries())
    tick(lab,s,settings,input,(kind,x,y)=>out.push({at,kind,x,y}))
  return out
}

function record(o,keys) {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))
    throw new TypeError('Invalid sound record')
}
function settings(options) {
  record(options,['listener','volume','spatial'])
  const {listener=240,volume=.5,spatial=true}=options
  if(!Number.isFinite(listener)||listener<0||listener>480||!Number.isFinite(volume)||
    volume<0||volume>1||typeof spatial!=='boolean') throw new RangeError('Invalid mix settings')
  return {listener,volume,spatial}
}
function gains(x,y,{listener,volume,spatial}) {
  if(!Number.isFinite(x)||!Number.isFinite(y)) throw new RangeError('Invalid sound position')
  const dx=spatial?x-listener:0,dy=spatial?y-135:0
  const pan=Math.max(-1,Math.min(1,dx/240))
  const gain=volume/(1+(dx*dx+dy*dy)/57600)
  return {pan,left:gain*Math.sqrt((1-pan)/2),right:gain*Math.sqrt((1+pan)/2)}
}
export function position(x,y,options={}) {
  return gains(x,y,settings(options))
}

// Linear chirp and seeded noise with a short attack and a squared decay.
// Fixed point phase units keep the waveform independent of host oscillators.
const cache=new Map()
function wave(kind) {
  if(cache.has(kind)) return cache.get(kind)
  const [start,end,noise]=patches[kind]
  const pcm=new Float32Array(size)
  let phase=0,seed=0x51d00d
  for(let i=0;i<size;i++) {
    phase=(phase+start*(size-i)+end*i)%(sampleRate*size)
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const triangle=1-4*Math.abs(phase/(sampleRate*size)-.5)
    const env=Math.min(1,i/48)*(1-i/(size-1))**2
    pcm[i]=env*((1-noise)*triangle+noise*(seed/2147483648-1))/voices
  }
  cache.set(kind,pcm)
  return pcm
}

export function mix(cues,options={}) {
  if(!Array.isArray(cues)||cues.length>limit*voices) throw new RangeError('Invalid sound list')
  const config=settings(options)
  let last=-1
  for(const c of cues) {
    record(c,['at','kind','x','y'])
    if(!Number.isInteger(c.at)||c.at<0||c.at>limit-1||c.at<last||!kinds.includes(c.kind)||
      !Number.isFinite(c.x)||!Number.isFinite(c.y)) throw new RangeError('Invalid or unordered cue')
    last=c.at
  }
  const length=cues.length?(last+tail)*framesPerTick:0
  const left=new Float32Array(length),right=new Float32Array(length)
  const active=[]
  let dropped=0
  for(const c of cues) {
    while(active.length&&active[0]<=c.at) active.shift()
    if(active.length===voices) {dropped++;continue}
    active.push(c.at+tail)
    const gain=gains(c.x,c.y,config),pcm=wave(c.kind),offset=c.at*framesPerTick
    for(let i=0;i<size;i++) {
      left[offset+i]+=pcm[i]*gain.left
      right[offset+i]+=pcm[i]*gain.right
    }
  }
  return {left,right,dropped}
}

export function wav(cues,options={}) {
  const {left,right}=mix(cues,options)
  const bytes=new Uint8Array(44+left.length*4),view=new DataView(bytes.buffer)
  const word=(i,v)=>view.setUint16(i,v,true)
  const long=(i,v)=>view.setUint32(i,v,true)
  function tag(i,s) {
    for(const char of s) bytes[i++]=char.charCodeAt(0)
  }
  tag(0,'RIFF')
  long(4,bytes.length-8)
  tag(8,'WAVEfmt ')
  long(16,16)
  word(20,1)
  word(22,2)
  long(24,sampleRate)
  long(28,sampleRate*4)
  word(32,4)
  word(34,16)
  tag(36,'data')
  long(40,bytes.length-44)
  for(let i=0;i<left.length;i++) {
    view.setInt16(44+i*4,Math.round(left[i]*32767),true)
    view.setInt16(46+i*4,Math.round(right[i]*32767),true)
  }
  return bytes
}
