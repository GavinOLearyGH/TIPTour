// New schedules only at season boundaries; earlier calendars remain byte-pinned.
import * as prior from '../season-rhythm/world.mjs';
import {applyRotation,validRoute,ROTATION_VERSION} from '../rotation/director.mjs';
export * from '../season-rhythm/world.mjs';
export const LADDER_WORLD='1.4.0';
export const isLadder=v=>v===LADDER_WORLD;
export const TIERS=Object.freeze([
 {id:'local',name:'Club Amateur Series',events:8,playable:true},
 {id:'regional',name:'Regional Series',events:12,playable:true},
 {id:'elite',name:'Elite Amateur Series',events:12,playable:true},
 {id:'development',name:'Development Tour',events:16,playable:false},
 {id:'world',name:'TIPTour World Championship',events:20,playable:false}
].map(Object.freeze));
export const playableTiers=TIERS.filter(t=>t.playable).map(t=>t.id);
export const tierLabel=id=>TIERS.find(t=>t.id===id)?.name??id;
export const nextTier=id=>TIERS[TIERS.findIndex(t=>t.id===id)+1]?.id??null;
export const ELITE_FIELD=Object.freeze(['Leah Byrne','Adrian Mercer','Sofia Vale','Ethan Fraser','Isla Reid','Lucas Moreau','Mika Sato']);
const REGIONAL=Object.freeze(prior.REGIONAL_CALENDAR.map(e=>Object.freeze({...e,worldVersion:LADDER_WORLD})));
const order=[3,0,4,6,2,5,7,1,9,8,10,11];
const names=['Glenmere Elite Invitational','Brackenwood Players Trophy','Northfell Summit Open','Willowbank Masters','Atlantic Head Wind Cup','Silverstrand Invitational','Heather Ridge Classic','Fernridge Elite Open','Glenmere Autumn Classic','Fernridge Players Cup','Atlantic Head Elite Championship','Silverstrand Amateur Championship'];
const weeks=[7,11,14,18,21,24,27,30,34,38,42,47];
const ELITE=Object.freeze(order.map((source,i)=>{
 const e=prior.REGIONAL_CALENDAR[source];
 return Object.freeze({...e,id:'elite-'+(i+1),name:names[i],week:weeks[i],tier:'elite',worldVersion:LADDER_WORLD,field:Math.floor(i/3)+6,pressure:i>=10?'championship':'competition',prestige:i===11?'championship':'regular'});
}));
export const ELITE_CALENDAR=ELITE, LADDER_REGIONAL_CALENDAR=REGIONAL;
export function schedule(version,tier){
 if(!isLadder(version))return prior.schedule(version,tier);
 if(tier==='regional')return REGIONAL;
 if(tier==='elite')return ELITE;
 throw Error('Unknown ladder tier');
}
export function resolveSchedule(s){if(!isLadder(s.worldVersion))return prior.resolveSchedule(s);if(s.prefix)throw Error('Unexpected ladder schedule prefix');return applyRotation(s,schedule(s.worldVersion,s.tier))}
export function seasonSchedule(c,season=c.season){const s=c.schedules.find(x=>x.season===season);if(!s)throw Error('Missing season schedule');return resolveSchedule(s)}
export const calendarFor=c=>seasonSchedule(c);
export function activeEvent(c){const e=calendarFor(c)[c.event];if(!e)throw Error('Unknown scheduled event');return e}
export function eventForResult(r){const e=schedule(r.worldVersion,r.tier)[r.index];if(!e||e.id!==r.eventId)throw Error('Unknown recorded event');return prior.recordedRoute(e,r)}
// The pinned director needs a canonical source route. Only the event metadata
// and elite field strength differ; actual course, wind, shot and award code stays pinned.
export function engineEvent(e){
 if(!isLadder(e.worldVersion))return e;
 const list=schedule(e.worldVersion,e.tier),i=list.findIndex(x=>x.id===e.id),canonical=list[i];
 if(!canonical||canonical.location!==e.location||!(e.rotationVersion===ROTATION_VERSION?validRoute(e.location,e.holeIds):e.rotationVersion===undefined&&canonical.holeIds.join()===e.holeIds.join()))throw Error('Invalid ladder route');
 const original=prior.REGIONAL_CALENDAR[e.tier==='elite'?order[i]:i];
 return {...e,id:original.id,tier:'regional',worldVersion:prior.SEASON_WORLD};
}
export const eventCourse=(e,seed)=>prior.eventCourse(engineEvent(e),seed);
export const venueConditions=e=>prior.venueConditions(engineEvent(e));
