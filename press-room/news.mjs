// TIPTour News is a fictional public record, separate from private career dispatches.
// All reporting is derived from immutable official results or completed invitations.
import {goalProgress,currentAmbition} from '../career-director/stories.mjs';
import {tierLabel,activeEvent} from '../practice-standard/model.mjs';
import {seedValue} from '../collection/world.mjs';
export const NEWS_VERSION='1.0.0';
const place=r=>(r.tied?'T':'')+r.place;
const score=n=>n===0?'E':n>0?'+'+n:String(n);
const victory=r=>r.place===1&&!r.tied;
const pick=(c,ref,items)=>items[Math.floor(seedValue(c.seed,'press-room',ref)*items.length)];
export const activeAmbition=c=>{const g=currentAmbition(c);return g?.status==='active'?g:null};
export const eventAmbition=c=>{const g=activeAmbition(c);return g&&(g.kind!=='home'||activeEvent(c).location==='brackenwood')?g:null};
export function resultAmbition(c){
 if(c.phase!=='result'||!c.result)return null;
 const n=c.results.length,g=c.careerDirector.goals.find(g=>g.start<n&&g.end>=n&&g.season===c.result.season);
 if(!g)return null;
 const old=goalProgress({...c,results:c.results.slice(0,-1)},g),now=goalProgress(c,g);
 return old.status==='active'&&now.done>old.done?now:null;
}
export const newPress=c=>({version:NEWS_VERSION,fromResult:c.results.length,fromSeason:c.seasons.length,fromOpportunities:c.opportunities.length,articles:[]});
export function roundAngle(r,past){
 const tier=past.filter(x=>x.tier===r.tier);
 if(victory(r)&&!past.some(victory))return 'first-win';
 if(!tier.length)return 'debut';
 if(r.score<0&&!past.some(x=>x.score<0))return 'first-under-par';
 if(victory(r))return 'win';
 if(r.place===1)return 'shared-first';
 if(r.place<=3&&!tier.some(x=>x.place<=3))return 'first-podium';
 if(r.score<Math.min(...tier.map(x=>x.score)))return 'record';
 if(r.place<=3)return 'podium';
 if(tier.length>=2&&tier.slice(-2).every(x=>x.place<=5)&&r.place<=5)return 'form';
 if(tier.length>=2&&tier.at(-1).place>5&&tier.at(-2).place>5&&r.place<=5)return 'comeback';
 const rival=r.board.find(x=>x.id!=='player'&&Math.abs(x.relative-r.score)<=1&&tier.slice(-3).filter(p=>p.board.some(b=>b.id===x.id&&Math.abs(b.relative-p.score)<=1)).length>=2);
 if(rival)return 'rival';
 return 'round';
}
const question={
 'first-win':'What does your first outright win mean to you?',
 debut:'How did your debut in this series feel?',
 'first-under-par':'What does your first under-par round mean to you?',
 win:'How do you build on this victory?',
 'shared-first':'How do you feel about sharing first place?',
 'first-podium':'What does this first top-three finish mean for your season?',
 record:'How will you build on your best score in this series?',
 podium:'How do you feel about finishing in the top three?',
};
const answers=[
 {id:'steady',text:'One tournament at a time.'},
 {id:'confident',text:'I believe I can compete at this level.'},
 {id:'work',text:'There is still work to do.'}
];
export const interviewOptions=()=>answers.map(x=>({...x}));
function append(c,article){
 const p=c.pressRoom;
 if(p.articles.some(a=>a.id===article.id))throw Error('Article already published');
 return {...c,pressRoom:{...p,articles:[...p.articles,article]}};
}
export function observeRound(c){
 const r=c.results.at(-1),past=c.results.slice(0,-1),after=c.results.length,angle=roundAngle(r,past),last=c.pressRoom.articles.findLast(a=>a.interview!==null);
 const eligible=Object.hasOwn(question,angle)&&(!last||after-last.after>=4);
 return append(c,{id:'result-'+r.id,type:'result',ref:r.id,season:r.season,after,angle,interview:eligible?'pending':null});
}
export function observeInvitation(c,id){
 const o=c.opportunities.find(x=>x.id===id);
 if(o?.kind!=='invite'||o.status!=='completed')return c;
 return append(c,{id:'invitation-'+id,type:'invitation',ref:id,season:o.season,after:c.results.length,angle:'invitation',interview:null});
}
export function observeSeason(c){
 const s=c.seasons.at(-1);
 return append(c,{id:'season-'+s.season,type:'season',ref:s.season,season:s.season,after:c.results.length,angle:s.rank===1?'title':'season',interview:null});
}
export function observePromotion(before,c){
 if(before.tier===c.tier)return c;
 return append(c,{id:'promotion-'+c.season,type:'promotion',ref:c.season,season:c.season,after:c.results.length,angle:'promotion',interview:null});
}
export function pendingInterview(c){
 if(c.phase!=='result')return null;
 const a=c.pressRoom.articles.at(-1);
 return a?.type==='result'&&a.ref===c.result?.id&&a.interview==='pending'?{id:a.id,question:question[a.angle],options:interviewOptions()}:null;
}
export function answerInterview(c,id,choice){
 const i=pendingInterview(c);
 if(!i||i.id!==id||!(choice==='declined'||answers.some(a=>a.id===choice)))throw Error('This interview is no longer available.');
 return {...c,pressRoom:{...c.pressRoom,articles:c.pressRoom.articles.map(a=>a.id===id?{...a,interview:choice}:a)}};
}
export const closeInterview=c=>pendingInterview(c)?answerInterview(c,pendingInterview(c).id,'declined'):c;
export function report(c,a){
 const name=c.name;
 let headline,detail;
 if(a.type==='result'){
  const r=c.results[a.after-1],tier=tierLabel(r.tier),past=c.results.slice(0,a.after-1).filter(x=>x.tier===r.tier);
  const winner=r.board.find(x=>x.id!=='player'&&x.place===1);
  const rival=r.board.find(x=>x.id!=='player'&&Math.abs(x.relative-r.score)<=1&&past.slice(-3).filter(p=>p.board.some(b=>b.id===x.id&&Math.abs(b.relative-p.score)<=1)).length>=2);
  const headlines={
   'first-win':name+' claims first outright victory',
   debut:name+' makes '+tier+' debut',
   'first-under-par':name+' breaks par for the first time',
   win:pick(c,a.id,[name+' takes the title',name+' wins at '+r.event]),
   'shared-first':name+' shares first place',
   'first-podium':name+' earns first top three in this series',
   record:name+' sets a new series personal best',
   podium:pick(c,a.id,[name+' in the top three',name+' secures a top-three finish']),
   form:name+' builds a run of top-five finishes',
   comeback:name+' returns to the top five',
   rival:name+' and '+(rival?.name??'the field')+' finish close',
   round:pick(c,a.id,[name+' finishes '+place(r),r.event+' · round report',name+' records '+score(r.score)+' at '+r.event])
  };
  headline=headlines[a.angle];
  detail=place(r)+' at '+r.event+' · '+score(r.score)+' · '+r.points+' points.';
  if(a.angle==='rival'&&rival)detail+=' '+rival.name+' finished '+score(rival.relative)+'.';
  else if(r.place>1&&winner)detail+=' '+winner.name+' finished '+score(winner.relative)+'.';
 }else if(a.type==='invitation'){
  const o=c.opportunities.find(x=>x.id===a.ref);
  headline=name+' finishes '+place(o)+' at '+o.title;
  detail=score(o.score)+' in the invitational. The scheduled tour standings are unchanged.';
 }else if(a.type==='season'){
  const s=c.seasons.find(x=>x.season===a.ref);
  headline=s.rank===1?name+' wins the '+tierLabel(s.tier):name+' closes season '+s.season+' ranked #'+s.rank;
  detail=tierLabel(s.tier)+' · Final ranking #'+s.rank+' · '+s.points+' points.';
 }else{
  const t=c.schedules.find(x=>x.season===a.ref).tier;
  headline=name+' steps up to the '+tierLabel(t);
  detail='Season '+a.season+' opens a new competitive chapter.';
 }
 const quote=answers.find(x=>x.id===a.interview)?.text??null;
 return {...a,headline,detail,quote};
}
export const latestArticle=c=>{const a=c.pressRoom.articles.at(-1);return a?report(c,a):null};
export const newsArchive=c=>c.pressRoom.articles.slice().reverse().map(a=>report(c,a));
