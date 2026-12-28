import * as prior from '../training-ground/storage.mjs';
import * as baseline from '../training-ground/model.mjs';
import {VERSION,SAVE_KEY,migrate} from './model.mjs';
import {INSIGHT_VERSION,PLAYABLE} from './insights.mjs';
export {SAVE_KEY};
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const validSkills=x=>x&&Object.keys(x).length===baseline.SKILLS.length&&baseline.SKILLS.every(k=>Number.isFinite(x[k.id])&&x[k.id]>=0&&x[k.id]<=90);
const goals=['hole','lag','green','fairway','advance'],lies=['tee','fairway','green','rough','bunker','waste','water','out','ob'];
export function decode(raw){
 const c=JSON.parse(raw);if(c?.version!==VERSION)throw Error('Invalid Player Journey version');
 const {playerJourney:j,...rest}=c;prior.decode(JSON.stringify({...rest,version:baseline.VERSION}));
 if(!j||j.version!==INSIGHT_VERSION||!int(j.fromResult,0,c.results.length)||!int(j.fromSeason,0,c.seasons.length)||!Array.isArray(j.rounds)||j.rounds.length!==c.results.length-j.fromResult||!Array.isArray(j.seasons)||j.seasons.length!==c.seasons.length-j.fromSeason)throw Error('Invalid development record');
 j.rounds.forEach((r,i)=>{
  const result=c.results[j.fromResult+i];
  if(r?.id!==result.id||!Array.isArray(r.shots)||r.shots.length>result.card.reduce((n,x)=>n+x.strokes,0)||r.shots.filter(s=>s?.source==='manual').length!==result.manual)throw Error('Invalid performance record');
  for(const s of r.shots)if(!s||!result.card.some(h=>h.holeId===s.hole)||!['manual','auto'].includes(s.source)||!PLAYABLE.includes(s.skill)||!goals.includes(s.goal)||!lies.includes(s.lie)||!int(s.penalty,0,1)||typeof s.holed!=='boolean'||![s.from,s.remaining].every(n=>Number.isFinite(n)&&n>=0&&n<3000)||s.holed&&(s.penalty||s.remaining!==0))throw Error('Invalid shot record');
  for(const h of result.card){const shots=r.shots.filter(s=>s.hole===h.holeId);if(shots.reduce((n,s)=>n+1+s.penalty,0)!==h.strokes||shots.slice(0,-1).some(s=>s.holed))throw Error('Shot record does not reconcile to card')}
 });
 function validateStart(x,season,completed=false){
  if(!x||x.season!==season||!int(x.event,0,100)||typeof x.partial!=='boolean'||!validSkills(x.skills)||!x.partial&&x.event!==0||completed&&(!validSkills(x.end)||baseline.SKILLS.some(k=>x.end[k.id]<x.skills[k.id])))throw Error('Invalid season development');
 }
 j.seasons.forEach((x,i)=>{
  const s=c.seasons[j.fromSeason+i];validateStart(x,s.season,true);
  if(Math.round(Object.values(x.end).reduce((a,b)=>a+b,0)/5)!==s.ability)throw Error('Season ability record mismatch');
  if(i&&JSON.stringify(j.seasons[i-1].end)!==JSON.stringify(x.skills))throw Error('Season skill continuity mismatch');
 });
 if(c.phase==='season'){if(j.start!==null)throw Error('Season already completed')}
 else{validateStart(j.start,c.season);if(j.start.event>c.event||baseline.SKILLS.some(k=>j.start.skills[k.id]>c.skills[k.id])||j.seasons.length&&JSON.stringify(j.seasons.at(-1).end)!==JSON.stringify(j.start.skills))throw Error('Invalid current season baseline')}
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}
export function legacyOffer(store){return prior.read(store).career??prior.legacyOffer(store)}
export function importLegacy(store){const p=legacyOffer(store);if(!p)throw Error('No compatible career was found.');const career=migrate(p);return {career,raw:commit(store,career,null)}}
