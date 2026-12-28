// V0.6A.3 calendar: pin old schedules, introduce new data only at season boundaries.
import * as old from '../collection/world.mjs';
import {HOLE_LIBRARY as rotatedLibrary,locationById as rotatedLocation} from '../rotation/course.mjs';
import {applyRotation,validRoute,ROTATION_VERSION} from '../rotation/director.mjs';
import {ellipse,contour,lieAt,v,inside} from '../collection/course.mjs';
export * from '../collection/world.mjs';
export const SEASON_WORLD='1.3.0';
export const isSeason=v=>v===SEASON_WORLD;
const MAP={
 'brackenwood': ['parkland','parkland-4','parkland-2'],
 'fernridge': ['fern-3','fern-1','fern-4'],
 'glenmere': ['lake-2','lake-3','lake-1'],
 'northfell': ['north-3','north-2','north-1'],
 'willowbank': ['willow-1','willow-3','willow-2'],
 'heather-ridge': ['heath-2','heath-1','heath-3'],
 'atlantic-head': ['links-4','links-2','links'],
 'silverstrand': ['silver-3','silver-1','silver-2']
};
const REG=[
 ['parkland-3','parkland-2','parkland-4'],
 ['fern-4','fern-2','fern-3'],
 ['links-2','links-3','links-4'],
 ['lake-1','lake-2','lake-3'],
 ['north-2','north-1','north-3'],
 ['silver-2','silver-3','silver-1'],
 ['willow-3','willow-2','willow-1'],
 ['heath-3','heath-1','heath-2'],
 ['fern-2','fern-1','fern-4'],
 ['lake-3','lake-1','lake-2'],
 ['links','links-4','links-3'],
 ['silver-1','silver-3','silver-2']
];
export const CLUB_CALENDAR=Object.freeze(old.CLUB_CALENDAR.map(e=>Object.freeze({...e,worldVersion:SEASON_WORLD,holeIds:Object.freeze(MAP[e.location])})));
export const REGIONAL_CALENDAR=Object.freeze(old.REGIONAL_CALENDAR.map((e,i)=>Object.freeze({...e,worldVersion:SEASON_WORLD,holeIds:Object.freeze(REG[i])})));
export function schedule(version,tier){if(!isSeason(version))return old.schedule(version,tier);if(tier==='local')return CLUB_CALENDAR;if(tier==='regional')return REGIONAL_CALENDAR;throw Error('Unknown tier')}
export function resolveSchedule(s){if(!isSeason(s.worldVersion))return old.resolveSchedule(s);if(s.prefix)throw Error('Unexpected schedule prefix');return applyRotation(s,schedule(s.worldVersion,s.tier))}
export function seasonSchedule(c,season=c.season){const s=c.schedules?.find(x=>x.season===season);if(!s)throw Error('Missing season schedule');return resolveSchedule(s)}
export const calendarFor=c=>seasonSchedule(c);
export function activeEvent(c){const e=calendarFor(c)[c.event];if(!e)throw Error('Unknown scheduled event');return e}
export function eventForResult(r){const e=schedule(r.worldVersion,r.tier)[r.index];if(!e||e.id!==r.eventId)throw Error('Unknown event');return recordedRoute(e,r)}
// A card is already checked against its pinned season by storage. Preserve
// its actual hole identities for downstream historical reporting.
export function recordedRoute(e,r){
 const ids=r.card?.map(h=>h.holeId);
 return ids&&ids.join()!==e.holeIds.join()&&validRoute(e.location,ids)?{...e,holeIds:ids,rotationVersion:ROTATION_VERSION}:e;
}
// Specific hazards placed near long-shot landing areas, not on ideal targets.
// Display and collision use the same geometry. No skill-independent penalty roll.
const WATER={
 'lake-1':[[1,177,13,20,.25]],
 'lake-3':[[34,183,13,19,.2]],
 'fern-3':[[27,215,12,17,0]],
 'silver-1':[[31,195,15,26,.2]],
 'silver-3':[[25,204,12,19,.2]],
 'willow-1':[[-43,204,9,21,-.2]]
};
const conditions={
 'brackenwood':{rate:1,wind:1,description:'Sheltered landing areas'},
 'fernridge':{rate:1.045,wind:.9,description:'Narrow woodland routes; guarded landing areas'},
 'glenmere':{rate:1.07,wind:1,description:'Water close to the landing areas'},
 'northfell':{rate:1.11,wind:1.22,description:'Exposed approaches and demanding greens'},
 'willowbank':{rate:.97,wind:.9,description:'A gentler rhythm; brook alongside the fairway'},
 'heather-ridge':{rate:1.055,wind:1.1,description:'Sand and heather demand clean recovery'},
 'atlantic-head':{rate:1.13,wind:1.3,description:'Exposed coastal shots and wind'},
 'silverstrand':{rate:1.08,wind:1.1,description:'Water carries and championship pressure'}
};
export const venueConditions=e=>isSeason(e.worldVersion)?conditions[e.location]:null;
export function eventCourse(e,seed){
 if(!isSeason(e.worldVersion))return old.eventCourse(e,seed);
 const canonical=[...CLUB_CALENDAR,...REGIONAL_CALENDAR].find(x=>x.id===e.id),rotated=e.rotationVersion===ROTATION_VERSION,loc=(rotated?rotatedLocation:old.locationById)(e.location);
 if(!canonical||canonical.location!==e.location||!loc||e.rotationVersion!==undefined&&!rotated||!(rotated?validRoute(e.location,e.holeIds):canonical.holeIds.join()===e.holeIds.join())||e.holeIds.some(id=>!loc.holes.includes(id)))throw Error('Invalid season course selection');
 const context=conditions[e.location];
 return e.holeIds.map(id=>{
  const h=(rotated?rotatedLibrary:old.HOLE_LIBRARY)[id],angle=old.seedValue(seed,id,'pin')*2*Math.PI,radius=2+old.seedValue(seed,id,'radius')*5,candidate=v(h.pin.x+Math.cos(angle)*radius,h.pin.y+Math.sin(angle)*radius),pin=inside(candidate,h.green)?candidate:h.pin,theta=old.seedValue(seed,id,'wind')*2*Math.PI,mag=Math.hypot(h.wind.x,h.wind.y)*e.wind*context.wind;
  const waters=[...h.waters,...(WATER[id]??[]).map(a=>ellipse(...a,36)),...(id==='links-2'?[contour([[77,151],[49,158],[22,169],[4,183],[15,195],[43,206],[70,214],[99,203],[100,158]])]:[])],next={...h,pin,waters,wind:v(Math.cos(theta)*mag,Math.sin(theta)*mag),rhythmRate:context.rate};
  // Do not render trees on newly authored water.
  return {...next,trees:h.trees.filter(t=>lieAt(next,t)==='rough')};
 });
}
