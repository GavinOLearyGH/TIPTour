import {VERSION,SAVE_KEY,SKILLS,BAG,MAX_SESSIONS,INVITE_COST,INVITE_ENERGY,CHALLENGE_REWARD,currentRound,activeEvent,available,standings,migrate,FACILITIES} from './model.mjs';
import {HOLE_LIBRARY} from '../rotation/course.mjs';
import {assertRotationHistory} from '../rotation/director.mjs';
import {LEGACY_WORLD,REGIONAL_WORLD,schedule,resolveSchedule,COLLECTION_WORLD,BRIDGE_WORLD,SEASON_WORLD,isSeason,LADDER_WORLD,isLadder,ELITE_FIELD,playableTiers,calendarFor,seasonSchedule} from './world.mjs';
import * as previous from '../sweet-spot/storage.mjs';
import {STRIKE_VERSION} from './precision.mjs';
import {tables,award,qualifies,outrightWins} from './scoring.mjs';
import {TEMPO_VERSION,LIBRARY_VERSION} from '../broadcast/facilities.mjs';
import {DISPATCH_KINDS,DISPATCH_ROUTES,DISPATCH_STATUS} from '../collection/journal.mjs';
export {SAVE_KEY};
const finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
function validResult(r,e){
 if(r.directorVersion!==undefined&&!['3.0.0','3.1.0','3.2.0','3.3.0'].includes(r.directorVersion))return false;
 if(!e||r.event!==e.name||r.eventId!==e.id||r.tier!==e.tier||r.worldVersion!==e.worldVersion||r.location!==e.location||r.week!==e.week||r.card.length!==e.holeIds.length||r.card.some((h,j)=>h.hole!==j+1||h.holeId!==e.holeIds[j]||h.par!==HOLE_LIBRARY[h.holeId].par||!Number.isInteger(h.strokes)||h.strokes<1||h.strokes>11))return false;
 const total=r.card.reduce((n,h)=>n+h.strokes,0),par=r.card.reduce((n,h)=>n+h.par,0),ids=new Set(r.board.map(x=>x.id)),p=r.board.find(x=>x.id==='player');
 if(ids.size!==8||!p||p.total!==total||p.relative!==total-par||p.relative!==r.score||p.place!==r.place||p.points!==r.points||p.tied!==r.tied||!Number.isInteger(r.manual)||r.manual<1||r.manual>4||!finite(r.credits,12,tables(e).credits[0]))return false;
 const t=tables(e);if(isLadder(e.worldVersion)&&(r.directorVersion!=='3.3.0'||e.tier==='elite'&&ELITE_FIELD.some((name,i)=>r.board.find(x=>x.id==='r'+(i+1))?.name!==name)))return false;
 if(isSeason(e.worldVersion)&&(!['3.1.0','3.2.0'].includes(r.directorVersion)||r.credits!==award(r.board,p,t.credits)))return false;
 if(isLadder(e.worldVersion)&&r.credits!==award(r.board,p,t.credits))return false;
 return r.board.every((x,j)=>Number.isInteger(x.total)&&x.total>=r.card.length&&x.total<=r.card.length*11&&x.relative===x.total-par&&x.thru===r.card.length&&x.place===r.board.findIndex(y=>y.relative===x.relative)+1&&x.tied===(r.board.filter(y=>y.relative===x.relative).length>1)&&(!j||x.relative>=r.board[j-1].relative)&&finite(x.points,18,t.points[0])&&(!(isSeason(e.worldVersion)||isLadder(e.worldVersion))||x.points===award(r.board,x,t.points)));
}
export function decode(raw){
 const c=JSON.parse(raw);
 if(!c||c.version!==VERSION||![LEGACY_WORLD,REGIONAL_WORLD,COLLECTION_WORLD,BRIDGE_WORLD,SEASON_WORLD,LADDER_WORLD].includes(c.worldVersion)||!['home','round','result','season','training'].includes(c.phase)||typeof c.name!=='string'||!c.name.trim()||c.name.length>24||typeof c.seed!=='string'||!c.seed||c.seed.length>64||!playableTiers.includes(c.tier)||!Number.isSafeInteger(c.season)||c.season<1||!Number.isInteger(c.event)||c.event<0||!finite(c.energy,0,100)||!finite(c.credits,0,Number.MAX_SAFE_INTEGER)||!finite(c.reputation,0,100)||!finite(c.coach,0,100)||typeof c.news!=='string'||!SKILLS.every(k=>finite(c.skills?.[k.id],0,90))||!BAG.every(k=>Number.isInteger(c.bag?.[k.id])&&finite(c.bag[k.id],0,3))||typeof c.period?.recovered!=='boolean'||!Array.isArray(c.period.sessions)||c.period.sessions.length>MAX_SESSIONS||c.period.sessions.some(s=>!['practice','coach'].includes(s.action)||!SKILLS.some(k=>k.id===s.skill)||!finite(s.gain,0,10))||!Array.isArray(c.results)||!Array.isArray(c.seasons))throw Error('Invalid golfer state');
 // Every past and current season is pinned to its real calendar. Validate
 // event identities, ordered cards and exact counts without padding old seasons.
 if(!Array.isArray(c.schedules)||c.schedules.length!==c.season||c.schedules.some((s,i)=>!s||s.season!==i+1||!playableTiers.includes(s.tier)||![LEGACY_WORLD,REGIONAL_WORLD,COLLECTION_WORLD,BRIDGE_WORLD,SEASON_WORLD,LADDER_WORLD].includes(s.worldVersion)||s.worldVersion===REGIONAL_WORLD&&s.tier!=='regional'||isLadder(s.worldVersion)&&s.tier==='local'||s.tier==='elite'&&!isLadder(s.worldVersion)||i===0&&s.tier!=='local'||i>0&&(playableTiers.indexOf(s.tier)<playableTiers.indexOf(c.schedules[i-1].tier)||playableTiers.indexOf(s.tier)>playableTiers.indexOf(c.schedules[i-1].tier)+1||isLadder(s.worldVersion)&&s.tier!==c.schedules[i-1].tier&&!c.seasons[i-1]?.promoted))||c.schedules.at(-1).tier!==c.tier||c.schedules.at(-1).worldVersion!==c.worldVersion)throw Error('Invalid season schedules');
 if(c.schedules.some(s=>s.rotation!==undefined)){
  if(c.schedules.some(s=>s.rotation!==undefined&&!isSeason(s.worldVersion)&&!isLadder(s.worldVersion)))throw Error('Rotation requires a modern season');
  assertRotationHistory(c.seed,c.schedules,schedule,resolveSchedule);
 }
 const calendar=calendarFor(c);if(c.event>=calendar.length)throw Error('Unknown active event');
 const n=c.schedules.slice(0,-1).reduce((sum,s)=>sum+resolveSchedule(s).length,0)+c.event+(['home','round','training'].includes(c.phase)?0:1);
 if(c.results.length!==n||c.seasons.length!==c.season-1+(c.phase==='season'?1:0)||c.phase==='result'&&JSON.stringify(c.result)!==JSON.stringify(c.results.at(-1))||c.phase!=='result'&&c.result!==null||c.phase==='season'&&c.event!==calendar.length-1)throw Error('Invalid career history');
 let offset=0;
 for(const s of c.schedules){
  const events=resolveSchedule(s),count=s.season<c.season?events.length:c.event+(['home','round','training'].includes(c.phase)?0:1);
  for(let i=0;i<count;i++){const r=c.results[offset++];if(!r||r.id!==s.season+'-'+i||r.season!==s.season||r.index!==i||r.simulated!==false||!Array.isArray(r.board)||r.board.length!==8||!Array.isArray(r.card)||!validResult(r,events[i]))throw Error('Invalid recorded event')}
  const summary=c.seasons[s.season-1];if(summary){const p=standings(c,s.season).find(r=>r.id==='player');if(summary.season!==s.season||summary.tier!==s.tier||summary.rank!==p.rank||summary.wins!==p.wins||summary.points!==p.points||summary.promoted!==qualifies(c,s.season)||(isSeason(s.worldVersion)||isLadder(s.worldVersion))&&summary.outrightWins!==outrightWins(c,s.season))throw Error('Invalid season summary')}
 }
 const d=c.developmentSeason;
 if(!d||d.season!==c.season||!Number.isSafeInteger(d.sessions)||d.sessions<0||d.sessions>calendar.length*MAX_SESSIONS||d.sessions<c.period.sessions.length)throw Error('Invalid seasonal development');
 for(const s of c.period.sessions){if(s.performance){const p=s.performance;if(!Object.hasOwn(FACILITIES,s.skill)||!Array.isArray(p.shots)||p.shots.length!==3||p.shots.some(x=>!Number.isInteger(x)||x<0||x>3)||p.points!==p.shots.reduce((a,b)=>a+b,0))throw Error('Invalid practice result')}}
 if(c.phase==='training'){
  const t=c.training;if(!t||!Object.hasOwn(FACILITIES,t.skill)||!['practice','coach'].includes(t.action)||!available({...c,phase:'home'},t.action,t.skill)||!Array.isArray(t.releases)||t.releases.length>3||t.releases.some(x=>!Number.isFinite(x)||Math.abs(x)>1)||!Number.isInteger(t.reviewed)||t.reviewed<0||t.reviewed>2||t.releases.length<t.reviewed||t.releases.length>t.reviewed+1)throw Error('Invalid active training session');
  if(t.recipe!==undefined&&(t.libraryVersion!==LIBRARY_VERSION||!Array.isArray(t.recipe)||t.recipe.length!==3||t.recipe.some(n=>!Number.isInteger(n)||n<0||n>2)))throw Error('Invalid practice recipe');
  if(t.strikeVersion!==undefined&&(t.strikeVersion!==STRIKE_VERSION||!t.recipe||t.tempoVersion!==TEMPO_VERSION))throw Error('Invalid training strike rules');
  if(t.tempoVersion!==undefined&&t.tempoVersion!==TEMPO_VERSION)throw Error('Invalid training tempo');
 }else if(c.training!==null)throw Error('Unexpected training session');
 if(!Array.isArray(c.opportunities)||new Set(c.opportunities.map(o=>o?.id)).size!==c.opportunities.length||c.opportunities.some(o=>!o||!['challenge','invite'].includes(o.kind)||typeof o.title!=='string'||!Number.isInteger(o.season)||!finite(o.season,1,c.season)||!Number.isInteger(o.event)||!finite(o.event,0,seasonSchedule(c,o.season).length-1)||!['accepted','declined','completed','failed'].includes(o.status)||o.kind==='challenge'&&o.id!=='club-challenge'||o.kind==='invite'&&(o.id!=='invite-'+o.season||!['declined','completed'].includes(o.status))||o.kind==='invite'&&o.status==='completed'&&(!finite(o.place,1,8)||!finite(o.score,-36,54)||!finite(o.prize,20,130)||o.cost!==INVITE_COST||o.energy!==INVITE_ENERGY||!finite(o.reputation,0,3))||o.kind==='challenge'&&['completed','failed'].includes(o.status)&&(!finite(o.place,1,8)||o.reward!==(o.status==='completed'?CHALLENGE_REWARD:0))))throw Error('Invalid opportunity history');
 if(c.phase==='round'){if(!c.round||c.round.eventId!==activeEvent(c).id||!Array.isArray(c.round.actions)||c.round.actions.length>200)throw Error('Invalid active round');if(isLadder(c.worldVersion)&&c.round.directorVersion!=='3.3.0')throw Error('Invalid ladder version');currentRound(c)}else if(c.round!==null)throw Error('Unexpected active round');
 // The journal is additive and source-linked; malformed or duplicated
 // notices cannot change resources or fabricate a scheduled tournament.
 if(!Array.isArray(c.dispatches)||c.dispatches.filter(d=>d?.status==='new').length>1||c.dispatches.some((d,i)=>!d||!Number.isInteger(d.after)||!finite(d.after,1,c.results.length)||d.id!=='dispatch-'+d.after||d.resultId!==c.results[d.after-1].id||d.season!==c.results[d.after-1].season||!DISPATCH_KINDS.includes(d.kind)||!DISPATCH_ROUTES.includes(d.route)||!DISPATCH_STATUS.includes(d.status)||typeof d.title!=='string'||!d.title||d.title.length>150||typeof d.detail!=='string'||!d.detail||d.detail.length>350||!(d.subject===null||typeof d.subject==='string')||i>0&&(d.after-c.dispatches[i-1].after<2||d.kind===c.dispatches[i-1].kind)||d.status==='new'&&(i!==c.dispatches.length-1||c.phase==='season')))throw Error('Invalid club journal');
 return c;
}
export function read(storage){try{const raw=storage.getItem(SAVE_KEY);if(raw===null)return {status:'empty',raw:null,career:null};try{return {status:'saved',raw,career:decode(raw)}}catch{return {status:'invalid',raw,career:null}}}catch{return {status:'unavailable',raw:null,career:null}}}
export function commit(storage,c,expected){const raw=JSON.stringify(c);decode(raw);if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw Error('Could not save this career.');return raw}
export function reset(storage,expected){if(storage.getItem(SAVE_KEY)!==expected)throw Error('Career changed in another tab. Reload to continue.');storage.removeItem(SAVE_KEY)}

export function legacyOffer(store){return previous.read(store).career??previous.legacyOffer(store)}
export function importLegacy(store){const prior=legacyOffer(store);if(!prior)throw Error('No compatible career was found.');const career=migrate(prior);return {career,raw:commit(store,career,null)}}
