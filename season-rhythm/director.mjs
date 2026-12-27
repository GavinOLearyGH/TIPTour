// TIPTour's original, context-driven live broadcast. All ball physics, club
// selection, AI impact and card generation are inherited without alteration.
import * as prior from '../tournament-director/director.mjs';
import * as collection from '../collection/director.mjs';
import {eventCourse,isSeason,REGIONAL_FIELD,LOCAL_FIELD,venueConditions} from './world.mjs';
import {start,play,MIN_CYCLE} from '../rhythm/model.mjs';
import {tables,award} from './scoring.mjs';
import * as round from '../connection/round.mjs';
import {seedValue} from '../collection/world.mjs';
import {distanceLabel} from '../rhythm/model.mjs';
export {board,scoreText} from '../collection/director.mjs';
export function careerPrepare(h,s,p){const spec=round.careerPrepare(h,s,p);return h.rhythmRate?{...spec,cycle:Math.max(MIN_CYCLE,Math.round(spec.cycle/(spec.putting?1+(h.rhythmRate-1)*.4:h.rhythmRate)))}:spec}
export const DIRECTOR_VERSION='3.1.0',PREVIOUS_DIRECTOR=prior.DIRECTOR_VERSION;
const LIMIT=4,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),format=round.scoreText;
const cardScore=(card,course)=>card.reduce((n,s,i)=>n+s-course[i].par,0);
const scoreName=n=>n===-4?'condor':n<=-3?'albatross':n===-2?'eagle':n===-1?'birdie':n===0?'par':n===1?'bogey':n===2?'double bogey':n+' over par';
const cap=s=>s[0].toUpperCase()+s.slice(1);
const ordinal=n=>n===1?'1st':n===2?'2nd':n===3?'3rd':n+'th';
const pick=(r,tag,choices)=>choices[Math.floor(seedValue(r.seed,r.index,r.hole.strokes,tag,'director-v31')*choices.length)];
const append=(r,text,type='play',extra={})=>({...r,events:[...r.events,{text,type,hole:r.index+1,...extra}]});
const withDirector=(r,d)=>({...r,director:{...r.director,...d}});
const label=(n,unit)=>n===1?'1 '+unit:n+' '+unit+'s';
const knownCards=r=>r.field.filter(f=>f.thru===r.course.length).map(f=>({id:f.id,name:f.name,score:cardScore(f.card.slice(0,f.thru),r.course)})).sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
const scoreDescription=n=>n===0?'level par':n<0?Math.abs(n)+' under par':n+' over par';

// Only visible holes feed stakes. Never inspect an unrevealed rival card to
// decide when to offer a shot, nor force a manufactured score or outcome.
export function liveContext(r){
 const completed=r.card.length,own=cardScore(r.card,r.course),last=r.index===r.course.length-1,
 comparable=completed?r.field.filter(f=>f.thru>=completed).map(f=>({name:f.name,score:cardScore(f.card.slice(0,completed),r.course)})).sort((a,b)=>a.score-b.score):[],
 clubhouse=knownCards(r),gap=comparable.length?own-comparable[0].score:null,me=round.board(r).find(x=>x.id==='player');
 return {completed,own,last,gap,comparable,clubhouse,place:me.place,close:gap!==null&&Math.abs(gap)<=1,challenge:!!r.director?.stakes?.challenge,finale:!!r.director?.stakes?.finale};
}

function seasonRound(seed,profile,event,manual){
 const course=eventCourse(event,seed),field=(event.tier==='regional'?REGIONAL_FIELD:LOCAL_FIELD).map((name,i)=>{
  const id='r'+(i+1),strength=clamp((event.tier==='regional'?65:48)+event.field*2+seedValue(seed,id,'ability')*18,30,90),spread=clamp(.98-strength*.006,.40,.86);
  const card=course.map(h=>{let s=start(h,'tee','amateur',event.pressure);while(!s.holed&&s.strokes<round.LIMIT){const u=seedValue(seed,id,h.id,s.strokes,'a'),v=seedValue(seed,id,h.id,s.strokes,'b');s=play(h,s,(u<.5?-1:1)*v**1.6*spread)}return s.strokes});
  return {id,name,card,thru:i===0?1:0};
 });
 return {seed,profile,event,course,pressure:event.pressure,index:0,phase:'broadcast',hole:start(course[0],'tee','amateur',event.pressure),card:[],field,events:[],shots:[],mainUsed:false,followUsed:false,moments:0,opportunity:null,manual};
}
export function autoRound(seed,profile,event){if(!isSeason(event.worldVersion))return collection.autoRound(seed,profile,event);let r=seasonRound(seed,profile,event,false);for(let i=0;i<200&&r.phase!=='finished';i++)r=round.applyAction(r,r.phase==='between'?'next':'advance');if(r.phase!=='finished')throw Error('Incomplete automatic round');return r}
function finalSeasonBeat(r){
 const season=r.director.stakes.season;if(!r.director.stakes.finale||!season)return r;
 const rows=round.board(r),p=rows.find(x=>x.id==='player'),points=season.points+award(rows,p,tables(r.event).points);
 const summary=rows.map(x=>({id:x.id,points:(season.previous.find(y=>y.id===x.id)?.points??0)+award(rows,x,tables(r.event).points)}));
 const best=Math.max(...summary.map(x=>x.points)),equal=summary.filter(x=>x.points===points).length;
 return append(r,'Season total: '+points+' points. '+(points===best?(equal===1?'You finish top of the points table.':'Level at the top on points; season tiebreaks apply.'):'Season standings are ready.'),'score',{kind:'season-finish'});
}

export function newRound(seed,profile,event,manual=true,stakes={}){
 const r=isSeason(event.worldVersion)?seasonRound(seed,profile,event,manual):collection.newRound(seed,profile,event,manual);
 if(!manual)return r;
 const d={version:DIRECTOR_VERSION,stakes:{challenge:!!stakes.challenge,finale:!!stakes.finale,season:stakes.season??null},offers:[],beat:0,lastWasField:false,closing:false};
 let out={...r,director:d,events:[]};
 const h=r.course[0],first=r.field.find(f=>f.thru);
 out=append(out,event.name+' at '+event.venue+'. '+r.course.length+' holes, '+event.conditions.toLowerCase()+'.','field',{kind:'welcome'});
 const sc=d.stakes.season,character=venueConditions(event);
 if(character)out=append(out,character.description+'.','field',{kind:'course'});
 if(d.stakes.finale&&sc){
  const title=sc.titleGap===0?(sc.rank===1?'You lead the standings.':'You are level on points with the season leader.'):sc.titleGap<=sc.maxPoints?'You are '+sc.titleGap+' points off the season lead.':'The season leader is '+sc.titleGap+' points ahead.';
  const qualification=sc.tier==='local'?(sc.newRules&&sc.outright>=2?'Your two outright victories secure the win route to qualification.':sc.qualificationGap===null?'Top three earns regional qualification.':sc.rank<=3?'You are in the top three before the finale.':sc.qualificationGap===0?'You are level on points with third place; tiebreaks apply.':'The top three is '+sc.qualificationGap+' points away before the finale.'):'';
  out=append(out,title+' '+qualification+(event.prestige==='championship'&&isSeason(event.worldVersion)?' Championship points are worth 25% more.':''),'field',{kind:'stakes'});
 }else if(d.stakes.finale)out=append(out,'The season ends here. Every finishing position earns tour points.','field',{kind:'stakes'});
 if(d.stakes.challenge)out=append(out,'Your club challenge: finish in the top five.','field',{kind:'stakes'});
 if(first)out=append(out,first.name+' starts with '+scoreName(first.card[0]-h.par)+'. '+format(first.card[0]-h.par)+' through 1.','field',{kind:'field-score',posts:[{id:first.id,thru:1}]});
 return out;
}
// Shot-specific importance instead of a preselected quota or a sequence of
// set-piece holes. Values are tuning weights, not alterations to swing odds.
export function momentContext(r,p=careerPrepare(r.course[r.index],r.hole,r.profile)){
 const s=r.hole,h=r.course[r.index],c=liveContext(r),next=s.strokes+1-h.par,projected=c.own+next,
 short=p.putting&&p.pinDistance<=6,first=r.index===0&&s.strokes===0,afterPenalty=!!s.last?.penalty;
 let type,title,weight,critical=false,note='',stake='opportunity';
 if(p.putting){
  if(short&&next<=-2){type='eagle-putt';title='A chance for eagle';weight=.95;critical=true}
  else if(short&&next===-1){type='birdie-putt';title=pick(r,'birdie',['A birdie chance','Make this birdie count','A putt for birdie']);weight=.59;critical=true}
  else if(short&&next===0){type='par-putt';title=pick(r,'par',['Save par','Keep the card steady','A putt to hold par']);weight=.39;critical=c.close||afterPenalty}
  else if(short){type='damage-putt';title='Limit the damage';weight=.37;critical=afterPenalty||c.close}
  else{type='lag-putt';title=next<0?'A long scoring putt':'Leave yourself a finish';weight=.29;critical=false}
 }else if(afterPenalty||['bunker','rough','waste'].includes(p.lie)){
  type='recovery';title=afterPenalty?'Recover after the penalty':p.lie==='bunker'?'Escape the sand':'Find a way back';weight=afterPenalty?.84:p.lie==='bunker'?.68:.49;critical=true;stake='recovery';
 }else if(p.lie==='tee'){
  type='tee';title=first?(h.par===3?'Open with a green in sight':'Set up your round'):h.par===3?'Find the green':'Find the fairway';weight=first?.44:h.par===3?.30:.16;
 }else if(['chip','pitch'].includes(p.club.id)){
  type='short-game';title=next<=-2?'Give yourself a scoring chance':next===-1?'Set up a par putt':'Get back in position';weight=next<=0?.52:.41;critical=c.close&&next<=0;
 }else if(p.goalType==='green'){
  type='approach';title=next<=-2?'Set up a scoring putt':'Find the putting surface';weight=next<=0?.48:.28;critical=c.close&&next<=0;
 }else{type='advance';title='Set up the next shot';weight=.16}
 // Clubhouse numbers are presented as completed targets, never as a claim
 // that a single shot wins while other players still have holes remaining.
 const knownBetter=c.clubhouse.filter(x=>x.score<projected).length;
 const challengeLive=c.challenge&&c.completed>0&&c.place!==null&&c.place>=4&&c.place<=6;
 const challengeClose=c.challenge&&c.last&&short&&knownBetter<5&&knownBetter+(r.field.length-c.clubhouse.length)>=4;
 const season=r.director.stakes.season,meaningfulFinale=c.finale&&c.last&&short&&season&&(season.titleGap<=season.maxPoints||season.tier==='local'&&season.qualificationGap!==null&&Math.abs(season.qualificationGap)<=season.maxPoints);
 if(challengeClose||challengeLive&&(p.putting||p.goalType==='green'||type==='recovery')){
  title=short?'A putt for the club target':'Club challenge in the balance';note=short?('A clean finish could help secure the top-five target. '+(c.clubhouse.length<r.field.length?'The field is still finishing.':'All rival cards are in.')):'You are '+(c.place===null?'in the contest':ordinal(c.place)+' on the live board')+'; top five earns the club bonus.';weight=.90;critical=true;stake='challenge';
 }else if(c.last&&short&&c.clubhouse.length&&projected<=c.clubhouse[0].score){
  const best=c.clubhouse[0].score;title=projected===best?'Putt to match the clubhouse lead':'Putt to beat the clubhouse lead';
  note='The best completed card is '+format(best)+'.';weight=.97;critical=true;stake='clubhouse';
 }else if(meaningfulFinale){
  const chase=season.titleGap>0&&season.titleGap<=season.maxPoints;
  title=chase?'Make the finale count':season.tier==='local'?'A chance to strengthen your season finish':'Finish the season strongly';
  note='Your final tournament placing will determine the season points once all cards are in.';weight=.82;critical=true;stake='season';

 }else if(c.close){
  note=c.gap===0?'Level with the best rival score through '+c.completed+'.':c.gap===1?'One back through '+c.completed+'.':'One ahead through '+c.completed+'.';
  weight+=c.last?.21:.10;if(c.last&&(p.putting||p.goalType==='green'||type==='recovery')){critical=true;stake='contention'}
 }else if(c.gap!==null&&c.gap>=2){
  note=label(c.gap,'stroke')+' back through '+c.completed+'.';if(next<0||type==='recovery')weight+=.09;stake='chase';
 }else if(c.gap!==null&&c.gap<=-2){
  note=label(-c.gap,'stroke')+' clear through '+c.completed+'.';if(type==='par-putt'||type==='recovery')weight+=.13;stake='protect';
 }
 if(c.finale&&c.last&&type!=='tee')weight+=.06;
 if(c.challenge&&c.last&&type!=='tee'&&c.place!==null&&c.place>=4&&c.place<=6)weight+=.13;
 return {type,title,weight:clamp(weight,.05,.98),critical,note,stake,projected};
}
function offer(r,p,m,follow,forced=false){
 const detail=p.goal+' · '+distanceLabel(p.pinDistance,p.putting)+'.'+(m.note?' '+m.note:'');
 const entry={hole:r.index+1,stroke:r.hole.strokes+1,type:m.type,kind:p.kind,follow,stake:m.stake,forced};
 const next=withDirector({...r,phase:'opportunity',moments:r.moments+1,opportunity:{type:m.type,title:m.title,goal:p.goal,detail,stake:m.stake,context:m.note}},{offers:[...r.director.offers,entry],lastWasField:false});
 return append(next,m.title+'. '+detail,'moment',{kind:'opportunity',stake:m.stake});
}
function fieldCandidates(r,closing=false){
 const limit=closing?r.course.length:Math.min(r.course.length,r.index+2);
 return r.field.filter(f=>f.thru<limit);
}
function fieldBeat(r,closing=false){
 const before=round.board(r),bLeader=before.filter(x=>x.place===1),n=r.course.length;
 const total=r.field.reduce((x,f)=>x+f.thru,0),remaining=fieldCandidates(r,closing);
 // A single meaningful post is easier to follow than two routine lines.
 // Batch routine cards as the field finishes to avoid dead time.
 const count=closing?Math.min(3,remaining.length):Math.min(remaining.length,seedValue(r.seed,r.director.beat,total,'field-size')<.67?1:2);
 let field=r.field.map(f=>({...f})),chosen=[];
 for(let i=0;i<count;i++){
  const eligible=fieldCandidates({...r,field},closing).filter(f=>!chosen.some(x=>x.id===f.id));
  if(!eligible.length)break;
  eligible.sort((a,b)=>{const rank=f=>f.thru*.24+seedValue(r.seed,r.director.beat,total,i,f.id,'field-order-v3');return rank(a)-rank(b)});
  const f=eligible[0];f.thru++;
  chosen.push({id:f.id,name:f.name,thru:f.thru,delta:f.card[f.thru-1]-r.course[f.thru-1].par,score:cardScore(f.card.slice(0,f.thru),r.course)});
 }
 let out=withDirector({...r,field},{lastWasField:true});
 const leaders=round.board(out).filter(x=>x.place===1),leader=leaders.find(x=>chosen.some(c=>c.id===x.id)),changed=leaders.map(x=>x.id).sort().join()!==bLeader.map(x=>x.id).sort().join();
 const reports=chosen.map(x=>x.name+' · '+scoreName(x.delta)+' at '+x.thru+' · '+format(x.score)+(x.thru===n?' final.':'.'));
 const oldMe=before.find(x=>x.id==='player'),me=round.board(out).find(x=>x.id==='player');
 let news='',kind='field-score';
 if(changed&&leader&&(r.card.length||leader.thru>=2)&&(!bLeader.length||leader.score!==bLeader[0].score||leaders.some(x=>x.id==='player')||bLeader.some(x=>x.id==='player'))){news=leader.name+(leaders.length>1?' joins the live lead.':' takes the live lead.');kind='lead-change'}
 else if(oldMe.place!==null&&me.place!==null&&oldMe.place!==me.place){news='You move '+(me.place<oldMe.place?'up':'down')+' to '+me.position+'.';kind='position-change'}
 const completed=knownCards(out);
 const oldCompleted=knownCards(r);
 if(!news&&completed.length&&(!oldCompleted.length||completed[0].score<oldCompleted[0].score)){
  news='Clubhouse target: '+format(completed[0].score)+'.';kind='clubhouse-target';
 }
 out=append(out,reports.join(' ')+(news?' '+news:''),'field',{kind,posts:chosen.map(({id,thru})=>({id,thru}))});
 if(closing&&field.every(f=>f.thru===n)){
  out=withDirector({...out,phase:'finished'},{closing:false});
  const p=round.board(out).find(x=>x.id==='player');
  out=append(out,'All cards are in. '+(p.place===1?(p.tied?'A share of first place!':'Tournament winner!'):p.place<=3?'A top-three finish.':'Round complete.')+' '+p.position+' · '+format(p.score)+'.','score',{kind:'final'});
 }
 return closing&&out.phase==='finished'?finalSeasonBeat(out):out;
}
function shotText(r,shot){
 const h=r.course[r.index],a=shot.after,b=shot.before,l=a.last,p=careerPrepare(h,b,r.profile),dist=distanceLabel(l.remaining,l.lie==='green');
 const next=a.strokes+1-h.par,manual=shot.source==='manual';
 if(a.holed){
  const result=scoreName(a.strokes-h.par);
  return manual?pick(r,'manual-holed',['That drops! '+cap(result)+' secured.','In the cup — '+result+'!']):pick(r,'holed',[cap(result)+' at the '+(r.index+1)+'.','In for '+result+'.']);
 }
 if(l.penalty)return (manual?'Your shot':'The shot')+' finds trouble. '+label(l.penalty,'penalty stroke')+'; '+distanceLabel(l.remaining,p.putting)+' remaining.';
 if(p.putting){
  if(l.remaining<=.65)return pick(r,'putt-near',['Just misses.','It stays out.'])+' '+dist+' left.';
  return (manual?'Your putt':'The putt')+' finishes '+dist+' away.'+(next<=0?' A putt for '+scoreName(next)+' remains.':'');
 }
 if(l.lie==='green')return (manual?'You find the green.':'On the green.')+' '+dist+(next<=0?' for '+scoreName(next)+'.':' to the cup.');
 if(l.lie==='fairway')return (['bunker','rough','waste'].includes(p.lie)?'Back on the fairway.':p.lie==='tee'?'Fairway found.':'The ball stays on the fairway.')+' '+dist+' remaining.';
 if(l.lie==='bunker')return pick(r,'sand',['The ball catches the sand.','A bunker awaits.'])+' '+dist+' remaining.';
 if(l.lie==='rough'||l.lie==='waste')return 'An awkward lie in the '+(l.lie==='waste'?'waste area':'rough')+'. '+dist+' remaining.';
 return 'Ball at rest. '+dist+' remaining.';
}
function replaceShot(r,next){
 const shot=next.shots.at(-1);
 return append(withDirector({...next,events:r.events},{lastWasField:false}),shotText(r,shot),'play',{kind:'stroke',source:shot.source});
}
function finishHole(r){
 const next=round.advance({...r,manual:false}),final=next.card.length===r.course.length,closing=final&&r.field.some(f=>f.thru<r.course.length);
 let out=withDirector({...next,field:r.field,manual:r.manual,events:r.events,phase:closing?'broadcast':next.phase},{closing,lastWasField:false});
 const h=r.course[r.index],delta=r.hole.strokes-h.par,own=cardScore(out.card,out.course),me=round.board(out).find(x=>x.id==='player'),before=round.board(r).find(x=>x.id==='player');
 let change=me.place===1?(me.tied?' You share the live lead.':' You lead.'):before.place!==null&&me.place!==before.place?' '+(me.place<before.place?'Up':'Down')+' to '+me.position+'.':' '+me.position+'.';
 out=append(out,(r.hole.holed?cap(scoreName(delta)):'Hole picked up')+' at '+h.hole+'. '+cap(scoreDescription(own))+' through '+out.card.length+'.'+change,'score',{kind:'score'});
 if(closing)out=append(out,'Your card is in at '+format(own)+'. '+label(r.field.filter(f=>f.thru<r.course.length).length,'rival')+' still on the course.','field',{kind:'clubhouse'});
 else if(out.phase==='finished')out=append(out,'All cards are in. '+(me.place===1?(me.tied?'A share of first place!':'Tournament winner!'):me.place<=3?'A top-three finish.':'Round complete.')+' '+me.position+' · '+format(own)+'.','score',{kind:'final'});
 return out.phase==='finished'?finalSeasonBeat(out):out;
}
function liveAdvance(r){
 if(r.phase!=='broadcast')throw Error('Round is not advancing');
 r=withDirector(r,{beat:r.director.beat+1});const s=r.hole,h=r.course[r.index],d=r.director;
 if(d.closing)return fieldBeat(r,true);
 if(s.holed||s.strokes>=round.LIMIT)return finishHole(r);
 const p=careerPrepare(h,s,r.profile),m=momentContext(r,p),used=d.offers.filter(x=>x.hole===r.index+1),last=d.offers.at(-1),first=r.index===0&&s.strokes===0,final=r.index===r.course.length-1;
 const recent=r.shots.at(-1),afterManual=recent?.hole===h.id&&recent.source==='manual';
 const follow=used.length===1&&afterManual&&(m.type==='recovery'||m.type==='eagle-putt'||m.type==='birdie-putt'||m.type==='par-putt'&&m.critical);
 // Keep a potential late intervention available. Quiet rounds can finish with
 // just one opportunity; serious recovery/scoring/closing contexts can have four.
 const budget=final||d.offers.some(o=>o.stake==='challenge')?LIMIT:LIMIT-1,within=r.moments<budget,eligible=within&&used.length<2&&(!used.length||follow);
 const forced=eligible&&r.moments===0&&final&&(s.strokes>0||h.par===3||p.goalType==='green');
 const routine=r.moments>0&&!m.critical&&m.stake!=='contention'&&m.stake!=='clubhouse'&&m.stake!=='challenge'&&m.stake!=='season';
 const weight=clamp(m.weight-(last?.type===m.type ? .18 : 0)-r.moments*.18-(routine ? .09 : 0)-(used.length ? .18 : 0)+(follow&&m.critical ? .12 : 0)+(final&&(m.stake==='clubhouse'||m.stake==='contention'||m.stake==='challenge'||m.stake==='season')&&m.critical ? .20 : 0),.04,.98);
 // One random draw per stroke, independent of how many field updates precede it.
 const u=seedValue(r.seed,h.id,s.strokes,'shot-selection-v3'),selected=eligible&&(forced||u<weight);
 const total=r.field.reduce((n,f)=>n+f.thru,0),expected=Math.floor((r.index+Math.min(1,(s.strokes+1)/Math.max(3,h.par)))*r.field.length);
 const fieldDue=fieldCandidates(r).length&&!d.lastWasField&&!first&&(total<expected||seedValue(r.seed,h.id,s.strokes,'broadcast-cut-v3')<.37);
 if(fieldDue&&(!selected||!forced&&!m.critical&&seedValue(r.seed,h.id,s.strokes,'field-before-v3')<.35))return fieldBeat(r);
 if(selected)return offer(r,p,m,follow,forced);
 return replaceShot(r,{...round.advance({...r,manual:false}),manual:r.manual});
}
// Optional manual strike window; existing 3.1.0 actions keep default physics.
export function manualRelease(r,impact,zones){return replaceShot(r,round.playOpportunity(r,impact,zones))}
export function applyAction(r,a){
 if(r.director?.version!==DIRECTOR_VERSION)return prior.applyAction(r,a);
 if(a==='advance')return liveAdvance(r);
 if(a==='next'){
  const next=round.applyAction(r,a),h=next.course[next.index],out=withDirector({...next,field:r.field,events:r.events},{lastWasField:false});
  const note=h.waters.length?'Water is in play.':h.scenery.some(x=>x.kind==='coast')?'The coast is in play.':h.bunkers.length>=4?'Sand guards the route.':'';
  return append(out,pick(out,'hole',['Next up: '+h.hole+' · par '+h.par+'.','Hole '+(out.index+1)+' · '+h.hole+' — par '+h.par+'.'])+(note?' '+note:''),'play',{kind:'hole'});
 }
 if(Array.isArray(a)&&a.length===2&&a[0]==='release')return replaceShot(r,round.applyAction(r,a));
 return round.applyAction(r,a);
}
export function replay(seed,profile,event,actions,version=DIRECTOR_VERSION,stakes={}){
 if(version!==DIRECTOR_VERSION){return prior.replay(seed,profile,event,actions,version,stakes)}
 if(!Array.isArray(actions)||actions.length>200)throw Error('Invalid round log');
 return actions.reduce(applyAction,newRound(seed,profile,event,true,stakes));
}
export function broadcastDelay(r,quick=false){
 if(r.director?.version!==DIRECTOR_VERSION)return prior.broadcastDelay(r,quick);
 const kind=r.events.at(-1)?.kind,base=kind==='final'||kind==='score'?1430:kind==='lead-change'||kind==='clubhouse-target'?1450:kind==='position-change'||kind==='clubhouse'?1260:kind==='field-score'?820:kind==='hole'?1030:kind==='stroke'&&r.events.at(-1)?.source==='manual'?1350:920;
 return Math.round((base+seedValue(r.seed,r.director.beat,r.events.length,'pace-v3')*320)*(quick?.40:1));
}
