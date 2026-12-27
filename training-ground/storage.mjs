// V0.6C remains immutable. The independent decoder validates its complete
// career contract, then validates the additive, versioned drill ledger.
import * as prior from '../golfer-life/storage.mjs';
import * as old from '../golfer-life/model.mjs';
import {VERSION,SAVE_KEY,migrate} from './model.mjs';
import {DRILL_VERSION,drillById} from './drills.mjs';
import {seasonSchedule} from './world.mjs';
import {selectDrill} from './training-director.mjs';
export {SAVE_KEY};
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const variants=v=>Array.isArray(v)&&v.length===3&&v.every(x=>int(x,0,2))&&new Set(v).size>=2;
const cmp=(a,b)=>a.season-b.season||a.event-b.event||a.session-b.session;
export function decode(raw){
 const c=JSON.parse(raw);if(c?.version!==VERSION)throw Error('Invalid Training Ground version');
 const {ground:g,...rest}=c;prior.decode(JSON.stringify({...rest,version:old.VERSION}));
 const known=(x)=>x&&int(x.season,1,c.season)&&int(x.event,0,seasonSchedule(c,x.season).length-1)&&(x.season<c.season||x.event<=c.event)&&int(x.session,0,old.MAX_SESSIONS);
 if(!g||g.version!==DRILL_VERSION||!known(g.since)||typeof g.inheritedTraining!=='boolean'||!Array.isArray(g.history)||g.history.length>c.results.length*old.MAX_SESSIONS+old.MAX_SESSIONS)throw Error('Invalid practice ground state');
 if(g.since.season===c.season&&g.since.event===c.event&&g.since.session>c.period.sessions.length)throw Error('Invalid practice migration boundary');
 for(let i=0;i<g.history.length;i++){
  const r=g.history[i],current=r?.season===c.season&&r?.event===c.event,session=current?c.period.sessions[r.session-1]:null;
  if(!known(r)||!int(r.session,1,old.MAX_SESSIONS)||cmp(r,g.since)<=0||i&&cmp(r,g.history[i-1])<=0||!drillById(r.drill)||drillById(r.drill).skill!==r.skill||!['practice','coach'].includes(r.action)||!variants(r.variants)||!int(r.points,0,9)||current&&(!session||session.skill!==r.skill||session.action!==r.action||session.performance?.points!==r.points))throw Error('Invalid practice drill history');
 }
 if(c.phase==='training'){
  if(g.inheritedTraining){if(g.active!==null||g.since.season!==c.season||g.since.event!==c.event||g.since.session!==c.period.sessions.length)throw Error('Invalid inherited session')}
  else if(!g.active||JSON.stringify(g.active)!==JSON.stringify(selectDrill(c,c.training.skill)))throw Error('Invalid locked practice drill');
 }else if(g.active!==null||g.inheritedTraining)throw Error('Unexpected practice session');
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}
export function legacyOffer(store){return prior.read(store).career??prior.legacyOffer(store)}
export function importLegacy(store){const p=legacyOffer(store);if(!p)throw Error('No compatible career was found.');const career=migrate(p);return {career,raw:commit(store,career,null)}}
