// V0.4D career rhythm. No changes to playable shot implementation.
import {CALENDAR,eventAt} from './world.mjs';
import * as round from './round.mjs';
import {WORLD_VERSION} from './world.mjs';
import {standings,records} from '../career/model.mjs';
import {advanceJournal,closeOpportunityDispatch} from './rhythm.mjs';
export {recentForm,performance,competitors,pendingDispatch,reviewDispatch} from './rhythm.mjs';
export {CALENDAR,standings,records};
export const VERSION='0.5C.0', SAVE_KEY='tiptour.connection.v5c';
export const SKILLS=[
 {id:'drive',name:'Long game',place:'Driving range',detail:'Build reliable distance off the tee.',symbol:'tee'},
 {id:'approach',name:'Approach play',place:'Approach area',detail:'Improve distance control and accuracy.',symbol:'green'},
 {id:'touch',name:'Short game',place:'Short game area',detail:'Develop touch around the green.',symbol:'short'},
 {id:'putt',name:'Putting',place:'Putting green',detail:'Develop pace and consistency.',symbol:'putt'},
 {id:'craft',name:'Coursecraft',place:'Course preparation',detail:'Improve competitive composure.',symbol:'fairway'}
];
export const BAG=[
 {id:'driver',name:'Driver',skill:'drive',starter:'Starter driver',upgrade:'Forgiving driver',cost:120,bonus:3},
 {id:'irons',name:'Irons',skill:'approach',starter:'Starter irons',upgrade:'Cavity-back irons',cost:145,bonus:3},
 {id:'wedges',name:'Wedges',skill:'touch',starter:'Starter wedge',upgrade:'Control wedge',cost:100,bonus:3},
 {id:'putter',name:'Putter',skill:'putt',starter:'Starter putter',upgrade:'Balanced putter',cost:95,bonus:3}
];
// A validation bound, not a gameplay session quota: energy + one recovery bounds sessions.
export const MAX_SESSIONS=10,REST_GAIN=28,ENERGY_RESERVE=15;
const gearNames={driver:['Performance driver','Tour driver'],irons:['Forged irons','Tour irons'],wedges:['Precision wedge','Tour wedge'],putter:['Precision putter','Tour putter']};
export function equipmentTiers(item){return [{tier:0,name:item.starter,cost:0,bonus:0,level:1},{tier:1,name:item.upgrade,cost:item.cost,bonus:item.bonus,level:1},{tier:2,name:gearNames[item.id][0],cost:item.cost+165,bonus:5,level:3},{tier:3,name:gearNames[item.id][1],cost:item.cost+430,bonus:7,level:5}]}
export const equipped=(c,item)=>equipmentTiers(item)[c.bag[item.id]];
export const nextUpgrade=(c,item)=>equipmentTiers(item)[c.bag[item.id]+1]??null;
export const rewardXP=result=>result.place===1?30:result.place<=3?20:10;
export function careerLevel(c){const xp=c.results.reduce((sum,r)=>sum+rewardXP(r),0),level=1+Math.floor(xp/100);return {level,xp,progress:xp%100,title:level>=5?'Established competitor':level>=3?'Rising golfer':level>=2?'Club golfer':'New golfer'}}
const starting={drive:44,approach:42,touch:45,putt:48,craft:32};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n)),r2=n=>Math.round(n*100)/100;
export function createGolfer(name,seed){
 name=String(name).trim();
 if(!name||name.length>24||typeof seed!=='string'||!seed||seed.length>64)throw Error('Enter a golfer name (1–24 characters).');
 return {version:VERSION,name,seed,phase:'home',season:1,event:0,tier:'local',skills:{...starting},energy:85,credits:200,reputation:0,coach:0,bag:{driver:0,irons:0,wedges:0,putter:0},period:{sessions:[],recovered:false},results:[],seasons:[],opportunities:[],dispatches:[],result:null,round:null,worldVersion:WORLD_VERSION,news:'Welcome to Brackenwood. Your first club competition is on the calendar.'};
}
export const ability=c=>Math.round(SKILLS.reduce((n,k)=>n+c.skills[k.id],0)/SKILLS.length);
export const activeEvent=c=>eventAt(c.event,c.tier);
export const coachingCost=c=>c.coach>=20?50:60;
export const energyLabel=n=>n>=80?'Fresh':n>=55?'Ready':n>=30?'Tired':'Fatigued';
export const tierLabel=t=>t==='regional'?'Regional Series':'Club Amateur Series';
export function profile(c){
 const condition=(c.energy-80)*.13;
 const skills=Object.fromEntries(SKILLS.filter(k=>k.id!=='craft').map(k=>{
  const item=BAG.find(b=>b.skill===k.id),bonus=item?equipped(c,item).bonus:0;
  return [k.id,r2(clamp(c.skills[k.id]+bonus+condition,22,92))];
 }));
 return {...skills,composure:r2(clamp(c.skills.craft*.55+ability(c)*.45+condition+c.reputation*.06,25,90)),id:'golfer-v4a',name:c.name};
}
export function available(c,action,skill){
 if(c.phase!=='home')return false;
 if(action==='rest')return !c.period.recovered&&c.energy<100;
 if(action==='buy'){const item=BAG.find(b=>b.id===skill),upgrade=item?nextUpgrade(c,item):null;return !!upgrade&&careerLevel(c).level>=upgrade.level&&c.credits>=upgrade.cost}
 if(!['practice','coach'].includes(action)||!SKILLS.some(k=>k.id===skill)||c.skills[skill]>=90)return false;
 return action==='practice'?c.energy>=16+ENERGY_RESERVE:c.energy>=12+ENERGY_RESERVE&&c.credits>=coachingCost(c);
}
export function develop(c,action,skill){
 if(!available(c,action,skill))throw Error('That session is not currently available.');
 const k=SKILLS.find(k=>k.id===skill),cost=action==='coach'?coachingCost(c):0,energy=action==='coach'?12:16;
 const diminishing=1/(1+.35*Math.max(0,c.period.sessions.length-1));
 const gain=r2((action==='coach'?3:1.85)*(.55+c.energy*.0045)*Math.max(.22,(95-c.skills[skill])/52)*diminishing);
 const value=r2(Math.min(90,c.skills[skill]+gain)),actual=r2(value-c.skills[skill]);
 return {...c,skills:{...c.skills,[skill]:value},credits:c.credits-cost,energy:c.energy-energy,coach:Math.min(100,c.coach+(action==='coach'?4:0)),period:{...c.period,sessions:[...c.period.sessions,{action,skill,gain:actual}]},news:(action==='coach'?'Coaching':'Practice')+' complete. '+k.name+' +'+actual+' · '+energy+' energy used.'};
}
export function recover(c){
 if(!available(c,'rest'))throw Error('Recovery already used or energy is full.');
 const energy=Math.min(100,c.energy+REST_GAIN);
 return {...c,energy,period:{...c.period,recovered:true},news:'Rested at the club. Energy +'+(energy-c.energy)+'.'};
}
export function buy(c,id){
 if(!available(c,'buy',id))throw Error('This equipment purchase is not available.');
 const item=BAG.find(b=>b.id===id),upgrade=nextUpgrade(c,item);
 return {...c,credits:c.credits-upgrade.cost,bag:{...c.bag,[id]:upgrade.tier},news:upgrade.name+' equipped. '+SKILLS.find(k=>k.id===item.skill).name+' bonus +'+upgrade.bonus+'.'};
}
const points=[100,75,60,48,38,30,24,18],credits=[75,52,40,30,25,20,16,12];
function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export function milestones(c){
 const results=c.results,completed=c.opportunities??[];
 return [
  ['debut','First competition','Complete a scheduled event.',results.length>0],
  ['top5','In contention','Finish in the top five.',results.some(r=>r.place<=5)],
  ['podium','Among the leaders','Finish in the top three.',results.some(r=>r.place<=3)],
  ['win','First victory','Win a scheduled tournament.',results.some(r=>r.place===1)],
  ['season','Season complete','Finish an eight-event season.',c.seasons.length>0],
  ['qualification','Regional qualification','Finish a club season top three or win twice.',c.seasons.some(s=>s.promoted)],
  ['regional','Regional debut','Play a scheduled regional event.',results.some(r=>r.tier==='regional')],
  ['challenge','Club challenge','Achieve your club challenge target.',completed.some(o=>o.kind==='challenge'&&o.status==='completed')],
  ['invitation','Invitational debut','Play an optional invitational.',completed.some(o=>o.kind==='invite'&&o.status==='completed')]
 ].map(([id,title,detail,achieved])=>({id,title,detail,achieved}));
}
export function ambition(c){
 const ms=milestones(c);
 return ms.slice(0,7).find(m=>!m.achieved)??{id:'regional-win',title:'Build your regional career',detail:'Keep competing and developing your golfer.',achieved:false};
}
export function journey(c){
 const invited=c.seasons.some(s=>s.promoted);
 return [
  {title:'Club amateur',status:c.tier==='local'?'Current':'Completed',detail:'Your home club series'},
  {title:'Regional amateur',status:c.tier==='regional'?'Current':invited?'Earned':'Next',detail:invited?'Invitation earned':'Top 3 in season or 2 wins'},
  {title:'Elite amateur',status:'Future',detail:'Not yet playable'},
  {title:'Development tour',status:'Future',detail:'Not yet playable'},
  {title:'Tour professional',status:'Future',detail:'Not yet playable'}
 ];
}
export const INVITE_COST=40,INVITE_ENERGY=12,CHALLENGE_REWARD=25;
export function offers(c){
 const records=c.opportunities??[],seasonResults=c.results.filter(r=>r.season===c.season),out=[];
 if(c.results.length>0&&!records.some(o=>o.id==='club-challenge'))out.push({id:'club-challenge',kind:'challenge',title:'Club challenge',detail:'Finish top five in your next scheduled event.',cost:0,reward:CHALLENGE_REWARD,available:c.phase==='home'});
 const id='invite-'+c.season;
 if(seasonResults.length>=3&&seasonResults.some(r=>r.place<=5)&&!records.some(o=>o.id===id))out.push({id,kind:'invite',title:c.tier==='local'?'Regional Invitational':'Regional Elite Invitational',detail:'An extra three-hole simulated event against a stronger field. No season points.',cost:INVITE_COST,available:c.phase==='home'&&c.credits>=INVITE_COST&&c.energy>=INVITE_ENERGY+ENERGY_RESERVE});
 return out;
}
export function decideOpportunity(c,id,accept){
 const o=offers(c).find(x=>x.id===id);
 if(c.phase!=='home'||!o||typeof accept!=='boolean'||accept&&!o.available)throw Error('This opportunity is not available.');
 const entry={id,kind:o.kind,title:o.title,season:c.season,event:c.event,status:accept?'accepted':'declined'};
 c=closeOpportunityDispatch(c,id);
 if(!accept)return {...c,opportunities:[...c.opportunities,entry],news:o.title+' declined. Your tour continues.'};
 if(o.kind==='challenge')return {...c,opportunities:[...c.opportunities,entry],news:'Club challenge accepted. Finish top five next event for '+CHALLENGE_REWARD+' credits.'};
 const e={...activeEvent(c),name:o.title,tier:'regional',pressure:'championship',field:activeEvent(c).field+(c.tier==='regional'?4:0)};
 const r=round.autoRound(c.seed+'|optional|'+id+'|'+c.tier,profile(c),e);
 const board=round.board(r),p=board.find(x=>x.id==='player'),prize=award(board,p,[130,105,90,75,65,45,30,20]);
 const rep=p.place<=3?3:1;
 Object.assign(entry,{status:'completed',place:p.place,tied:p.tied,score:p.relative,prize,cost:INVITE_COST,energy:INVITE_ENERGY,reputation:Math.min(100-c.reputation,rep)});
 return {...c,opportunities:[...c.opportunities,entry],credits:c.credits-INVITE_COST+prize,energy:c.energy-INVITE_ENERGY,reputation:Math.min(100,c.reputation+rep),news:o.title+' complete. '+(p.tied?'T':'')+p.place+' · '+prize+' credits in prize money.'};
}
export const roundSeed=c=>c.seed+'|career|s'+c.season+'|e'+c.event+'|'+c.tier;
export function beginEvent(c){
 if(c.phase!=='home')throw Error('Review the current event first.');
 return {...c,phase:'round',round:{eventId:activeEvent(c).id,actions:[]},news:'Tournament in progress. Resume whenever you are ready.'};
}
export function currentRound(c){
 if(c.phase!=='round'||c.round?.eventId!==activeEvent(c).id)throw Error('No active tournament');
 return round.replay(roundSeed(c),profile(c),activeEvent(c),c.round.actions);
}
export function roundAction(c,action){
 const r=currentRound(c),next=round.applyAction(r,action);
 return {...c,round:{...c.round,actions:[...c.round.actions,action]}};
}
export function recordRound(c){
 const r=currentRound(c);if(r.phase!=='finished')throw Error('Round not complete.');
 const event=activeEvent(c),board=round.board(r),p=board.find(x=>x.id==='player'),rep=p.place===1?5:p.place<=3?3:1;
 const result={id:c.season+'-'+c.event,season:c.season,index:c.event,event:event.name,eventId:event.id,week:event.week,location:event.location,tier:c.tier,place:p.place,tied:p.tied,score:p.relative,points:award(board,p,points),credits:award(board,p,credits),reputation:rep,board:board.map(({card,position,score,...row})=>({...row,points:award(board,row,points)})),card:r.card.map((strokes,i)=>({hole:i+1,holeId:r.course[i].id,par:r.course[i].par,strokes})),simulated:false,manual:r.shots.filter(s=>s.source==='manual').length,worldVersion:WORLD_VERSION};
 if(c.results.some(x=>x.id===result.id))throw Error('Event already recorded.');
 const active=c.opportunities.find(o=>o.kind==='challenge'&&o.status==='accepted'&&o.season===c.season&&o.event===c.event);
 const reward=active&&p.place<=5?CHALLENGE_REWARD:0;
 const opportunities=active?c.opportunities.map(o=>o.id===active.id?{...o,status:reward?'completed':'failed',reward,place:p.place}:o):c.opportunities;
 if(active)result.opportunity={id:active.id,title:active.title,reward,success:reward>0};
 const energy=clamp(c.energy-12,15,100),results=[...c.results,result];
 const level=careerLevel({...c,results}).level,oldLevel=careerLevel(c).level;
 const news=level>oldLevel?'Career level '+level+' reached.'+(level===3||level===5?' New equipment available!':' Keep building your career.'):p.place===1&&!c.results.some(r=>r.place===1)?'Your first victory! Brackenwood is celebrating.':p.place<=3&&!c.results.some(r=>r.place<=3)?'Your first top-three finish! Your club is taking notice.':p.place===1?'A first-class finish. Your club is celebrating.':p.place<=3?'A strong finish. Your coach is encouraged.':'Your latest card is recorded. Build consistency in training.';
 return {...c,phase:'result',round:null,result,results,opportunities,credits:c.credits+result.credits+reward,energy,reputation:Math.min(100,c.reputation+rep),news};
}
export function returnHome(c){
 if(c.phase!=='result')throw Error('No tournament result to review.');
 if(c.event===CALENDAR.length-1){
  const p=standings(c).find(r=>r.id==='player'),summary={season:c.season,tier:c.tier,rank:p.rank,wins:p.wins,points:p.points,ability:ability(c),credits:c.credits,promoted:c.tier==='local'&&(p.rank<=3||p.wins>=2)};
  return advanceJournal({...c,phase:'season',result:null,seasons:[...c.seasons,summary]});
 }
 const next={...c,phase:'home',result:null,event:c.event+1,period:{sessions:[],recovered:false}};
 return advanceJournal(next,offers(next));
}
export function nextSeason(c,tier=c.tier){
 if(c.phase!=='season'||!['local','regional'].includes(tier)||c.tier==='regional'&&tier!=='regional'||tier==='regional'&&c.tier==='local'&&!c.seasons.at(-1)?.promoted)throw Error('This season option is not available.');
 const next={...c,phase:'home',season:c.season+1,event:0,tier,energy:Math.max(85,c.energy),period:{sessions:[],recovered:false},news:tier==='regional'&&c.tier==='local'?'You earned your regional invitation. A stronger field awaits.':'A new season begins. Keep building your career.'};
 return advanceJournal(next,offers(next));
}
