// Live tournament director. All field cards and player strokes come from the
// preserved simulator; the director controls selection, reveal cadence and commentary.
import * as original from '../connection/round.mjs';
import * as previous from '../balance/director.mjs';
import {seedValue} from '../connection/world.mjs';
import {distanceLabel} from '../rhythm/model.mjs';
export {careerPrepare,board,scoreText} from '../connection/round.mjs';
export const DIRECTOR_VERSION='2.0.0';
const cardScore=(card,course)=>card.reduce((n,s,i)=>n+s-course[i].par,0);
const scoreName=n=>n<=-3?'albatross':n===-2?'eagle':n===-1?'birdie':n===0?'par':n===1?'bogey':n===2?'double bogey':n+' over par';
const format=original.scoreText;
const pick=(r,tag,choices)=>choices[Math.min(choices.length-1,Math.floor(seedValue(r.seed,r.index,r.hole.strokes,tag,'live-text-v2')*choices.length))];
const append=(r,text,type='play',extra={})=>({...r,events:[...r.events,{text,type,hole:r.index+1,...extra}]});
const withDirector=(r,data)=>({...r,director:{...r.director,...data}});
function gap(r){
 const n=r.card.length;if(!n)return null;
 const rivals=r.field.filter(f=>f.thru>=n);if(!rivals.length)return null;
 return cardScore(r.card,r.course)-Math.min(...rivals.map(f=>cardScore(f.card.slice(0,n),r.course)));
}
function target(r){
 if(r.index!==r.course.length-1)return null;
 const finished=r.field.filter(f=>f.thru===r.course.length);
 if(!finished.length)return null;
 const best=Math.min(...finished.map(f=>cardScore(f.card,r.course)));
 return {best,strokes:r.course[r.index].par+best-cardScore(r.card,r.course)};
}
function livePosition(r){
 const me=original.board(r).find(x=>x.id==='player');
 return me.thru?'Position '+me.position+'.':'';
}
export function newRound(seed,profile,event,manual=true){
 const r=original.newRound(seed,profile,event,manual);
 if(!manual)return r; // exact previous automatic engine, including AI schedule
 const short=event.pressure!=='championship'&&seedValue(seed,'short-round','live-v2')<.14;
 const d={version:DIRECTOR_VERSION,opening:seedValue(seed,'opener','live-v2')<.49,
  minimum:short?1:2,
  target:short?1:event.pressure==='championship'?3:2+Number(seedValue(seed,'target','live-v2')<.48),
  offers:[],beat:0,lastWasField:false,closing:false};
 const first=r.field.find(f=>f.thru);
 let next={...r,director:d,events:[]};
 next=append(next,event.name+' · '+r.course.length+' holes. The first cards are starting to come in.','field',{kind:'welcome'});
 if(first)next=append(next,first.name+' opens with '+scoreName(first.card[0]-r.course[0].par)+'. '+format(cardScore(first.card.slice(0,1),r.course))+' through 1.','field',{kind:'field-score',posts:[{id:first.id,thru:1}]});
 return next;
}
function situation(r,p){
 const h=r.course[r.index],s=r.hole,toCup=s.strokes+1-h.par;
 if(p.putting){
  if(p.pinDistance>6)return {type:'lag-putt',title:pick(r,'lag',['Leave it close','A long putt','Judging the pace']),weight:.26,critical:false};
  if(toCup<=-2)return {type:'eagle-putt',title:'An eagle opportunity',weight:.94,critical:true};
  if(toCup===-1)return {type:'birdie-putt',title:pick(r,'birdie',['A birdie chance','Putt for birdie','Make a move']),weight:.83,critical:true};
  if(toCup===0)return {type:'par-putt',title:pick(r,'par',['Save par','A putt that matters','Keep the round steady']),weight:.62,critical:true};
  return {type:'damage-putt',title:pick(r,'damage',['Limit the damage','Finish the hole','Steady yourself']),weight:.44,critical:false};
 }
 if(p.lie==='tee')return {type:'tee',title:r.index===0?'Set up your round':pick(r,'tee',['Find the fairway','A chance off the tee','Set up the hole']),weight:.19,critical:false};
 if(['bunker','rough','waste'].includes(p.lie))return {type:'recovery',title:p.lie==='bunker'?pick(r,'sand',['Escape the bunker','A test from the sand']):pick(r,'rough',['A chance to recover','Find a way back']),weight:.66,critical:true};
 if(['chip','pitch'].includes(p.club.id))return {type:'short-game',title:pick(r,'chip',['Get it close','Give yourself a putt']),weight:.64,critical:false};
 if(p.goalType==='green')return {type:'approach',title:pick(r,'approach',['Attack the green','An opportunity to score','Give yourself a putt']),weight:.49,critical:false};
 return {type:'advance',title:pick(r,'advance',['Set up the next shot','Find a playable position']),weight:.25,critical:false};
}
function offer(r,p,context,follow){
 const t=target(r),g=gap(r),putt=p.putting&&p.pinDistance<=6;
 let title=context.title,note='';
 if(t&&putt&&r.hole.strokes+1<=t.strokes){
  title=r.hole.strokes+1===t.strokes?'Putt to match the clubhouse lead':'Putt to beat the clubhouse lead';
  note=' The best completed card is '+format(t.best)+'.';
 }else if(r.index===r.course.length-1&&g!==null&&Math.abs(g)<=1){
  note=' '+(g===0?'Level with':g===1?'One behind':'One ahead of')+' the best score through the same completed holes.';
 }
 const detail=p.goal+' · '+distanceLabel(p.pinDistance,p.putting)+'.'+note;
 const entry={hole:r.index+1,stroke:r.hole.strokes+1,type:context.type,kind:p.kind,follow};
 const next=withDirector({...r,phase:'opportunity',moments:r.moments+1,opportunity:{type:context.type,title,goal:p.goal,detail}},{offers:[...r.director.offers,entry],lastWasField:false});
 return append(next,title+'. '+detail,'moment',{kind:'opportunity'});
}
function fieldCandidates(r,closing=false){
 // Rivals may be up to one hole ahead of the golfer's active hole; never
 // expose the hidden card beyond the visible through count.
 const limit=closing?r.course.length:Math.min(r.course.length,r.index+2);
 return r.field.filter(f=>f.thru<limit);
}
function fieldBeat(r,closing=false){
 const before=original.board(r),leadersBefore=before.filter(x=>x.place===1).map(x=>x.id).sort().join(',');
 const chosen=[],n=r.course.length,total=r.field.reduce((x,f)=>x+f.thru,0);
 const count=closing?Math.min(3,r.field.filter(f=>f.thru<n).length):Math.min(2,fieldCandidates(r).length);
 let field=r.field.map(f=>({...f}));
 for(let i=0;i<count;i++){
  const allowed=fieldCandidates({...r,field},closing).filter(f=>!chosen.some(x=>x.id===f.id));
  if(!allowed.length)break;
  allowed.sort((a,b)=>{const rank=f=>f.thru*.08+seedValue(r.seed,r.director.beat,total,i,f.id,'field-order-live');return rank(a)-rank(b)});
  const f=allowed[0];f.thru++;chosen.push({id:f.id,name:f.name,thru:f.thru,delta:f.card[f.thru-1]-r.course[f.thru-1].par,score:cardScore(f.card.slice(0,f.thru),r.course)});
 }
 let next=withDirector({...r,field},{lastWasField:true});
 const rows=original.board(next),leaders=rows.filter(x=>x.place===1),leadersAfter=leaders.map(x=>x.id).sort().join(',');
 const reports=chosen.map(x=>x.name+' · '+scoreName(x.delta)+' at '+x.thru+', '+format(x.score)+(x.thru===n?' final.':'.'));
 let change='';
 if(leadersAfter&&leadersBefore!==leadersAfter){
  const named=leaders.filter(x=>x.id!=='player'&&chosen.some(c=>c.id===x.id));
  if(named.length)change=' '+named[0].name+(leaders.length>1?' joins the live lead.':' moves into the live lead.');
 }
 next=append(next,reports.join(' ')+change,'field',{kind:'field-score',posts:chosen.map(({id,thru})=>({id,thru}))});
 if(closing&&field.every(f=>f.thru===n)){
  next=withDirector({...next,phase:'finished'},{closing:false});
  const me=original.board(next).find(x=>x.id==='player');
  next=append(next,'All cards are in. '+me.position+' · '+format(me.score)+' for the round.','score',{kind:'final'});
 }
 return next;
}
function shotText(r,shot){
 const h=r.course[r.index],a=shot.after,b=shot.before,l=a.last,p=original.careerPrepare(h,b,r.profile);
 const dist=distanceLabel(l.remaining,l.lie==='green'),relative=a.strokes-h.par,remaining=' '+dist+' remaining.';
 if(a.holed){
  const name=scoreName(relative);return pick(r,'holed',['That drops for '+name+'!','In the cup — '+name+'.',name[0].toUpperCase()+name.slice(1)+' secured.']);
 }
 if(l.penalty)return 'The '+(p.putting?'putt':'shot')+' finds '+(l.lie==='water'?'water':l.lie==='out'||l.lie==='ob'?'out of bounds':'trouble')+'. One penalty stroke.';
 if(p.putting){
  if(l.remaining<=.65)return pick(r,'short-miss',['It stays out.','Just misses.','Not quite.'])+' '+dist+' left.';
  return pick(r,'putt-miss',['The putt stays out.','Still work to do on the green.','The ball comes to rest.'])+remaining;
 }
 if(l.lie==='green'){
  const next=a.strokes+1-h.par;
  return pick(r,'green',['On the green.','The shot finds the green.','Safely on the putting surface.'])+' '+dist+(l.remaining<=6&&next<=0?' for '+scoreName(next)+'.':' to the cup.');
 }
 if(l.lie==='fairway'){
  const first=p.lie==='tee',escape=['bunker','rough','waste'].includes(p.lie);
  return (first?pick(r,'fairway',['Fairway found.','A good position off the tee.','The drive settles on the fairway.']):escape?'Back on the fairway.':'The ball stays on the fairway.')+remaining;
 }
 if(l.lie==='bunker')return pick(r,'bunker',['The ball catches the sand.','Bunker trouble.','The shot finishes in a bunker.'])+remaining;
 if(l.lie==='rough'||l.lie==='waste')return pick(r,'rough',['The ball runs into the rough.','An awkward lie for the next shot.','Misses the short grass.'])+remaining;
 return 'The ball comes to rest.'+remaining;
}
function replaceShot(r,next){
 const shot=next.shots.at(-1);return append(withDirector({...next,events:r.events},{lastWasField:false}),shotText(r,shot),'play',{kind:'stroke',source:shot.source});
}
function finishHole(r){
 // Let the old engine calculate the actual card and hole completion; only
 // replace its simultaneous field reveal with our existing revealed field.
 const next=original.advance({...r,manual:false});
 const final=next.card.length===r.course.length;
 let out=withDirector({...next,field:r.field,manual:r.manual,events:r.events,phase:final&&r.field.some(f=>f.thru<r.course.length)?'broadcast':next.phase},{closing:final&&r.field.some(f=>f.thru<r.course.length),lastWasField:false});
 const h=r.course[r.index],rel=r.hole.strokes-h.par;
 const text=(r.hole.holed?scoreName(rel)[0].toUpperCase()+scoreName(rel).slice(1):'Hole picked up')+' at '+h.hole+'. '+format(cardScore(out.card,out.course))+' through '+out.card.length+'. '+livePosition(out);
 out=append(out,text,'score',{kind:'score'});
 if(out.director.closing)out=append(out,'Your card is in. Waiting for the remaining scores.','field',{kind:'clubhouse'});
 else if(out.phase==='finished')out=append(out,'All cards are in. '+original.board(out).find(x=>x.id==='player').position+' · '+format(cardScore(out.card,out.course))+' for the round.','score',{kind:'final'});
 return out;
}
function liveAdvance(r){
 if(r.phase!=='broadcast')throw Error('Round is not advancing');
 r=withDirector(r,{beat:r.director.beat+1});
 const s=r.hole,h=r.course[r.index],d=r.director,left=r.course.length-r.index,used=d.offers.filter(x=>x.hole===r.index+1),last=d.offers.at(-1);
 if(d.closing)return fieldBeat(r,true);
 if(s.holed||s.strokes>=original.LIMIT)return finishHole(r);
 const p=original.careerPrepare(h,s,r.profile),context=situation(r,p),u=seedValue(r.seed,h.id,s.strokes,d.beat,'offer-live-v2');
 const opening=r.index===0&&s.strokes===0,afterManual=r.shots.at(-1)?.source==='manual'&&used.length===1;
 const follow=used.length===1&&(context.critical&&afterManual||context.type==='birdie-putt'&&p.pinDistance<=4);
 const force=!used.length&&left<=Math.max(0,d.minimum-r.moments)&&s.strokes>0;
 const g=gap(r),close=left===1&&g!==null&&Math.abs(g)<=1,t=target(r),clubhouse=t&&p.putting&&p.pinDistance<=6&&s.strokes+1<=t.strokes;
 const critical=clubhouse||d.target>1&&context.critical&&close||follow&&context.critical;
 const within=r.moments<d.target||r.moments<4&&critical;
 const weight=Math.max(.05,Math.min(.97,context.weight+(close ? .16 : 0)+(clubhouse ? .22 : 0)-(last?.type===context.type ? .23 : 0)-(used.length ? .18 : 0)));
 const eligible=within&&r.moments<4&&used.length<2&&(used.length===0||follow);
 const selected=eligible&&(opening?d.opening:force||u<weight);
 // Independent field beats interrupt the flow, but do not postpone a selected
 // meaningful shot except when a score update is already due.
 const total=r.field.reduce((n,f)=>n+f.thru,0),expected=Math.floor((r.index+Math.min(1,(s.strokes+1)/Math.max(3,h.par)))*r.field.length);
 const fieldDue=fieldCandidates(r).length&&!d.lastWasField&&!opening&&(total<expected||seedValue(r.seed,d.beat,'reveal-live')<.36);
 if(fieldDue&&(!selected||!force&&seedValue(r.seed,d.beat,'cut-to-field')<.35))return fieldBeat(r);
 if(selected)return offer(r,p,context,!!follow);
 const next=original.advance({...r,manual:false});return replaceShot(r,{...next,manual:r.manual});
}
export function applyAction(r,a){
 if(r.director?.version!==DIRECTOR_VERSION)return previous.applyAction(r,a);
 if(a==='advance')return liveAdvance(r);
 if(a==='next'){
  const next=original.applyAction(r,a),h=next.course[next.index];
  const out=withDirector({...next,field:r.field,events:r.events},{lastWasField:false});
  return append(out,pick(out,'hole-intro',['Next up: '+h.hole+', par '+h.par+'.','On to '+h.hole+' — par '+h.par+'.','Hole '+(out.index+1)+' · '+h.hole+' · Par '+h.par+'.']),'play',{kind:'hole'});
 }
 if(Array.isArray(a)&&a.length===2&&a[0]==='release')return replaceShot(r,original.applyAction(r,a));
 return original.applyAction(r,a);
}
export function replay(seed,profile,event,actions){
 if(!Array.isArray(actions)||actions.length>200)throw Error('Invalid round log');
 return actions.reduce(applyAction,newRound(seed,profile,event));
}
export function broadcastDelay(r,quick=false){
 if(r.director?.version!==DIRECTOR_VERSION)return quick?460:1250;
 const kind=r.events.at(-1)?.kind,base=kind==='score'||kind==='clubhouse'?1450:kind==='field-score'?1040:kind==='hole'?1160:1120;
 const jitter=seedValue(r.seed,r.director.beat,r.events.length,'live-pacing');
 return Math.round((base+320*jitter)*(quick ? .40 : 1));
}
