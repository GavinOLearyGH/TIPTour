// Season-scoped calendar contract, independent of the earlier eight-event prototype.
import * as legacy from '../connection/world.mjs';
import {HOLE_LIBRARY,LOCATIONS,locationById,inside,v} from './course.mjs';
export {HOLE_LIBRARY,LOCATIONS,locationById};
export {seedValue,LOCAL_FIELD,REGIONAL_FIELD} from '../connection/world.mjs';
export const LEGACY_WORLD=legacy.WORLD_VERSION,REGIONAL_WORLD='1.1.0';
export const REGIONAL_CALENDAR=Object.freeze([
 ['Brackenwood Regional Open',8,'brackenwood',['parkland','parkland-4','parkland-3'],'Light breeze',.78,0],
 ['Fernridge Spring Trophy',11,'fernridge',['fern-1','fern-2','fern-3'],'Sheltered breeze',.8,0],
 ['Atlantic Head Coastal Open',15,'atlantic-head',['links','links-2','links-3'],'Coastal winds',1.0,1],
 ['Mill Pond Challenge',18,'brackenwood',['parkland-4','parkland-2','parkland'],'Soft conditions',.55,0],
 ['Fernridge Woodland Classic',22,'fernridge',['fern-4','fern-3','fern-1'],'Crosswinds',1.2,1],
 ['The Gull Cove Trophy',25,'atlantic-head',['links-4','links-3','links-2'],'Sea breeze',.8,1],
 ['Brackenwood Heritage Cup',29,'brackenwood',['parkland-2','parkland-3','parkland-4'],'Summer warmth',.6,1],
 ['Fernridge Streams Open',32,'fernridge',['fern-2','fern-3','fern-4'],'Testing wind',1.4,2],
 ['Atlantic Head Dunes Classic',35,'atlantic-head',['links-3','links-4','links'],'Exposed wind',1.2,2],
 ['Brackenwood Autumn Invitational',39,'brackenwood',['parkland-3','parkland','parkland-2'],'Autumn breeze',1.3,2],
 ['Fernridge Championship',43,'fernridge',['fern-4','fern-1','fern-2'],'Championship conditions',1.35,3],
 ['Atlantic Head Regional Championship',47,'atlantic-head',['links-2','links','links-4'],'Championship conditions',1.4,3]
].map(([name,week,location,holeIds,conditions,wind,field],i)=>Object.freeze({id:'regional-'+(i+1),name,week,location,venue:locationById(location).name,holeIds:Object.freeze(holeIds),conditions,wind,field,tier:'regional',pressure:i>=10?'championship':'competition',prestige:i>=10?'championship':'regular',entry:'scheduled',worldVersion:REGIONAL_WORLD})));
export function schedule(version,tier){
 if(version===LEGACY_WORLD&&['local','regional'].includes(tier))return legacy.CALENDAR.map((_,i)=>({...legacy.eventAt(i,tier),worldVersion:LEGACY_WORLD}));
 if(version===REGIONAL_WORLD&&tier==='regional')return REGIONAL_CALENDAR;
 throw Error('Unknown tour calendar');
}
export function seasonSchedule(c,season=c.season){
 const s=c.schedules?.find(x=>x.season===season);if(!s)throw Error('Missing season schedule');
 return schedule(s.worldVersion,s.tier);
}
export const calendarFor=c=>seasonSchedule(c);
export function eventForResult(r){const e=schedule(r.worldVersion,r.tier)[r.index];if(!e||e.id!==r.eventId)throw Error('Unknown played event');return e}
export function activeEvent(c){const e=calendarFor(c)[c.event];if(!e)throw Error('Unknown scheduled event');return e}
export function eventCourse(e,seed){
 if(e.worldVersion!==REGIONAL_WORLD)return legacy.eventCourse(e,seed);
 const loc=locationById(e.location),canonical=REGIONAL_CALENDAR.find(x=>x.id===e.id);
 if(!canonical||!loc||loc.status!=='career'||e.holeIds.length!==3||new Set(e.holeIds).size!==3||e.holeIds.some(id=>!loc.holes.includes(id)||!HOLE_LIBRARY[id])||canonical.holeIds.join()!==e.holeIds.join())throw Error('Invalid regional course selection');
 return e.holeIds.map(id=>{
  const h=HOLE_LIBRARY[id],angle=legacy.seedValue(seed,id,'pin')*2*Math.PI,radius=2+legacy.seedValue(seed,id,'radius')*5,
  candidate=v(h.pin.x+Math.cos(angle)*radius,h.pin.y+Math.sin(angle)*radius),pin=inside(candidate,h.green)?candidate:h.pin,
  theta=legacy.seedValue(seed,id,'wind')*2*Math.PI,mag=Math.hypot(h.wind.x,h.wind.y)*e.wind;
  return {...h,pin,wind:v(Math.cos(theta)*mag,Math.sin(theta)*mag)}
 });
}
