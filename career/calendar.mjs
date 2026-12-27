// Fictional nine-hole series. All eight events deliberately reuse the verified
// Brackenwood geometry, with actual seeded pin, wind and slope variations.
import {HOLES} from '../tournament/course.mjs';
import {seedValue} from '../impact/shots.mjs';
export const CALENDAR=Object.freeze([
 ['Brackenwood Amateur Open','Light breeze',.6,0],
 ['Willowbank Trophy','Crosswinds',1.25,0],
 ['Morning Medal','Calm conditions',.35,-1],
 ['Ridgewood Classic','Gusty conditions',1.65,1],
 ['Brackenwood Invitational','Testing pin positions',1.1,2],
 ['Brackenwood Club Cup','Soft breeze',.8,0],
 ['Autumn Challenge','Exposed wind',1.8,2],
 ['Founders Championship','Championship conditions',1.4,3]
].map(([name,conditions,wind,field],index)=>Object.freeze({id:'event-'+(index+1),name,conditions,wind,field,venue:'Brackenwood Golf Club'})));
export const eventAt=(index,tier='local')=>{const e=CALENDAR[index];if(!e)throw Error('Unknown event');return {...e,name:tier==='regional'?(index===0?'Regional Open':index===7?'Regional Championship':'Regional '+e.name):e.name}};
export function eventCourse(event,seed){
 return HOLES.map(h=>{
  const angle=seedValue(seed,h.id+'|pin-angle')*2*Math.PI,r=Math.sqrt(seedValue(seed,h.id+'|pin-radius'))*(event.field>=2?.48:.33);
  const pin={x:Math.round((h.green.x+Math.cos(angle)*r*h.green.rx)*100)/100,y:Math.round((h.green.y+Math.sin(angle)*r*h.green.ry)*100)/100};
  const windAngle=seedValue(seed,h.id+'|wind')*2*Math.PI,windStrength=Math.hypot(h.wind.x,h.wind.y)*event.wind;
  return {...h,pin,wind:{x:Math.cos(windAngle)*windStrength,y:Math.sin(windAngle)*windStrength}};
 });
}
