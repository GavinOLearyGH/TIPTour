import * as prior from '../player-journey/storage.mjs';
import * as baseline from '../player-journey/model.mjs';
import {seasonSchedule} from './world.mjs';
import {VERSION,SAVE_KEY,migrate} from './model.mjs';
import {STORY_VERSION,GOALS,SPEAKERS,project} from './stories.mjs';
export {SAVE_KEY};
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const word=(v,max=240)=>typeof v==='string'&&v.length>0&&v.length<=max;
const kinds=['recognition','ambition','rival','coach','recovery','form','chapter'],routes=['team','train','recovery','rivals','journey'];
export function decode(raw){
 const c=JSON.parse(raw);if(c?.version!==VERSION)throw Error('Invalid Career Director version');
 prior.decode(JSON.stringify(project(c)));
 const l=c.careerDirector,n=c.results.length;
 if(!l||l.version!==STORY_VERSION||!int(l.fromResult,0,n)||!int(l.fromSeason,0,c.seasons.length)||!Array.isArray(l.goals)||!Array.isArray(l.stories)||l.goals.length>n-l.fromResult+1||l.stories.length>n-l.fromResult+c.seasons.length-l.fromSeason+1)throw Error('Invalid career director record');
 const offsets=new Map();let total=0;
 for(const s of c.schedules){const calendar=seasonSchedule(c,s.season);offsets.set(s.season,{start:total,end:total+calendar.length,tier:s.tier,calendar});total+=calendar.length}
 let end=l.fromResult;
 for(const g of l.goals){
  const s=offsets.get(g?.season);
  if(!s||s.tier!==g.tier||!int(g.start,Math.max(end,s.start),n)||g.start>=s.end||g.id!=='ambition-'+g.start||g.end!==Math.min(g.start+3,s.end)||!GOALS.includes(g.kind)||g.target!==(['momentum','putts'].includes(g.kind)?2:1))throw Error('Invalid career ambition');
  if(['momentum','putts'].includes(g.kind)&&g.end-g.start<2)throw Error('Invalid ambition window');
  if(g.kind==='rival'){
   const priorMeeting=c.results.slice(0,g.start).filter(r=>r.tier===g.tier).some(r=>r.board.some(b=>r.tier+'-'+b.id===g.subject?.id&&b.name===g.subject?.name&&b.id!=='player'));
   if(!priorMeeting)throw Error('Unknown ambition rival');
  }else if(g.subject!==null)throw Error('Unexpected ambition subject');
  if(g.kind==='home'&&!s.calendar.slice(g.start-s.start,g.end-s.start).some(e=>e.location==='brackenwood'))throw Error('Invalid home ambition');
  end=g.end;
 }
 let after=l.fromResult,season=0;const ids=new Set();
 for(const s of l.stories){
  const schedule=offsets.get(s?.season);
  if(!schedule||schedule.tier!==s.tier||!int(s.after,after,n)||s.season<season||!kinds.includes(s.kind)||!Object.hasOwn(SPEAKERS,s.speaker)||!routes.includes(s.route)||!word(s.title)||!word(s.detail,1000)||!word(s.subject)||!['new','read','dismissed','expired'].includes(s.status)||ids.has(s.id)||s.resultId!==c.results[s.after-1]?.id)throw Error('Invalid career story');
  if(s.kind==='chapter'){
   if(s.id!=='career-season-'+s.season||s.season<=1||s.after!==schedule.start||s.season<=l.fromSeason)throw Error('Invalid season story');
  }else if(s.id!=='career-result-'+s.after||s.after<=l.fromResult||c.results[s.after-1]?.season!==s.season)throw Error('Invalid event story');
  ids.add(s.id);after=s.after;season=s.season;
 }
 if(l.stories.slice(0,-1).some(s=>s.status==='new'))throw Error('Multiple pending career updates');
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}
export function legacyOffer(store){return prior.read(store).career??prior.legacyOffer(store)}
export function importLegacy(store){const p=legacyOffer(store);if(!p)throw Error('No compatible career was found.');const career=migrate(p);return {career,raw:commit(store,career,null)}}
