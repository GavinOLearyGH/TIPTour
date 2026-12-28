import * as prior from '../career-director/storage.mjs';
import {VERSION,SAVE_KEY,PRACTICE_RULE,project,migrate} from './model.mjs';
export {SAVE_KEY};
export function decode(raw){
 const c=JSON.parse(raw);
 if(c?.version!==VERSION)throw Error('Invalid Practice Standard version');
 prior.decode(JSON.stringify(project(c)));
 const p=c.practiceStandard;
 if(!p||p.version!==PRACTICE_RULE||typeof p.inheritedTraining!=='boolean'||p.inheritedTraining&&c.phase!=='training'||c.phase==='training'&&!p.inheritedTraining&&!c.ground.active)throw Error('Invalid practice rules');
 for(const record of c.ground.history){
  if(record.standard!==undefined&&(record.standard!==PRACTICE_RULE||record.points%3!==0))throw Error('Invalid gold-only drill history');
  if(record.season===c.season&&record.event===c.event&&record.standard!==c.period.sessions[record.session-1]?.performance?.standard)throw Error('Practice rule mismatch');
 }
 for(const session of c.period.sessions){
  const p=session.performance;
  if(p?.standard!==undefined&&(p.standard!==PRACTICE_RULE||p.shots.some(x=>x!==0&&x!==3)||p.points===0&&session.gain!==0))throw Error('Invalid gold-only practice result');
 }
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}
export function legacyOffer(store){return prior.read(store).career??prior.legacyOffer(store)}
export function importLegacy(store){const p=legacyOffer(store);if(!p)throw Error('No compatible career was found.');const career=migrate(p);return {career,raw:commit(store,career,null)}}
