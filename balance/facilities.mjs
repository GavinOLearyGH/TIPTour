// Three validated variants for each of the twelve existing practice balls.
// The same maps, targets, surfaces, swing and physics are used, with altered
// starting positions, winds and pins. A recipe is frozen in the session save.
import * as original from '../development/facilities.mjs';
import {v,distance,lieAt} from '../playground/course.mjs';
import {start,play} from '../rhythm/model.mjs';
import {careerPrepare} from '../connection/round.mjs';
import {profile} from '../connection/model.mjs';
import {seedValue} from '../connection/world.mjs';
export {FACILITIES} from '../development/facilities.mjs';
export const LIBRARY_VERSION='1.0.0';
export function recipe(c,skill){
 return [0,1,2].map(i=>Math.floor(seedValue(c.seed,'training',skill,c.season,c.event,c.period.sessions.length,['range-lane','approach-target','last-ball'][i],'v1')*3));
}
export function exercise(c,index){
 const old=original.exercise(c,index),variant=c.training.recipe?.[index]??0;
 if(!variant)return old;
 const skill=c.training.skill,shot=old.facility.shots[index],h=old.hole,sign=variant===1?-1:1;
 const hole={...h,id:h.id+'-v'+variant,wind:v(h.wind.x+sign*3,h.wind.y+variant),practice:{...h.practice}};
 let label=old.label;
 if(skill==='drive'){
  hole.waypoints=h.waypoints.map(w=>v(w.x+sign*4,w.y-variant*5));
  label=old.label+' · '+(variant===1?'alternate target':'shorter target');
 }else if(skill==='approach'){
  hole.pin=v(h.pin.x+sign*3,h.pin.y+variant);
  const p=h.practice.approach;hole.practice.approach=v(p.x+sign*5,p.y+(index===2?variant*4:sign*6));
  label=Math.round(distance(hole.practice.approach,hole.pin))+'-yard approach';
 }else if(skill==='touch'){
  hole.pin=v(h.pin.x+sign*2,h.pin.y+variant);
  const p=h.practice[shot.scenario];hole.practice[shot.scenario]=v(p.x+sign*1.5,p.y-variant);
 }else{
  const d=distance(h.practice.putt,h.pin),length=Math.max(1.2,Math.min(5.9,d+sign*.5)),a=sign*(.28+index*.15);
  hole.practice.putt=v(h.pin.x+Math.sin(a)*length,h.pin.y-Math.cos(a)*length);
  hole.slope=v(sign*(.05+index*.025),variant===1?.035:-.055);
  label=Math.round(length*3)+'-foot putt';
 }
 const state=start(hole,shot.scenario,'amateur','practice'),spec=careerPrepare(hole,state,profile(c));
 if(lieAt(hole,state.ball)!==old.spec.lie)throw Error('Invalid practice variant lie');
 return {facility:old.facility,label,hole,state,spec};
}
export function outcome(c,index,impact,zones){
 if(!c.training.recipe)return original.outcome(c,index,impact);
 const {hole,state,spec}=exercise(c,index),resolved=play(hole,state,impact,zones),r=resolved.last;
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
