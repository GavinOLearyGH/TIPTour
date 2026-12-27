import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../tournament-director/director.mjs';
import * as m from '../tournament-director/model.mjs';
import * as s from '../tournament-director/storage.mjs';
import * as prior from '../collection/director.mjs';
import * as old from '../collection/model.mjs';
import * as legacy from '../broadcast/model.mjs';
import {profile} from '../connection/model.mjs';
import {CLUB_CALENDAR,REGIONAL_CALENDAR} from '../collection/world.mjs';
import {play,start} from '../rhythm/model.mjs';
import {exercise} from '../broadcast/facilities.mjs';
const fresh=()=>m.createGolfer('Gav','director-career'),p=profile(fresh());
const action=(r,impact=0)=>r.phase==='opportunity'?['release',impact]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
function complete(r,engine=d,impact=0,validate=false){
 const actions=[];while(r.phase!=='finished'){
  let a=action(r,impact),before=r;r=engine.applyAction(r,a);actions.push(a);assert.ok(actions.length<=200);
  if(validate){
   if(a==='advance'&&r.phase==='opportunity'){
    const o=r.director.offers.at(-1),p=prior.careerPrepare(r.course[r.index],r.hole,r.profile),live=d.liveContext(before),context=d.momentContext(before,p);
    assert.equal(o.type,context.type);assert.equal(o.stake,context.stake);
    assert.equal(o.hole,r.index+1);assert.equal(o.stroke,r.hole.strokes+1);
    if(o.stake==='clubhouse'){assert.ok(live.last&&p.putting&&live.clubhouse.length&&context.projected<=live.clubhouse[0].score);assert.match(r.opportunity.detail,/best completed card/)}
    if(o.stake==='challenge'){assert.ok(live.challenge&&live.clubhouse.length>=5&&context.projected<=live.clubhouse[4].score)}
    if(o.follow){assert.equal(before.shots.at(-1).source,'manual');assert.equal(before.shots.at(-1).hole,r.course[r.index].id)}
   }
   if(r.shots.length>before.shots.length){const x=r.shots.at(-1),h=r.course.find(h=>h.id===x.hole);assert.deepEqual(x.after,play(h,x.before,x.impact));assert.deepEqual(d.careerPrepare(h,x.before,r.profile),prior.careerPrepare(h,x.before,r.profile))}
   for(const f of r.field){const previous=before.field.find(x=>x.id===f.id);assert.ok(f.thru>=previous.thru);assert.deepEqual(f.card,previous.card)}
   if(r.events.length>before.events.length){const event=r.events.at(-1);if(event.posts)for(const post of event.posts){const f=r.field.find(f=>f.id===post.id);assert.equal(post.thru,f.thru);assert.ok(post.thru<=r.course.length)}}
  }
 }return {r,actions}
}
const finish=(c,engine=m,dr=d)=>{if(c.phase!=='round')c=engine.beginEvent(c);const {r,actions}=complete(engine.currentRound(c),dr);const logged={...c,round:{...c.round,actions:[...c.round.actions,...actions]}};assert.deepEqual(engine.currentRound(logged),r);return engine.recordRound(logged)};
const decode=c=>s.decode(JSON.stringify(c));

test('context-driven rhythm: 480 rounds across every event, diverse moment counts and sequences, exact cards and real shots',()=>{
 const counts={},types=new Set,patterns=new Set,venues=new Map,stakes=new Set;let opening=0,late=0,forced=0,clubhouse=0,newSum=0,oldSum=0,actions=0,oldActions=0;
 for(const e of [...CLUB_CALENDAR,...REGIONAL_CALENDAR])for(let i=0;i<24;i++){
  const seed='director-sample-'+i+'-'+e.id,impact=[.75,.25,0][i%3],context={challenge:i%3===0,finale:e.pressure==='championship'},r0=d.newRound(seed,p,e,true,context),old0=prior.newRound(seed,p,e);
  assert.deepEqual(r0.course,old0.course);assert.deepEqual(r0.field,old0.field);assert.equal(r0.director.target,undefined);assert.equal(r0.director.minimum,undefined);
  const {r,actions:log}=complete(r0,d,impact,true),o=complete(old0,prior,impact);
  assert.ok(r.moments>=1&&r.moments<=4);assert.equal(r.moments,r.shots.filter(x=>x.source==='manual').length);assert.ok(r.field.every(f=>f.thru===3));assert.equal(r.card.length,3);
  for(let j=1;j<=3;j++)assert.ok(r.director.offers.filter(o=>o.hole===j).length<=2);
  for(const o of r.director.offers){types.add(o.type);stakes.add(o.stake);forced+=Number(o.forced)}
  counts[r.moments]=(counts[r.moments]??0)+1;opening+=Number(r.director.offers.some(o=>o.hole===1&&o.stroke===1));late+=Number(r.director.offers.some(o=>o.hole===3));clubhouse+=Number(r.director.offers.some(o=>o.stake==='clubhouse'));
  const signature=r.director.offers.map(o=>o.hole+':'+o.stroke+':'+o.type).join('|');patterns.add(signature);if(!venues.has(e.location))venues.set(e.location,new Set);venues.get(e.location).add(signature);
  newSum+=d.board(r).find(x=>x.id==='player').score;oldSum+=prior.board(o.r).find(x=>x.id==='player').score;actions+=log.length;oldActions+=o.actions.length;
  if(i===0)assert.deepEqual(d.replay(seed,p,e,log,d.DIRECTOR_VERSION,context),r);
 }
 const n=480;assert.ok(counts[1]>=n*.055&&counts[1]<=n*.25);assert.ok(counts[4]>=n*.035&&counts[4]<=n*.30);assert.ok(counts[2]+counts[3]>n*.60);assert.ok(opening>n*.3&&opening<n*.65);assert.ok(late>n*.45&&late<n*.95);assert.ok(forced<n*.08);assert.ok(clubhouse>n*.035);assert.ok(types.size>=7&&stakes.size>=5);assert.ok(patterns.size>=n*.4);assert.ok([...venues.values()].every(v=>v.size>=25));assert.ok(Math.abs((newSum-oldSum)/n)<.75);assert.ok(actions/n<45);
 console.log('Director sample',JSON.stringify({rounds:n,momentCounts:counts,opening,late,forced,clubhouse,types:[...types],stakes:[...stakes],distinctSequences:patterns.size,meanScore:newSum/n,oldMeanScore:oldSum/n,meanActions:actions/n,oldMeanActions:oldActions/n}));
});

test('stakes depend only on visible cards and actual remaining scoring situation; late tie, lead and challenge are factual',()=>{
 let r=d.newRound('context-test',p,CLUB_CALENDAR[0],true,{challenge:true,finale:true});
 r={...r,index:2,card:[4,3],hole:{...start(r.course[2],'putt','amateur','competition'),strokes:3},field:r.field.map((f,i)=>({...f,thru:i===0?3:1,card:i===0?[4,3,5]:[4,10,10]}))};
 const p0={...d.careerPrepare(r.course[2],r.hole,p),putting:true,pinDistance:3};
 assert.match(d.momentContext(r,p0).title,/beat the clubhouse lead/);
 const h={...r,hole:{...r.hole,strokes:4}};assert.match(d.momentContext(h,p0).title,/match the clubhouse lead/);
 const fake={...r,field:r.field.map(f=>f.thru===3?f:{...f,card:[f.card[0],1,1]})};
 assert.deepEqual(d.liveContext(fake),d.liveContext(r));assert.deepEqual(d.momentContext(fake,p0),d.momentContext(r,p0));
 const five={...h,hole:{...h.hole,strokes:5},field:h.field.map((f,i)=>({...f,thru:i<5?3:1,card:i===0?[4,3,5]:i<5?[5,4,5]:[4,10,10]}))};
 assert.equal(d.momentContext(five,p0).stake,'challenge');assert.match(d.momentContext(five,p0).note,/fifth-best completed card/);
 const noChallenge={...five,director:{...five.director,stakes:{challenge:false,finale:true}}};assert.notEqual(d.momentContext(noChallenge,p0).stake,'challenge');
 const recovering={...r,index:1,hole:{...start(r.course[1],'tee','amateur','competition'),strokes:2,last:{penalty:1}}};assert.equal(d.momentContext(recovering,{...p0,putting:false,lie:'tee'}).type,'recovery');
});
test('pacing distinguishes important score movements; automatic optional rounds and swing settings match exactly',()=>{
 for(const e of [...CLUB_CALENDAR,...REGIONAL_CALENDAR])assert.deepEqual(d.autoRound('auto-parity',p,e),prior.autoRound('auto-parity',p,e));
 const r=d.newRound('pace',p,CLUB_CALENDAR[0]);const ordinary={...r,events:[{kind:'field-score'}]},important={...r,events:[{kind:'lead-change'}]};
 assert.ok(d.broadcastDelay(important)>d.broadcastDelay(ordinary));assert.ok(d.broadcastDelay(important,true)<d.broadcastDelay(important));assert.equal(d.broadcastDelay(important),d.broadcastDelay(important));
});

test('save copy preserves collection calendars, old active rounds, old settled manual strokes, training and original bytes',()=>{
 const first=old.createGolfer('Gav','copy-director'),atHome=old.returnHome(finish(first,old,prior)),started=old.beginEvent(atHome);let x=started,r=old.currentRound(x);
 while(r.phase!=='opportunity'){x=old.roundAction(x,action(r));r=old.currentRound(x)}
 const settled=old.roundAction(x,['release',.12]),training=old.trainingRelease(old.beginTraining(atHome,'practice','drive'),0),result=finish(started,old,prior);
 for(const source of [first,atHome,started,x,settled,training,result]){
  const raw=JSON.stringify(source),db=new Map([[old.SAVE_KEY,raw],['other-product','untouched']]),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
  const copy=s.importLegacy(store).career;assert.deepEqual({...copy,version:source.version},source);assert.deepEqual(s.read(store).career,copy);assert.equal(db.get(old.SAVE_KEY),raw);assert.equal(db.get('other-product'),'untouched');assert.deepEqual(m.calendarFor(copy),old.calendarFor(source));assert.throws(()=>s.importLegacy(store));
  if(source.phase==='round'){assert.deepEqual(m.currentRound(copy),old.currentRound(source));const completed=finish(copy);assert.deepEqual(completed.result,finish(source,old,prior).result);decode(completed);const next=m.returnHome(completed);assert.equal(m.beginEvent(next).round.directorVersion,d.DIRECTOR_VERSION)}
  if(source.phase==='training')assert.deepEqual(exercise(copy,0),exercise(source,0));
 }
 // Pre-collection active round also retains its previous director and world.
 const accepted=m.decideOpportunity(m.migrate(atHome),'club-challenge',true);assert.ok(m.currentRound(m.beginEvent(accepted)).director.stakes.challenge);
 const original=legacy.beginEvent(legacy.createGolfer('Gav','legacy'));const c=m.migrate(original);assert.deepEqual(m.currentRound(c),legacy.currentRound(original));decode(c);
});
test('two full seasons with new Director, saving/replaying every result and preserving progression',()=>{
 let c=fresh();for(let season=1;season<=2;season++){
  const n=m.calendarFor(c).length;
  for(let i=0;i<n;i++){if(c.energy<76&&m.available(c,'rest'))c=m.recover(c);const e=m.activeEvent(c),started=m.beginEvent(c);assert.equal(m.currentRound(started).director.stakes.finale,i===n-1);const result=finish(started);assert.deepEqual(result.result.card.map(h=>h.holeId),e.holeIds);assert.equal(result.result.directorVersion,d.DIRECTOR_VERSION);decode(result);c=m.returnHome(result);decode(c)}
  if(season===1){assert.equal(c.results.length,8);assert.ok(c.seasons.at(-1).promoted);c=m.nextSeason(c,'regional');assert.equal(m.calendarFor(c).length,12)}
 }assert.equal(c.results.length,20);assert.equal(c.seasons.length,2)
});
