// Versioned, deterministic route selection; never changes the tournament
// calendar, simulation seed, field or awards. Each three visits covers all nine.
import {HOLE_LIBRARY,ROTATING_VENUES,locationById} from './course.mjs';
import {seedValue} from '../collection/world.mjs';
export const ROTATION_VERSION='1.0.0';
const key=ids=>ids.slice().sort().join('|');
const overlaps=(a,b)=>a.filter(id=>b.includes(id)).length;
const par=ids=>ids.reduce((n,id)=>n+HOLE_LIBRARY[id].par,0);
const combos=ids=>ids.flatMap((a,i)=>ids.slice(i+1).flatMap((b,j)=>ids.slice(i+j+2).map(c=>[a,b,c])));
export function validRoute(location,ids){
 const loc=locationById(location);
 return ROTATING_VENUES.includes(location)&&Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>loc.holes.includes(id))&&[3,5].every(p=>ids.filter(id=>HOLE_LIBRARY[id].par===p).length<=1)&&par(ids)>=11&&par(ids)<=13;
}
function canPartition(location,ids){
 if(!ids.length)return true;
 return combos(ids).some(route=>route.includes(ids[0])&&validRoute(location,route)&&canPartition(location,ids.filter(id=>!route.includes(id))));
}
// histories have the actual scheduled routes (including legacy routes), not
// an assumed visit count. A career promotion can change visit frequency.
const routeCache=new Map();
export function chooseRoute(seed,location,history){
 const cacheKey=JSON.stringify([seed,location,history.map(e=>[e.rotationVersion??null,e.holeIds])]);
 if(routeCache.has(cacheKey))return [...routeCache.get(cacheKey)];
 const loc=locationById(location),rotated=history.filter(e=>e.rotationVersion===ROTATION_VERSION),used=rotated.slice(rotated.length-rotated.length%3).flatMap(e=>e.holeIds),remaining=loc.holes.filter(id=>!used.includes(id)),last=history.at(-1)?.holeIds??[];
 const candidates=combos(remaining).filter(ids=>validRoute(location,ids)&&canPartition(location,remaining.filter(id=>!ids.includes(id))));
 const seen=ids=>history.filter(e=>key(e.holeIds)===key(ids)).length;
 candidates.sort((a,b)=>overlaps(a,last)-overlaps(b,last)||seen(a)-seen(b)||Math.abs(par(a)-12)-Math.abs(par(b)-12)||seedValue(seed,location,rotated.length,key(a),'route')-seedValue(seed,location,rotated.length,key(b),'route')||key(a).localeCompare(key(b)));
 if(!candidates.length)throw Error('No valid course rotation');
 // The order is deliberately stable, not rerolled at tournament time.
 const chosen=candidates[0].slice().sort((a,b)=>seedValue(seed,location,rotated.length,a,'order')-seedValue(seed,location,rotated.length,b,'order')||a.localeCompare(b));
 if(routeCache.size>=2048)routeCache.delete(routeCache.keys().next().value);
 routeCache.set(cacheKey,chosen);return [...chosen];
}
export function planRotation(seed,events,previous){
 const history=Object.fromEntries(ROTATING_VENUES.map(id=>[id,previous.filter(e=>e.location===id)])),routes={};
 for(const e of events){
  if(!history[e.location])continue;
  const holeIds=chooseRoute(seed,e.location,history[e.location]);routes[e.id]=holeIds;
  history[e.location].push({...e,holeIds,rotationVersion:ROTATION_VERSION});
 }
 return {version:ROTATION_VERSION,routes};
}
export function applyRotation(schedule,events){
 if(schedule.rotation===undefined)return events;
 const r=schedule.rotation;
 if(!r||r.version!==ROTATION_VERSION||!r.routes||typeof r.routes!=='object'||Array.isArray(r.routes))throw Error('Invalid course rotation version');
 const eligible=events.filter(e=>ROTATING_VENUES.includes(e.location));
 if(Object.keys(r.routes).length!==eligible.length||eligible.some(e=>!validRoute(e.location,r.routes[e.id])))throw Error('Invalid season rotation');
 return events.map(e=>Object.hasOwn(r.routes,e.id)?Object.freeze({...e,holeIds:Object.freeze([...r.routes[e.id]]),rotationVersion:r.version}):e);
}
export function assertRotationHistory(seed,schedules,canonical,resolve){
 const history=[];
 let active=false;
 for(const s of schedules){
  if(s.rotation!==undefined){
   const expected=planRotation(seed,canonical(s.worldVersion,s.tier),history);
   if(JSON.stringify(s.rotation)!==JSON.stringify(expected))throw Error('Season route does not match pinned rotation');
   active=true;
  }else if(active)throw Error('Missing season rotation');
  history.push(...resolve(s));
 }
}
