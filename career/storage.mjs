import {VERSION,SAVE_KEY,SKILLS} from './model.mjs';
import {CALENDAR} from './calendar.mjs';
const CAL=CALENDAR.length;
export {SAVE_KEY};
const phases=['home','round','result','season'];
const finite=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
export function decode(raw){
 const c=JSON.parse(raw);
 if(!c||c.version!==VERSION||!phases.includes(c.phase)||typeof c.name!=='string'||!c.name.trim()||c.name.length>24||typeof c.seed!=='string'||!c.seed||c.seed.length>64||!['beginner','club','short'].includes(c.background)||!['local','regional'].includes(c.tier)||!Number.isSafeInteger(c.season)||c.season<1||!Number.isInteger(c.event)||c.event<0||c.event>=CAL||!finite(c.readiness,0,100)||!finite(c.credits,0,Number.MAX_SAFE_INTEGER)||!finite(c.reputation,0,100)||!SKILLS.every(k=>finite(c.skills?.[k],0,90))||!Array.isArray(c.results)||!Array.isArray(c.seasons))throw Error('Invalid career save');
 const count=(c.season-1)*CAL+c.event+(['result','season'].includes(c.phase)?1:0);
 if(c.results.length!==count||c.seasons.length!==c.season-1+(c.phase==='season'?1:0)||c.results.some((r,i)=>!r||r.id!==(Math.floor(i/CAL)+1)+'-'+i%CAL||!Array.isArray(r.board)||r.board.length!==8||!Array.isArray(r.card)||r.card.length!==9||!finite(r.score,-36,54)))throw Error('Invalid career history');
 if(c.phase==='round'){
  const r=c.round;
  if(!r||r.version!==VERSION||r.seed!==c.seed+'|s'+c.season+'|e'+c.event+'|'+c.tier||!['broadcast','between','opportunity'].includes(r.phase)||!Array.isArray(r.course)||r.course.length!==9||!Array.isArray(r.cards)||r.cards.length>9||!Number.isInteger(r.hole?.index)||r.hole.index<0||r.hole.index>8||!Array.isArray(r.hole.shots)||!Array.isArray(r.events)||!Array.isArray(r.rivals)||r.rivals.length!==7)throw Error('Invalid round save');
 }else if(c.round!==null)throw Error('Unexpected round');
 if(c.phase==='result'&&c.result?.id!==c.results.at(-1)?.id||c.phase!=='result'&&c.result!==null)throw Error('Invalid result');
 if(c.phase==='season'&&c.event!==CAL-1)throw Error('Invalid season');
 return c;
}
export function read(storage){
 try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}
 catch{return {status:'unavailable',raw:null,career:null}}
}
export function commit(storage,c,expectedRaw){
 const raw=JSON.stringify(c);decode(raw);
 if(storage.getItem(SAVE_KEY)!==expectedRaw)throw Error('Career changed in another tab. Reload to resume.');
 storage.setItem(SAVE_KEY,raw);
 if(storage.getItem(SAVE_KEY)!==raw)throw Error('Career could not be saved. Reload your last checkpoint.');
 return raw;
}
export function reset(storage,expectedRaw){
 if(storage.getItem(SAVE_KEY)!==expectedRaw)throw Error('Career changed in another tab. Reload to resume.');
 storage.removeItem(SAVE_KEY);
 if(storage.getItem(SAVE_KEY)!==null)throw Error('Could not reset the career.');
}
