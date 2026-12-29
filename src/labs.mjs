import {platform,run} from './platform.mjs'
import {board,advanceBoard} from './board.mjs'
import {combat,fight,phase} from './combat.mjs'
import {shooter,fly} from './shooter.mjs'

const stop=['stop','Hit stop',0,12,5,'frames']
const common=[['light','Lighting & FX',true],['guides','Collision guides',false]]
const combatKeys=[['J','Strike'],['K','Heavy'],['Shift','Guard']]
export const labs=[
  {
    id:'platformer', genre:'Platformer', title:'Skyline Relay', create:platform, update:run,
    goal:'Cross the rooftops and reach the radio mast. Collect the eight shards along the way.',
    keys:[['A D','Move'],['Space','Jump']],
    settings:[['parallax','Parallax',0,150,100,'%'],['grace','Coyote time',0,12,6,'frames'],
      ['buffer','Jump buffer',0,12,6,'frames'],...common],
    stats:s=>[['Shards',s.gems.filter(g=>g.got).length+' / 8'],['Air time',s.air+' f'],['Falls',s.falls]],
    note:'Walk off a roof, then jump a few frames late. Coyote time keeps the jump available after the edge. Buffering saves a jump pressed just before landing. Set parallax to zero to pin the skyline while the roofs still scroll.'
  },
  {
    id:'rts', genre:'RTS', title:'Tidewatch', create:()=>board(true), update:advanceBoard,
    goal:'Hold all three flags at once. Select one scout, then send it to a flag. Repeat with two more.',
    keys:[['Tap','Select / move'],['Drag','Group'],['Q','All scouts']],
    settings:[['speed','Scout speed',2,10,5,'tiles/s'],['sight','Sight radius',1,8,4,'tiles'],
      ['fog','Fog of war',true],['guides','Route guides',true],common[0]],
    stats:s=>[['Posts',s.owned+' / 3'],['Selected',s.units.filter(u=>u.selected).length],['Orders',s.orders]],
    note:'Drag a rectangle around a group to issue a formation order. Scouts reserve separate destinations and may cross en route. Change sight to inspect the diamond-shaped range of each scout. Fog dims terrain while flags stay visible. Arrow keys move the grid cursor, Space selects or orders, Q selects all.'
  },
  {
    id:'tactics', genre:'Turn-based', title:'Ashfall Pass', create:()=>board(false), update:advanceBoard,
    goal:'Move to the green beacon. Red crosses mark this turn’s barrage. Three hits destroy the scout.',
    keys:[['Tap','Move'],['Arrows','Choose tile'],['Space','Commit']],
    settings:[['range','Move range',1,6,3,'tiles'],['next','Next barrage',false],
      ['guides','Reachable tiles',true],common[0]],
    stats:s=>[['Turn',s.turn],['Hull',s.hull+' / 3'],['Steps',s.steps]],
    note:'Each destination spends a turn. Tap the scout to wait. Only the landing tile takes damage. Amber dots preview the following barrage. Reachable tiles come from the same shortest paths used to validate moves. Try shrinking the range to one.'
  },
  {
    id:'brawler', genre:'Beat ’em up', title:'Dock Nine', create:()=>combat(false), update:fight,
    goal:'Clear the three enforcers. Line up with their feet, face them and strike before they swing.',
    keys:[['W A S D','Move'],...combatKeys],
    settings:[['depth','Lane tolerance',4,30,15,'px'],stop,...common],
    stats:s=>[['Standing',s.enemies.filter(e=>e.hp).length],['Combo',s.combo],['Hits',s.hits]],
    note:'Walk behind an enforcer to see the draw order change. Lane tolerance sets how far apart two pairs of feet can be for a hit. Enable guides to see the lane, then reduce its width and try to land the same attack.'
  },
  {
    id:'fighter', genre:'Fighting', title:'Sunset Circuit', create:()=>combat(true), update:fight,
    goal:'Win the duel. Guard through the long wind-up, then land a heavy counter during recovery.',
    keys:[['A D','Move'],...combatKeys],
    settings:[stop,['timeline','Frame timeline',true],...common],
    stats:s=>[['State',phase(s.player)],['Combo',s.combo],['Freeze',s.freeze+' f']],
    note:'Step through a strike. Yellow means wind-up, red marks four active ticks and blue shows recovery. A light attack starts in 4 ticks, a heavy in 12. Each target takes one hit per swing. Hit stop freezes both fighters on contact.'
  },
  {
    id:'shooter', genre:'Shoot ’em up', title:'Starwake', create:shooter, update:fly,
    goal:'Destroy ten interceptors before the convoy escapes. Hold fire and weave between volleys.',
    keys:[['W A S D','Fly'],['Space','Fire'],['Shift','Focus']],
    settings:[['spread','Volley size',1,11,5,'shots'],['radius','Hit radius',1,9,3,'px'],...common],
    stats:s=>[['Kills',s.kills+' / 10'],['Hull',s.hull+' / 5'],['Bullets',s.bullets.length]],
    note:'The cockpit dot is the vulnerable core. Focus reduces flight speed for tighter dodges. Increase the volley size to change future spreads, then enlarge the radius and compare near misses with guides enabled.'
  }
]
export function settingsFor(lab,params=new URLSearchParams()) {
  const opt={}
  for (const [key,,lo,hi,start] of lab.settings) {
    const v=params.get(key)
    if (typeof lo==='boolean') opt[key]=v==='1'||(v!=='0' && lo)
    else opt[key]=v!==null && /^\d+$/.test(v) && +v>=lo && +v<=hi ? +v : start
  }
  return opt
}
export function initialise(lab) {
  return {...lab.create(),tick:0,started:false,event:'',result:''}
}
export function tick(lab,state,opt,keys={},emit) {
  if (state.result) return
  const input={dx:0,dy:0,...keys}
  if (!state.started && !Object.values(input).some(Boolean)) return
  state.started=true
  state.tick++
  state.event=''
  lab.update(state,input,opt,undefined,emit)
}
