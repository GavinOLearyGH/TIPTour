// Preserve Director 3.1 selection, field cards, tempo and commentary.
// Only *played* releases use the new strike rules; AI shots are unchanged.
import * as prior from '../season-rhythm/director.mjs';
import {strikeZones,withZones} from './precision.mjs';
export * from '../season-rhythm/director.mjs';
export const DIRECTOR_VERSION='3.2.0';
export function careerPrepare(h,s,p){
 const spec=prior.careerPrepare(h,s,p);
 return withZones(spec,strikeZones(p.strikeSkills,spec.skill));
}
const toPrior=r=>({...r,director:{...r.director,version:prior.DIRECTOR_VERSION}});
const toCurrent=r=>({...r,director:{...r.director,version:DIRECTOR_VERSION}});
export function newRound(seed,profile,event,manual=true,stakes={}){
 const r=prior.newRound(seed,profile,event,manual,stakes);
 return manual?toCurrent(r):r;
}
export function applyAction(r,a){
 if(r.director?.version!==DIRECTOR_VERSION)return prior.applyAction(r,a);
 const p=toPrior(r);
 return toCurrent(Array.isArray(a)&&a.length===2&&a[0]==='release'
  ?prior.manualRelease(p,a[1],careerPrepare(r.course[r.index],r.hole,r.profile).zones)
  :prior.applyAction(p,a));
}
export function replay(seed,profile,event,actions,version=DIRECTOR_VERSION,stakes={}){
 if(version!==DIRECTOR_VERSION)return prior.replay(seed,profile,event,actions,version,stakes);
 if(!Array.isArray(actions)||actions.length>200)throw Error('Invalid round log');
 return actions.reduce(applyAction,newRound(seed,profile,event,true,stakes));
}
export function broadcastDelay(r,quick=false){return prior.broadcastDelay(r.director?.version===DIRECTOR_VERSION?toPrior(r):r,quick)}
