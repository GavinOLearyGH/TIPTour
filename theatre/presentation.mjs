import * as e from '../impact/engine.mjs';
import {contactLabel} from '../arena/controls.mjs';
const feet=d=>Math.max(0,Math.round(d*3))+' ft';
const fmt=d=>d<15?feet(d):Math.round(d)+' yd';
export function broadcastScore(state){
 const s=e.summary(state),h=e.HOLES[state.hole.index],r=e.leaderboard(state).find(r=>r.id==='player');
 return {thru:s.thru+'/9',score:e.scoreLabel(s.strokes,s.par),position:e.placeLabel(r),par:h.par,hole:h.name};
}
export function positionImproved(before,after){
 const a=e.leaderboard(before).find(r=>r.id==='player'),b=e.leaderboard(after).find(r=>r.id==='player');
 return after.cards.length>before.cards.length&&a.place!==null&&b.place!==null&&b.place<a.place;
}
export function closestToPin(path,pin){
 if(!path?.length)return Infinity;
 let best=e.distance(path[0],pin);
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
   const t=len?Math.max(0,Math.min(1,((pin.x-a.x)*dx+(pin.y-a.y)*dy)/len)):0;
   best=Math.min(best,e.distance({x:a.x+t*dx,y:a.y+t*dy},pin));
 }
 return best;
}
export function outcome(state,result,prepared){
 const r=result.shot,hs=result.next.hole,h=e.HOLES[hs.index],rel=hs.strokes-h.par;
 const contact=contactLabel(r,state.profile,prepared.club,prepared.lie);
 let title=r.penalty?(r.landingLie==='water'?'Water · Penalty':'Out of bounds · Penalty'):r.lie==='green'?feet(r.remaining)+' to the cup':r.lie[0].toUpperCase()+r.lie.slice(1)+' · '+fmt(r.remaining)+' left';
 let line=result.next.events.at(-1).text,tone=r.penalty||r.lie==='bunker'?'recovery':'neutral',category=r.penalty?'penalty':r.lie==='bunker'?'bunker':'ordinary';
 if(hs.pickedUp){title='Hole picked up';category='pickup';tone='recovery'}
 else if(r.holed){
   category=hs.strokes===1&&!r.penalty?'ace':rel<=-3?'albatross':rel===-2?'eagle':rel===-1?'birdie':rel===0?'par':'over-par';
   title=category==='ace'?'Hole in one!':e.holeLabel(hs.strokes,h.par)+(rel<0?'!':'');
   tone=rel<0?'celebration':rel===0?'positive':'recovery';
   const s=e.summary(state),projected=s.strokes-s.par+rel,leader=e.leaderboard(state).find(a=>a.thru&&a.id!=='player');
   line='Projected score: '+e.scoreLabel(projected,0)+'.';
   if(rel<0&&leader){if(projected<leader.relative)line+=' Ahead of the current field on score.';else if(projected===leader.relative)line+=' Level with the current leading rival.';}
   if(rel===0)line='Par secured. '+line;
 }else if(!r.penalty&&r.club==='putter'&&r.groundPath?.length&&e.distance(r.groundPath[0],h.pin)>.27&&closestToPin(r.groundPath,h.pin)<=.27){
   title='So close · '+feet(r.remaining)+' left';category='near-miss';tone='tension';line='The ball passed close to the cup without dropping.';
 }else if(!r.penalty&&r.lie==='green'){
   const relation=hs.strokes+1-h.par;
   const stakes=relation<=-2?'A putt for eagle or better.':relation===-1?'A birdie putt awaits.':relation===0?'A putt to save par.':'A chance to limit the damage.';
   line=(r.club==='putter'?'The putt stays out. ':hs.strokes<=h.par-2?'Green in regulation. ':'On the green. ')+stakes;
   if(r.club!=='putter'&&r.remaining<=2){category='close-approach';tone='positive';title='In close · '+feet(r.remaining)+' left'}
 }
 return {title,line,contact,tone,category};
}
export function theatreDuration(shot){
 // A slightly longer presentation, not a different shot or turn.
 return Math.round(e.flightDurations(shot).duration*1.18);
}
