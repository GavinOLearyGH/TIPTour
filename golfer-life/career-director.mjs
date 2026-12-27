// Enrich the existing one-at-a-time journal with factual context.
// Uses the already seeded cadence and eligibility; never alters a round,
// grants resources, invents events or requires the player to read a notice.
import {recentForm,competitors} from '../career-ladder/journal.mjs';
import {SKILLS,offers} from '../career-ladder/model.mjs';
import {age,planOffer,clubSupport,coachBonus} from './life.mjs';
const skillName=k=>SKILLS.find(s=>s.id===k)?.name??'Golf';
const place=r=>(r.tied?'T':'')+r.place;
function rivalStreak(c){
 const last=c.results.filter(r=>r.tier===c.tier).slice(-3);if(last.length!==3)return null;
 const rows=competitors(c).filter(x=>last.every(r=>r.board.some(b=>c.tier+'-'+b.id===x.id&&b.relative<r.score)));
 return rows[0]??null;
}
export function contextualize(before,next){
 const d=next.dispatches?.at(-1),old=before.dispatches?.at(-1);
 if(!d||d.status!=='new'||d.id===old?.id||next.phase!=='home')return next;
 const r=next.results.at(-1),plan=planOffer(next),support=clubSupport(next.reputation),form=recentForm(next);
 let story=d;
 if(d.kind==='development'){
  if(plan.existing&&plan.existing.uses.length<4)story={...d,title:'Your specialist focus',detail:skillName(plan.existing.focus)+' is your season focus. '+(4-plan.existing.uses.length)+' enhanced sessions remain. Tom recommends a session if your energy allows.'};
  else if(plan.available)story={...d,title:'A specialist development opportunity',detail:'Tom recommends '+skillName(plan.focus).toLowerCase()+' after your recent '+place(r)+' finish. Review the optional '+plan.cost+'-credit plan in My Team, or train as usual.'};
  else story={...d,title:'Work on your next step',detail:'Your form is '+form.label.toLowerCase()+'. Tom suggests '+(plan.focus?skillName(plan.focus).toLowerCase()+' practice':'maintaining your game')+' if you have energy. '+(coachBonus(next.coach)?'Your coaching partnership improves earned coaching gains.':'Free practice is always an option.')};
 }else if(d.kind==='recovery')story={...d,title:'A quieter preparation week',detail:'You have '+next.energy+' energy after '+r.event+'. Rest at the club for free, or consider enhanced recovery if you want to invest in freshness.'};
 else if(d.kind==='field'){
  const rival=rivalStreak(next);
  if(rival)story={...d,title:'A familiar rival',subject:rival.id,detail:rival.name+' has finished ahead of you in your last three '+(next.tier==='local'?'club':next.tier==='regional'?'regional':'elite')+' events. You have led '+rival.ahead+' of '+rival.meetings+' meetings, with '+rival.ties+' ties.'};
 }else if(d.kind==='opportunity'){
  const o=offers(next).find(o=>o.id===d.subject);
  if(o?.kind==='invite'&&support)story={...d,title:'The club is behind you',detail:'Your reputation earns '+support+' credits of club support if you enter '+o.title+'. The '+o.cost+'-credit entry and energy cost still apply; support is returned after the event.'};
 }else if(d.kind==='recognition')story={...d,detail:d.detail+' Age '+age(next)+' · Season '+next.season+'.'};
 // Suppress a repeated routine notice; major offers/milestones remain accessible.
 if(!['opportunity','recognition'].includes(story.kind)&&next.dispatches.slice(0,-1).slice(-5).some(x=>x.title===story.title&&x.detail===story.detail))
  return {...next,dispatches:next.dispatches.slice(0,-1)};
 return {...next,dispatches:[...next.dispatches.slice(0,-1),story]};
}
