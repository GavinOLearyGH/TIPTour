import * as prior from '../broadcast/facilities.mjs';
import {STRIKE_VERSION,strikeZones,withZones} from './precision.mjs';
export * from '../broadcast/facilities.mjs';
export function exercise(c,index){
 const e=prior.exercise(c,index),zones=strikeZones(c.training.strikeVersion===STRIKE_VERSION?c.skills:null,c.training.skill);
 return {...e,spec:withZones(e.spec,zones)};
}
export function outcome(c,index,impact){
 if(c.training.strikeVersion!==STRIKE_VERSION)return prior.outcome(c,index,impact);
 return prior.outcome(c,index,impact,strikeZones(c.skills,c.training.skill));
}
