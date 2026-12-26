import * as e from './engine.mjs';
import {CALENDAR,PREP_DAYS} from './tour-calendar.mjs';
import {simulateEvent,standings} from './tour-simulation.mjs';
const {confidenceAfter}=e;
export const TOUR_RULES='0.1B.0',SAVE_SCHEMA=1,TOUR_START_BONUS=18;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const round=v=>Math.round(v*10)/10;
const seasonSeed=(seed,season)=>`${seed}|season-v1|${season}`;
const seasonDays=CALENDAR.length*PREP_DAYS;
const maxCommands=25000;
export function validateIdentity(name,profile,seed){
  return typeof name==='string'&&name===name.trim()&&/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .’'\-]{0,17}$/u.test(name)&&
    e.STARTING_PROFILES.some(p=>p.id===profile)&&typeof seed==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(seed);
}
export function newCareer({name,profile,seed}){
  if(!validateIdentity(name,profile,seed))throw Error('Enter a golfer name (1–18 letters, numbers or common name punctuation).');
  const game=e.newCampaign(seasonSeed(seed,1),profile,e.VERSION);
  // The same four source archetypes enter as fictional development-tour golfers.
  // Only the Tour starting context is elevated; source profiles and rules are unchanged.
  game.stats=Object.fromEntries(Object.entries(game.stats).map(([k,v])=>[k,Math.min(99,v+TOUR_START_BONUS)]));
  return {schema:SAVE_SCHEMA,rules:TOUR_RULES,seed,name,profile,season:1,eventIndex:0,phase:'prepare',game,results:[],archive:[],commands:[]};
}
export const prepDay=c=>c.game.day-c.eventIndex*PREP_DAYS;
export const currentEvent=c=>CALENDAR[c.eventIndex];
const playerRow=result=>result.leaderboard.find(r=>r.id==='player');
export const careerSummary=c=>{
  const results=[...c.archive.flatMap(s=>s.results),...c.results];
  return {events:results.length,wins:results.filter(r=>playerRow(r).place===1).length,
    earnings:results.reduce((a,r)=>a+playerRow(r).prize,0),points:c.results.reduce((a,r)=>a+playerRow(r).points,0),
    best:results.length?Math.min(...results.map(r=>playerRow(r).relative)):null};
};
function nextSeason(c){
  const old=c.game,season=c.season+1;
  const fresh=e.newCampaign(seasonSeed(c.seed,season),c.profile,e.VERSION);
  const event=fresh.market.event;
  // An explicit seven-day offseason: keep career development and resources,
  // age all old logs (specialties/experience remain, short-term learning expires).
  // Apply the new day-one event exactly once to carried resources, not new-profile cash.
  const shift=seasonDays+7;
  const game={...fresh,stats:{...old.stats},money:Math.max(0,old.money+(event.money||0)),
    energy:clamp(old.energy+35+(event.energy||0),0,100),fatigue:clamp(Math.max(0,old.fatigue-28)+(event.fatigue||0),0,100),
    confidence:confidenceAfter(old.confidence,event.confidence||0),form:old.form,
    trainingLoad:round(Math.max(0,old.trainingLoad-30)),setbackDays:0,equipment:old.equipment,purchased:[...old.purchased],
    actions:old.actions.map(a=>({...a,day:a.day-shift})),decisions:old.decisions.map(d=>({...d,day:d.day-shift}))};
  const archive=[...c.archive,{season:c.season,results:c.results,standings:standings(c.results,c.name),endingStats:{...old.stats},balance:old.money}];
  return {...c,season,eventIndex:0,phase:'prepare',game,results:[],archive};
}
export function applyCommand(c,command){
  if(!c||c.rules!==TOUR_RULES||!command||typeof command.type!=='string')throw Error('Invalid career command');
  if(c.commands.length>=maxCommands)throw Error('Career log limit reached. Your existing career is preserved.');
  const type=command.type;
  const fields={activity:['type','id','focus'],decision:['type','id'],advance:['type'],continue:['type'],newSeason:['type']}[type];
  if(!fields||Object.keys(command).some(k=>!fields.includes(k)))throw Error('Invalid career command');
  let next;
  if(type==='continue'){
    if(c.phase!=='result'||c.eventIndex>=CALENDAR.length-1)throw Error('No next event');
    next={...c,phase:'prepare',eventIndex:c.eventIndex+1,game:e.endDay(c.game)};
  }else if(type==='newSeason'){
    if(c.phase!=='season-complete')throw Error('Finish this season first');
    next=nextSeason(c);
  }else{
    if(c.phase!=='prepare')throw Error('Review the result before preparing');
    if(type==='activity'){
      if(typeof command.id!=='string'||(command.focus!==undefined&&typeof command.focus!=='string'))throw Error('Invalid activity');
      const reason=e.activityAvailability(c.game,command.id,command.focus);if(reason)throw Error(reason);
      next={...c,game:e.performActivity(c.game,command.id,command.focus)};
    }else if(type==='decision'){
      if(typeof command.id!=='string')throw Error('Invalid decision');
      const reason=e.decisionAvailability(c.game,command.id);if(reason)throw Error(reason);
      next={...c,game:e.resolveDecision(c.game,command.id)};
    }else if(type==='advance'){
      if(prepDay(c)<PREP_DAYS)next={...c,game:e.endDay(c.game)};
      else{
        const result=simulateEvent(c),row=playerRow(result);
        // Record exact original competition outcome, then Tour-specific virtual rewards
        // and exertion. No overnight recovery before the tournament.
        const game={...c.game,money:c.game.money+row.prize,
          energy:clamp(c.game.energy-22,0,100),fatigue:clamp(c.game.fatigue+12,0,100),
          trainingLoad:round(clamp(c.game.trainingLoad+8,0,100)),
          form:clamp(c.game.form+(row.place<=3?5:row.place<=6?2:-2),0,100),
          confidence:confidenceAfter(c.game.confidence,row.place<=3?4:row.place<=6?2:-2)};
        next={...c,game,results:[...c.results,result],phase:c.eventIndex===CALENDAR.length-1?'season-complete':'result'};
      }
    }else throw Error('Invalid command');
  }
  if(!e.validateSave(next.game)||next.game.version!==e.VERSION||next.game.phase!=='playing'||next.game.day<1||next.game.day>seasonDays)throw Error('Career state invalid');
  return {...next,commands:[...c.commands,{...command}]};
}
// Only the command log is persisted; resources/results are rebuilt deterministically.
// No mutable results, prize balances or opponent scores are trusted on load.
export function encodeCareer(c){
  return JSON.stringify({schema:SAVE_SCHEMA,rules:TOUR_RULES,seed:c.seed,name:c.name,profile:c.profile,commands:c.commands});
}
export function decodeCareer(raw){
  if(typeof raw!=='string'||raw.length>2_000_000)throw Error('Invalid career save');
  const v=JSON.parse(raw);
  if(!v||v.schema!==SAVE_SCHEMA||v.rules!==TOUR_RULES||!Array.isArray(v.commands)||v.commands.length>maxCommands||
    Object.keys(v).sort().join(',')!=='commands,name,profile,rules,schema,seed')throw Error('Unsupported career save');
  let c=newCareer(v);
  for(const command of v.commands)c=applyCommand(c,command);
  return c;
}
