import * as previous from '../balance/storage.mjs';
import {VERSION,SAVE_KEY,migrate,currentRound} from './model.mjs';
import {DIRECTOR_VERSION} from './director.mjs';
import {DIRECTOR_VERSION as PRIOR_DIRECTOR} from '../balance/director.mjs';
import {TEMPO_VERSION} from './facilities.mjs';
export {SAVE_KEY};
export function decode(raw){
 const c=JSON.parse(raw);
 if(!c||c.version!==VERSION)throw Error('Invalid live tournament save');
 if(c.phase==='training'&&c.training?.tempoVersion!==undefined&&c.training.tempoVersion!==TEMPO_VERSION)throw Error('Invalid training tempo');
 const current=c.phase==='round'&&c.round?.directorVersion===DIRECTOR_VERSION;
 previous.decode(JSON.stringify({...c,version:'0.5E.0',round:current?{...c.round,directorVersion:PRIOR_DIRECTOR,actions:[]}:c.round}));
 if(current)currentRound(c);
 return c;
}
export function read(store){try{const raw=store.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(store,c,expected){const raw=JSON.stringify(c);decode(raw);if(store.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');store.setItem(SAVE_KEY,raw);if(store.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(store,expected){if(store.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');store.removeItem(SAVE_KEY)}
export function legacyOffer(store){return previous.read(store).career??previous.legacyOffer(store)}
export function importLegacy(store){const c=legacyOffer(store);if(!c)throw Error('No compatible career was found.');const career=migrate(c);return {career,raw:commit(store,career,null)}}
