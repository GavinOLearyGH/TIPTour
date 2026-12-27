import * as m from './model.mjs';
import * as storage from './storage.mjs';
import {renderGolfSymbol} from '../vendor/tipcore-0.7.0/golf-symbols/1.0.0/index.mjs';

const main=document.querySelector('#main'),announce=document.querySelector('#announce');
const photo='../assets/first-tee.webp';
let store;try{store=window.localStorage}catch{}
let initial=storage.read(store),c=initial.career,raw=initial.raw,mode=initial.status,screen='home',notice='',error='',confirmReset=false,trainingMode='practice';
const esc=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const score=n=>n===0?'E':n>0?'+'+n:String(n),place=x=>(x.tied?'T':'')+x.place;
const button=(action,label,cls='',disabled=false,extra='')=>'<button type="button" data-action="'+action+'" class="'+cls+'" '+(disabled?'disabled ':'')+extra+'>'+esc(label)+'</button>';
// Small navigation marks are original UI icons; golf positions use the pinned TIPCore library.
const icons={
 train:'<path d="M4 19 18 5M12 5h6v6"/><circle cx="6" cy="17" r="3"/>',
 recovery:'<path d="M3 12h4l3-7 4 14 3-7h4"/><path d="M5 4h14v16H5z" opacity=".2"/>',
 bag:'<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M9 8V5h6v3M4 12h16M12 12v3"/>',
 team:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M17 14a4 4 0 0 1 4 4v2"/>',
 tour:'<path d="M8 3h8v5c0 4-2 6-4 6S8 12 8 8V3ZM8 5H4v2a5 5 0 0 0 4 5M16 5h4v2a5 5 0 0 1-4 5M12 14v4M8 21h8M9 18h6"/>',
 career:'<path d="M4 20V5M4 20h16M7 16l4-5 4 2 5-7"/><path d="M16 6h4v4"/>'
};
const icon=id=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
const stat=(label,value,extra='')=>'<div class="stat"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+extra+'</div>';
const progress=(value,label)=>'<progress aria-label="'+esc(label)+'" value="'+value+'" max="100"></progress>';
const sectionHead=(title,sub='')=>'<div class="section-head"><div class="line"><h1>'+esc(title)+'</h1>'+button('go:home','‹ My Golfer','back')+'</div>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>';
const banner=()=>error?'<div role="alert" class="message error">'+esc(error)+'</div>':notice&&!['train','recovery','bag'].includes(screen)?'<div role="status" class="message">'+esc(notice)+'</div>':'';
const feedback=fallback=>'<div class="inline-feedback" role="status">'+esc(notice||fallback)+'</div>';
const compactBalances=()=>'<div class="compact-balances"><div><span>Energy</span><strong>'+c.energy+'%</strong>'+progress(c.energy,'Energy')+'</div><div><span>Credits</span><strong>'+c.credits.toLocaleString('en-US')+'</strong></div></div>';
const levelChip=()=>{const l=m.careerLevel(c);return '<div class="level-chip"><strong>Level '+l.level+'</strong>'+progress(l.progress,'Career experience')+'<small>'+l.progress+'/100 XP</small></div>'};
const skillRows=()=>m.SKILLS.map(k=>'<div class="ability-row"><span data-symbol="'+k.symbol+'" aria-hidden="true"></span><div><div class="line"><b>'+esc(k.name)+'</b><span>'+Number(c.skills[k.id].toFixed(1))+'</span></div>'+progress(c.skills[k.id],k.name)+'</div></div>').join('');
const careerStrip=()=>'<div class="stats">'+stat('Ability',m.ability(c),'<small> / 100</small>')+stat('Energy',c.energy+'%',progress(c.energy,'Energy'))+stat('Credits',c.credits.toLocaleString('en-US'))+'</div>';
const header=()=>'<div class="identity"><div><p class="eyebrow">Season '+c.season+' · '+esc(m.tierLabel(c.tier))+'</p><h1>'+esc(c.name)+'</h1><p class="muted">Brackenwood Golf Club</p></div>'+levelChip()+'</div>';
function start(){return '<section class="welcome"><img src="'+photo+'" alt="Golfer on a golf course"><div class="welcome-copy"><p class="eyebrow">Your golfing career</p><h1>Every golfer starts somewhere.</h1><p>Join your club, develop your game and earn your place on tour.</p></div></section><form id="start-form" class="panel start-form"><label for="golfer-name">Golfer name</label><input id="golfer-name" name="name" maxlength="24" required autocomplete="off" placeholder="Your name"><div class="starter-info"><b>Brackenwood Golf Club</b><span>Starter bag · 200 virtual credits · Club amateur series</span></div><button type="submit" class="primary">Create golfer</button></form><p class="footnote">Development preview: training and events are simulated. Playing moments will return in a later release.</p>'}
function home(){
 const event=m.activeEvent(c),tiles=[['train','Training','Develop your game'],['recovery','Recovery',m.energyLabel(c.energy)],['bag','My Bag',m.BAG.filter(b=>c.bag[b.id]).length+' upgrades'],['team','My Team','Club & coach'],['tour','Tour','Event '+(c.event+1)+' of 8'],['career','Career',m.records(c).events+' events played']];
 return '<div class="home">'+header()+careerStrip()+'<section class="next-event"><div class="event-image"></div><div class="event-info"><p class="eyebrow">Next event · '+(c.event+1)+' of '+m.CALENDAR.length+'</p><h2>'+esc(event.name)+'</h2><p>9 holes · '+esc(event.conditions)+'</p>'+button('go:event','Tournament day →','primary')+'</div></section><nav aria-label="My Golfer destinations" class="destinations">'+tiles.map(([id,label,sub])=>'<button data-action="go:'+id+'" class="tile">'+icon(id)+'<span><b>'+label+'</b><small>'+esc(sub)+'</small></span><span class="chevron" aria-hidden="true">›</span></button>').join('')+'</nav><section class="news"><span class="news-dot"></span><div><h2>Club news</h2><p>'+esc(c.news)+'</p></div></section><div class="home-foot"><button class="text-button" data-action="go:abilities">View golfing abilities</button><span>Career preview</span></div></div>';
}
function train(){
 const coach=trainingMode==='coach',action=coach?'coach':'practice',cost=coach?m.coachingCost(c)+' credits · 12 energy':'16 energy · free';
 const latest=c.period.sessions.at(-1);
 return sectionHead('Training')+compactBalances()+'<div class="mode-switch" role="group" aria-label="Training mode">'+button('mode:practice','Practice','mode '+(!coach?'selected':''),false,'aria-pressed="'+(!coach)+'"')+button('mode:coach','Coaching','mode '+(coach?'selected':''),false,'aria-pressed="'+coach+'"')+'</div><div class="line compact-note"><span>'+cost+'</span><span>Simulated</span></div><section class="compact-list" aria-label="Training disciplines">'+m.SKILLS.map(k=>{const gain=latest?.skill===k.id?'<small class="gain">+'+latest.gain+'</small>':'';return '<div class="compact-row training"><span class="skill-symbol" data-symbol="'+k.symbol+'"></span><div class="row-body"><div class="line"><b>'+esc(k.name)+'</b><span class="skill-value">'+gain+' '+Number(c.skills[k.id].toFixed(1))+'</span></div>'+progress(c.skills[k.id],k.name)+'</div>'+button(action+':'+k.id,coach?'Coach':'Train','row-action',!m.available(c,action,k.id),'aria-label="'+(coach?'Coach ':'Train ')+esc(k.name)+'"')+'</div>'}).join('')+'</section>'+feedback(latest?(latest.action==='coach'?'Coaching':'Practice')+' complete · '+m.SKILLS.find(k=>k.id===latest.skill).name+' +'+latest.gain:'Manage energy before the next event.');
}
function recovery(){
 const e=m.activeEvent(c);
 return sectionHead('Recovery')+'<section class="panel compact-energy"><div class="line"><div><span class="muted">Energy</span><h2>'+m.energyLabel(c.energy)+'</h2></div><strong class="large-number">'+c.energy+'%</strong></div>'+progress(c.energy,'Current energy')+'</section><section class="compact-list"><div class="compact-row"><span class="gear-icon">'+icon('recovery')+'</span><div class="row-body"><b>Rest at the club</b><small>Free · up to '+m.REST_GAIN+' energy</small></div>'+button('rest',c.period.recovered?'Done':c.energy===100?'Full':'Rest','row-action',!m.available(c,'rest'))+'</div></section>'+feedback(c.period.recovered?'Recovery complete for this event.':'One recovery opportunity before each event.')+'<section class="panel compact-next"><p class="eyebrow">Next tournament</p><h2>'+esc(e.name)+'</h2><p class="muted">'+esc(e.conditions)+' · 9 holes</p></section>';
}
function bag(){
 const l=m.careerLevel(c);
 return sectionHead('My Bag')+'<div class="compact-balances"><div><span>Credits</span><strong>'+c.credits.toLocaleString('en-US')+'</strong></div><div><span>Career level</span><strong>'+l.level+'</strong>'+progress(l.progress,'Career experience')+'</div></div><section class="compact-list" aria-label="Equipment upgrades">'+m.BAG.map(item=>{const equipped=m.equipped(c,item),next=m.nextUpgrade(c,item);return '<div class="compact-row equipment"><span class="gear-icon">'+icon('bag')+'</span><div class="row-body"><b>'+esc(item.name)+' · '+esc(equipped.name)+'</b><small>'+ (next?'Next: '+esc(next.name)+' · +'+next.bonus+' bonus'+(l.level<next.level?' · '+next.cost+'c':''):'Tour equipment equipped · +'+equipped.bonus+' bonus')+'</small></div>'+(next?button('buy:'+item.id,l.level<next.level?'Lvl '+next.level:'Buy '+next.cost,'row-action gear-action',!m.available(c,'buy',item.id),'aria-label="Buy '+esc(next.name)+' for '+next.cost+' credits"'):'<span class="tag">Max</span>')+'</div>'}).join('')+'</section>'+feedback('Upgrades replace equipment; bonuses do not stack.')+'<details class="panel compact-details"><summary>Equipment progression</summary>'+m.BAG.map(item=>'<div class="line row"><b>'+esc(item.name)+'</b><span>'+m.equipmentTiers(item).slice(1).map(t=>'L'+t.level+' · '+t.cost).join(' / ')+'</span></div>').join('')+'</details>';
}
function team(){return sectionHead('My Team')+compactBalances()+'<section class="compact-list"><div class="compact-row team-row"><span class="gear-icon">'+icon('team')+'</span><div class="row-body"><div class="line"><b>Brackenwood Golf Club</b><strong>'+c.reputation+'</strong></div>'+progress(c.reputation,'Club reputation')+'<small>Home club · reputation</small></div></div><div class="compact-row team-row"><span class="gear-icon">'+icon('train')+'</span><div class="row-body"><div class="line"><b>Tom Callaghan</b><strong>'+c.coach+'</strong></div>'+progress(c.coach,'Coaching relationship')+'<small>Club coach · '+(c.coach>=20?'50-credit sessions':'discount at 20')+'</small></div>'+button('go:coach','Coach','row-action')+'</div></section><section class="panel compact-next"><h2>Club news</h2><p>'+esc(c.news)+'</p></section>'}
function standings(){
 const rows=m.standings(c);
 return '<div class="table-wrap"><table><thead><tr><th scope="col">Pos.</th><th scope="col">Golfer</th><th scope="col">Pts</th><th scope="col">Wins</th></tr></thead><tbody>'+rows.map(r=>'<tr class="'+(r.id==='player'?'player':'')+'"><td>'+r.rank+'</td><td>'+esc(r.id==='player'?c.name:r.name)+'</td><td>'+r.points+'</td><td>'+r.wins+'</td></tr>').join('')+'</tbody></table></div>';
}
function tour(){const e=m.activeEvent(c);return sectionHead('Tour')+'<section class="panel compact-next"><p class="eyebrow">Next event · '+(c.event+1)+' of '+m.CALENDAR.length+' · Season '+c.season+'</p><div class="line"><div><h2>'+esc(e.name)+'</h2><p class="muted">'+esc(e.conditions)+'</p></div>'+button('go:event','Play','row-action')+'</div></section><section class="panel compact-table"><h2>Tour standings</h2>'+standings()+'</section><details class="panel compact-details"><summary>Full tournament calendar</summary>'+m.CALENDAR.map((e,i)=>{const r=c.results.find(r=>r.season===c.season&&r.index===i),event=i===c.event;return '<div class="calendar-row '+(event?'current':'')+'"><span class="calendar-index">'+(i+1)+'</span><div><b>'+esc(i===c.event?m.activeEvent(c).name:c.tier==='regional'?(i===0?'Regional Open':i===7?'Regional Championship':'Regional '+e.name):e.name)+'</b><small>'+esc(e.conditions)+'</small></div><span>'+(r?place(r)+' · '+score(r.score):event?'Next':'—')+'</span></div>'}).join('')+'</details>'}
function career(){
 const r=m.records(c),l=m.careerLevel(c);
 return sectionHead('Career')+'<section class="panel compact-next"><div class="line"><div><p class="eyebrow">'+esc(m.tierLabel(c.tier))+'</p><h2>'+esc(l.title)+'</h2></div>'+levelChip()+'</div><p class="muted">'+(l.level<3?'Level 3 unlocks performance equipment.':l.level<5?'Level 5 unlocks tour equipment.':'All equipment tiers unlocked.')+'</p></section><section class="panel"><h2>'+esc(c.name)+'</h2><div class="stats">'+stat('Events',r.events)+stat('Wins',r.wins)+stat('Top 3',r.top3)+'</div><div class="line row"><span>Virtual career earnings</span><b>'+r.earnings+'</b></div><div class="line row"><span>Best round</span><b>'+ (r.best===null?'—':score(r.best))+'</b></div><div class="line row"><span>Reputation</span><b>'+c.reputation+'/100</b></div></section><details class="panel compact-details"><summary>Golfing abilities</summary>'+skillRows()+'</details><details class="panel compact-details"><summary>Career history</summary>'+(c.seasons.length?c.seasons.map(s=>'<div class="line row"><span>Season '+s.season+' · '+esc(m.tierLabel(s.tier))+'</span><b>#'+s.rank+' · '+s.points+'pts</b></div>').join(''):'<p class="muted">Your season records appear after the final event.</p>')+'</details><section class="panel settings compact-next"><h2>Career settings</h2>'+(confirmReset?'<p>Start a new golfer? This clears only your TIPTour golfer career on this device.</p><div class="action-row">'+button('reset','Start over','danger')+button('cancel-reset','Keep career','secondary')+'</div>':button('confirm-reset','Start a new golfer','text-button'))+'<a href="../career/">Earlier shot and career prototype</a></section>';
}
function abilities(){return sectionHead('Golfing abilities','Permanent development, not temporary form.')+'<section class="panel">'+skillRows()+button('go:train','Visit training','primary')+'</section>'}
function event(){
 const e=m.activeEvent(c);
 return sectionHead('Tournament day')+'<section class="next-event compact-event"><div class="event-image"></div><div class="event-info"><p class="eyebrow">Season '+c.season+' · Event '+(c.event+1)+' of '+m.CALENDAR.length+'</p><h2>'+esc(e.name)+'</h2><p>9 holes · '+esc(e.conditions)+'</p></div></section>'+compactBalances()+'<section class="compact-list"><div class="compact-row"><span class="gear-icon">'+icon('train')+'</span><div class="row-body"><b>Training</b><small>'+c.period.sessions.length+' completed</small></div>'+button('go:train','View','row-action')+'</div><div class="compact-row"><span class="gear-icon">'+icon('recovery')+'</span><div class="row-body"><b>Recovery</b><small>'+ (c.period.recovered?'Complete':m.energyLabel(c.energy))+'</small></div>'+button('go:recovery','View','row-action')+'</div></section><section class="panel compact-next preview-note"><h2>Simulated tournament</h2><p>Your golfer plays the event automatically in this career preview.</p>'+button('simulate','Simulate tournament','primary')+'</section>';
}
function result(){
 const x=c.result;
 const feedback=x.place===1?'An outstanding finish.':x.place<=3?'A strong result.':'Another competition in the books.';
 return '<section class="panel result"><p class="eyebrow">'+esc(x.event)+' · Simulated result</p><h1>'+feedback+'</h1><div class="stats">'+stat('Finish',place(x))+stat('Score',score(x.score))+stat('Credits','+'+x.credits)+'</div><p>'+x.points+' season points · Reputation +'+x.reputation+' · XP +'+m.rewardXP(x)+'</p><div class="line level-result"><b>'+esc(c.news)+'</b>'+levelChip()+'</div>'+button('return',c.event===m.CALENDAR.length-1?'Review season':'Return to My Golfer','primary')+'</section><section class="panel compact-table"><h2>Final leaderboard</h2><table><thead><tr><th>Pos.</th><th>Golfer</th><th>Score</th></tr></thead><tbody>'+x.board.map(r=>'<tr class="'+(r.id==='player'?'player':'')+'"><td>'+place(r)+'</td><td>'+esc(r.id==='player'?c.name:r.name)+'</td><td>'+score(r.relative)+'</td></tr>').join('')+'</tbody></table></section><details class="panel"><summary>Scorecard</summary>'+x.card.map(h=>'<div class="line row"><span>Hole '+h.hole+' · Par '+h.par+'</span><b>'+h.strokes+'</b></div>').join('')+'</details>';
}
function season(){
 const s=c.seasons.at(-1);
 return '<section class="panel result"><p class="eyebrow">Season '+s.season+' complete</p><h1>Your next chapter</h1><div class="stats">'+stat('Ranking','#'+s.rank)+stat('Points',s.points)+stat('Wins',s.wins)+'</div><p>'+(s.promoted?'You earned an invitation to the Regional Series.':'Your ability, bag, credits and career record carry forward.')+'</p>'+(s.promoted?button('season:regional','Accept regional invitation','primary'):'')+button('season:'+c.tier,'Begin season '+(c.season+1),s.promoted?'secondary':'primary')+'</section><section class="panel"><h2>Final standings</h2>'+standings()+'</section>';
}
const views={home,train,recovery,bag,team,tour,career,abilities,event};
function render(focus=false){
 if(mode==='invalid'&&!c){main.innerHTML='<section class="panel"><h1>Career save needs attention</h1><p>This golfer save could not be loaded.</p>'+button('reset','Create a fresh golfer','primary')+'</section>';return}
 main.dataset.screen=c&&c.phase==='home'?screen:c?.phase||'start';
 main.innerHTML=(mode==='unavailable'?'<div class="message">Storage unavailable. This is a temporary career.</div>':'')+banner()+(!c?start():c.phase==='result'?result():c.phase==='season'?season():(views[screen]||home)());
 for(const elm of main.querySelectorAll('[data-symbol]')){const sym=renderGolfSymbol(elm.dataset.symbol);elm.replaceChildren(sym)}
 if(focus){window.scrollTo(0,0);main.focus({preventScroll:true})}
}
function update(next,focus=false){try{if(mode!=='unavailable')raw=storage.commit(store,next,raw);c=next;error='';render(focus);announce.textContent=c.news}catch(e){error=e.message;render()}}
function reset(){try{if(mode!=='unavailable')storage.reset(store,raw);raw=null;c=null;screen='home';mode=mode==='unavailable'?'unavailable':'empty';confirmReset=false;error='';notice='';render(true)}catch(e){error=e.message;render()}}
main.addEventListener('submit',ev=>{if(ev.target.id!=='start-form')return;ev.preventDefault();try{const name=new FormData(ev.target).get('name');const seed=globalThis.crypto?.randomUUID?.()||'golfer-'+Date.now();screen='home';update(m.createGolfer(name,seed),true)}catch(e){error=e.message;render()}});
main.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;
 const [a,id]=b.dataset.action.split(':');notice='';error='';
 try{
  if(a==='go'){if(id==='coach'){screen='train';trainingMode='coach'}else screen=id;confirmReset=false;render(true);return}
  if(a==='mode'&&['practice','coach'].includes(id)){trainingMode=id;render();return}
  if(a==='reset'){reset();return}
  if(a==='confirm-reset'||a==='cancel-reset'){confirmReset=a==='confirm-reset';render();return}
  if(!c)return;
  if(a==='practice'||a==='coach'){const next=m.develop(c,a,id);notice=next.news;update(next);return}
  if(a==='rest'){const next=m.recover(c);notice=next.news;update(next);return}
  if(a==='buy'){const next=m.buy(c,id);notice=next.news;update(next);return}
  if(a==='simulate'){b.disabled=true;screen='home';update(m.simulate(c),true);return}
  if(a==='return'){screen='home';update(m.returnHome(c),true);return}
  if(a==='season'){screen='home';update(m.nextSeason(c,id),true);return}
 }catch(err){error=err.message;render()}
});
render();
