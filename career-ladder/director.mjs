// Adapter around the pinned Sweet Spot director. Never changes selected
// opportunities, physics, timing, field-reveal cadence or old round replays.
import * as prior from '../sweet-spot/director.mjs';
import {engineEvent,ELITE_FIELD,isLadder} from './world.mjs';
export * from '../sweet-spot/director.mjs';
export const DIRECTOR_VERSION='3.3.0';
function rename(r){
 const names=new Map(r.field.map((f,i)=>[f.name,ELITE_FIELD[i]]));
 return {...r,field:r.field.map((f,i)=>({...f,name:ELITE_FIELD[i]})),events:r.events.map(e=>({...e,text:[...names].reduce((t,[a,b])=>t.replaceAll(a,b),e.text)}))};
}
const toPrior=r=>({...r,director:{...r.director,version:prior.DIRECTOR_VERSION}});
const toCurrent=r=>({...r,director:{...r.director,version:DIRECTOR_VERSION}});
export function newRound(seed,profile,e,manual=true,stakes={}){
 let r=prior.newRound(seed,profile,engineEvent(e),manual,stakes);
 if(isLadder(e.worldVersion)&&e.tier==='elite')r=rename(r);
 if(!manual||!isLadder(e.worldVersion))return r;
 if(stakes.finale&&e.tier==='regional'){
  const s=stakes.season;
  const detail=s.rank<=2?'You enter the finale inside the top-two qualification places.':'The top-two qualification places are still decided by the final points table.';
  r={...r,events:[...r.events,{text:detail+' Top two, or top four with two outright wins, earns an Elite invitation.',type:'field',hole:1,kind:'qualification'}]};
 }
 return toCurrent(r);
}
export function applyAction(r,a){return r.director?.version===DIRECTOR_VERSION?toCurrent(prior.applyAction(toPrior(r),a)):prior.applyAction(r,a)}
export function replay(seed,profile,e,actions,version=DIRECTOR_VERSION,stakes={}){
 if(version!==DIRECTOR_VERSION)return prior.replay(seed,profile,e,actions,version,stakes);
 if(!isLadder(e.worldVersion)||!Array.isArray(actions)||actions.length>200)throw Error('Invalid ladder log');
 return actions.reduce(applyAction,newRound(seed,profile,e,true,stakes));
}
export function broadcastDelay(r,quick=false){return prior.broadcastDelay(r.director?.version===DIRECTOR_VERSION?toPrior(r):r,quick)}
export function autoRound(seed,profile,e){const r=prior.autoRound(seed,profile,engineEvent(e));return e.tier==='elite'?rename(r):r}
