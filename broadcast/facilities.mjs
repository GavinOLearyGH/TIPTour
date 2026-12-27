// Only the duration of one timing sweep changes; normalized release impact,
// scoring geometry, facility recipes and physics remain identical.
import * as previous from '../balance/facilities.mjs';
export * from '../balance/facilities.mjs';
export const TEMPO_VERSION='1.0.0',TRAINING_CYCLE_FACTOR=.80,TRAINING_MIN_CYCLE=720;
export function exercise(c,index){
 const e=previous.exercise(c,index);
 if(c.training.tempoVersion!==TEMPO_VERSION)return e; // inherited session
 return {...e,spec:{...e.spec,cycle:Math.max(TRAINING_MIN_CYCLE,Math.round(e.spec.cycle*TRAINING_CYCLE_FACTOR))}};
}
