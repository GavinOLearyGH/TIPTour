// Original practice facilities. Shared TIPTour coordinates and illustrated renderer.
import {v,ellipse,contour,distance} from '../playground/course.mjs';
import {start,play} from '../rhythm/model.mjs';
import {careerPrepare} from '../connection/round.mjs';
import {profile} from '../connection/model.mjs';

const shape=(x,y,rx,ry)=>contour([[x-rx*.7,y-ry],[x+rx*.55,y-ry*.9],[x+rx,y-ry*.15],[x+rx*.7,y+ry*.8],[x-rx*.35,y+ry],[x-rx,y+ry*.3]]);
function field(id,name,tee,pin,options={}) {
 const long=options.long??false;
 return {id:'practice-'+id,name:'Brackenwood',hole:name,par:long?4:3,yards:Math.round(distance(tee,pin)),biome:'Parkland',
  tee,pin,green:shape(pin.x,pin.y,options.greenRadius??15,options.greenRadius??17),
  fairways:options.fairways??[shape(0,90,20,85)],bunkers:options.bunkers??[],waters:options.waters??[],
  tees:[ellipse(tee.x,tee.y,5,5)],waypoints:options.waypoints??[],wind:options.wind??v(2,1),slope:options.slope??v(.06,.04),
  bounds:long?{minX:-80,maxX:80,minY:-20,maxY:345}:{minX:-65,maxX:65,minY:-25,maxY:190},
  masses:long?[[-64,90,22,105,0],[65,205,20,135,.2]]:[[-51,60,18,70,0],[53,135,18,54,.2]],
  trees:[],scenery:[{kind:'path',points:long?[v(-42,-10),v(-48,90),v(-49,210),v(-40,330)]:[v(-42,-15),v(-43,65),v(-42,160)]}],
  practice:options.practice??{}};
}
const drive=[-13,0,14].map((x,i)=>({label:['Opening lane','Narrow lane','Crosswind lane'][i],scenario:'tee',hole:field('range-'+i,'Driving range',v(0,0),v(x,320),{long:true,waypoints:[v(x,240)],fairways:[shape(x,218,[22,17,20][i],64)],bunkers:[ellipse(x+28,236,8,14)],wind:[v(2,1),v(-4,1),v(7,2)][i]})}));
const approach=[75,112,150].map((d,i)=>({label:d+'-yard approach',scenario:'approach',hole:field('approach-'+i,'Approach area',v(-35,-10),v(0,160),{fairways:[shape(0,85,26,73)],bunkers:[ellipse(-20,155,8,10),ellipse(23,170,7,9)],practice:{approach:v(0,160-d)},wind:v(i*2,2)})}));
const touch=[
 {label:'Fairway chip',scenario:'approach',hole:field('chip','Short game area',v(-30,-10),v(0,100),{fairways:[shape(0,55,18,28)],practice:{approach:v(0,78)},greenRadius:14})},
 {label:'Rough recovery',scenario:'approach',hole:field('rough','Short game area',v(-30,-10),v(0,100),{fairways:[shape(-19,50,9,24)],practice:{approach:v(24,87)},greenRadius:14,bunkers:[ellipse(-20,96,7,9)]})},
 {label:'Bunker recovery',scenario:'bunker',hole:field('sand','Short game area',v(-30,-10),v(0,100),{fairways:[shape(0,50,20,25)],practice:{bunker:v(19,84)},greenRadius:14,bunkers:[ellipse(19,84,8,10)]})}
];
const putt=[2,3.8,5.6].map((d,i)=>({label:Math.round(d*3)+'-foot putt',scenario:'putt',hole:field('putt-'+i,'Putting green',v(-30,-10),v(0,100),{fairways:[],greenRadius:19,practice:{putt:v(0,100-d)},slope:[v(.02,.01),v(-.10,.09),v(.12,-.08)][i]})}));
export const FACILITIES={drive:{name:'Driving range',goal:'Find the landing area',shots:drive},approach:{name:'Approach area',goal:'Leave a scoring putt',shots:approach},touch:{name:'Short game area',goal:'Finish close to the cup',shots:touch},putt:{name:'Putting green',goal:'Hole the putt',shots:putt}};
export function exercise(c,index){
 const f=FACILITIES[c.training.skill],shot=f.shots[index],hole=shot.hole,state=start(hole,shot.scenario,'amateur','practice'),spec=careerPrepare(hole,state,profile(c));
 return {facility:f,label:shot.label,hole,state,spec};
}
export function outcome(c,index,impact){
 const {hole,state,spec}=exercise(c,index),resolved=play(hole,state,impact),r=resolved.last;
 const miss=distance(r.finish,spec.target),remaining=r.remaining,green=r.lie==='green',fair=r.lie==='fairway',skill=c.training.skill;
 let points=0;
 if(!r.penalty){
  if(skill==='drive')points=fair&&miss<=12?3:fair&&miss<=27?2:miss<=36?1:0;
  else if(skill==='putt')points=resolved.holed?3:remaining<=.65?2:remaining<=1.5?1:0;
  else if(skill==='approach')points=green&&miss<=1.5?3:green&&remaining<=9?2:green?1:0;
  else points=green&&remaining<=1.65?3:green&&remaining<=3.5?2:green?1:0;
 }
 return {resolved,points,miss,remaining};
}
