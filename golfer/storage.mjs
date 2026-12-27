import {VERSION,SAVE_KEY,SKILLS,BAG,CALENDAR,MAX_SESSIONS} from './model.mjs';
export {SAVE_KEY};
const finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
export function decode(raw){
 const c=JSON.parse(raw);
 // V0.4A fields are a compatible subset. No new fields need to be invented;
 // level is derived from actual results. Upgrade schema only on next commit.
 if(c?.version==='0.4A.0')c.version=VERSION;
 if(!c||c.version!==VERSION||!['home','result','season'].includes(c.phase)||typeof c.name!=='string'||!c.name.trim()||c.name.length>24||typeof c.seed!=='string'||!c.seed||c.seed.length>64||!['local','regional'].includes(c.tier)||!Number.isSafeInteger(c.season)||c.season<1||!Number.isInteger(c.event)||!finite(c.event,0,CALENDAR.length-1)||!finite(c.energy,0,100)||!finite(c.credits,0,Number.MAX_SAFE_INTEGER)||!finite(c.reputation,0,100)||!finite(c.coach,0,100)||typeof c.news!=='string'||!SKILLS.every(k=>finite(c.skills?.[k.id],0,90))||!BAG.every(k=>Number.isInteger(c.bag?.[k.id])&&finite(c.bag[k.id],0,3))||typeof c.period?.recovered!=='boolean'||!Array.isArray(c.period.sessions)||c.period.sessions.length>MAX_SESSIONS||c.period.sessions.some(s=>!['practice','coach'].includes(s.action)||!SKILLS.some(k=>k.id===s.skill)||!finite(s.gain,0,10))||!Array.isArray(c.results)||!Array.isArray(c.seasons))throw Error('Invalid golfer state');
 const n=(c.season-1)*CALENDAR.length+c.event+(c.phase==='home'?0:1);
 if(c.results.length!==n||c.seasons.length!==c.season-1+(c.phase==='season'?1:0)||c.results.some((r,i)=>!r||r.id!==(Math.floor(i/CALENDAR.length)+1)+'-'+i%CALENDAR.length||!r.simulated||!Array.isArray(r.board)||r.board.length!==8||!Array.isArray(r.card)||r.card.length!==9||!finite(r.score,-36,54))||c.phase==='result'&&JSON.stringify(c.result)!==JSON.stringify(c.results.at(-1))||c.phase!=='result'&&c.result!==null||c.phase==='season'&&c.event!==CALENDAR.length-1)throw Error('Invalid career history');
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}
