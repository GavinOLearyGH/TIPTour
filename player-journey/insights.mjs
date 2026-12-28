// Observational only: this module cannot change a shot, score, award or training gain.
import {careerPrepare} from '../training-ground/director.mjs';
import {SKILLS,milestones as priorMilestones,ambition as priorAmbition} from '../training-ground/model.mjs';
export const INSIGHT_VERSION='1.0.0',PLAYABLE=['drive','approach','touch','putt'];
const round2=n=>Math.round(n*100)/100;
export const skillSnapshot=c=>Object.fromEntries(SKILLS.map(k=>[k.id,c.skills[k.id]]));
export const seasonStart=(c,partial=false)=>({season:c.season,event:c.event,partial,skills:skillSnapshot(c)});
export function newJourney(c,imported=false){
 return {version:INSIGHT_VERSION,fromResult:c.results.length,fromSeason:c.seasons.length,rounds:[],seasons:[],start:c.phase==='season'?null:seasonStart(c,imported&&(c.event!==0||c.period.sessions.length>0||c.phase==='result'||c.developmentSeason.sessions>0))};
}
// Keep sufficient factual shot outcomes for explanations and separate manual / automatic counts.
export function captureRound(r,id){
 const shots=r.shots.map(s=>{
  const h=r.course.find(x=>x.id===s.hole),p=careerPrepare(h,s.before,r.profile),a=s.after.last;
  return {hole:s.hole,source:s.source==='manual'?'manual':'auto',skill:p.skill,goal:a.goalType??p.goalType,lie:a.lie,penalty:a.penalty,holed:!!s.after.holed,from:p.pinDistance,remaining:a.remaining};
 });
 return {id,shots};
}
export function achieved(s){
 if(s.penalty)return false;
 if(s.holed)return true;
 switch(s.goal){
 case 'hole':return false;
 case 'lag':return s.lie==='green'&&s.remaining<=1; // three-foot leave, a reporting definition only
 case 'green':return s.lie==='green';
 case 'fairway':return s.lie==='fairway'||s.lie==='green';
 case 'advance':return ['fairway','green','rough'].includes(s.lie)&&s.remaining<s.from;
 default:return false;
 }
}
export function summarize(shots=[]){
 const count=shots.length,success=shots.filter(achieved).length;
 return {count,success,penalties:shots.reduce((n,s)=>n+s.penalty,0),longestPutt:Math.max(0,...shots.filter(s=>s.skill==='putt'&&s.holed).map(s=>Math.round(s.from*3)))};
}
export function roundInsights(c,id=c.result?.id){
 const r=c.playerJourney.rounds.find(x=>x.id===id);if(!r)return null;
 return {manual:summarize(r.shots.filter(s=>s.source==='manual')),auto:summarize(r.shots.filter(s=>s.source==='auto')),bySkill:PLAYABLE.map(skill=>({skill,manual:summarize(r.shots.filter(s=>s.skill===skill&&s.source==='manual')),auto:summarize(r.shots.filter(s=>s.skill===skill&&s.source==='auto'))}))};
}
export function tournamentFocus(c){
 const recent=c.playerJourney.rounds.slice(-4).flatMap(r=>r.shots);
 for(const source of ['manual','auto']){
  const candidates=PLAYABLE.filter(skill=>c.skills[skill]<90).map(skill=>({skill,...summarize(recent.filter(s=>s.skill===skill&&s.source===source))})).filter(x=>x.count>=3&&x.count-x.success>=2&&x.success/x.count<=.5).sort((a,b)=>a.success/a.count-b.success/b.count||b.count-a.count||PLAYABLE.indexOf(a.skill)-PLAYABLE.indexOf(b.skill));
  if(candidates.length){const x=candidates[0];return {skill:x.skill,reason:'Recent tournament focus',detail:x.success+'/'+x.count+' '+(source==='manual'?'played':'simulated')+' shot objectives met · last four recorded events',source}}
 }return null;
}
export function seasonGrowth(c,season=c.season){
 const item=c.playerJourney.seasons.find(x=>x.season===season);
 const active=c.playerJourney.start;
 const x=item??(active?.season===season?{...active,end:skillSnapshot(c)}:null);
 if(!x)return null;
 const skills=SKILLS.map(k=>({skill:k.id,name:k.name,start:x.skills[k.id],end:x.end[k.id],gain:round2(x.end[k.id]-x.skills[k.id])}));
 const mean=k=>Math.round(skills.reduce((n,s)=>n+s[k],0)/skills.length);
 return {season,partial:x.partial,startAbility:mean('start'),endAbility:mean('end'),skills};
}
export function milestones(c){
 const results=c.results;
 return [...priorMilestones(c),
 {id:'under-par',title:'First round under par',detail:'Finish an official round below par.',achieved:results.some(r=>r.score<0)},
 {id:'outright-win',title:'First outright victory',detail:'Win an official tournament without a tie.',achieved:results.some(r=>r.place===1&&!r.tied)},
 {id:'five-wins',title:'Five outright victories',detail:'Win five official tournaments outright.',achieved:results.filter(r=>r.place===1&&!r.tied).length>=5}];
}
export function resultHighlights(c,result=c.result){
 if(!result)return [];
 const ix=c.results.findIndex(x=>x.id===result.id),earlier=c.results.slice(0,ix),notes=[];
 if(result.place===1&&!result.tied&&!earlier.some(r=>r.place===1&&!r.tied))notes.push('First outright victory');
 if(result.score<0&&!earlier.some(r=>r.score<0))notes.push('First competitive round under par');
 if(result.place<=3&&!earlier.some(r=>r.place<=3))notes.push('First top-three finish');
 const same=earlier.filter(r=>r.tier===result.tier&&r.card.length===result.card.length);
 if(same.length&&result.score<Math.min(...same.map(r=>r.score)))notes.push('New best score in this tier');
 const venue=earlier.filter(r=>r.location===result.location&&r.tier===result.tier);
 if(venue.length&&result.place===1&&!result.tied&&!venue.some(r=>r.place===1&&!r.tied))notes.push('First outright win at this venue in this tier');
 return notes;
}
export function ambition(c){
 const old=priorAmbition(c),ms=milestones(c);
 // Keep debut and early finishing achievements as priorities. New milestones
 // use recorded results and never gate entry, promotion or rewards.
 if(['debut','top5','podium'].includes(old.id))return old;
 const next=['under-par','outright-win'].map(id=>ms.find(x=>x.id===id)).find(x=>!x.achieved);
 if(next)return next;
 if(old.id!=='chapter')return old;
 const wins=ms.find(x=>x.id==='five-wins');if(!wins.achieved)return wins;
 const last=c.seasons.filter(s=>s.tier===c.tier).at(-1);
 return last?{id:'season-ambition',title:last.rank===1?'Defend your season title':'Improve on last season',detail:last.rank===1?'Aim for another season championship.':'Your last completed '+c.tier+' season finished #'+last.rank+'.',achieved:false}:old;
}
export function seasonHighlights(c,season=c.season){
 const now=c.results.filter(r=>r.season===season),before=c.seasons.filter(s=>s.season<season),s=c.seasons.find(x=>x.season===season);
 const highlights=[...new Set(now.flatMap(r=>resultHighlights(c,r)))];
 if(s?.rank===1)highlights.unshift(before.some(x=>x.rank===1&&x.tier===s.tier)?'Another season championship':'First season championship in this tier');
 const prev=before.filter(x=>x.tier===s?.tier);
 if(prev.length&&s.rank<Math.min(...prev.map(x=>x.rank)))highlights.push('Best season ranking in this tier');
 return highlights.slice(0,3);
}
