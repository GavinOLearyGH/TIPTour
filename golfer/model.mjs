// V0.4A career world. No changes to the earlier playable shot implementation.
import {CALENDAR,eventAt} from '../career/calendar.mjs';
import * as round from '../career/round.mjs';
import {botPlan,seedValue} from '../impact/shots.mjs';
import {standings,records} from '../career/model.mjs';
export {CALENDAR,standings,records};
export const VERSION='0.4A.0', SAVE_KEY='tiptour.golfer.v4a';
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
export const MAX_SESSIONS=2,REST_GAIN=28;
const starting={drive:44,approach:42,touch:45,putt:48,craft:32};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n)),r2=n=>Math.round(n*100)/100;
export function createGolfer(name,seed){
 name=String(name).trim();
 if(!name||name.length>24||typeof seed!=='string'||!seed||seed.length>64)throw Error('Enter a golfer name (1–24 characters).');
 return {version:VERSION,name,seed,phase:'home',season:1,event:0,tier:'local',skills:{...starting},energy:85,credits:200,reputation:0,coach:0,bag:{driver:0,irons:0,wedges:0,putter:0},period:{sessions:[],recovered:false},results:[],seasons:[],result:null,news:'Welcome to Brackenwood. Your first club competition is on the calendar.'};
}
export const ability=c=>Math.round(SKILLS.reduce((n,k)=>n+c.skills[k.id],0)/SKILLS.length);
export const activeEvent=c=>eventAt(c.event,c.tier);
export const energyLabel=n=>n>=80?'Fresh':n>=55?'Ready':n>=30?'Tired':'Fatigued';
export const tierLabel=t=>t==='regional'?'Regional Series':'Club Amateur Series';
export function profile(c){
 const condition=(c.energy-80)*.13;
 const skills=Object.fromEntries(SKILLS.filter(k=>k.id!=='craft').map(k=>{
  const item=BAG.find(b=>b.skill===k.id),bonus=item&&c.bag[item.id]?item.bonus:0;
  return [k.id,r2(clamp(c.skills[k.id]+bonus+condition,22,92))];
 }));
 return {...skills,composure:r2(clamp(c.skills.craft*.55+ability(c)*.45+condition+c.reputation*.06,25,90)),id:'golfer-v4a',name:c.name};
}
export function available(c,action,skill){
 if(c.phase!=='home')return false;
 if(action==='rest')return !c.period.recovered&&c.energy<100;
 if(action==='buy'){const item=BAG.find(b=>b.id===skill);return !!item&&!c.bag[skill]&&c.credits>=item.cost}
 if(!['practice','coach'].includes(action)||!SKILLS.some(k=>k.id===skill)||c.period.sessions.length>=MAX_SESSIONS)return false;
 return action==='practice'?c.energy>=16:c.energy>=12&&c.credits>=60;
}
export function develop(c,action,skill){
 if(!available(c,action,skill))throw Error('That session is not currently available.');
 const k=SKILLS.find(k=>k.id===skill),cost=action==='coach'?60:0,energy=action==='coach'?12:16;
 const gain=r2((action==='coach'?3:1.85)*(.55+c.energy*.0045)*Math.max(.22,(95-c.skills[skill])/52));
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
 const item=BAG.find(b=>b.id===id);
 return {...c,credits:c.credits-item.cost,bag:{...c.bag,[id]:1},news:item.upgrade+' added to your bag. Effective '+SKILLS.find(k=>k.id===item.skill).name.toLowerCase()+' +'+item.bonus+'.'};
}
const points=[100,75,60,48,38,30,24,18],credits=[75,52,40,30,25,20,16,12];
function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export function simulate(c){
 if(c.phase!=='home')throw Error('Review your result first.');
 const event=activeEvent(c),seed=c.seed+'|world|s'+c.season+'|e'+c.event+'|'+c.tier;
 let r=round.newTournament({seed,profile:profile(c),event,tier:c.tier});
 // Development-only simulation: opportunity strokes use the same automated
 // plan and deterministic timing model as the round's other automated strokes.
 // Do not claim these were human shots or replay the old drag gesture.
 for(let n=0;r.phase!=='finished'&&n<250;n++){
  if(r.phase==='opportunity'){
   const h=r.course[r.hole.index],p=r.profile,plan=botPlan(h,r.hole.ball,p);
   const timing=round.lieAt(h,r.hole.ball)==='green'&&round.distance(r.hole.ball,h.pin)<.85?0:(seedValue(seed+'|player',h.id+'|bot|'+r.hole.shots.length)*2-1)*(.82-p.composure*.0045);
   r=round.playOpportunity(r,plan,timing);
  }else r=round.tick(r);
 }
 if(r.phase!=='finished')throw Error('Round did not finish.');
 const board=round.leaderboard(r),p=board.find(x=>x.id==='player'),rep=p.place===1?5:p.place<=3?3:1;
 const result={id:c.season+'-'+c.event,season:c.season,index:c.event,event:event.name,tier:c.tier,place:p.place,tied:p.tied,score:p.relative,points:award(board,p,points),credits:award(board,p,credits),reputation:rep,board:board.map(row=>({...row,points:award(board,row,points)})),card:r.cards.map((h,i)=>({hole:i+1,par:r.course[i].par,strokes:h.strokes})),simulated:true};
 const energy=clamp(c.energy-12,15,100);
 return {...c,phase:'result',result,results:[...c.results,result],credits:c.credits+result.credits,energy,reputation:Math.min(100,c.reputation+rep),news:p.place===1?'A first-class finish! The club is celebrating your result.':p.place<=3?'A strong finish. Your coach is encouraged by your progress.':'Your latest card is recorded. Your coach recommends building consistency.'};
}
export function returnHome(c){
 if(c.phase!=='result')throw Error('No tournament result to review.');
 if(c.event===CALENDAR.length-1){
  const p=standings(c).find(r=>r.id==='player'),summary={season:c.season,tier:c.tier,rank:p.rank,wins:p.wins,points:p.points,ability:ability(c),credits:c.credits,promoted:c.tier==='local'&&(p.rank<=3||p.wins>=2)};
  return {...c,phase:'season',result:null,seasons:[...c.seasons,summary]};
 }
 return {...c,phase:'home',result:null,event:c.event+1,period:{sessions:[],recovered:false}};
}
export function nextSeason(c,tier=c.tier){
 if(c.phase!=='season'||!['local','regional'].includes(tier)||c.tier==='regional'&&tier!=='regional'||tier==='regional'&&c.tier==='local'&&!c.seasons.at(-1)?.promoted)throw Error('This season option is not available.');
 return {...c,phase:'home',season:c.season+1,event:0,tier,energy:Math.max(85,c.energy),period:{sessions:[],recovered:false},news:tier==='regional'&&c.tier==='local'?'You earned your regional invitation. A stronger field awaits.':'A new season begins. Keep building your career.'};
}
