import * as legacy from '../connection/storage.mjs';
import {VERSION,SAVE_KEY,FACILITIES,migrate,available} from './model.mjs';
export {SAVE_KEY};
export function decode(raw){
 const c=JSON.parse(raw);
 if(!c||c.version!==VERSION)throw Error('Invalid development save');
 const {training,...prior}=c;
 const base=legacy.decode(JSON.stringify({...prior,version:'0.5C.0',phase:c.phase==='training'?'home':c.phase}));
 for(const s of base.period.sessions){if(s.performance){const p=s.performance;if(!Object.hasOwn(FACILITIES,s.skill)||!Array.isArray(p.shots)||p.shots.length!==3||p.shots.some(x=>!Number.isInteger(x)||x<0||x>3)||p.points!==p.shots.reduce((a,b)=>a+b,0))throw Error('Invalid practice result')}}
 if(c.phase==='training'){
  const t=training;if(!t||!Object.hasOwn(FACILITIES,t.skill)||!['practice','coach'].includes(t.action)||!available(base,t.action,t.skill)||!Array.isArray(t.releases)||t.releases.length>3||t.releases.some(x=>!Number.isFinite(x)||Math.abs(x)>1)||!Number.isInteger(t.reviewed)||t.reviewed<0||t.reviewed>2||t.releases.length<t.reviewed||t.releases.length>t.reviewed+1)throw Error('Invalid active training session');
 }else if(training!==null)throw Error('Unexpected training session');
 return c;
}
export function read(store){try{const raw=store.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(store,c,expected){const raw=JSON.stringify(c);decode(raw);if(store.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');store.setItem(SAVE_KEY,raw);if(store.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(store,expected){if(store.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');store.removeItem(SAVE_KEY)}
export function legacyOffer(store){return legacy.read(store).career}
export function importLegacy(store){const c=legacyOffer(store);if(!c)throw Error('No compatible V0.5C career was found.');const career=migrate(c);return {career,raw:commit(store,career,null)}}
