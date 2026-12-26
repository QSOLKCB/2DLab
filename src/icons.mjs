import {sprite} from './pixels.mjs'

const shapes={
  tactics:'M12 2L22 7L12 12L2 7ZM2 12L12 17L22 12M2 17L12 22L22 17M9 7H15M12 5V9',
  fort:'M3 3H7V7H10V3H14V7H17V3H21V10L19 12V21H5V12L3 10ZM9 21V17A3 3 0 0 1 15 17V21',
  gem:'M12 2L21 9L16 21H8L3 9ZM3 9H21M12 2L9 9L12 21L15 9Z',
  bolt:'M14 2L4 14H11L10 22L20 10H13Z',
  flag:'M5 22V3M5 5C10 0 14 10 21 4V15C14 21 10 11 5 16',
  cube:'M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22',
  pivot:'M19 12A7 7 0 1 1 5 12A7 7 0 1 1 19 12ZM12 2V8M12 16V22M2 12H8M16 12H22M11 12H13',
  fan:'M12 5L3 17M12 5V20M12 5L21 17M2 13V18H7M17 18H22V13',
  spiral:'M12 12C15 8 19 15 14 17C7 20 3 10 9 6C17 1 26 12 19 19C11 27 -1 17 4 7',
  lane:'M5 21C0 13 13 11 7 3M17 21C12 13 25 11 19 3M11 21L10 18M12 13L14 10M14 5L13 3',
  barrage:'M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12ZM12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5',
  sun:'M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12Z',
  rim:'M18 4A10 10 0 1 0 18 20A9 9 0 0 1 18 4ZM20 7V13M17 10H23',
  shadow:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7ZM22 18A10 3 0 1 1 2 18A10 3 0 1 1 22 18ZM6 18H18',
  bounds:'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M7 7H17V17H7Z',
  anchor:'M12 7A2.5 2.5 0 1 0 12 2A2.5 2.5 0 1 0 12 7V22M7 10H17M2 14L6 15M22 14L18 15M2 14Q3 20 12 22Q21 20 22 14',
  pixels:'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15ZM9 9H15V15H9Z',
  curve:'M4 19C4 4 20 20 20 5M2 18H6V22H2ZM18 2H22V6H18ZM4 18V6M20 6V18M2 6H6M18 18H22',
  rows:'M3 4H21M6 8H18M2 12H22M6 16H18M3 20H21',
  split:'M12 2V22M8 5H3V19H8M16 5H21V19H16',

  layers:'M2 8L12 3L22 8L12 13ZM2 12L12 17L22 12M2 16L12 21L22 16',
  path:'M6 17H16A3 3 0 0 0 16 11H8A3 3 0 0 1 8 5H17M14 2L17 5L14 8M6 17A2 2 0 1 0 2 17A2 2 0 1 0 6 17',
  pencil:'M4 15L16 3L21 8L9 20L3 21ZM13 6L18 11',
  open:'M3 19V5H10L12 8H20V11M3 19L6 11H22L19 19Z',
  plus:'M5 12H19M12 5V19',
  undo:'M9 5L3 11L9 17M3 11H15Q21 11 21 19',
  redo:'M15 5L21 11L15 17M21 11H9Q3 11 3 19',
  grid:'M3 3H21V21H3ZM9 3V21M15 3V21M3 9H21M3 15H21',
  eraser:'M3 14L14 3L21 10L11 20H9ZM7 10L14 17M10 20H22',
  bucket:'M3 12L12 3L20 11L11 20ZM4 12H19M5 3L12 10M20 15Q16 21 20 21Q24 21 20 15',
  dropper:'M4 16L13 7L17 11L8 20L3 21ZM11 5L19 13M14 7L18 3Q22 1 21 6L17 10',
  hand:'M7 13V6Q9 3 10 6V11V4Q12 1 13 4V11V5Q15 2 16 5V12V8Q18 5 19 8V16L16 21H9L3 13Q3 10 6 12Z',
  flipX:'M3 19L9 6V19ZM21 19L15 6V19ZM12 2V22',
  flipY:'M5 3L18 9H5ZM5 21L18 15H5ZM2 12H22',
  clear:'M4 4H20V20H4ZM8 8L16 16M16 8L8 16',
  frames:'M3 4H21V20H3ZM3 8H21M3 16H21M8 4V8M16 4V8M8 16V20M16 16V20M12 8V16',
  left:'M15 5L8 12L15 19', right:'M9 5L16 12L9 19',
  back:'M10 5L3 12L10 19M3 12H21',
  duplicate:'M3 16V3H16M8 8H21V21H8Z',
  delete:'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
  preview:'M2 4H22V18H2ZM8 21H16M10 8L15 11L10 14Z',
  game:'M7 6H17Q20 6 21 12L22 17Q21 21 16 16H8Q3 21 2 17L3 12Q4 6 7 6ZM6 11H10M8 9V13M15 12H15.5M18 10H18.5',
  palette:'M12 3C2 3 -1 15 7 20Q14 23 13 18Q12 14 17 15Q23 16 21 10Q20 3 12 3ZM7 12H8M10 7H11M15 8H16',
  swap:'M3 8H21L16 3M21 16H3L8 21',
  book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
  github:'M9 22V18L9.6 16C5 15 3 13 3 9Q3 7 4.5 5.6Q4 4 4.6 2Q7 2 9 3.5Q12 2.6 15 3.5Q17 2 19.4 2Q20 4 19.5 5.6Q21 7 21 9Q21 15 14.4 16L15 18V22M9 20Q5 21 4 18L2 17',
  camera:'M3 7H7L9 4H15L17 7H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
  link:'M10 14L14 10M8 11L4 15A4 4 0 0 0 10 21L14 17M16 13L20 9A4 4 0 0 0 14 3L10 7',
  pause:'M6 4H9V20H6ZM15 4H18V20H15Z', play:'M6 3L20 12L6 21Z',
  step:'M5 4L16 12L5 20ZM19 4V20',restart:'M3 10A9 9 0 1 1 5 18M3 4V10H9',
  reset:'M3 10A9 9 0 1 1 5 18M3 4V10H9',mute:'M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15',
  sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  tune:'M3 6H7M11 6H21M3 12H14M18 12H21M3 18H6M10 18H21M7 4H11V8H7ZM14 10H18V14H14ZM6 16H10V20H6Z',
  bulb:'M9 18H15M10 21H14M9 15C9 13 5 13 5 8A7 6 0 1 1 19 8C19 13 15 13 15 15Z',
  save:'M12 3V15M7 10L12 15L17 10M4 16V20H20V16', close:'M5 5L19 19M19 5L5 19'
}
export function icon(el,id) {
  const fill=['play','pause','step'].includes(id)?'currentColor':'none'
  el.querySelector('svg')?.remove()
  el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+
    '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+shapes[id]+'"/></svg>')
}
const stamps=[
  ['.......wwww','......wwwwww','.....wwwwwwww','...g.ww.dd.dw','..gggwgdddddd','....ggggggg','......wgwgg..ww','..ww..wwwggwwww','..wwwwwgggg.gg','...gggggggg','....gg...ggg','.........www','.........www'],
  ['......yy','......yooo','......yooooo','......yooooooo','......yoooo','......yo','......y','....ggyg','...ggggggg','..ggbggggbg','.ggbbggggbbg','ggbbbbggbbbgg','..bbbbbbbbbb'],
  ['......p','....ppwpp','..ppwwwwwpp','ppwwwwwwwwwpp','ppppwwwwwpppp','..ppppppppp','bb..ppppp..bb','bbbb..p..bbbb','..bbbbbbbbb','pp..bbbbb..pp','pppp..b..pppp','..ppppppppp','....ppppp','......p'],
  ['.....rrrrrr','...rrwwrrrro','..rrwwrrrroo','..rrrrrrrooo','.rrrrrrroooo','.rrooorrrooo','.rrrooooooo','..rroooooo','....rrrrrr','....wwwwww','....wwowww','....oooooo'],
  ['w...........w','ww.........ww','.ww.......ww','.cww.....wwc','..cww...wwc','...cww.wwc','....cwwwc','..y..cwc..y','...ywwcwwy','...oy..oyy','..o..y.y..o','.y.........y'],
  ['......w','.....www','.....wcw','....wwcww','....wccbw','..r.wwbww.r','..rrwwwwwrr','.rrrwwwwwwrr','rrr.bwwwb.rrr','rr..bbbbb..rr','....o.y.o','......o']
]
export function stamp(index) {
  const el=document.createElement('canvas')
  el.width=el.height=16
  el.setAttribute('aria-hidden','true')
  sprite(el.getContext('2d'),stamps[index],{w:'#fff4d9',g:'#aff26c',d:'#231c31',y:'#ffe177',
    o:'#cf544c',p:'#bb8ef6',r:'#ff7972',b:'#5388b8',c:'#65eafb'},1,1)
  return el
}
