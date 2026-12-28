// A narrative observer of the existing career, never a source of gameplay awards.
import * as prior from '../player-journey/model.mjs';
import {seedValue} from '../collection/world.mjs';
export const STORY_VERSION='1.0.0';
export const GOALS=['top-five','momentum','putts','rival','home','under-par'];
export const SPEAKERS={club:'Brackenwood Golf Club',coach:'Tom Callaghan',rival:'Tour rivals',career:'Career journal'};
const sameTier=c=>c.results.filter(r=>r.tier===c.tier);
const place=r=>(r.tied?'T':'')+r.place;
const score=n=>n===0?'E':n>0?'+'+n:String(n);
const wins=rs=>rs.filter(r=>r.place===1&&!r.tied).length;
const skillName=id=>prior.SKILLS.find(k=>k.id===id)?.name??'Golf';
export const project=c=>{const {careerDirector,...p}=c;return {...p,version:prior.VERSION}};
export function newDirector(c){
 return {version:STORY_VERSION,fromResult:c.results.length,fromSeason:c.seasons.length,goals:[],stories:[]};
}
// Select a familiar, genuinely close opponent using five actual cards in this
// tier. The identity is scoped to the tier; a promotion never merges rivals.
export function featuredRival(c){
 const recent=sameTier(c).slice(-5);if(recent.length<2)return null;
 const rows=prior.competitors(c).map(x=>{
  const meetings=recent.flatMap(r=>r.board.filter(b=>c.tier+'-'+b.id===x.id).map(b=>({delta:b.relative-r.score})));
  return {...x,recent:meetings.length,close:meetings.filter(r=>Math.abs(r.delta)<=1).length,recentAhead:meetings.filter(r=>r.delta>0).length,recentBehind:meetings.filter(r=>r.delta<0).length,recentTies:meetings.filter(r=>r.delta===0).length,gap:meetings.reduce((n,r)=>n+Math.abs(r.delta),0)};
 }).filter(x=>x.recent>=2);
 return rows.sort((a,b)=>b.close-a.close||a.gap-b.gap||a.id.localeCompare(b.id))[0]??null;
}
export function goalText(g){
 switch(g.kind){
 case 'top-five':return {title:'Finding your feet',detail:'Finish in the top five in an official event.'};
 case 'momentum':return {title:'Building momentum',detail:'Record '+g.target+' top-five finishes.'};
 case 'putts':return {title:'Finding your touch',detail:'Hole two putts yourself in featured moments.'};
 case 'rival':return {title:'A familiar rival',detail:'Finish ahead of '+g.subject.name+' in an official event.'};
 case 'home':return {title:'Home advantage',detail:'Finish in the top five at Brackenwood.'};
 case 'under-par':return {title:'A scoring breakthrough',detail:'Finish an official round under par.'};
 default:throw Error('Unknown ambition');
 }
}
export function goalProgress(c,g){
 const results=c.results.slice(g.start,g.end),ids=new Set(results.map(r=>r.id));
 let value=0;
 if(g.kind==='putts')value=c.playerJourney.rounds.filter(r=>ids.has(r.id)).reduce((n,r)=>n+r.shots.filter(s=>s.source==='manual'&&s.skill==='putt'&&s.holed).length,0);
 else if(g.kind==='rival')value=results.filter(r=>r.board.some(b=>r.tier+'-'+b.id===g.subject.id&&b.relative>r.score)).length;
 else if(g.kind==='under-par')value=results.filter(r=>r.score<0).length;
 else if(g.kind==='home')value=results.filter(r=>r.location==='brackenwood'&&r.place<=5).length;
 else value=results.filter(r=>r.place<=5).length;
 const done=Math.min(g.target,value),remaining=Math.max(0,g.end-c.results.length);
 return {...g,...goalText(g),done,remaining,status:done===g.target?'achieved':remaining?'active':'closed'};
}
export function currentAmbition(c){
 const g=c.careerDirector.goals.at(-1);
 return g?.season===c.season?goalProgress(c,g):null;
}
export function ambitionHistory(c){return c.careerDirector.goals.map(g=>goalProgress(c,g))}
export function ensureAmbition(c){
 if(c.phase!=='home')return c;
 const ledger=c.careerDirector,n=c.results.length,prev=ledger.goals.at(-1);
 if(prev&&n<prev.end)return c;
 const remaining=prior.calendarFor(c).length-c.event;if(remaining<=0)return c;
 const window=Math.min(3,remaining),recent=sameTier(c),rival=featuredRival(c);
 const candidates=[];
 const add=(kind,target=1,subject=null)=>candidates.push({kind,target,subject});
 add('top-five');
 if(recent.some(r=>r.place<=5)&&window>=2)add('momentum',2);
 if(recent.some(r=>r.score<0)||recent.length>=3)add('under-par');
 if(window>=2&&c.playerJourney.rounds.slice(-5).some(r=>r.shots.some(s=>s.skill==='putt'&&s.source==='manual'&&s.holed)))add('putts',2);
 if(rival&&rival.close>=1)add('rival',1,{id:rival.id,name:rival.name});
 if(prior.calendarFor(c).slice(c.event,c.event+window).some(e=>e.location==='brackenwood'))add('home');
 // A first event in a new tier has an accessible goal. Later choose without
 // repeating the last two goal types whenever another eligible type exists.
 const avoided=ledger.goals.slice(-2).map(x=>x.kind);
 const varied=candidates.filter(x=>!avoided.includes(x.kind)),pool=varied.length?varied:candidates;
 const lastUsed=k=>ledger.goals.findLastIndex(x=>x.kind===k);
 const oldest=Math.min(...pool.map(x=>lastUsed(x.kind))),fresh=pool.filter(x=>lastUsed(x.kind)===oldest);
 const choice=recent.length===0||!prev&&recent.length<2?candidates[0]:fresh[Math.floor(seedValue(c.seed,'life-goal',c.season,n)*fresh.length)];
 const goal={id:'ambition-'+n,season:c.season,tier:c.tier,start:n,end:n+window,...choice};
 return {...c,careerDirector:{...ledger,goals:[...ledger.goals,goal]}};
}
const candidate=(kind,subject,speaker,title,detail,route,major=false)=>({kind,subject,speaker,title,detail,route,major});
const closeOld=stories=>stories.map(s=>s.status==='new'?{...s,status:'expired'}:s);
function appendStory(c,chosen,origin){
 const l=c.careerDirector,stories=closeOld(l.stories);
 if(!chosen)return {...c,careerDirector:{...l,stories}};
 const {major,...story}=chosen,n=c.results.length;
 return {...c,careerDirector:{...l,stories:[...stories,{...story,id:origin==='season'?'career-season-'+c.season:'career-result-'+n,after:n,season:c.season,tier:c.tier,resultId:c.results.at(-1)?.id??null,status:'new'}]}};
}
export function observeRound(before,c){
 const r=c.results.at(-1),past=c.results.slice(0,-1),n=c.results.length,l=c.careerDirector,old=l.stories.at(-1),candidates=[];
 const add=(...args)=>candidates.push(candidate(...args));
 const totalWins=wins(c.results),oldWins=wins(past);
 if(totalWins>oldWins&&[1,5,10,25,50,100].includes(totalWins))add('recognition','wins-'+totalWins,'club',totalWins===1?'Your first outright victory':totalWins+' outright victories','Your victory at '+r.event+' is number '+totalWins+' in your career. Brackenwood has another reason to celebrate.','journey',true);
 if(!past.some(x=>x.tier===r.tier))add('recognition','debut-'+r.tier,'club','Your '+prior.tierLabel(r.tier)+' debut','Brackenwood has your first card in this tier: '+place(r)+' at '+r.event+'. This starts a new chapter.','journey',true);
 if(r.score<0&&!past.some(x=>x.score<0))add('recognition','first-under-par','club','Your first under-par card','You finished '+score(r.score)+' at '+r.event+'. A first competitive round below par.','journey',true);
 for(const level of [25,60,100])if(before.reputation<level&&c.reputation>=level)add('recognition','club-'+level,'club','Recognition at your home club','Your club reputation has reached '+c.reputation+'/100 following '+r.event+'. '+(prior.clubSupport(c.reputation)?'Eligible optional invitations now receive '+prior.clubSupport(c.reputation)+' credits of club support.':'Your competitive record is growing.'),'team',true);
 const g=l.goals.at(-1);if(g){
  const current=goalProgress(c,g),previous=goalProgress(before,g);
  if(current.status==='achieved'&&previous.status!=='achieved')add('ambition',g.id,'career',current.title+' · achieved',current.detail+' Completed during '+r.event+'.','journey',!l.goals.slice(0,-1).some(x=>x.kind===g.kind&&goalProgress(before,x).status==='achieved'));
 }
 const recent=sameTier(c),rival=featuredRival(c),last=recent.slice(-3);
 if(rival&&rival.close>=1){
  const b=r.board.find(b=>r.tier+'-'+b.id===rival.id);
  if(b&&Math.abs(b.relative-r.score)<=1)add('rival',rival.id,'rival',rival.name+' is a familiar opponent','At '+r.event+', you scored '+score(r.score)+' and '+rival.name+' '+score(b.relative)+'. You have finished ahead in '+rival.ahead+' of '+rival.meetings+' meetings, with '+rival.ties+' ties.','rivals');
 }
 const focus=prior.recommendation(c),sessions=before.period.sessions,session=sessions.at(-1);
 if(session&&Number(session.gain)>0)add('coach','session-'+session.skill,'coach','Tom sees your work','You invested in '+skillName(session.skill).toLowerCase()+' before '+r.event+' (+'+session.gain+' ability). Your latest finish was '+place(r)+'. Keep developing if your energy allows.','train');
 if(focus?.source)add('coach','focus-'+focus.skill,'coach','Tom’s tournament feedback',skillName(focus.skill)+': '+focus.detail+'. A practice session is an option before your next event.','train');
 if(c.energy<55)add('recovery','low-energy','coach','A quieter preparation period','You have '+c.energy+'% energy after '+r.event+'. Tom suggests resting before preparing again. Free recovery remains available.','recovery');
 if(last.length===3&&last.every(x=>x.place<=5))add('form','top-five-run','club','A steady run of results','Three consecutive top-five finishes in the '+prior.tierLabel(c.tier)+'. Your career is gathering momentum.','journey');
 const seen=l.stories.slice(-4);
 const major=candidates.find(x=>x.major&&!l.stories.some(s=>s.subject===x.subject&&s.kind===x.kind));
 const routine=candidates.filter(x=>!x.major&&!seen.some(s=>s.kind===x.kind&&s.subject===x.subject)&&x.kind!==old?.kind);
 // At most one result story; routine updates are separated by at least two results and cannot repeat a recent topic. No forced interruption.
 const lastKind=k=>l.stories.findLastIndex(s=>s.kind===k),oldest=Math.min(...routine.map(s=>lastKind(s.kind))),fresh=routine.filter(s=>lastKind(s.kind)===oldest);
 const selected=major??(fresh.length&&(!old||n-old.after>=2)&&seedValue(c.seed,'career-story',r.id)>=.18?fresh[Math.floor(seedValue(c.seed,'career-choice',r.id)*fresh.length)]:null);
 return appendStory(c,selected,'result');
}
export function observeSeason(before,c){
 const s=before.seasons.at(-1),promoted=c.tier!==before.tier,rs=before.results.filter(r=>r.season===s.season),priorTitle=before.seasons.slice(0,-1).some(x=>x.tier===s.tier&&x.rank===1);
 const title=promoted?'A new competitive chapter':s.rank===1?(priorTitle?'Another season championship':'Your first title in this tier'):'A new season awaits';
 const detail='Season '+s.season+' finished #'+s.rank+' with '+wins(rs)+' outright '+(wins(rs)===1?'win':'wins')+'. '+(promoted?'You accepted the '+prior.tierLabel(c.tier)+' invitation.':'Your golfer, equipment and record carry into season '+c.season+'.');
 return appendStory(c,candidate('chapter','season-'+c.season,'club',title,detail,'journey',true),'season');
}
export function pendingStory(c){return c.careerDirector.stories.findLast(s=>s.status==='new')??null}
export function pendingUpdate(c){
 const old=prior.pendingDispatch(c),latest=c.careerDirector.stories.at(-1);
 if(old?.kind==='opportunity')return old; // never obscure an actionable offer
 if(latest?.status==='new')return latest;
 // A reviewed director update must not expose a second routine card from
 // the same result; the original notice is still retained in journal history.
 if(old&&latest?.after===old.after)return null;
 return old;
}
export function reviewStory(c,id,decision){
 const story=pendingStory(c);
 if(c.phase!=='home'||!story||story.id!==id||pendingUpdate(c)?.id!==id||!['read','dismissed'].includes(decision))throw Error('This career update is no longer available.');
 return {...c,careerDirector:{...c.careerDirector,stories:c.careerDirector.stories.map(s=>s.id===id?{...s,status:decision}:s)}};
}
export function journalHistory(c){
 const active=pendingUpdate(c);
 return [...c.dispatches,...c.careerDirector.stories].filter(s=>s.id!==active?.id).sort((a,b)=>b.after-a.after||b.season-a.season||b.id.localeCompare(a.id));
}
export const storySpeaker=s=>SPEAKERS[s.speaker]??'Club journal';
export function seasonStorySummary(c,season=c.season){
 const goals=ambitionHistory(c).filter(g=>g.season===season);return {achieved:goals.filter(g=>g.status==='achieved').length,total:goals.length};
}
