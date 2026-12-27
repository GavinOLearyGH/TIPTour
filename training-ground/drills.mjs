// Original TIPTour practice library. The same world coordinates, lies, club
// selection, camera and strike resolver are used for practice and competition.
import {v,ellipse,contour,distance,lieAt} from '../playground/course.mjs';
import {start,play} from '../rhythm/model.mjs';
import {careerPrepare} from '../connection/round.mjs';
import {profile} from '../connection/model.mjs';
import {strikeZones,withZones} from './precision.mjs';
import {TRAINING_CYCLE_FACTOR,TRAINING_MIN_CYCLE} from '../broadcast/facilities.mjs';
import * as legacy from '../golfer-life/facilities.mjs';
export * from '../golfer-life/facilities.mjs';

export const DRILL_VERSION='1.0.0';
const def=(id,skill,name,goal,description,objective)=>Object.freeze({id,skill,name,goal,description,objective});
export const DRILLS=Object.freeze([
 def('fairway-finder','drive','Fairway Finder','Find the corridor','Land and stop inside the marked fairway target.','corridor'),
 def('carry-challenge','drive','The Carry Challenge','Clear the crossing','Carry the water and stop in the landing area.','carry'),
 def('against-wind','drive','Against the Wind','Hold the target','Find the target in three exposed crosswinds.','wind'),
 def('distance-ladder','approach','The Distance Ladder','Hit the landing target','Three different distances; finish in the landing circle.','landing'),
 def('guarded-green','approach','The Guarded Green','Find the safe green','Clear the guarding hazards and hit the safe green target.','guarded'),
 def('pin-hunter','approach','Pin Hunter','Attack the pin','Finish inside the circle around the cup.','pin'),
 def('chip-and-stop','touch','Chip and Stop','Leave a tap-in','Stop a fairway chip close to the cup.','chip'),
 def('the-escape','touch','The Escape','Get back onto the green','Recover from three different rough lies.','escape'),
 def('sand-save','touch','Sand Save','Escape the sand','Clear the bunker and leave a short putt.','sand'),
 def('inside-ten','putt','Inside Ten Feet','Make the putt','Hole three short putts.','hole'),
 def('reading-break','putt','Reading the Break','Make the breaking putt','Convert putts from three changing breaks.','break'),
 def('lag-challenge','putt','The Lag Challenge','Leave a short second putt','Roll into the marked leave zone, or hole the long putt.','lag')
]);
export const drillById=id=>DRILLS.find(d=>d.id===id);
export const drillsFor=skill=>DRILLS.filter(d=>d.skill===skill);
const shape=(x,y,rx,ry)=>contour([[x-rx*.75,y-ry],[x+rx*.5,y-ry*.9],[x+rx,y-ry*.1],[x+rx*.7,y+ry*.8],[x-rx*.3,y+ry],[x-rx,y+ry*.3]]);
const rnd=n=>Math.round(n);
const tierIndex=t=>t==='elite'?2:t==='regional'?1:0;
function field(id,name,tee,pin,options={}){
 const isLong=options.long??false;
 const horizon=isLong?345:190;
 const width=isLong?78:66;
 return {id:'practice-ground-'+id,name:'Brackenwood',hole:name,par:isLong?4:3,yards:rnd(distance(tee,pin)),biome:'Parkland',
  tee,pin,green:options.green??shape(pin.x,pin.y,options.greenRadius??15,options.greenRadius??17),
  fairways:options.fairways??[shape(0,85,27,75)],bunkers:options.bunkers??[],waters:options.waters??[],
  tees:[ellipse(tee.x,tee.y,5,5)],waypoints:options.waypoints??[],wind:options.wind??v(2,1),slope:options.slope??v(.03,.02),
  bounds:{minX:-width,maxX:width,minY:-28,maxY:horizon},
  masses:isLong?[[-67,90,21,106,0],[68,230,20,120,.2]]:[[-54,62,17,68,0],[55,135,16,54,.2]],
  trees:[],scenery:[{kind:'path',points:[v(-width+14,-20),v(-width+10,70),v(-width+15,horizon-10)]}],
  practice:options.practice??{}};
}
// Each named drill has three authored targets and three bounded variants for
// each target. Geometry changes, not strike parameters or aim input.
export function situation(id,index,variant,tier='local'){
 const d=drillById(id);if(!d||!Number.isInteger(index)||index<0||index>2||!Number.isInteger(variant)||variant<0||variant>2||!['local','regional','elite'].includes(tier))throw Error('Invalid practice situation');
 const t=tierIndex(tier),j=variant-1,key=id+'-'+index+'-'+variant+'-'+tier,side=index===1?-1:1;
 let hole,scenario,label,radius,centre='target',carryLine=null;
 if(d.skill==='drive'){
  const x=[-11,9,2][index]+j*4, y=[218,232,244][index]+j*3;
  const fairWidth=id==='fairway-finder'?[24,19,15][index]-t*1.5:id==='carry-challenge'?24-t:21-t;
  const target=v(x,y),tee=v(-j*3,0),pin=v(x,320);
  if(id==='carry-challenge'){
   const front=[148,162,177][index]+j*3,back=front+18;
   carryLine=back;
   const water=contour([[-45,front-5],[46,front-4],[53,back-4],[34,back+1],[-40,back+3],[-52,front+10]]);
   hole=field(key,d.name,tee,pin,{long:true,waypoints:[target],fairways:[shape(0,72,23,57),shape(x,y+7,fairWidth,42)],waters:[water],bunkers:[ellipse(x+fairWidth+7,y+8,7,12)],wind:v(side*(4+t+j),2)});
   radius=13;label='Carry '+rnd(back)+' yd';
  }else{
   const wind=id==='against-wind'?v(side*(9+index*3+t*2+j),j*2+2):v(side*(2+index+t+j),2);
   hole=field(key,d.name,tee,pin,{long:true,waypoints:[target],fairways:[shape(x,y+5,fairWidth,59)],bunkers:[ellipse(x+fairWidth+8,y+5,7,11),ellipse(x-fairWidth-9,y+23,6,10)],wind});
   radius=id==='fairway-finder'?[13,11,9][index]:12;
   label=id==='against-wind'?['Opening crosswind','Reverse crosswind','Gusty finale'][index]:['Opening corridor','Narrow corridor','Precision corridor'][index];
  }
  scenario='tee';
 }else if(d.skill==='approach'){
  const pin=v(id==='pin-hunter'?[-6,6,2][index]+j:0,150+j*2);
  const dist=(id==='distance-ladder'?[75,112,150]:id==='guarded-green'?[76,105,132]:[55,83,105])[index]+j*4;
  const ball=v([0,-6,7][index]+j*3,pin.y-dist),guarded=id==='guarded-green';
  const greenRadius=guarded?13:17;
  hole=field(key,d.name,v(-35,-15),pin,{greenRadius,fairways:[shape(0,76,30,86)],
   bunkers:guarded?[ellipse(pin.x-12,pin.y-14,7,7),ellipse(pin.x+14,pin.y-5,7,10),ellipse(pin.x-15,pin.y+7,6,8)]:[ellipse(pin.x-23,pin.y-5,7,8),ellipse(pin.x+22,pin.y+6,7,9)],
   waters:guarded&&index===2?[ellipse(pin.x+28,pin.y-31,12,20)]:[],
   practice:{approach:ball},wind:v(side*(2+index+2*t+j),2+j)});
  scenario='approach';radius=guarded?3:id==='pin-hunter'?3.5:1.5;centre=id==='pin-hunter'?'pin':'target';
  label=rnd(distance(ball,pin))+'-yard '+(guarded?'guarded approach':id==='pin-hunter'?'pin attack':'approach');
 }else if(d.skill==='touch'){
  const pin=v(j,101+j),dist=[19,24,28][index]+j*1.5,a=[-.18,.38,-.55][index]+j*.07,ball=v(pin.x+Math.sin(a)*dist,pin.y-Math.cos(a)*dist);
  const sand=id==='sand-save',rough=id==='the-escape';
  hole=field(key,d.name,v(-35,-15),pin,{greenRadius:13,fairways:rough?[shape(-37,52,8,23)]:sand?[shape(-33,48,10,28)]:[shape(ball.x,ball.y-10,17,20)],
    bunkers:sand?[ellipse(ball.x,ball.y,6.0+index,7.5)]:[ellipse(22,108,6,8)],
    practice:{[sand?'bunker':'approach']:ball},wind:v(side*(2+t+j),1)});
  scenario=sand?'bunker':'approach';centre='pin';radius=1.65;
  label=rnd(distance(ball,pin))+' yd · '+(sand?'Sand':rough?'Rough':'Fairway');
 }else{
  const lag=id==='lag-challenge',breaking=id==='reading-break';
  const pin=v(j,100+j),dist=(lag?[8.3,11,14]:breaking?[3,4.4,5.65]:[1.65,2.35,2.9])[index]+(lag?j*.45:j*.12),a=[-.28,.32,.48][index]+j*.14;
  const ball=v(pin.x+Math.sin(a)*dist,pin.y-Math.cos(a)*dist);
  const slope=breaking?[v(-.12,.07),v(.13,-.08),v(-.16,-.08)][index]:lag?[v(.07,.06),v(-.12,.09),v(.13,-.09)][index]:[v(.015,.01),v(-.04,.025),v(.045,-.03)][index];
  hole=field(key,d.name,v(-32,-15),pin,{greenRadius:22,fairways:[],practice:{putt:ball},slope:v(slope.x+j*.008,slope.y+t*.005)});
  scenario='putt';centre=lag?'target':'pin';radius=lag?.75:null;label=rnd(dist*3)+'-foot '+(lag?'lag putt':breaking?'breaking putt':'putt');
 }
 return {drill:d,hole,scenario,label,radius,centre,carryLine};
}
export function exercise(c,index){
 const p=c.ground?.active;if(!p)return legacy.exercise(c,index);
 const e=situation(p.drill,index,p.variants[index],p.tier),state=start(e.hole,e.scenario,'amateur','practice');
 const raw=careerPrepare(e.hole,state,profile(c)),zones=strikeZones(c.skills,c.training.skill);
 const spec=withZones({...raw,cycle:Math.max(TRAINING_MIN_CYCLE,Math.round(raw.cycle*TRAINING_CYCLE_FACTOR))},zones);
 const target=e.centre==='pin'?e.hole.pin:spec.target;
 return {...e,facility:{name:e.drill.name,goal:e.drill.goal,description:e.drill.description},state,spec,target};
}
export function outcome(c,index,impact){
 if(!c.ground?.active)return legacy.outcome(c,index,impact);
 const e=exercise(c,index),resolved=play(e.hole,e.state,impact,e.spec.zones),r=resolved.last,miss=distance(r.finish,e.target),remaining=r.remaining,green=r.lie==='green',fair=r.lie==='fairway',cleared=e.carryLine===null||r.landing.y>e.carryLine;
 let points=0;
 if(!r.penalty)switch(e.drill.objective){
  case 'corridor':case 'wind':points=fair&&miss<=e.radius?3:fair&&miss<=27?2:miss<=36?1:0;break;
  case 'carry':points=!cleared?0:fair&&miss<=e.radius?3:fair?2:miss<=36?1:0;break;
  case 'landing':points=green&&miss<=e.radius?3:green&&remaining<=9?2:green?1:0;break;
  case 'guarded':points=green&&miss<=e.radius?3:green?2:remaining<=9&&r.lie!=='bunker'?1:0;break;
  case 'pin':points=green&&remaining<=e.radius?3:green&&remaining<=8?2:green?1:0;break;
  case 'chip':case 'sand':points=green&&remaining<=e.radius?3:green&&remaining<=3.5?2:green?1:0;break;
  case 'escape':points=green&&remaining<=e.radius?3:green&&remaining<=3.5?2:green||fair&&remaining<=8?1:0;break;
  case 'hole':case 'break':points=resolved.holed?3:remaining<=.65?2:remaining<=1.5?1:0;break;
  case 'lag':points=resolved.holed||green&&miss<=e.radius?3:green&&remaining<=2.5?2:green&&remaining<=4?1:0;break;
 }
 return {resolved,points,miss,remaining,cleared};
}
