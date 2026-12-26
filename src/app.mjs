import * as e from './engine.mjs';
import {CALENDAR,PREP_DAYS} from './tour-calendar.mjs';
import {eventDetails,standings} from './tour-simulation.mjs';
import {newCareer,applyCommand,prepDay,careerSummary,TOUR_START_BONUS} from './career.mjs';
import {readCareer,commitCareer,resetCareer} from './career-storage.mjs';
import {MENTOR,BACKGROUNDS,firstTeeStage,firstTeeAdvice,debutReflection} from './first-tee.mjs';
import {renderGolfSymbol} from '../vendor/tipcore-0.7.0/golf-symbols/1.0.0/index.mjs';
const main=document.querySelector('#main'),nav=document.querySelector('#navigation'),status=document.querySelector('#status');
let storage;try{storage=window.localStorage}catch{storage={getItem(){throw Error('Storage unavailable')}}}
let initial=readCareer(storage),career=initial.career,raw=initial.raw,sessionOnly=initial.status==='unavailable',invalid=initial.status==='invalid',view='tournament',filter=firstTeeStage(career)==='preparation'?'suggested':'essentials';
let introStep='welcome',draftCareer=null,draftName='',draftProfile='balanced',draftSeed=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$'+Math.round(n).toLocaleString('en-US');
const rel=n=>n===0?'E':n>0?'+'+n:String(n);
const place=r=>r?(r.tied?'T':'')+r.place:'—';
const label=k=>k[0].toUpperCase()+k.slice(1);
const metric=(name,value)=>`<div class="metric"><span>${name}</span><strong>${value}</strong></div>`;
const command=(type,text,extra='',klass='primary full')=>`<button type="button" class="${klass}" data-command="${type}" ${extra}>${text}</button>`;
const symbol=id=>`<span data-symbol="${id}"></span>`;
function feedback(msg,error=false){status.textContent=msg;status.classList.toggle('error',error)}
function save(next){if(!sessionOnly)raw=commitCareer(storage,next,raw);career=next;}
function update(command){
  try{
    const previous=career,oldView=view,next=applyCommand(career,command);save(next);
    if(['advance','continue','newSeason'].includes(command.type)){view='tournament';filter=firstTeeStage(next)==='preparation'?'suggested':'essentials';}
    let message='';
    if(command.type==='activity'){
      const item=e.getActivity(previous.game,command.id);
      const delta=next.game.money-previous.game.money;
      const gains=Object.keys(next.game.stats).map(k=>[k,Math.round((next.game.stats[k]-previous.game.stats[k])*10)/10]).filter(([,v])=>v>0).map(([k,v])=>label(k)+' +'+v);
      message=item.name+' · '+(delta>0?'Earned '+money(delta):'Spent '+money(-delta))+(gains.length?' · '+gains.join(' · '):'')+(command.focus?' · Specialist practice':'')+'.';
    }else if(command.type==='decision')message='Decision recorded.';
    else if(command.type==='advance'&&next.phase!=='prepare')message='Tournament complete. '+(sessionOnly?'Session only; not saved.':'Result and earnings saved.');
    else if(command.type==='newSeason')message='New season started. Your golfer carries forward.';
    else message=sessionOnly?'Progress in this session only.':'Progress saved.';
    const same=command.type==='activity'||command.type==='decision';
    const y=window.scrollY;render();if(same)window.scrollTo(0,y);else focusMain();feedback(message);
  }catch(err){feedback(err.message||'Could not save your action.',true)}
}
function focusMain(){window.scrollTo(0,0);main.focus({preventScroll:true})}
function rowBtn(id,focus,disabled,text='Select'){
  return `<button type="button" data-activity="${esc(id)}"${focus?' data-focus="'+esc(focus)+'"':''} ${disabled?'disabled':''} aria-label="${esc(text+' '+(e.getActivity(career.game,id)?.name||id)+(focus?' '+focus:''))}">${text}</button>`
}
function introButton(action,text,klass='primary full'){return `<button type="button" class="${klass}" data-intro="${action}">${text}</button>`}
function mentorCard(message,heading='Your club professional'){
  return `<section class="mentor" aria-label="Advice from ${MENTOR.name}"><div class="mentor-head"><span class="mentor-avatar" aria-hidden="true">EM</span><div><strong>${MENTOR.name}</strong><span>${heading} · ${MENTOR.club}</span></div></div><p>${esc(message)}</p></section>`;
}
function storageNotice(){return sessionOnly?'<div class="notice"><strong>Storage unavailable</strong>Play this session only. Closing or refreshing will lose progress.</div>':''}
function onboarding(){
  if(invalid)return `<div class="stack"><h1>Career recovery</h1><p>Your existing TIPTour save could not be opened. It has not been erased or replaced.</p><button class="secondary" data-reset>Reset TIPTour career</button><p class="muted">Reset is permanent and affects only TIPTour.</p></div>`;
  if(introStep==='welcome')return `<div class="stack first-tee-intro">
    <section class="first-tee-cover"><img src="./assets/first-tee.webp" width="1100" height="619" alt="A golfer carrying a bag toward the first tee in the morning light" fetchpriority="high"><div class="first-tee-cover-copy"><span class="eyebrow gold">The First Tee</span><h1>Every golfer starts somewhere.</h1><p>A set of clubs, limited savings and a dream of playing professional golf. How far can you go?</p></div></section>
    <div class="intro-status"><div><span>Career</span><strong>Amateur</strong></div><div><span>Standing</span><strong>Unranked</strong></div><div><span>Tour events</span><strong>0</strong></div></div>
    ${storageNotice()}
    ${introButton('create','Begin your journey')}
    <p class="muted intro-foot">Start on a fictional eight-event local circuit. Your golfer develops with every decision.</p>
    </div>`;
  if(introStep==='identity')return `<div class="stack first-tee-intro"><div class="intro-top">${introButton('welcome','Back','secondary compact')}<span class="eyebrow gold">Create your golfer</span></div>
    <section class="intro-heading"><h1>Who will you become?</h1><p>Choose a playing background. Each brings a different balance of ability and starting savings.</p></section>
    ${storageNotice()}
    <form class="start-form" id="start-form"><div class="form-control"><label for="golfer">Golfer name</label><input id="golfer" name="golfer" maxlength="18" required autocomplete="off" placeholder="Your name" value="${esc(draftName)}"></div>
    <fieldset><legend>Playing background</legend><div class="profile-grid">${e.STARTING_PROFILES.map(p=>`<label class="profile intro-profile"><input type="radio" name="profile" value="${p.id}" ${p.id===draftProfile?'checked':''}><strong>${esc(p.name)}</strong><p>${esc(BACKGROUNDS[p.id])}</p><div class="profile-cash">Starting savings ${money(p.money)}</div><div class="pstats">${Object.entries(p.stats).map(([k,v])=>label(k)+' '+(v+TOUR_START_BONUS)).join(' · ')}</div></label>`).join('')}</div></fieldset>
    <button type="submit" class="primary">Meet your club professional</button></form></div>`;
  const c=draftCareer,g=c.game,event=eventDetails(c.seed,c.season,c.eventIndex);
  return `<div class="stack first-tee-intro"><div class="intro-top">${introButton('edit','Back','secondary compact')}<span class="eyebrow gold">Your first opportunity</span></div>
    <section class="panel hero"><span class="eyebrow gold">Welcome, ${esc(c.name)}</span><h1>You're invited.</h1><p>There's a place for you in the opening event of the local circuit.</p></section>
    ${mentorCard("You've been working on your game, and I'd like to see you compete. The Brackenwood Open is your chance to put that preparation to the test. You have three days before you tee off. Make them count.")}
    <section class="invitation-card panel"><span class="eyebrow gold">Competitive debut</span><h2>${event.name}</h2><p class="muted">${event.venue}</p><div class="facts"><div><span>Field</span><b>12 golfers</b></div><div><span>Format</span><b>2 rounds · 36 holes</b></div><div><span>Preparation</span><b>3 days</b></div><div><span>Entry fee</span><b>None</b></div></div><div class="first-goal"><strong>Your first goal</strong><span>Complete your debut, earn tour points and establish your standing.</span></div></section>
    <div class="metrics">${metric('Savings',money(g.money))}${metric('Energy',Math.round(g.energy)+'%')}${metric('Rank','—')}</div>
    ${storageNotice()}
    ${introButton('accept',sessionOnly?'Accept invitation · unsaved':'Accept invitation')}
    </div>`;
}
function debutGuide(c){
  const advice=firstTeeAdvice(c);
  if(!advice)return '';
  return `<section class="first-tee-guide" aria-label="Debut preparation"><div class="guide-top"><span class="eyebrow gold">The First Tee · Day ${advice.day} of 3</span><div class="guide-steps" aria-label="Day ${advice.day} of 3">${[1,2,3].map(n=>`<span class="${n<advice.day?'done':n===advice.day?'active':''}"></span>`).join('')}</div></div>
    <h2>${advice.title}</h2><p>${advice.copy}</p>${advice.note?`<p class="guide-note">${esc(advice.note)}</p>`:''}</section>`;
}
function debutSummary(c){
  const reflection=debutReflection(c);if(!reflection)return '';
  return `<section class="debut-summary panel"><div class="guide-top"><span class="eyebrow gold">Career milestone</span><span class="milestone-mark" aria-hidden="true">✓</span></div><h2>First tournament completed</h2><p>${esc(c.name)} · Your first ${reflection.points} tour points and ${money(reflection.prize)} in prize money.</p></section>${mentorCard(reflection.message,'After your first tournament')}`;
}
function eventProgress(c){return `<div class="event-progress" aria-label="${c.results.length} of 8 events complete">${CALENDAR.map((_,i)=>`<span class="${i<c.results.length?'done':i===c.eventIndex?'active':''}"></span>`).join('')}</div>`}
function activityRow(a){
  const g=career.game,reason=e.activityAvailability(g,a.id),selected=g.actions.filter(x=>x.day===g.day&&x.id===a.id).length;
  const gains=Object.entries(e.projectedGains(g,a.id)).filter(([,v])=>v>0).map(([k,v])=>label(k)+' +'+v).join(' · ');
  const focus=e.focusOptions(g,a.id),premium=e.specialists.focusPremium(g);
  return `<article class="activity"><div><h3>${esc(a.name)}${selected?' <span class="gold">×'+selected+'</span>':''}</h3>
  <p class="meta">${a.cost<0?'Earn '+money(-a.cost):money(a.cost)} · ${a.time}h · ${a.energyRestore?'+'+a.energyRestore+' energy':'−'+a.energy+' energy'}</p>${gains?'<p class="gain">'+esc(gains)+'</p>':''}${a.special?'<span class="special">Special offer</span>':''}</div><div>${rowBtn(a.id,null,reason,selected?'Again':'Select')}${reason?'<p class="reason">'+esc(reason)+'</p>':''}</div>
  ${focus.length?`<details><summary>Specialist focus · +${money(premium.cost)} · +${premium.time}h</summary><div class="focus-options">${focus.map(f=>{let no=e.activityAvailability(g,a.id,f.id);return `<button data-activity="${a.id}" data-focus="${f.id}" ${no?'disabled':''} type="button">${esc(f.name)} · +${e.specialtyGain(g,a.id,f.id)} ${no?'· '+esc(no):''}</button>`}).join('')}</div></details>`:''}</article>`;
}
function prepare(){
  const c=career,g=c.game,event=eventDetails(c.seed,c.season,c.eventIndex),day=prepDay(c),sharp=e.readiness.competitionSharpness(g),d=e.currentDecision(g);
  const guide=firstTeeAdvice(c),ids=['range','short','nine','gym','mobility','rest','job'];
  const all=e.ACTIVITY_CATALOG.map(a=>e.getActivity(g,a.id)).filter(Boolean);
  const selectedIds=filter==='suggested'&&guide?guide.activities:filter==='essentials'?ids:null;
  const shown=selectedIds?selectedIds.map(id=>all.find(a=>a.id===id)).filter(Boolean):filter==='offers'?all.filter(a=>a.special||a.deal):all;
  const news=g.market.external||g.market.event.id!=='none'&&g.market.event;
  return `<div class="stack"><section class="panel hero"><div class="hero-top"><span class="eyebrow gold">Season ${c.season} · Event ${c.eventIndex+1} of 8</span><span class="muted">Preparation ${day}/${PREP_DAYS}</span></div>${eventProgress(c)}
    <h1>${event.name}</h1><p>${guide?'Competitive debut · ':''}${event.venue} · 36 holes · Par 144</p><div class="facts"><div><span>Course focus</span><b>${event.focus}</b></div><div><span>Outlook</span><b>${event.forecast}</b></div><div><span>Surface</span><b>${event.surface}</b></div><div><span>Next</span><b>${day===3?'Tournament day':'Preparation day '+(day+1)}</b></div></div></section>
    <div class="metrics">${metric('Cash',money(g.money))}${metric('Time left',g.time+'h')}${metric('Energy',Math.round(g.energy)+'%')}</div>
    <div class="condition-strip"><span>Rating <b>${e.performanceRating(g)}</b></span><span>Fatigue <b>${Math.round(g.fatigue)}%</b></span><span>Sharpness <b>${sharp.level} · ${sharp.value}</b></span></div>
    ${debutGuide(c)}
    ${news?`<div class="notice"><strong>${esc(news.title)}</strong>${esc(news.text||news.description)}</div>`:''}
    ${d&&!d.result?`<details><summary>Today's opportunity · ${esc(d.title)}</summary><div><p class="muted">${esc(d.description)}</p><div class="decision-options">${d.options.map(o=>{const reason=e.decisionAvailability(g,o.id);return `<button data-decision="${esc(o.id)}" type="button" ${reason?'disabled':''}>${esc(o.label)}<span>${esc(reason||o.description)}</span></button>`}).join('')}</div></div></details>`:''}
    <div class="section-heading"><h2>${guide?'Your preparation':'Prepare your golfer'}</h2><span class="muted">${g.time} hours available</span></div>
    <div class="tabs" aria-label="Activity filters">${[[guide?'suggested':'essentials',guide?'Suggested':'Essentials'],['offers','Offers'],['all','All activities']].map(([id,text])=>`<button type="button" data-filter="${id}" aria-pressed="${filter===id}">${text}</button>`).join('')}</div>
    <div class="list">${shown.length?shown.map(activityRow).join(''):'<p class="muted">No special offers today. You can still choose regular preparation.</p>'}</div>
    <div class="sticky-action">${command('advance',day===PREP_DAYS?'Play tournament':'Next preparation day')}<p>${day===PREP_DAYS?(guide?'Your first competitive tournament awaits.':'Simulate two rounds with your current condition.'):'Unused hours support recovery.'}</p></div>
    </div>`;
}
function eventTable(result){return `<div class="table-wrap"><table aria-label="Tournament results"><thead><tr><th>Pos</th><th>Golfer</th><th class="num">R1</th><th class="num">R2</th><th class="num">Total</th><th class="num">Pts</th></tr></thead><tbody>${result.leaderboard.map(r=>`<tr class="${r.id==='player'?'me':''}"><td>${place(r)}</td><td class="name">${esc(r.name)}</td><td class="num">${r.first}</td><td class="num">${r.second}</td><td class="num">${rel(r.relative)}</td><td class="num">${r.points}</td></tr>`).join('')}</tbody></table></div>`}
function result(){
  const c=career,r=c.results.at(-1),p=r.leaderboard.find(x=>x.id==='player'),event=CALENDAR[r.eventIndex],rank=standings(c.results,c.name).find(x=>x.id==='player'),done=c.phase==='season-complete';
  return `<div class="stack"><section class="panel hero"><div class="hero-top"><span class="eyebrow gold">${done?'Season complete':'Tournament complete'}</span><span class="muted">Event ${r.eventIndex+1} of 8</span></div>${eventProgress(c)}<h1>${event.name}</h1><p>${p.place===1?'Tournament winner!':p.place<=3?'A podium finish.':'Your result is in.'} · ${p.score} strokes (${rel(p.relative)})</p>
    <div class="result-grid">${metric('Finish',place(p))}${metric('Prize',money(p.prize))}${metric('Tour points','+'+p.points)}</div></section>
    ${debutSummary(c)}
    <div class="rounds">${metric('Round 1 · '+esc(r.conditions[0]),p.first+' ('+rel(p.first-r.player.holes.slice(0,18).reduce((a,h)=>a+h.par,0))+')')}${metric('Round 2 · '+esc(r.conditions[1]),p.second+' ('+rel(p.second-r.player.holes.slice(18).reduce((a,h)=>a+h.par,0))+')')}</div>
    <div class="panel"><div class="section-heading"><h2>Tour standing</h2><span class="gold">#${rank.rank} · ${rank.points} pts</span></div><p class="muted">Cash balance ${money(c.game.money)} · ${done?'8/8 events complete':c.results.length+'/8 events complete'}</p></div>
    ${done?`<section class="panel"><h2>Season ${c.season} complete</h2><p class="muted">Final rank #${rank.rank} · ${rank.wins} wins · ${money(rank.earnings)} in prize money. Carry your developing golfer into a new season.</p></section>`:''}
    <section class="panel"><h2>Leaderboard</h2>${eventTable(r)}</section>
    <details><summary>Round statistics & scorecard</summary><div class="stack"><div class="symbol-line">${symbol('fairway')} <b>${r.player.summary.fairways}/${r.player.summary.fairwayChances}</b> ${symbol('green')} <b>${r.player.summary.greens}/36</b></div><p class="muted">${r.player.summary.putts} putts · ${r.player.summary.penalties} penalties · ${r.player.summary.birdies} birdies · ${r.player.summary.scrambles} scrambles</p>
      ${[0,1].map(n=>`<h3>Round ${n+1}</h3><table aria-label="Round ${n+1} scorecard"><thead><tr><th>Hole</th><th class="num">Par</th><th class="num">Score</th><th class="num">To par</th></tr></thead><tbody>${r.player.holes.slice(n*18,n*18+18).map(h=>`<tr><td>${(h.hole-1)%18+1}</td><td class="num">${h.par}</td><td class="num">${h.score}</td><td class="num">${rel(h.relative)}</td></tr>`).join('')}</tbody></table>`).join('')}</div></details>
    <div class="sticky-action">${command(done?'newSeason':'continue',done?'Start season '+(c.season+1):'Next tournament')}<p>${done?'Your attributes, cash and development carry forward.':CALENDAR[c.eventIndex+1]?.name||''}</p></div></div>`;
}
function golfer(){
  const c=career,g=c.game,base=e.STARTING_PROFILES.find(p=>p.id===c.profile),summary=careerSummary(c),sharp=e.readiness.competitionSharpness(g);
  return `<div class="stack"><section class="panel hero"><span class="eyebrow gold">My golfer · Season ${c.season}</span><h1>${esc(c.name)}</h1><p>${base.name} · Rating ${e.performanceRating(g)}</p><p class="muted">${summary.events===0?'Unranked · Preparing for your competitive debut':summary.events+' career '+(summary.events===1?'event':'events')+' completed'}</p></section>
  <div class="stat-grid">${Object.entries(g.stats).map(([k,v])=>`<div class="stat"><span>${label(k)}</span><strong>${v}</strong><span class="good">+${Math.round((v-base.stats[k]-TOUR_START_BONUS)*10)/10} career growth</span><div class="bar"><b style="width:${v}%"></b></div></div>`).join('')}</div>
  <div class="metrics">${metric('Cash',money(g.money))}${metric('Career wins',summary.wins)}${metric('Prize earnings',money(summary.earnings))}</div>
  <section class="panel stack"><h2>Readiness</h2><div class="facts">${[['Energy',g.energy+'%'],['Fatigue',g.fatigue+'%'],['Form',g.form],['Confidence',g.confidence],['Training load',g.trainingLoad],['Sharpness',sharp.level+' · '+sharp.value],['Course experience',e.courseExperience(g)+'/12'],['Equipment',g.equipment]].map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div></section>
  <details><summary>Specialist training & learning</summary><div class="stack">${e.specialists.SPECIALTIES.map(f=>`<div class="line"><span>${f.name}</span><strong>${e.specialists.specialtyLevels(g)[f.id]}/12</strong></div>`).join('')}<p class="muted">Consolidation: ${e.consolidation.consolidationSummary(g)?.followed||0} lessons reinforced · ${e.consolidation.consolidationSummary(g)?.applied||0} applied on course.</p></div></details>
  <button type="button" class="primary" data-view="tournament">Back to ${c.phase==='prepare'?'preparation':'tournament result'}</button></div>`;
}
function standingsPage(){
  const c=career,rows=standings(c.results,c.name);
  const rank=rows.find(r=>r.id==='player');
  return `<div class="stack"><section class="panel hero"><span class="eyebrow gold">Season ${c.season} · ${c.results.length}/8 complete</span><h1>Tour standings</h1><p>${rank.events?'Your rank #'+rank.rank+' · '+rank.points+' points':'Play the opening tournament to establish your ranking.'}</p></section>
  <section class="panel"><table aria-label="Season standings"><thead><tr><th>Rank</th><th>Golfer</th><th class="num">Wins</th><th class="num">Pts</th><th class="num">Prize</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.id==='player'?'me':''}"><td>${r.events?r.rank:'—'}</td><td class="name">${esc(r.name)}</td><td class="num">${r.wins}</td><td class="num">${r.points}</td><td class="num">${money(r.earnings)}</td></tr>`).join('')}</tbody></table></section>
  <p class="muted">Points from all eight tournaments. Tied tournament places share the average prize and points, rounded down; season ties resolve by wins, then total strokes.</p></div>`;
}
function careerPage(){
  const c=career,s=careerSummary(c);
  return `<div class="stack"><section class="panel hero"><span class="eyebrow gold">Season ${c.season}</span><h1>Career</h1><p>${esc(c.name)} · ${s.events} career events</p><div class="result-grid">${metric('Wins',s.wins)}${metric('Prize earnings',money(s.earnings))}${metric('Best score',s.best===null?'—':rel(s.best))}</div></section>
  <section class="panel"><h2>Season calendar</h2>${CALENDAR.map((event,i)=>{const r=c.results[i],p=r?.leaderboard.find(x=>x.id==='player');return `<div class="calendar-row ${!r&&i===c.eventIndex?'current':''}"><span class="number">${String(i+1).padStart(2,'0')}</span><div><strong>${event.name}</strong><div class="muted">${event.venue}</div></div><div class="right">${p?'#'+place(p)+' · '+rel(p.relative)+'<br><span class="gold">+'+p.points+' pts</span>':i===c.eventIndex?'Next':'Upcoming'}</div></div>`}).join('')}</section>
  ${c.archive.map(s=>`<details><summary>Season ${s.season} complete</summary><div><p>Final rank #${s.standings.find(r=>r.id==='player').rank} · ${s.standings.find(r=>r.id==='player').points} points</p>${s.results.map(r=>`<div class="calendar-row"><span class="number">${r.eventIndex+1}</span><strong>${CALENDAR[r.eventIndex].name}</strong><span>${rel(r.player.relative)}</span></div>`).join('')}</div></details>`).join('')}
  <div class="notice"><strong>${sessionOnly?'Session only':'Saved on this device'}</strong>${sessionOnly?'This career will be lost if you close or refresh.':'Your career resumes here between tournaments. No account required.'}</div>
  <details><summary>Career settings</summary><div><button type="button" class="secondary full" data-reset>Reset career</button><p class="muted">Permanently removes only this TIPTour career.</p></div></details></div>`;
}
function render(){
  nav.hidden=!career;nav.innerHTML=career?[['tournament','Next Tournament'],['golfer','My Golfer'],['standings','Standings'],['career','Career']].map(([id,name])=>`<button type="button" data-view="${id}" ${view===id?'aria-current="page"':''}>${name}</button>`).join(''):'';
  main.innerHTML=!career?onboarding():view==='golfer'?golfer():view==='standings'?standingsPage():view==='career'?careerPage():career.phase==='prepare'?prepare():result();
  for(const item of main.querySelectorAll('[data-symbol]'))item.replaceChildren(renderGolfSymbol(item.dataset.symbol,{mode:'glyph'}));
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.intro){
    const action=b.dataset.intro;
    if(action==='accept'&&draftCareer){try{save(draftCareer);draftCareer=null;introStep='welcome';view='tournament';filter='suggested';render();focusMain();feedback(sessionOnly?'Session started without persistence.':'Invitation accepted. Your career is saved.');}catch(err){feedback(err.message,true)}return;}
    if(action==='welcome'&&introStep==='identity'){const f=main.querySelector('#start-form');if(f){const data=new FormData(f);draftName=String(data.get('golfer')||'');draftProfile=String(data.get('profile')||'balanced')}}
    if(action==='create'||action==='edit'){introStep='identity';}else if(action==='welcome'){introStep='welcome';}
    render();focusMain();feedback('');
  }else if(b.dataset.view){view=b.dataset.view;render();focusMain();feedback('');}
  else if(b.dataset.filter){filter=b.dataset.filter;const y=window.scrollY;render();window.scrollTo(0,y);main.querySelector('[data-filter="'+filter+'"]')?.focus({preventScroll:true});}
  else if(b.dataset.activity)update({type:'activity',id:b.dataset.activity,...(b.dataset.focus?{focus:b.dataset.focus}:{})});
  else if(b.dataset.decision)update({type:'decision',id:b.dataset.decision});
  else if(b.dataset.command)update({type:b.dataset.command});
  else if(b.hasAttribute('data-reset')&&window.confirm('Permanently reset this TIPTour career? This does not affect any other Irish Par product.')){
    try{if(!sessionOnly)resetCareer(storage,raw);career=null;raw=null;invalid=false;view='tournament';filter='essentials';introStep='welcome';draftCareer=null;draftName='';draftProfile='balanced';draftSeed=null;render();focusMain();feedback('TIPTour career reset.');}catch(err){feedback(err.message,true);}
  }
});
document.addEventListener('submit',ev=>{
  if(ev.target.id!=='start-form')return;ev.preventDefault();const form=new FormData(ev.target);
  try{draftName=String(form.get('golfer')).trim();draftProfile=String(form.get('profile'));draftSeed??=crypto.randomUUID?.().replaceAll('-','')||Math.random().toString(36).slice(2);draftCareer=newCareer({name:draftName,profile:draftProfile,seed:draftSeed});introStep='invitation';render();focusMain();feedback('');}catch(err){feedback(err.message,true)}
});
render();
