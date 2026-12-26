import {CAREER_SAVE_KEY} from './identity.mjs';
import {encodeCareer,decodeCareer} from './career.mjs';
// Only one owned key. Never enumerate or access other products' data.
export function readCareer(storage){
  let raw;
  try{raw=storage.getItem(CAREER_SAVE_KEY);}catch{return {status:'unavailable',career:null,raw:null}}
  if(raw===null)return {status:'empty',career:null,raw:null};
  try{return {status:'saved',career:decodeCareer(raw),raw};}
  catch{return {status:'invalid',career:null,raw};}
}
export function commitCareer(storage,career,expectedRaw){
  const raw=encodeCareer(career);
  if(storage.getItem(CAREER_SAVE_KEY)!==expectedRaw)throw Error('Your career changed in another tab. Reload before continuing.');
  storage.setItem(CAREER_SAVE_KEY,raw);
  if(storage.getItem(CAREER_SAVE_KEY)!==raw)throw Error('Save could not be verified. Reload to recover your last saved career.');
  return raw;
}
export function resetCareer(storage,expectedRaw){
  if(storage.getItem(CAREER_SAVE_KEY)!==expectedRaw)throw Error('Your career changed in another tab. Reload first.');
  storage.removeItem(CAREER_SAVE_KEY);
  if(storage.getItem(CAREER_SAVE_KEY)!==null)throw Error('Could not reset your career.');
}
