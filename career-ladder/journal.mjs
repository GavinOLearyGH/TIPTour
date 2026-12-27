// TIPTour-original presentation and career journal. No dependencies on the
// reconstructed NSS code; no writes to tournament, training or scoring rules.
import {eventForResult} from './world.mjs';
import {seedValue} from '../impact/shots.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mean=ns=>ns.reduce((a,b)=>a+b,0)/ns.length;
const rounded=v=>Math.round(v*10)/10;
const place=r=>(r.tied?'T':'')+r.place;
const score=n=>n===0?'E':n>0?'+'+n:String(n);

// Expected placing uses only results that were known *before* the tournament.
// Rebase prior placements to current event field strength, with a neutral
// starter expectation for each tier. Ties use their mid-rank rather than
// implying every tied golfer beat the whole field. No change to official rank.
function midPlace(r){
 const n=r.board.filter(x=>x.place===r.place).length;
 return r.place+(Math.max(1,n)-1)/2;
}
export function performance(results){
 const byTier={local:[],regional:[],elite:[]};
 return results.map(r=>{
  const field=eventForResult(r).field,prior=byTier[r.tier]??[],history=prior.slice(-5);
  const base=history.length?mean(history.map(x=>x.mid-eventForResult(x).field*.25)):r.tier==='elite'?7:r.tier==='regional'?6:5;
  const expected=clamp(base+field*.25,1,8),mid=midPlace(r),delta=expected-mid;
  prior.push({...r,mid});
  return {id:r.id,season:r.season,tier:r.tier,event:r.event,place:r.place,tied:r.tied,score:r.score,expected:rounded(expected),delta:rounded(delta)};
 });
}
export function recentForm(c){
 // Current-tier results only: a promotion never drags club-tier expectations
 // into a new field. Recent four official events; optional invitations excluded.
 const recent=performance(c.results).filter(r=>r.tier===c.tier).slice(-4);
 const value=recent.length?rounded(mean(recent.map(r=>r.delta))):null;
 return {label:value===null?'Unrated':value>=1?'Strong':value<=-1?'Searching':'Steady',value,recent};
}

// A canonical identity is scoped to the competitive tier: the round engine
// deliberately reuses internal rival IDs for a differently named regional cast.
export function competitors(c,tier=c.tier){
 const rows=new Map();
 for(const result of c.results.filter(r=>r.tier===tier)){
  for(const r of result.board.filter(x=>x.id!=='player')){
   const id=tier+'-'+r.id,prior=rows.get(id)??{id,name:r.name,tier,meetings:0,ahead:0,behind:0,ties:0,wins:0,seasonWins:0,seasonPoints:0};
   const d=r.relative-result.score;
   rows.set(id,{...prior,meetings:prior.meetings+1,ahead:prior.ahead+(d>0?1:0),behind:prior.behind+(d<0?1:0),ties:prior.ties+(d===0?1:0),wins:prior.wins+(r.place===1?1:0),seasonWins:prior.seasonWins+(result.season===c.season&&r.place===1?1:0),seasonPoints:prior.seasonPoints+(result.season===c.season?r.points:0),lastPlace:r.place,lastTied:r.tied,lastScore:r.relative,lastEvent:result.event});
  }
 }
 return [...rows.values()].sort((a,b)=>b.seasonPoints-a.seasonPoints||b.seasonWins-a.seasonWins||b.wins-a.wins||a.id.localeCompare(b.id));
}
export const DISPATCH_KINDS=Object.freeze(['opportunity','recognition','development','recovery','field']);
export const DISPATCH_ROUTES=Object.freeze(['opportunities','journey','train','recovery','rivals']);
export const DISPATCH_STATUS=Object.freeze(['new','read','dismissed','expired']);
export const pendingDispatch=c=>(c.dispatches??[]).findLast(d=>d.status==='new')??null;
const expire=c=>({...c,dispatches:(c.dispatches??[]).map(d=>d.status==='new'?{...d,status:'expired'}:d)});
const candidate=(kind,title,detail,route,subject=null)=>({kind,title,detail,route,subject});
export function advanceJournal(c,offers=[]){
 // Called only after accepting a result (or entering a new season).
 // Every unread dispatch becomes history at the next scheduled result.
 const next=expire(c),n=c.results.length,r=c.results.at(-1),last=next.dispatches.at(-1);
 if(c.phase!=='home'||!r||last&&n-last.after<2)return next;
 const key=c.seed+'|journal|'+r.id;
 const prior=c.results.slice(0,-1),form=recentForm(c),candidates=[];
 const offer=offers.find(o=>!next.dispatches.some(d=>d.kind==='opportunity'&&d.subject===o.id));
 if(offer)candidates.push(candidate('opportunity',offer.title+' available',offer.kind==='challenge'?'Your club has offered a top-five challenge. Review the terms before your next tournament.':'A stronger field has invited you to compete. Review the entry cost and prize opportunity.','opportunities',offer.id));
 if(r.place===1&&!r.tied&&!prior.some(x=>x.place===1&&!x.tied))candidates.push(candidate('recognition','A first outright victory','You won '+r.event+'. Your first outright tournament victory is now in your career record.','journey','first-win'));
 else if(r.place<=3&&!prior.some(x=>x.place<=3))candidates.push(candidate('recognition','A first top-three finish','Your '+place(r)+' finish at '+r.event+' is a career milestone.','journey','first-top-three'));
 else if(r.tier==='regional'&&!prior.some(x=>x.tier==='regional'))candidates.push(candidate('recognition','Regional debut recorded','You completed your first regional event at '+r.event+'. Your next chapter is under way.','journey','regional-debut'));
 if(r.tier!==c.tier)candidates.push(candidate('recognition','A new competitive chapter','You have moved into the '+(c.tier==='elite'?'Elite Amateur Series':'Regional Series')+'. Your earlier results remain in your career history.','journey',c.tier+'-entry'));
 const winner=r.tier===c.tier&&r.board.find(x=>x.id!=='player'&&x.place===1);
 if(winner)candidates.push(candidate('field',winner.name+(winner.tied?' shares the victory':' wins the event'),winner.name+' finished '+score(winner.relative)+' at '+r.event+'. See how your recurring competitors are performing.','rivals',r.tier+'-'+winner.id));
 const close=r.tier===c.tier&&competitors(c).filter(x=>x.meetings>=2&&Math.abs(x.lastScore-r.score)<=1).sort((a,b)=>Math.abs(a.lastScore-r.score)-Math.abs(b.lastScore-r.score)||a.id.localeCompare(b.id))[0];
 if(close)candidates.push(candidate('field','A close contest with '+close.name,'Your last cards were '+score(r.score)+' and '+score(close.lastScore)+'. You have finished ahead '+close.ahead+' of '+close.meetings+' meetings, with '+close.ties+' ties.','rivals',close.id));
 if(c.energy<65)candidates.push(candidate('recovery','Recovery before the next event','You have '+c.energy+' energy after the last tournament. Consider the existing club recovery option before preparing again.','recovery'));
 if(form.label==='Searching'||r.place>=6)candidates.push(candidate('development','A session with your coach','Your recent finish was '+place(r)+' at '+r.event+'. Tom Callaghan suggests reviewing practice and coaching options before the next round.','train'));
 if(!candidates.length)return next;
 const major=candidates.find(x=>x.kind==='opportunity'||x.kind==='recognition');
 // A noteworthy eligible event takes priority. Routine events are seeded,
 // non-compulsory and separated by a minimum of two official finishes.
 if(!major&&last&&seedValue(key,'cadence')<.42)return next;
 const varied=candidates.filter(x=>x.kind!==last?.kind);
 const pool=varied.length?varied:candidates;
 const chosen=major&&major.kind!==last?.kind?major:pool[Math.floor(seedValue(key,'choice')*pool.length)];
 // Avoid repeating the same topic on successive notices, even when the
 // available pool is thin. Existing offers remain accessible from Career.
 if(chosen.kind===last?.kind)return next;
 const entry={id:'dispatch-'+n,after:n,season:r.season,resultId:r.id,...chosen,status:'new'};
 return {...next,dispatches:[...next.dispatches,entry]};
}
export function reviewDispatch(c,id,decision){
 const d=pendingDispatch(c);
 if(c.phase!=='home'||!d||d.id!==id||!['read','dismissed'].includes(decision))throw Error('This club update is no longer available.');
 return {...c,dispatches:c.dispatches.map(x=>x.id===id?{...x,status:decision}:x)};
}
export function closeOpportunityDispatch(c,id){
 return {...c,dispatches:(c.dispatches??[]).map(d=>d.status==='new'&&d.kind==='opportunity'&&d.subject===id?{...d,status:'read'}:d)};
}
