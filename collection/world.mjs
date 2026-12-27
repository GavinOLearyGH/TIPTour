import * as prior from '../regional/world.mjs';
import {HOLE_LIBRARY,LOCATIONS,locationById,inside,v} from './course.mjs';
export {HOLE_LIBRARY,LOCATIONS,locationById};
export {seedValue,LOCAL_FIELD,REGIONAL_FIELD,LEGACY_WORLD,REGIONAL_WORLD} from '../regional/world.mjs';
export const COLLECTION_WORLD='1.2.0',BRIDGE_WORLD='1.2.0-bridge';
export const isCollection=v=>v===COLLECTION_WORLD||v===BRIDGE_WORLD;
const club=[
 ['Brackenwood Amateur Open','brackenwood',['parkland','parkland-2','parkland-3'],'Light breeze',.75],
 ['Fernridge Spring Trophy','fernridge',['fern-1','fern-2','fern-3'],'Sheltered breeze',.8],
 ['Glenmere Lakeside Open','glenmere',['lake-1','lake-2','lake-3'],'Soft conditions',.65],
 ['Northfell Heights Cup','northfell',['north-1','north-2','north-3'],'Upland wind',1.05],
 ['Willowbank Summer Classic','willowbank',['willow-1','willow-2','willow-3'],'Summer warmth',.65],
 ['Heather Ridge Challenge','heather-ridge',['heath-1','heath-2','heath-3'],'Crosswinds',1.1],
 ['Atlantic Head Coast Trophy','atlantic-head',['links','links-2','links-3'],'Coastal winds',1.05],
 ['Silverstrand Club Championship','silverstrand',['silver-1','silver-2','silver-3'],'Sea breeze',1.05]
];
const regional=[
 club[0],club[1],club[6],club[2],club[3],club[7],club[4],club[5],
 ['Fernridge Woodland Classic','fernridge',['fern-4','fern-3','fern-2'],'Autumn breeze',1.1],
 ['Glenmere Autumn Trophy','glenmere',['lake-3','lake-1','lake-2'],'Testing wind',1.2],
 ['Atlantic Head Coastal Championship','atlantic-head',['links-4','links-3','links-2'],'Coastal winds',1.3],
 ['Silverstrand Regional Championship','silverstrand',['silver-3','silver-2','silver-1'],'Championship conditions',1.3]
].map((e,i)=>i<8?[e[0].replace('Amateur','Regional').replace('Club Championship','Resort Open'),...e.slice(1)]:e);
const weeks8=[10,15,20,25,30,34,39,44],weeks12=[8,11,15,18,22,25,29,32,35,39,43,47];
const make=(rows,tier,worldVersion)=>Object.freeze(rows.map(([name,location,holeIds,conditions,wind],i)=>Object.freeze({id:(worldVersion===BRIDGE_WORLD?'bridge':tier==='local'?'club-collection':'regional-collection')+'-'+(i+1),name,week:(rows.length===8?weeks8:weeks12)[i],location,venue:locationById(location).name,holeIds:Object.freeze(holeIds),conditions,wind,field:Math.floor(i/3),tier,pressure:i>=rows.length-(tier==='regional'&&rows.length===12?2:1)?'championship':'competition',prestige:i===rows.length-1?'championship':'regular',entry:'scheduled',worldVersion})));
export const CLUB_CALENDAR=make(club,'local',COLLECTION_WORLD),REGIONAL_CALENDAR=make(regional,'regional',COLLECTION_WORLD),BRIDGE_CALENDAR=make(club.map((e,i)=>[e[0].replace('Amateur','Regional').replace('Club Championship','Regional Championship'),...e.slice(1)]),'regional',BRIDGE_WORLD);
export function schedule(version,tier){
 if(version===COLLECTION_WORLD)return tier==='local'?CLUB_CALENDAR:tier==='regional'?REGIONAL_CALENDAR:(()=>{throw Error('Unknown tier')})();
 if(version===BRIDGE_WORLD&&tier==='regional')return BRIDGE_CALENDAR;
 return prior.schedule(version,tier);
}
export function resolveSchedule(s){
 const events=schedule(s.worldVersion,s.tier);
 if(!s.prefix)return events;
 const {worldVersion,count}=s.prefix;
 if(!isCollection(s.worldVersion)||isCollection(worldVersion)||!Number.isInteger(count)||count<1||count>events.length)throw Error('Invalid preserved schedule prefix');
 const original=prior.schedule(worldVersion,s.tier);
 if(original.length!==events.length)throw Error('Incompatible schedule lengths');
 return [...original.slice(0,count),...events.slice(count)];
}
export function seasonSchedule(c,season=c.season){const s=c.schedules?.find(x=>x.season===season);if(!s)throw Error('Missing season schedule');return resolveSchedule(s)}
export const calendarFor=c=>seasonSchedule(c);
export function eventForResult(r){const e=schedule(r.worldVersion,r.tier)[r.index];if(!e||e.id!==r.eventId)throw Error('Unknown played event');return e}
export function activeEvent(c){const e=calendarFor(c)[c.event];if(!e)throw Error('Unknown scheduled event');return e}
export function eventCourse(e,seed){
 if(!isCollection(e.worldVersion))return prior.eventCourse(e,seed);
 const canonical=[...CLUB_CALENDAR,...REGIONAL_CALENDAR,...BRIDGE_CALENDAR].find(x=>x.id===e.id&&x.worldVersion===e.worldVersion),loc=locationById(e.location);
 if(!canonical||!loc||loc.status!=='career'||canonical.location!==e.location||canonical.holeIds.join()!==e.holeIds.join()||e.holeIds.some(id=>!loc.holes.includes(id)))throw Error('Invalid collection course selection');
 return e.holeIds.map(id=>{const h=HOLE_LIBRARY[id],angle=prior.seedValue(seed,id,'pin')*2*Math.PI,radius=2+prior.seedValue(seed,id,'radius')*5,candidate=v(h.pin.x+Math.cos(angle)*radius,h.pin.y+Math.sin(angle)*radius),pin=inside(candidate,h.green)?candidate:h.pin,theta=prior.seedValue(seed,id,'wind')*2*Math.PI,mag=Math.hypot(h.wind.x,h.wind.y)*e.wind;return {...h,pin,wind:v(Math.cos(theta)*mag,Math.sin(theta)*mag)}});
}
