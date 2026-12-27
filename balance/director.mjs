// V0.5E original tournament opportunity director. It only chooses when to
// pause the verified simulation; neither shots nor competitors are fabricated.
import * as original from '../connection/round.mjs';
import {seedValue} from '../connection/world.mjs';
import {distanceLabel} from '../rhythm/model.mjs';
export {careerPrepare,board,scoreText} from '../connection/round.mjs';
export const DIRECTOR_VERSION='1.0.0';
const score=(card,course)=>card.reduce((n,s,i)=>n+s-course[i].par,0);
export function newRound(seed,profile,event,manual=true){
 const r=original.newRound(seed,profile,event,manual);
 return {...r,director:{version:DIRECTOR_VERSION,opening:seedValue(seed,'opener')<.56,
  budget:event.pressure==='championship'?3+Number(seedValue(seed,'budget')<.55):2+Number(seedValue(seed,'budget')<.72),offers:[]}};
}
function comparableGap(r){
 const n=r.card.length;if(!n)return null;
 const rivals=r.field.filter(f=>f.thru>=n);if(!rivals.length)return null;
 return score(r.card,r.course)-Math.min(...rivals.map(f=>score(f.card.slice(0,n),r.course)));
}
function situation(r,p){
 const h=r.course[r.index],s=r.hole;
 if(p.putting){
  const against=s.strokes+1-h.par;
  if(p.pinDistance>6)return {type:'lag-putt',title:'Leave yourself a short putt',weight:.36};
  if(against<=-2)return {type:'eagle-putt',title:'An eagle opportunity',weight:.86};
  if(against===-1)return {type:'birdie-putt',title:'A birdie chance',weight:.83};
  if(against===0)return {type:'par-putt',title:'Save par',weight:.72};
  return {type:'damage-putt',title:'Limit the damage',weight:.51};
 }
 if(p.lie==='tee')return {type:'tee',title:r.index===0?'Set up your round':'Find a good position',weight:.22};
 if(['bunker','rough','waste'].includes(p.lie))return {type:'recovery',title:p.lie==='bunker'?'A chance to escape the bunker':'A chance to recover',weight:.69};
 if(['chip','pitch'].includes(p.club.id))return {type:'short-game',title:'Get it close',weight:.68};
 if(p.goalType==='green')return {type:'approach',title:'Give yourself a scoring chance',weight:.52};
 return {type:'advance',title:'Set up the next shot',weight:.29};
}
function offer(r,p,context,follow=false){
 const closing=r.index===r.course.length-1,gap=comparableGap(r);
 const competitive=closing&&gap!==null&&Math.abs(gap)<=1?' You are '+(gap===0?'level with':gap===1?'one behind':'one ahead of')+' the best score through the same holes.':'';
 const title=context.title,detail=p.goal+' · '+distanceLabel(p.pinDistance,p.putting)+'.'+competitive;
 const offer={hole:r.index+1,stroke:r.hole.strokes+1,type:context.type,kind:p.kind,follow};
 return {...r,phase:'opportunity',moments:r.moments+1,opportunity:{type:context.type,title,goal:p.goal,detail},
  director:{...r.director,offers:[...r.director.offers,offer]},
  events:[...r.events,{text:title+'. '+detail,type:'moment',hole:r.index+1}]};
}
export function advance(r){
 if(!r.director)return original.advance(r);
 if(r.phase!=='broadcast')throw Error('Round is not advancing');
 const s=r.hole,h=r.course[r.index],d=r.director,left=r.course.length-r.index,used=d.offers.filter(x=>x.hole===r.index+1),last=d.offers.at(-1);
 if(r.manual&&!s.holed&&s.strokes<original.LIMIT&&r.moments<d.budget){
  const p=original.careerPrepare(h,s,r.profile),context=situation(r,p);
  const u=seedValue(r.seed,h.id,s.strokes,'director'),opening=r.index===0&&s.strokes===0;
  const keepForLater=left>1&&r.moments===d.budget-1;
  const afterManual=r.shots.at(-1)?.source==='manual'&&used.length===1;
  const follow=afterManual&&(s.last?.penalty||p.lie==='bunker'||p.lie==='rough'||p.putting&&p.pinDistance<=6);
  const forced=used.length===0&&left<=Math.max(0,2-r.moments)&&(p.lie==='tee' ? u<.25 : s.strokes>0);
  const gap=comparableGap(r),late=left===1&&gap!==null&&Math.abs(gap)<=1;
  const weight=Math.min(.95,context.weight+(late ? .14 : 0)-(last?.type===context.type ? .20 : 0));
  if(opening&&d.opening||!opening&&forced||!opening&&!keepForLater&&((!used.length&&u<weight)||(follow&&u<.60&&d.offers.filter(x=>x.follow).length===0)))return offer(r,p,context,!!follow);
 }
 // Turning off manual selection for this one advance uses the original
 // simulation, including seeded AI contact, lie resolution and scorecard.
 const next=original.advance({...r,manual:false});return {...next,manual:r.manual};
}
export function applyAction(r,a){
 if(a==='advance')return advance(r);
 return original.applyAction(r,a);
}
export function replay(seed,profile,event,actions){
 if(!Array.isArray(actions)||actions.length>200)throw Error('Invalid round log');
 return actions.reduce(applyAction,newRound(seed,profile,event));
}
