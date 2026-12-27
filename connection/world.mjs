// Versioned world references. Calendar is fictional and in game time, never wall-clock time.
import {HOLES,TOUR_HOLES,inside,v} from '../ropes/course.mjs';
export const WORLD_VERSION='1.0.0';
export const HOLE_LIBRARY=Object.freeze(Object.fromEntries(HOLES.map(h=>[h.id,h])));
export const LOCATIONS=Object.freeze([
 {id:'brackenwood',name:'Brackenwood Golf Club',biome:'Parkland',holes:TOUR_HOLES.map(h=>h.id),stage:'club',status:'career'},
 {id:'atlantic-head',name:'Atlantic Head',biome:'Links',holes:['links'],stage:'regional',status:'practice'},
 {id:'redstone',name:'Redstone',biome:'Desert',holes:['desert'],stage:'professional',status:'practice'}
]);
export const CALENDAR=Object.freeze([
 ['Brackenwood Amateur Open',10,'Light breeze',.6,0],
 ['Willowbank Trophy',15,'Crosswinds',1.25,0],
 ['Morning Medal',20,'Calm conditions',.35,-1],
 ['Ridgewood Classic',25,'Gusty conditions',1.65,1],
 ['Brackenwood Invitational',30,'Testing pin positions',1.1,2],
 ['Brackenwood Club Cup',34,'Soft breeze',.8,0],
 ['Autumn Challenge',39,'Exposed wind',1.8,2],
 ['Founders Championship',44,'Championship conditions',1.4,3]
].map(([name,week,conditions,wind,field],index)=>Object.freeze({id:'event-'+(index+1),name,week,conditions,wind,field,location:'brackenwood',venue:'Brackenwood Golf Club',holeIds:Object.freeze([...LOCATIONS[0].holes]),pressure:index===7?'championship':'competition',prestige:index===7?'championship':'regular',tier:'local',entry:'scheduled'})));
export const eventAt=(index,tier='local')=>{const e=CALENDAR[index];if(!e)throw Error('Unknown event');return {...e,tier,name:tier==='regional'?(index===0?'Regional Open':index===7?'Regional Championship':'Regional '+e.name):e.name}};
export const seedValue=(...parts)=>{let h=2166136261;for(const c of parts.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296};
export function eventCourse(event,seed){
 const loc=LOCATIONS.find(l=>l.id===event.location);
 if(!loc||!event.holeIds.length||new Set(event.holeIds).size!==event.holeIds.length||event.holeIds.some(id=>!loc.holes.includes(id)||!HOLE_LIBRARY[id]))throw Error('Invalid course selection');
 return event.holeIds.map(id=>{
  const h=HOLE_LIBRARY[id],angle=seedValue(seed,id,'pin')*2*Math.PI,radius=2+seedValue(seed,id,'radius')*5,
   candidate=v(h.pin.x+Math.cos(angle)*radius,h.pin.y+Math.sin(angle)*radius),pin=inside(candidate,h.green)?candidate:h.pin,
   theta=seedValue(seed,id,'wind')*2*Math.PI,mag=Math.hypot(h.wind.x,h.wind.y)*event.wind;
  return {...h,pin,wind:v(Math.cos(theta)*mag,Math.sin(theta)*mag)};
 });
}
export const MOMENT_TYPES=Object.freeze(['opening','scoring','closing','recovery','finish-putt']);
export const LOCAL_FIELD=Object.freeze(['Maya Bennett','Finn Keane','Lena Hart','Rory Quinn','Niamh Vale','Cian Doyle','Aoife Walsh']);
export const REGIONAL_FIELD=Object.freeze(['Orla Flynn','Jack Mercer','Tara Blake','Owen Reid','Sophie Byrne','Dara Nolan','Evan Shaw']);
