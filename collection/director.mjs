// Initialization-only regional adapter; all reveal selection, timing,
// strokes, field updates, commentary and continuation are the accepted V0.5F functions.
import * as original from '../broadcast/director.mjs';
import * as previous from '../regional/director.mjs';
import * as round from '../connection/round.mjs';
import {start,play} from '../rhythm/model.mjs';
import {eventCourse,isCollection,LOCAL_FIELD,REGIONAL_FIELD,seedValue} from './world.mjs';
export {DIRECTOR_VERSION,applyAction,careerPrepare,board,scoreText,broadcastDelay} from '../broadcast/director.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const scoreName=n=>n<=-3?'albatross':n===-2?'eagle':n===-1?'birdie':n===0?'par':n===1?'bogey':n===2?'double bogey':n+' over par';
// Exact opponent impact distribution from connection/round.mjs, with the
// original seven regional names. Only authored course data varies.
function rival(seed,event,course,name,i){
 const id='r'+(i+1),strength=clamp((event.tier==='regional'?65:48)+event.field*2+seedValue(seed,id,'ability')*18,30,90),spread=clamp(.98-strength*.006,.40,.86);
 const card=course.map(h=>{let s=start(h,'tee','amateur',event.pressure);while(!s.holed&&s.strokes<round.LIMIT){
  const u=seedValue(seed,id,h.id,s.strokes,'a'),v=seedValue(seed,id,h.id,s.strokes,'b');
  s=play(h,s,(u<.5?-1:1)*v**1.6*spread)
 }return s.strokes});
 return {id,name,card,thru:i===0?1:0}
}
export function newRound(seed,profile,event,manual=true){
 if(!isCollection(event.worldVersion))return previous.newRound(seed,profile,event,manual);
 const course=eventCourse(event,seed),field=(event.tier==='regional'?REGIONAL_FIELD:LOCAL_FIELD).map((name,i)=>rival(seed,event,course,name,i)),first=field[0];
 let r={seed,profile,event,course,pressure:event.pressure,index:0,phase:'broadcast',hole:start(course[0],'tee','amateur',event.pressure),card:[],field,events:[],shots:[],mainUsed:false,followUsed:false,moments:0,opportunity:null,manual};
 const delta=first.card[0]-course[0].par;
 if(!manual)return {...r,events:[{text:'Welcome to the '+event.name+'. '+course.length+' holes to make your mark.',type:'field',hole:1},{text:first.name+' posts '+round.scoreText(delta)+' through 1.',type:'field',hole:1}]};
 const short=event.pressure!=='championship'&&seedValue(seed,'short-round','live-v2')<.14;
 const director={version:original.DIRECTOR_VERSION,opening:seedValue(seed,'opener','live-v2')<.49,minimum:short?1:2,target:short?1:event.pressure==='championship'?3:2+Number(seedValue(seed,'target','live-v2')<.48),offers:[],beat:0,lastWasField:false,closing:false};
 return {...r,director,events:[{text:event.name+' · '+course.length+' holes. The first cards are starting to come in.',type:'field',hole:1,kind:'welcome'},{text:first.name+' opens with '+scoreName(delta)+'. '+round.scoreText(delta)+' through 1.',type:'field',hole:1,kind:'field-score',posts:[{id:first.id,thru:1}]}]};
}
export function replay(seed,profile,event,actions){
 if(!Array.isArray(actions)||actions.length>200)throw Error('Invalid round log');
 return actions.reduce(original.applyAction,newRound(seed,profile,event));
}
export function autoRound(seed,profile,event){let r=newRound(seed,profile,event,false);for(let i=0;i<200&&r.phase!=='finished';i++)r=round.applyAction(r,r.phase==='between'?'next':'advance');if(r.phase!=='finished')throw Error('Incomplete automatic round');return r}
