import {box,oval,line,glow,frame,sprite,ink,cyan,sun} from './pixels.mjs'

const shell={X:ink,O:'#414269',w:'#fffde1',s:'#b0b5ce',c:cyan,b:'#188aae',r:'#ed4f35',a:'#ffb438'}
const rival={...shell,w:'#ff8872',s:'#ba3753',c:sun,b:'#ff673d',r:'#8c70ff',a:'#d4aaff'}
const helmet=[
  '...XX..........',
  '...XaX.........',
  '...XwXXXXXXXX..',
  '..XwwwwwwwwwwX.',
  '.XwswwwwwwwwswX',
  '.XsswXXXXXXXXXX',
  'XOOXsXOOOOOOOXX',
  'XaaXsXXXcXXcXXX',
  'XrrXssXXcXXcXXX',
  '.XOXssXXbXXbXX.',
  '..XXsswwwwwwwX.',
  '...XXsssssssX..',
  '....XXXXXXXX...'
]
const coat=[
  '.XXXXXXXXX.',
  'XraaaaaarrX',
  '.XrrrrrrrX.',
  '.XOswwwsX..',
  'XssXwcasX..',
  'XwwXwwwsXX.',
  'XssXsssXwX.',
  '.XXXOOOXXX.',
  '..XXXXX....'
]
export const courierPose=(t,walk,jump)=>jump?1:walk?Math.floor(t/5)%4:0
export function courier(g,x,y,t,dir,walk,jump) {
  x=Math.round(x)
  y=Math.round(y)
  const pose=courierPose(t,walk,jump)
  const bob=walk?pose%2:Math.round(Math.sin(t*.06)*.55)
  for(let i=0;i<2;i++) {
    const off=[2,5,2,-1][pose]*(i?1:-1)
    const h=(i===0 && pose===1)||(i===1 && pose===3)?3:0
    box(g,x+off-2,y-7,5,7-h,ink)
    box(g,x+off-1,y-5,3,3-h,'#8583ac')
    box(g,x+off-2+(dir>0?1:-2),y-h-3,6,3,ink)
    box(g,x+off-1,y-h-3,4,1,'#fd9a45')
  }
  for(let i=0;i<17;i++) {
    const dy=Math.round(Math.sin(i*.38+t*.15)*1.25+i*(walk?-.16:.17))
    box(g,x-(4+i)*dir,y-13+dy,1,i<13?4:2,'#b02f47')
    box(g,x-(4+i)*dir,y-13+dy,1,2,i%7?'#ff5931':'#ffbd4c')
  }
  sprite(g,coat,shell,x-5*dir,y-14+bob,dir)
  sprite(g,helmet,shell,x-7*dir,y-25+bob,dir)
}
export function fighter(g,u,t,cpu,scale=1) {
  const pal=cpu?rival:shell
  const {move:m,dir}=u
  const hit=m && m.frame>=m.start && m.frame<m.start+4
  const wind=m && m.frame<m.start
  const step=u.walking?Math.sin(t*.25)*5:0
  const lean=hit?5:u.stun?-5:wind?-3:0
  const bob=Math.round(Math.sin(t*.12))+(wind?3:0)
  g.save()
  g.translate(Math.round(u.x),Math.round(u.y))
  g.scale(dir*scale,scale)
  if (!u.hp) {g.translate(13,-10);g.rotate(-Math.PI/2)}
  function plate(x,y,w,h,c) {
    box(g,x-1,y-1,w+2,h+2,ink)
    box(g,x,y,w,h,c)
    box(g,x+1,y,w-2,2,pal.w)
    box(g,x+1,y+h-2,w-2,2,pal.O)
  }
  for (const side of [-1,1]) {
    const x=Math.round(side*(10+step))
    line(g,-2,-15,x-2,-6,ink,6)
    plate(x-4,-9,7,7,pal.s)
    plate(x-5,-4,11,4,pal.s)
  }
  plate(lean-9,-28+bob,16,14,pal.s)
  box(g,lean-4,-26+bob,8,4,ink)
  box(g,lean-3,-25+bob,6,2,pal.c)
  plate(lean-11,-29+bob,8,9,pal.w)
  sprite(g,helmet,pal,lean-7,-42+bob)
  for(let i=0;i<16;i++) box(g,lean-6-i,-30+bob+Math.sin(t*.18+i*.3)*2+i*.25,2,3,pal.r)
  box(g,lean-8,-31+bob,16,4,pal.r)
  box(g,lean-6,-31+bob,14,1,pal.a)
  for (const front of [true,false]) {
    const ext=front && hit
    // Reach is in world pixels. The glove extends five sprite pixels past its centre.
    const hand=ext ? m.reach / scale - 5 : front ? (wind ? 5 : 14) : -4
    const y=ext && m.handY!==undefined?m.handY:-26+bob+(u.guard?-8:front?0:5)
    line(g,lean-5,-26+bob,hand-3,y-3,ink,7)
    line(g,lean-4,-25+bob,hand-2,y-2,pal.O,4)
    plate(hand-5,y-5,10,10,pal.s)
    box(g,hand+2,y-3,3,6,pal.a)
  }
  if(u.guard) frame(g,17,-39,2,28,cyan)
  if(wind && cpu) {
    box(g,-1,-53,3,5,sun)
    box(g,-1,-46,3,2,sun)
  }
  g.restore()
}
const hull=[
  '....XX.......................',
  '....XwXX.....................',
  '.....XwwXX...................',
  '.....XsswwXX.....XXX.........',
  '.XXXXXrrswwwXXXXXcccXX.......',
  '.XsssXrrrswwwwXbccccwwXXX....',
  'XOOssXrrrswwwwXXXXXXwwwwwXXX.',
  'XOOOOXaaawwwwwwwwwwwwwwwwwwwX',
  'XOOssXrrrsssssssssssssssXXXX.',
  '.XsssXrrrswwwwwXXXXXXXXX.....',
  '.XXXXXrrswwwXXX..............',
  '.....XsswwXX.................',
  '.....XwwXX...................',
  '....XwXX.....................',
  '....XX.......................'
]
export function ship(g,x,y,t,enemy,light) {
  const d=enemy?-1:1
  if(light) glow(g,x-d*14,y,19,enemy?'#ff517988':'#54d9ff88')
  for(let i=-2;i<=2;i++) {
    const w=8-Math.abs(i)*3+(t+i*2)%4
    box(g,x-(13+w)*d,y+i,w*d,1,i===0?'#ffffff':enemy?'#ff775a':cyan)
  }
  sprite(g,hull,enemy?rival:shell,Math.round(x)-14*d,Math.round(y)-7,d)
}
