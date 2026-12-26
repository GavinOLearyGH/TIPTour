import {distance,lieAt,scoreLabel,holeLabel} from './shots.mjs';
export const fmt=d=>d<15?Math.round(d*3)+' ft':Math.round(d)+' yd';
const score=r=>scoreLabel(r,0);
export function shotComment(h,shot,manual,holeStrokes){
 const actor=manual?'You':'Your golfer',club=shot.club,lie=lieAt(h,shot.from),d=shot.remaining;
 if(shot.penalty)return (shot.landingLie==='water'?'Splash! The shot finds water.':'The ball has gone out of bounds.')+' One penalty stroke; replay from the previous lie.';
 if(shot.holed){
  const label=holeLabel(holeStrokes,h.par);
  return club==='putter'?(holeStrokes<h.par?'In it goes for '+label.toLowerCase()+'!':holeStrokes===h.par?'That drops to save par.':'The putt drops for '+label.toLowerCase()+'.'):'It goes in from '+fmt(distance(shot.from,h.pin))+'! '+label+'.';
 }
 if(club==='putter'){
  const toPin={x:h.pin.x-shot.from.x,y:h.pin.y-shot.from.y},past=(shot.landing.x-h.pin.x)*toPin.x+(shot.landing.y-h.pin.y)*toPin.y>0;
  return past?'The putt rolls past the cup. '+fmt(d)+' remains.':d<=1?'So close! '+fmt(d)+' left to finish.':'The putt comes up short or misses the line. '+fmt(d)+' remains.';
 }
 if(shot.lie==='green'){
  const opening=lie==='bunker'?'A fine escape onto the green.':d<=2?'A superb shot!':d<=5?'An excellent look at the hole.':'The ball finds the putting surface.';
  return opening+' '+fmt(d)+' to the cup.';
 }
 if(shot.lie==='bunker')return 'The shot catches a bunker. '+fmt(d)+' from the pin; a recovery awaits.';
 if(shot.lie==='rough')return 'The ball settles in the rough. '+fmt(d)+' left to the flag.';
 return (lie==='tee'?(manual?'Your tee shot':'The drive')+' settles on the fairway.':actor+' '+(manual?'find':'finds')+' the fairway.')+' '+fmt(d)+' to the pin.';
}
export function situationText({state,h,player,leader}){
 const hs=state.hole,lie=lieAt(h,hs.ball),d=distance(hs.ball,h.pin),next=hs.strokes+1,previous=hs.shots.at(-1);
 const behind=player.thru&&leader?.thru?Math.max(0,player.relative-leader.relative):null;
 const strokeRelation=next-h.par,closing=hs.index>=7;
 let title,body,type;
 if(lie==='green'){
  type='putt';title=strokeRelation<=-2?'An eagle chance':strokeRelation===-1?'A birdie chance':strokeRelation===0?'Save par':'Limit the damage';
  body=fmt(d)+' to the cup. '+(strokeRelation<0?'A make gains '+(-strokeRelation===1?'a stroke':-strokeRelation+' strokes')+' on par.':strokeRelation===0?'This is for par.':'Make this to avoid another dropped stroke.');
 }else if(previous?.penalty||lie==='bunker'||lie==='rough'){
  type='recovery';title=previous?.penalty?'Get back in play':lie==='bunker'?'A chance to recover':'Find a way out of the rough';body=fmt(d)+' to the pin. '+(previous?.penalty?'The penalty is already on your card.':'The lie limits your carry; consider the safer landing area.');
 }else if(lie==='tee'){
  type='tee';title=closing?'A crucial tee shot':'Set up the hole';body=h.description+' Choose a line you can commit to.';
 }else if(d<=65){type='short';title='Make the most of the short game';body=fmt(d)+' to the pin. Pick a landing spot and judge the release.'}
 else{type='approach';title='Give yourself a putt';body=fmt(d)+' to the pin. A good approach can create a scoring chance.'}
 let stakes='';
 if(behind!==null){
  if(behind===0)stakes=closing?'You share or hold the lead. Every stroke counts.':'You are at the top of the live board.';
  else if(strokeRelation<0&&lie==='green'){
   const projected=player.relative+strokeRelation;
   stakes=projected===leader.relative?'Hole this to draw level with the current leading score.':projected<leader.relative?'Hole this to go ahead of the current leading score.':behind===1?'You are one back on the live board.':'You are '+behind+' back on the live board.';
  }else stakes=(closing?'Not much golf left. ':'')+'You are '+(behind===1?'one stroke':behind+' strokes')+' behind the live leader.';
 }
 return {type,title,body,stakes,lie,distance:d,stroke:next};
}
export function rivalNews(before,after,holes,rankBefore,rankAfter){
 const candidates=[];
 for(const r of after){
  const prior=before.find(x=>x.id===r.id);
  for(let i=prior.scores.length;i<r.scores.length;i++){
   const hs=holes[i],strokes=r.scores[i],rel=strokes-hs.par;
   if(rel!==0)candidates.push({r,i,strokes,rel});
  }
 }
 const oldLeader=rankBefore.find(r=>r.thru),newLeader=rankAfter.find(r=>r.thru);
 const change=newLeader&&newLeader.id!=='player'&&newLeader.id!==oldLeader?.id;
 let item=change?candidates.find(x=>x.r.id===newLeader.id&&x.rel<0):null;
 if(!item)item=candidates.sort((a,b)=>a.rel-b.rel||b.i-a.i)[0];
 if(item){
  const {r,i,strokes,rel}=item,rank=rankAfter.find(x=>x.id===r.id),label=holeLabel(strokes,holes[i].par);
  const lead=rank.place===1?(rank.tied?' shares the lead':' leads')+' at '+score(rank.relative)+' through '+rank.thru+'.':' is '+score(rank.relative)+' through '+rank.thru+'.';
  return {rivalId:r.id,cardHole:i+1,strokes,relative:rank.relative,thru:rank.thru,text:r.name+' '+(rel<0?'makes '+(label==='Eagle'?'an eagle':'a '+label.toLowerCase()):'records '+label.toLowerCase())+' at '+(i+1)+' and'+lead};
 }
 if(change)return {rivalId:newLeader.id,relative:newLeader.relative,thru:newLeader.thru,text:newLeader.name+' moves '+(newLeader.tied?'into a share of the lead':'to the lead')+' at '+score(newLeader.relative)+' through '+newLeader.thru+'.'};
 return null;
}
