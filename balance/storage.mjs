import * as prior from '../development/storage.mjs';
import * as original from '../connection/storage.mjs';
import {migrate as toDevelopment} from '../development/model.mjs';
import {VERSION,SAVE_KEY,migrate,currentRound,CALENDAR,MAX_SESSIONS} from './model.mjs';
import {DIRECTOR_VERSION} from './director.mjs';
import {LIBRARY_VERSION} from './facilities.mjs';
export {SAVE_KEY};
export function decode(raw){
 const c=JSON.parse(raw);
 if(!c||c.version!==VERSION)throw Error('Invalid career balance save');
 const d=c.developmentSeason;
 if(!d||d.season!==c.season||!Number.isSafeInteger(d.sessions)||d.sessions<0||d.sessions>CALENDAR.length*MAX_SESSIONS||d.sessions<(c.period?.sessions?.length??0))throw Error('Invalid seasonal development');
 if(c.phase==='training'&&c.training?.recipe!==undefined){
  const t=c.training;if(t.libraryVersion!==LIBRARY_VERSION||!Array.isArray(t.recipe)||t.recipe.length!==3||t.recipe.some(n=>!Number.isInteger(n)||n<0||n>2))throw Error('Invalid practice recipe');
 }
 // Validate inherited state with its original reader. For directed logs, the
 // original reader validates the header and history; the new replay validates actions.
 const directed=c.phase==='round'&&c.round?.directorVersion!==undefined;
 if(directed&&c.round.directorVersion!==DIRECTOR_VERSION)throw Error('Invalid director version');
 prior.decode(JSON.stringify({...c,version:'0.5D.0',round:directed?{...c.round,actions:[]}:c.round}));
 if(directed)currentRound(c);
 return c;
}
export function read(store){try{const raw=store.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(store,c,expected){const raw=JSON.stringify(c);decode(raw);if(store.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');store.setItem(SAVE_KEY,raw);if(store.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(store,expected){if(store.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');store.removeItem(SAVE_KEY)}
export function legacyOffer(store){const d=prior.read(store).career;if(d)return d;const c=original.read(store).career;return c?toDevelopment(c):null}
export function importLegacy(store){const c=legacyOffer(store);if(!c)throw Error('No compatible career was found.');const career=migrate(c);return {career,raw:commit(store,career,null)}}
