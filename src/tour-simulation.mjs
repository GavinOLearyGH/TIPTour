import * as e from './engine.mjs';
const {simulateTournament,hashSeed,randomNext}=e;
import {CALENDAR,RIVALS,POINTS,PRIZES} from './tour-calendar.mjs';
const dims=['stretch','strength','swing','skill'];
const keys=['drive','accuracy','touch','stability'];
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const roll=(seed,key)=>randomNext(hashSeed(seed+'|'+key)).value;
export function eventSeed(seed,season,index){
  const event=CALENDAR[index];
  if(!event)throw Error('Unknown event');
  // Find a deterministic seed for the requested original course identity.
  for(let salt=0;salt<1000;salt++){
    const candidate=`${seed}|tour-v1|${season}|${event.id}|${salt}`;
    if(e.championshipIntelligence(candidate,30,e.VERSION).id===event.type)return candidate;
  }
  throw Error('Event seed unavailable');
}
export function eventDetails(seed,season,index){
  const event=CALENDAR[index],key=eventSeed(seed,season,index);
  const c=e.conditions.championshipConditions(key);
  return {...event,seed:key,surface:c.surface.name,forecast:c.outlook.name,rounds:c.rounds.map(w=>w.name)};
}
// Reuse the exact original golf kernel and course pressure. The player's default
// draw seed is the event seed and has tested equality to simulateWeatherChampionship.
// Opponents have independent RNG draws but face the identical course and conditions.
export function simulateOnEvent(g,key,drawSeed=key){
  const intel=e.championshipIntelligence(key,30,'0.19.0');
  const layout=e.specialists.specialistLayout(g,e.conditions.conditionedLayout(key,intel.layout));
  const t=simulateTournament({...g,seed:drawSeed},(raw,par,hole)=>{
    const p={...raw};
    for(const strength of keys){
      const exposure=strength==='drive'&&par===3?0:1;
      p[strength]=clamp(p[strength]+(p[strength]-75)*(hole.focus[strength]||0)*.85*exposure,0,100);
    }
    return p;
  },layout);
  const c=e.conditions.championshipConditions(key);
  return {...t,roundConditions:c.rounds.map(w=>w.name),surface:c.surface.name};
}
function rivalGame(r,g,key,season){
  const growth=Math.min(16,(season-1)*2);
  const stats=Object.fromEntries(dims.map((dim,i)=>[dim,clamp(r.stats[i]+10+growth+Math.floor(roll(key,r.id+'|'+dim)*5)-2,0,99)]));
  return {...e.newCampaign(key,'balanced'),day:g.day,stats,energy:78+Math.floor(roll(key,r.id+'|energy')*17),
    fatigue:5+Math.floor(roll(key,r.id+'|fatigue')*16),trainingLoad:10,confidence:55+Math.floor(roll(key,r.id+'|confidence')*18),
    form:50+Math.floor(roll(key,r.id+'|form')*18),actions:[],decisions:[],equipment:0,setbackDays:0};
}
export function rankTournament(entries){
  if(entries.length!==POINTS.length)throw Error('Incomplete field');
  const sorted=[...entries].sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
  for(let i=0;i<sorted.length;){
    let end=i+1;while(end<sorted.length&&sorted[end].score===sorted[i].score)end++;
    const points=Math.floor(POINTS.slice(i,end).reduce((n,v)=>n+v,0)/(end-i));
    const prize=Math.floor(PRIZES.slice(i,end).reduce((n,v)=>n+v,0)/(end-i));
    for(let j=i;j<end;j++)sorted[j]={...sorted[j],place:i+1,tied:end-i>1,points,prize};
    i=end;
  }
  return sorted;
}
export function simulateEvent(career){
  const {game,season,eventIndex,seed,name}=career;
  const event=eventDetails(seed,season,eventIndex),key=event.seed;
  const player=e.tournament.simulateWeatherChampionship({...game,seed:key});
  const summarize=(id,name,t)=>({id,name,score:t.score,relative:t.relative,first:t.first,second:t.second});
  const field=[summarize('player',name,player),...RIVALS.map(r=>summarize(r.id,r.name,simulateOnEvent(rivalGame(r,game,key,season),key,key+'|rival|'+r.id)))];
  const leaderboard=rankTournament(field);
  return {eventId:event.id,eventIndex,season,seed:key,courseType:event.type,conditions:player.roundConditions,surface:player.surface,
    par:player.par,leaderboard,player,preparation:{rating:e.performanceRating(game),sharpness:e.readiness.competitionSharpness(game).value,
    money:game.money,energy:game.energy,fatigue:game.fatigue,stats:{...game.stats}}};
}
export function standings(results,name){
  const rows=['player',...RIVALS.map(r=>r.id)].map(id=>({id,name:id==='player'?name:RIVALS.find(r=>r.id===id).name,points:0,earnings:0,wins:0,events:0,strokes:0}));
  for(const event of results)for(const entry of event.leaderboard){
    const row=rows.find(r=>r.id===entry.id);row.points+=entry.points;row.earnings+=entry.prize;row.wins+=Number(entry.place===1);row.events++;row.strokes+=entry.score;
  }
  rows.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.strokes-b.strokes||a.id.localeCompare(b.id));
  return rows.map((r,i)=>({...r,rank:i+1}));
}
