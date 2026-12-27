import * as m from './model.mjs';
import * as storage from './storage.mjs';
import {renderGolfSymbol} from '../vendor/tipcore-0.7.0/golf-symbols/1.0.0/index.mjs';

const main=document.querySelector('#main'),announce=document.querySelector('#announce');
const photo='../assets/first-tee.webp';
let store;try{store=window.localStorage}catch{}
let initial=storage.read(store),c=initial.career,raw=initial.raw,mode=initial.status,screen='home',notice='',error='',confirmReset=false;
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
const sectionHead=(title,sub='')=>'<div class="section-head">'+button('go:home','‹ My Golfer','back')+'<h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>';
const banner=()=>error?'<div role="alert" class="message error">'+esc(error)+'</div>':notice?'<div role="status" class="message">'+esc(notice)+'</div>':'';
const skillRows=()=>m.SKILLS.map(k=>'<div class="ability-row"><span data-symbol="'+k.symbol+'" aria-hidden="true"></span><div><div class="line"><b>'+esc(k.name)+'</b><span>'+Number(c.skills[k.id].toFixed(1))+'</span></div>'+progress(c.skills[k.id],k.name)+'</div></div>').join('');
const careerStrip=()=>'<div class="stats">'+stat('Ability',m.ability(c),'<small> / 100</small>')+stat('Energy',c.energy+'%',progress(c.energy,'Energy'))+stat('Credits',c.credits.toLocaleString('en-US'))+'</div>';
const header=()=>'<div class="identity"><div><p class="eyebrow">Season '+c.season+' · '+esc(m.tierLabel(c.tier))+'</p><h1>'+esc(c.name)+'</h1><p class="muted">Brackenwood Golf Club</p></div></div>';
function start(){return '<section class="welcome"><img src="'+photo+'" alt="Golfer on a golf course"><div class="welcome-copy"><p class="eyebrow">Your golfing career</p><h1>Every golfer starts somewhere.</h1><p>Join your club, develop your game and earn your place on tour.</p></div></section><form id="start-form" class="panel start-form"><label for="golfer-name">Golfer name</label><input id="golfer-name" name="name" maxlength="24" required autocomplete="off" placeholder="Your name"><div class="starter-info"><b>Brackenwood Golf Club</b><span>Starter bag · 200 virtual credits · Club amateur series</span></div><button type="submit" class="primary">Create golfer</button></form><p class="footnote">Development preview: training and events are simulated. Playing moments will return in a later release.</p>'}
function home(){
 const event=m.activeEvent(c),tiles=[['train','Training','Develop your game'],['recovery','Recovery',m.energyLabel(c.energy)],['bag','My Bag',m.BAG.filter(b=>c.bag[b.id]).length+' upgrades'],['team','My Team','Club & coach'],['tour','Tour','Event '+(c.event+1)+' of 8'],['career','Career',m.records(c).events+' events played']];
 return '<div class="home">'+header()+careerStrip()+'<section class="next-event"><div class="event-image"></div><div class="event-info"><p class="eyebrow">Next event · '+(c.event+1)+' of '+m.CALENDAR.length+'</p><h2>'+esc(event.name)+'</h2><p>9 holes · '+esc(event.conditions)+'</p>'+button('go:event','Tournament day →','primary')+'</div></section><nav aria-label="My Golfer destinations" class="destinations">'+tiles.map(([id,label,sub])=>'<button data-action="go:'+id+'" class="tile">'+icon(id)+'<span><b>'+label+'</b><small>'+esc(sub)+'</small></span><span class="chevron" aria-hidden="true">›</span></button>').join('')+'</nav><section class="news"><span class="news-dot"></span><div><h2>Club news</h2><p>'+esc(c.news)+'</p></div></section><div class="home-foot"><button class="text-button" data-action="go:abilities">View golfing abilities</button><span>Career preview</span></div></div>';
}
function train(){
 const left=m.MAX_SESSIONS-c.period.sessions.length;
 return sectionHead('Training','Choose how to develop your golfer.')+careerStrip()+'<div class="line prep-note"><strong>'+left+' training '+(left===1?'session':'sessions')+' available</strong><span>Before next event</span></div><p class="footnote">Development simulation · coaching also uses 12 energy. Playable practice follows later.</p><div class="training-list">'+m.SKILLS.map(k=>'<article class="panel training"><div class="training-head"><span class="skill-symbol" data-symbol="'+k.symbol+'"></span><div><h2>'+esc(k.place)+'</h2><p>'+esc(k.detail)+'</p></div><strong>'+Number(c.skills[k.id].toFixed(1))+'</strong></div>'+progress(c.skills[k.id],k.name)+'<div class="action-row">'+button('practice:'+k.id,'Practice · −16 energy','secondary',!m.available(c,'practice',k.id))+button('coach:'+k.id,'Coach · 60 credits','secondary',!m.available(c,'coach',k.id))+'</div></article>').join('')+'</div>'+(c.period.sessions.length?'<section class="panel"><h2>Completed this period</h2>'+c.period.sessions.map(x=>'<div class="line row"><span>'+esc(m.SKILLS.find(k=>k.id===x.skill).name)+' · '+(x.action==='coach'?'Coaching':'Practice')+'</span><strong class="positive">+'+x.gain+'</strong></div>').join('')+'</section>':'');
}
function recovery(){
 return sectionHead('Recovery','Be ready to compete.')+careerStrip()+'<section class="panel recovery-panel"><div class="big-icon">'+icon('recovery')+'</div><h2>'+m.energyLabel(c.energy)+'</h2><strong class="large-number">'+c.energy+'%</strong>'+progress(c.energy,'Current energy')+'<p>Rest at the club to restore up to 28 energy. Recovery is available once before each tournament.</p>'+button('rest',c.period.recovered?'Recovery complete':c.energy===100?'Fully recovered':'Rest · free','primary',!m.available(c,'rest'))+'</section><section class="panel"><h2>Competition readiness</h2><p class="muted">Energy influences your golfer’s effective abilities during the simulated round. Competing uses 12 energy after normal between-event recovery.</p></section>';
}
function bag(){
 return sectionHead('My Bag','Your equipment stays with you throughout your career.')+'<div class="line prep-note"><strong>'+c.credits+' credits</strong><span>Virtual balance</span></div><div class="training-list">'+m.BAG.map(item=>'<article class="panel equipment"><div class="training-head"><span class="gear-icon">'+icon('bag')+'</span><div><h2>'+esc(item.name)+'</h2><p>'+esc(c.bag[item.id]?item.upgrade:item.starter)+'</p></div><span class="tag">'+(c.bag[item.id]?'Upgraded':'Starter')+'</span></div>'+(c.bag[item.id]?'<div class="line bonus"><span>Equipped benefit</span><strong>+'+item.bonus+' '+esc(m.SKILLS.find(k=>k.id===item.skill).name)+'</strong></div>':'<div class="upgrade"><div><strong>'+esc(item.upgrade)+'</strong><p>+'+item.bonus+' effective '+esc(m.SKILLS.find(k=>k.id===item.skill).name.toLowerCase())+'</p></div>'+button('buy:'+item.id,'Buy · '+item.cost,'secondary',!m.available(c,'buy',item.id))+'</div>')+'</article>').join('')+'</div><p class="footnote">Equipment improves effective playing ability, not your permanent skill rating.</p>';
}
function team(){return sectionHead('My Team','Your club and the people supporting your career.')+'<section class="panel team-card"><p class="eyebrow">Home club</p><h2>Brackenwood Golf Club</h2><p class="muted">Your first club and route into the amateur series.</p><div class="line"><span>Reputation</span><b>'+c.reputation+'/100</b></div>'+progress(c.reputation,'Reputation')+'</section><section class="panel team-card"><p class="eyebrow">Club coach</p><h2>Tom Callaghan</h2><p class="muted">Book focused sessions to improve your abilities and develop your coaching relationship.</p><div class="line"><span>Coaching relationship</span><b>'+c.coach+'/100</b></div>'+progress(c.coach,'Coaching relationship')+button('go:train','View practice & coaching','primary')+'</section><section class="panel"><h2>Future opportunities</h2><p class="muted">Caddie, supporters and sponsorship systems are planned for the next career stages. They are not active in V0.4A.</p></section>'}
function standings(){
 const rows=m.standings(c);
 return '<div class="table-wrap"><table><thead><tr><th scope="col">Pos.</th><th scope="col">Golfer</th><th scope="col">Pts</th><th scope="col">Wins</th></tr></thead><tbody>'+rows.map(r=>'<tr class="'+(r.id==='player'?'player':'')+'"><td>'+r.rank+'</td><td>'+esc(r.id==='player'?c.name:r.name)+'</td><td>'+r.points+'</td><td>'+r.wins+'</td></tr>').join('')+'</tbody></table></div>';
}
function tour(){return sectionHead('Tour','Season '+c.season+' · '+m.tierLabel(c.tier))+'<section class="panel"><h2>Calendar</h2>'+m.CALENDAR.map((e,i)=>{const r=c.results.find(r=>r.season===c.season&&r.index===i),event=i===c.event;return '<div class="calendar-row '+(event?'current':'')+'"><span class="calendar-index">'+(i+1)+'</span><div><b>'+esc(i===c.event?m.activeEvent(c).name:c.tier==='regional'?(i===0?'Regional Open':i===7?'Regional Championship':'Regional '+e.name):e.name)+'</b><small>'+esc(e.conditions)+'</small></div><span>'+ (r?place(r)+' · '+score(r.score):event?'Next':'—')+'</span></div>'}).join('')+'</section><section class="panel"><h2>Tour standings</h2>'+standings()+'</section>'}
function career(){
 const r=m.records(c);
 return sectionHead('Career','Your story, from the first tee onward.')+'<section class="panel"><p class="eyebrow">'+esc(m.tierLabel(c.tier))+'</p><h2>'+esc(c.name)+'</h2><div class="stats">'+stat('Events',r.events)+stat('Wins',r.wins)+stat('Top 3',r.top3)+'</div><div class="line row"><span>Virtual career earnings</span><b>'+r.earnings+'</b></div><div class="line row"><span>Best round</span><b>'+ (r.best===null?'—':score(r.best))+'</b></div><div class="line row"><span>Reputation</span><b>'+c.reputation+'/100</b></div></section><section class="panel"><h2>Golfing abilities</h2>'+skillRows()+'</section><section class="panel"><h2>Career history</h2>'+(c.seasons.length?c.seasons.map(s=>'<div class="line row"><span>Season '+s.season+' · '+esc(m.tierLabel(s.tier))+'</span><b>#'+s.rank+' · '+s.points+'pts</b></div>').join(''):'<p class="muted">Your season records appear after the final event.</p>')+'</section><section class="panel settings"><h2>Career settings</h2>'+(confirmReset?'<p>Start a new golfer? This clears only your V0.4A career on this device.</p><div class="action-row">'+button('reset','Start over','danger')+button('cancel-reset','Keep career','secondary')+'</div>':button('confirm-reset','Start a new golfer','text-button'))+'<a href="../career/">Earlier shot and career prototype</a></section>';
}
function abilities(){return sectionHead('Golfing abilities','Permanent development, not temporary form.')+'<section class="panel">'+skillRows()+button('go:train','Visit training','primary')+'</section>'}
function event(){
 const e=m.activeEvent(c);
 return sectionHead('Tournament day','Season '+c.season+' · Event '+(c.event+1)+' of '+m.CALENDAR.length)+'<section class="event-preview"><img src="'+photo+'" alt="Brackenwood course illustration"><div><p class="eyebrow">'+esc(m.tierLabel(c.tier))+'</p><h2>'+esc(e.name)+'</h2><p>9 holes · '+esc(e.conditions)+'</p></div></section>'+careerStrip()+'<section class="panel"><div class="line"><h2>Preparation</h2><b>'+m.energyLabel(c.energy)+'</b></div><div class="line row"><span>Training sessions</span><b>'+c.period.sessions.length+'/'+m.MAX_SESSIONS+'</b></div><div class="line row"><span>Recovery</span><b>'+(c.period.recovered?'Complete':'Available')+'</b></div><div class="action-row">'+button('go:train','Training','secondary')+button('go:recovery','Recovery','secondary')+'</div></section><section class="panel preview-note"><h2>Simulated tournament</h2><p>V0.4A tests the golfer’s career. Your score comes from the existing golf simulation; no manual shots are required in this preview.</p>'+button('simulate','Simulate tournament','primary')+'</section>';
}
function result(){
 const x=c.result;
 const feedback=x.place===1?'An outstanding finish.':x.place<=3?'A strong result.':'Another competition in the books.';
 return '<section class="panel result"><p class="eyebrow">'+esc(x.event)+' · Simulated result</p><h1>'+feedback+'</h1><div class="stats">'+stat('Finish',place(x))+stat('Score',score(x.score))+stat('Credits','+'+x.credits)+'</div><p>'+x.points+' season points · Reputation +'+x.reputation+'</p>'+button('return',c.event===m.CALENDAR.length-1?'Review season':'Return to My Golfer','primary')+'</section><section class="panel"><h2>Final leaderboard</h2><table><thead><tr><th>Pos.</th><th>Golfer</th><th>Score</th></tr></thead><tbody>'+x.board.map(r=>'<tr class="'+(r.id==='player'?'player':'')+'"><td>'+place(r)+'</td><td>'+esc(r.id==='player'?c.name:r.name)+'</td><td>'+score(r.relative)+'</td></tr>').join('')+'</tbody></table></section><details class="panel"><summary>Scorecard</summary>'+x.card.map(h=>'<div class="line row"><span>Hole '+h.hole+' · Par '+h.par+'</span><b>'+h.strokes+'</b></div>').join('')+'</details>';
}
function season(){
 const s=c.seasons.at(-1);
 return '<section class="panel result"><p class="eyebrow">Season '+s.season+' complete</p><h1>Your next chapter</h1><div class="stats">'+stat('Ranking','#'+s.rank)+stat('Points',s.points)+stat('Wins',s.wins)+'</div><p>'+(s.promoted?'You earned an invitation to the Regional Series.':'Your ability, bag, credits and career record carry forward.')+'</p>'+(s.promoted?button('season:regional','Accept regional invitation','primary'):'')+button('season:'+c.tier,'Begin season '+(c.season+1),s.promoted?'secondary':'primary')+'</section><section class="panel"><h2>Final standings</h2>'+standings()+'</section>';
}
const views={home,train,recovery,bag,team,tour,career,abilities,event};
function render(focus=false){
 if(mode==='invalid'&&!c){main.innerHTML='<section class="panel"><h1>Career save needs attention</h1><p>This V0.4A save could not be loaded.</p>'+button('reset','Create a fresh V0.4A golfer','primary')+'</section>';return}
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
  if(a==='go'){screen=id;confirmReset=false;render(true);return}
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
