// Validate the complete pinned career first, then the additive life contract.
// Migration only copies an independently validated compatible source save.
import * as prior from '../career-ladder/storage.mjs';
import * as old from '../career-ladder/model.mjs';
import {VERSION,SAVE_KEY,migrate} from './model.mjs';
import {seasonSchedule} from './world.mjs';
import {LIFE_VERSION,FOCUS_SKILLS,PLAN_USES,planPrice,recoveryPrice} from './life.mjs';
export {SAVE_KEY};
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const unique=(xs,key)=>new Set(xs.map(key)).size===xs.length;
export function decode(raw){
 const c=JSON.parse(raw);
 if(c?.version!==VERSION)throw Error('Invalid Golfer’s Life version');
 const {life,...rest}=c;prior.decode(JSON.stringify({...rest,version:old.VERSION}));
 const l=life;
 const known=(s,e)=>int(s,1,c.season)&&int(e,0,seasonSchedule(c,s).length-1)&&(s<c.season||e<=c.event);
 const after=(s,e)=>known(s,e)&&(s>l.since.season||s===l.since.season&&e>=l.since.event);
 if(!l||l.version!==LIFE_VERSION||!l.since||!known(l.since.season,l.since.event)||typeof l.inheritedTraining!=='boolean'||l.inheritedTraining&&(c.phase!=='training'||l.since.season!==c.season||l.since.event!==c.event)||!Array.isArray(l.plans)||!Array.isArray(l.recoveries)||!Array.isArray(l.support))throw Error('Invalid career life state');
 const tier=s=>c.schedules[s-1].tier;
 if(!l.plans.every(p=>p&&after(p.season,p.event)&&FOCUS_SKILLS.includes(p.focus)&&p.cost===planPrice(tier(p.season))&&Array.isArray(p.uses)&&p.uses.length<=PLAN_USES&&unique(p.uses,u=>u.event+':'+u.session)&&p.uses.every((u,i)=>u&&after(p.season,u.event)&&u.event>=p.event&&int(u.session,1,old.MAX_SESSIONS)&&finite(u.extra,0,10)&&(!i||u.event>p.uses[i-1].event||u.event===p.uses[i-1].event&&u.session>p.uses[i-1].session)&&(!(p.season===c.season&&u.event===c.event&&(c.phase==='home'||c.phase==='training'||c.phase==='round'||c.phase==='result'))||c.period.sessions[u.session-1]?.skill===p.focus)))||!unique(l.plans,p=>p.season))throw Error('Invalid specialist plan history');
 if(!l.recoveries.every(r=>r&&after(r.season,r.event)&&r.cost===recoveryPrice(tier(r.season))&&finite(r.gain,old.REST_GAIN+1,old.REST_GAIN+12)&&(!(r.season===c.season&&r.event===c.event)||c.period.recovered))||!unique(l.recoveries,r=>r.season+':'+r.event))throw Error('Invalid recovery history');
 if(!l.support.every(r=>r&&after(r.season,r.event)&&[10,15].includes(r.amount)&&r.id==='invite-'+r.season&&c.opportunities.some(o=>o.id===r.id&&o.status==='completed'&&o.event===r.event&&o.season===r.season))||!unique(l.support,r=>r.id))throw Error('Invalid club support history');
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}
export function legacyOffer(store){return prior.read(store).career??prior.legacyOffer(store)}
export function importLegacy(store){const p=legacyOffer(store);if(!p)throw Error('No compatible career was found.');const career=migrate(p);return {career,raw:commit(store,career,null)}}
