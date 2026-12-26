// A small mining automaton. Each plate writes colour and height together
// so the highlights move across the same articulated parts on every cel.
import {rgb} from './sprites.mjs'
import {relief} from './lighting.mjs'

const metal={
  ink:'#12152b',deep:'#242845',steel:'#586588',silver:'#acbfd1',white:'#fcf6d5',
  paint:'#ffaa32',gold:'#ffdc63',rust:'#be5029',red:'#ec4737',
  glass:'#0d263c',blue:'#097294',light:'#5dfbf5',shine:'#d3fff3'
}
const colours=Object.fromEntries(Object.entries(metal).map(([k,v])=>[k,[...rgb(v),255]]))
const size=80
function cel(t) {
  const rgba=new Uint8ClampedArray(size*size*4)
  const height=new Float32Array(size*size)
  const bob=Math.round(1.4*Math.sin(t*Math.PI/6))
  function plate(x,y,w,h,colour,cut=0,z=1,curve=0) {
    for(let v=0;v<h;v++) for(let u=0;u<w;u++) {
      const edge=Math.min(u,w-1-u)+Math.min(v,h-1-v)
      if(edge<cut) continue
      const i=(y+v)*size+x+u
      const a=(2*u+1)/w-1,b=(2*v+1)/h-1
      rgba.set(colours[colour],4*i)
      height[i]=z+curve*Math.max(0,1-a*a-b*b)
    }
  }
  function shell(x,y,w,h,colour,cut=2,z=1,curve=2) {
    plate(x-1,y-1,w+2,h+2,'ink',cut+1,z-1)
    plate(x,y,w,h,colour,cut,z,curve)
  }
  // Jointed legs and steel toe caps.
  for(const d of [-1,1]) {
    const x=40+d*12
    shell(x-6,54,13,18,'deep')
    plate(x-4,58,10,7,'steel',1,2,3)
    plate(x-2,60,6,2,'silver',0,3)
    shell(x-9,65,19,11,'ink')
    plate(x-8,65,17,8,'paint',2,2,3)
    plate(x-7,68,15,4,'steel',1,2,3)
    plate(x-5,68,10,1,'silver',0,3)
    for(let i=-6;i<=6;i+=4) plate(x+i,74,2,2,'steel')
  }
  shell(26,35+bob,29,24,'rust',5,2,4)
  shell(29,40+bob,23,15,'paint',3,3,5)
  plate(31,52+bob,19,4,'deep',1,3)
  for(let i=33;i<50;i+=4) plate(i,53+bob,2,2,'silver',0,4)
  shell(33,43+bob,14,7,'steel',1,5,2)
  plate(34,44+bob,12,5,'glass',1,6)
  for(let i=35;i<46;i+=3) plate(i,45+bob,2,3,i<44?'light':'blue',0,7)
  for(const d of [-1,1]) {
    const x=40+d*24,y=35+bob+d*Math.round(Math.sin(t*Math.PI/6))
    shell(x-6,y+4,13,15,'deep',2)
    shell(x-8,y,17,11,'paint',3,2,4)
    plate(x-5,y+1,9,2,'gold',1,4)
    plate(x-6,y+8,13,2,'rust',1,2)
    shell(x-6,y+18,13,12,'steel',2,1)
    plate(x-3,y+22,7,8,'ink',1)
    plate(x-6,y+24,2,4,'silver',0,2)
    shell(x-8,y+12,17,10,'paint',2,2,3)
    for(let i=0;i<3;i++) plate(x-5+i*4,y+14,2,5,'rust',0,2)
    plate(x-6,y+20,13,1,'gold',0,3)
  }
  // Antenna, enamel head casing, inset visor and an animated status light.
  const y=12+bob
  plate(51,y-8,3,12,'ink')
  plate(52,y-6,1,9,'silver')
  shell(49,y-10,7,6,'red',2,1,2)
  plate(51,y-9,3,2,t%6<3?'white':'gold',0,2)
  shell(19,y,42,30,'rust',8,2,7)
  plate(20,y,40,26,'paint',7,3,7)
  plate(26,y+2,27,5,'gold',2,4,4)
  plate(29,y+2,13,1,'white',0,6)
  plate(36,y,8,10,'rust',1,4,2)
  plate(37,y+1,6,6,'silver',1,4,4)
  plate(38,y+2,4,3,'white',1,6)
  shell(22,y+10,36,16,'deep',4,5,3)
  plate(24,y+12,32,12,'glass',3,6,4)
  plate(27,y+12,26,2,'blue',1,7)
  plate(27,y+15,3,2,'steel',1,7)
  for(const d of [-1,1]) {
    const x=40+d*21
    shell(x-3,y+11,7,13,'steel',2,4,3)
    plate(x-2,y+14,5,6,'deep',1,4)
    plate(x-1,y+15,3,4,'paint',1,5)
    const u=40+d*7
    plate(u-3,y+15,6,8,'blue',2,7)
    plate(u-2,y+(t===10?19:15),4,t===10?1:7,'light',t===10?0:1,8)
    if(t!==10) plate(u-1,y+16,2,3,'shine',0,8)
  }
  plate(32,y+27,16,3,'silver',1,3,3)
  return relief(size,rgba,height)
}

export function miner() {
  return {name:'Lumen 06',size,inset:77,clock:{at:ms=>Math.floor(ms/100)%12},
    frames:Array.from({length:12},(_,i)=>cel(i))}
}
