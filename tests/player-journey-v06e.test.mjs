import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../player-journey/model.mjs';
import * as prior from '../training-ground/model.mjs';
import * as s from '../player-journey/storage.mjs';
import * as oldStore from '../training-ground/storage.mjs';
import * as d from '../player-journey/director.mjs';
import {achieved,captureRound,tournamentFocus} from '../player-journey/insights.mjs';
const fresh=()=>m.createGolfer('Gav','journey-regression');
const project=c=>{const {playerJourney,...rest}=c;return {...rest,version:prior.VERSION}};
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const action=r=>r.phase==='opportunity'?['release',.13]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
function finish(model,c){let r=model.currentRound(c),actions=c.round.actions.slice();while(r.phase!=='finished'){const a=action(r);r=d.applyAction(r,a);actions.push(a)}return {...c,round:{...c.round,actions}}}
test('observational telemetry comes from actual round and cannot alter any previous career field',()=>{
 let c=fresh(),p=project(c);c=m.beginEvent(c);p=prior.beginEvent(p);
 let r=m.currentRound(c);
 while(r.phase!=='finished'){const a=action(r);c=m.roundAction(c,a);p=prior.roundAction(p,a);r=d.applyAction(r,a);assert.deepEqual(project(c),p);assert.deepEqual(m.currentRound(c),r)}
 c=m.recordRound(c);p=prior.recordRound(p);assert.deepEqual(project(c),p);assert.deepEqual(c.playerJourney.rounds[0],captureRound(r,p.result.id));
 const stats=m.roundInsights(c),shots=c.playerJourney.rounds[0].shots;
 assert.equal(stats.manual.count,p.result.manual);assert.equal(stats.auto.count,r.shots.length-p.result.manual);
 assert.equal(stats.manual.success,shots.filter(x=>x.source==='manual'&&achieved(x)).length);
 assert.throws(()=>m.recordRound(c));s.decode(JSON.stringify(c));
 const bad=structuredClone(c);bad.playerJourney.rounds[0].shots.pop();bad.playerJourney.rounds[0].shots[0].source='bogus';assert.throws(()=>s.decode(JSON.stringify(bad)));
 c=m.returnHome(c);p=prior.returnHome(p);assert.deepEqual(project(c),p);
});
test('training performance and gains, costs and drill recipe remain unchanged',()=>{
 let c=fresh(),p=project(c);c=m.beginTraining(c,'practice','drive');p=prior.beginTraining(p,'practice','drive');
 assert.deepEqual(project(c),p);for(let i=0;i<3;i++){c=m.trainingRelease(c,i*.2);p=prior.trainingRelease(p,i*.2);if(i<2){c=m.reviewTraining(c);p=prior.reviewTraining(p)}}
 assert.deepEqual(m.trainingSummary(c),prior.trainingSummary(p));c=m.completeTraining(c);p=prior.completeTraining(p);assert.deepEqual(project(c),p);
 assert.equal(m.seasonGrowth(c).skills[0].gain,+(c.skills.drive-44).toFixed(2));s.decode(JSON.stringify(c));
});
test('copy mid-season does not invent shot or beginning-of-season history and preserves active training and original bytes',()=>{
 let p=prior.createGolfer('Gav','journey-copy');p=prior.returnHome(prior.recordRound(finish(prior,prior.beginEvent(p))));
 p=prior.beginTraining(p,'practice','putt');p=prior.trainingRelease(p,.2);p=prior.reviewTraining(p);
 const store=memory(),raw=oldStore.commit(store,p,null);store.setItem('unrelated','keep');let c=s.importLegacy(store).career;
 assert.deepEqual(project(c),p);assert.equal(c.playerJourney.fromResult,1);assert.equal(m.roundInsights(c,p.results[0].id),null);assert.equal(m.seasonGrowth(c).partial,true);assert.equal(m.seasonGrowth(c).skills.every(x=>x.gain===0),true);
 for(let i=1;i<3;i++){c=m.trainingRelease(c,0);p=prior.trainingRelease(p,0);if(i===1){c=m.reviewTraining(c);p=prior.reviewTraining(p)}}
 c=m.completeTraining(c);p=prior.completeTraining(p);assert.deepEqual(project(c),p);s.commit(store,c,store.getItem(s.SAVE_KEY));
 assert.equal(store.getItem(oldStore.SAVE_KEY),raw);assert.equal(store.getItem('unrelated'),'keep');
});
test('migrated active round retains recorded actions and records its full actual shot log once',()=>{
 let p=prior.beginEvent(prior.createGolfer('Gav','journey-round'));for(let i=0;i<5;i++)p=prior.roundAction(p,action(prior.currentRound(p)));
 let c=m.migrate(p);assert.deepEqual(m.currentRound(c),prior.currentRound(p));c=finish(m,c);p=finish(prior,p);assert.deepEqual(m.currentRound(c),prior.currentRound(p));c=m.recordRound(c);p=prior.recordRound(p);assert.deepEqual(project(c),p);s.decode(JSON.stringify(c));
});
test('training feedback separates sources, requires a meaningful sample, honors specialist plan and ignores capped skills',()=>{
 const shot=(source,skill,success)=>({source,skill,goal:'green',lie:success?'green':'bunker',penalty:0,holed:false,from:100,remaining:10});
 const c=fresh();const j=c.playerJourney;c.playerJourney={...j,rounds:[{id:'sample',shots:[shot('manual','approach',false),shot('manual','approach',false),shot('manual','approach',true),...Array.from({length:6},()=>shot('auto','putt',false))]}]};
 assert.equal(tournamentFocus(c).skill,'approach');assert.equal(tournamentFocus(c).source,'manual');
 c.skills.approach=90;assert.equal(tournamentFocus(c).skill,'putt');assert.equal(tournamentFocus(c).source,'auto');
 c.playerJourney.rounds[0].shots=[shot('manual','drive',false)];assert.equal(tournamentFocus(c),null);
 const plan=m.startPlan({...fresh(),coach:75});assert.equal(m.recommendation(plan).reason,'Specialist focus');
});
test('season baseline, achievements and next-season continuity are based on actual play',()=>{
 let c=fresh(),p=project(c);
 c=m.develop(c,'practice','craft');p=prior.develop(p,'practice','craft');
 while(c.phase!=='season'){c=m.returnHome(m.recordRound(finish(m,m.beginEvent(c))));p=prior.returnHome(prior.recordRound(finish(prior,prior.beginEvent(p))))}
 assert.deepEqual(project(c),p);const g=m.seasonGrowth(c);assert.ok(g.skills.find(x=>x.skill==='craft').gain>0);assert.equal(g.endAbility,m.ability(c));assert.equal(c.playerJourney.start,null);s.decode(JSON.stringify(c));
 const target=m.nextInvitation(c)||c.tier;c=m.nextSeason(c,target);p=prior.nextSeason(p,target);assert.deepEqual(project(c),p);assert.deepEqual(m.seasonGrowth(c).skills.map(x=>x.start),g.skills.map(x=>x.end));assert.equal(m.milestones(c).find(x=>x.id==='under-par').achieved,c.results.some(x=>x.score<0));s.decode(JSON.stringify(c));
});
test('same golfer with developed skills has a slower sweep and bounded tolerance, without changing control',()=>{
 const low=fresh(),high={...low,skills:Object.fromEntries(Object.keys(low.skills).map(k=>[k,80]))};let a=m.currentRound(m.beginEvent(low)),b=m.currentRound(m.beginEvent(high));
 const sa=d.careerPrepare(a.course[0],a.hole,a.profile),sb=d.careerPrepare(b.course[0],b.hole,b.profile);
 assert.ok(sb.cycle>sa.cycle);assert.ok(sb.zones.gold>sa.zones.gold&&sb.zones.gold<=.10);assert.ok(sb.zones.green<=.22);assert.equal(sa.club.id,sb.club.id);
});
test('matched 80-seed automatic rounds show earned abilities improve their own shot objectives; coursecraft changes sweep not automatic scoring',()=>{
 for(const skill of ['drive','approach','touch','putt','craft']){
  let total=[0,0],met=[0,0],score=[0,0],sweeps=[0,0];
  for(let i=0;i<80;i++){
   const low={...m.createGolfer('Gav','skill-compare-'+i),event:i%8},high={...low,skills:{...low.skills,[skill]:80}};
   for(const [j,c] of [low,high].entries()){
    const p=m.profile(c),r=d.autoRound(m.roundSeed(c),p,m.activeEvent(c)),shots=captureRound(r,'matched').shots.filter(s=>s.skill===skill);
    total[j]+=shots.length;met[j]+=shots.filter(achieved).length;score[j]+=r.card.reduce((n,x,k)=>n+x-r.course[k].par,0);
    sweeps[j]+=d.careerPrepare(r.course[0],r.shots[0].before,p).cycle;
   }
  }
  if(skill==='craft'){assert.equal(score[0],score[1]);assert.ok(sweeps[1]>sweeps[0])}
  else{assert.ok(total[0]>0&&total[1]>0);assert.ok(met[1]/total[1]>met[0]/total[0],skill);assert.ok(score[1]<score[0],skill)}
 }
});
