// V0.6H uses the existing Press Room save key and model generation. Only
// a NEW season gets a versioned route plan. Opening an old save is read-only.
import * as prior from './model.mjs';
import {schedule,seasonSchedule} from './world.mjs';
import {planRotation} from '../rotation/director.mjs';
export * from './model.mjs';
export const RELEASE_VERSION='0.6H';
function pin(c){
 const s=c.schedules.at(-1);
 const past=c.schedules.slice(0,-1).flatMap(x=>seasonSchedule(c,x.season));
 const rotation=planRotation(c.seed,schedule(s.worldVersion,s.tier),past);
 return {...c,schedules:[...c.schedules.slice(0,-1),{...s,rotation}]};
}
export const createGolfer=(name,seed)=>pin(prior.createGolfer(name,seed));
export const nextSeason=(c,tier=c.tier)=>pin(prior.nextSeason(c,tier));
