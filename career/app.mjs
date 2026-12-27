import * as m from './model.mjs';
import * as r from './round.mjs';
import {CALENDAR,eventAt} from './calendar.mjs';
import {read,commit,reset} from './storage.mjs';
import {momentSetup,puttMiss} from '../moment/putting.mjs';
import {gesture,shotInput,CANCEL_DEPTH} from './controls.mjs';
import {newClock,advanceClock,currentImpact,strikeRate,powerAtDepth} from '../arena/controls.mjs';
import {drawScene} from '../moment/scene.mjs';
import {flightDurations,impactWindow} from '../impact/shots.mjs';
const $=s=>document.querySelector(s),main=$('#main'),announce=$('#announce');
const crest='../vendor/tipcore-design-1.1.0/assets/identity/master-crest.png';
const photo='../assets/first-tee.webp';
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const score=n=>n===0?'E':n>0?'+'+n:String(n),place=x=>(x.tied?'T':'')+x.place;
const ft=y=>Math.max(1,Math.round(y*3))+' ft',yd=y=>Math.max(1,Math.round(y))+' yd';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let sceneObserver=null;
let storage;try{storage=window.localStorage}catch{}
const initial=read(storage);let c=initial.career,raw=initial.raw,status=initial.status,temporary=status==='unavailable',error='',tab='home',prepOpen=false,skill='putt',quick=false,paused=false,parked=false,timer=null,shotView=null,drag=null,raf=0,flightRaf=0,flightStart=0,serial=0;
const current=()=>c?.round,player=()=>r.leaderboard(current()).find(x=>x.id==='player');
function viewport(){document.documentElement.style.setProperty('--view-height',Math.floor(Math.min(innerHeight,window.visualViewport?.height||innerHeight))+'px')}
function stop(){clearTimeout(timer);timer=null;cancelAnimationFrame(raf);cancelAnimationFrame(flightRaf);raf=flightRaf=0;drag=null}
function save(next){
 if(temporary){c=next;return true}
 try{raw=commit(storage,next,raw);c=next;error='';return true}catch(e){error=e.message;paused=true;stop();return false}
}
function change(fn){try{if(!save(fn(c))){render();return false}render(true);schedule();return true}catch(e){error=e.message;render();return false}}
const stat=(l,v)=>'<div class="stat"><span>'+esc(l)+'</span><strong>'+esc(v)+'</strong></div>';
const notice=()=>error?'<div class="notice" role="alert">'+esc(error)+' <button data-act="reload">Reload</button></div>':temporary?'<p class="notice">Storage is unavailable. This career is temporary until you close this page.</p>':'';
const btn=(action,label,cls='',attrs='')=>'<button class="'+cls+'" data-act="'+action+'" '+attrs+'>'+esc(label)+'</button>';
function welcome(){return '<div class="stack"><section class="hero"><img src="'+photo+'" alt="An inviting golf course"><div><span class="eyebrow">Your career starts here</span><h1>From the first tee.</h1><p>Build your game, compete and see where golf takes you.</p></div></section>'+notice()+(status==='invalid'?'<section class="panel"><h2>Saved career needs attention</h2><p>This preview cannot read its existing career save. It has not been changed.</p>'+btn('reload','Try again')+btn('reset','Erase this V0.3A career only')+'</section>':'<form id="create" class="panel stack"><label for="name">Golfer name</label><input id="name" name="name" maxlength="24" placeholder="Your name" required autocomplete="off"><label for="background">Playing background</label><select name="background" id="background"><option value="beginner">Aspiring golfer</option><option value="club">Club golfer</option><option value="short">Short-game specialist</option></select><button class="primary" type="submit">Begin career</button></form>')+'<p class="muted">Independent preview · No previous saves are changed.</p></div>'}
function nav(){return '<nav aria-label="Career navigation">'+[['home','My golfer'],['tour','Tour'],['standings','Standings'],['history','Career']].map(([k,n])=>btn('tab-'+k,n,'tab',tab===k?'aria-current="page"':'')).join('')+'</nav>'}
function skills(){return '<div class="skill-list">'+m.SKILLS.map(k=>'<div><span>'+m.SKILL_NAMES[k]+'</span><meter min="0" max="100" value="'+c.skills[k]+'">'+c.skills[k]+'</meter><strong>'+Math.round(c.skills[k])+'</strong></div>').join('')+'</div>'}
function prepPanel(){if(c.prep){const p=c.prep;return '<div class="prep-summary"><strong>'+esc(p.kind==='rest'?'Recovery complete':p.kind==='practice'?'Practice complete':'Coaching complete')+'</strong><span>'+esc(p.kind==='rest'?'Readiness +'+p.gain:m.SKILL_NAMES[p.skill]+' +'+p.gain.toFixed(2)+(p.credits?' · 65 credits spent':''))+'</span></div>'}
 if(!prepOpen)return btn('prep','Prepare for tournament','secondary');
 return '<section class="panel stack"><div class="line"><h2>Prepare</h2>'+btn('close-prep','Close','small')+'</div><label for="skill">Area of development</label><select id="skill">'+m.SKILLS.map(k=>'<option value="'+k+'" '+(k===skill?'selected':'')+'>'+m.SKILL_NAMES[k]+'</option>').join('')+'</select><div class="choices">'+btn('practice','Practice · free','choice')+'<span>Improve selected ability; use readiness.</span>'+btn('rest','Recovery · free','choice')+'<span>Recover readiness for the next competition.</span>'+btn('coaching','Coaching · 65 credits','choice',c.credits<65?'disabled':'')+'<span>Focused development; costs credits and readiness.</span></div></section>'}
function home(){const e=m.activeEvent(c);return '<section class="hero compact"><img src="'+photo+'" alt="Golf course at the start of your career"><div><span class="eyebrow">Season '+c.season+' · '+(c.tier==='local'?'Amateur Series':'Regional Series')+'</span><h1>'+esc(c.name)+'</h1></div></section><section class="stats">'+stat('Ability',m.ability(c)+'/100')+stat('Readiness',m.readyLabel(c.readiness))+stat('Credits',c.credits)+stat('Reputation',c.reputation)+'</section><section class="panel next-event"><span class="eyebrow">Next tournament · '+(c.event+1)+'/'+CALENDAR.length+'</span><h2>'+esc(e.name)+'</h2><p class="muted">Brackenwood · 9 holes · '+esc(e.conditions)+'</p>'+btn('enter','Play tournament','primary')+prepPanel()+'</section><details class="panel"><summary>Golfing abilities</summary>'+skills()+'<p class="muted">Readiness affects actual competition performance.</p></details>'}
function tour(){return '<section class="panel stack"><span class="eyebrow">Season '+c.season+' · '+(c.tier==='regional'?'Regional':'Amateur')+'</span><h1>Tour calendar</h1>'+CALENDAR.map((e,i)=>{const x=c.results.find(a=>a.season===c.season&&a.index===i);return '<div class="list-row"><span class="muted">'+(i+1)+'</span><div><strong>'+esc(eventAt(i,c.tier).name)+'</strong><small>'+esc(e.conditions)+'</small></div><b class="gold">'+(x?place(x)+' · '+score(x.score):i===c.event?'Next':'—')+'</b></div>'}).join('')+'</section>'}
function standingTable(rows){return '<table aria-label="Season standings"><thead><tr><th>Pos</th><th>Golfer</th><th>Pts</th><th>Wins</th></tr></thead><tbody>'+rows.map(x=>'<tr class="'+(x.id==='player'?'you':'')+'"><td>'+x.rank+'</td><td>'+esc(x.id==='player'?c.name:x.name)+'</td><td>'+x.points+'</td><td>'+x.wins+'</td></tr>').join('')+'</tbody></table>'}
function history(){const record=m.records(c);return '<section class="panel stack"><span class="eyebrow">Your golfing story</span><h1>Career</h1><div class="stats">'+stat('Events',record.events)+stat('Wins',record.wins)+stat('Top 3',record.top3)+stat('Best round',record.best===null?'—':score(record.best))+'</div><p>Career credits earned: <strong>'+record.earnings+'</strong></p>'+c.seasons.map(x=>'<div class="list-row"><div><strong>Season '+x.season+' · '+esc(x.tier)+'</strong><small>'+x.wins+' wins · '+x.points+' points</small></div><b>#'+x.rank+'</b></div>').join('')+(c.results.length?'<details><summary>Tournament records</summary>'+c.results.slice().reverse().map(x=>'<div class="list-row"><div><strong>'+esc(x.event)+'</strong><small>Season '+x.season+'</small></div><b>'+place(x)+' · '+score(x.score)+'</b></div>').join('')+'</details>':'<p class="muted">Your first tournament is still ahead.</p>')+'<details><summary>Career settings</summary><p>Reset only this V0.3A preview. All earlier saves are untouched.</p>'+btn('reset','Reset V0.3A career')+'</details></section>'}
function base(){return '<div class="stack">'+notice()+(tab==='tour'?tour():tab==='standings'?'<section class="panel stack"><h1>Tour standings</h1><p class="muted">Season '+c.season+' · '+c.tier+'</p>'+standingTable(m.standings(c))+'</section>':tab==='history'?history():home())+nav()+'</div>'}
function board(rows,final=false){return '<section class="panel board"><div class="line"><h2>Leaderboard</h2><span class="muted">'+(final?'Final':'Live')+'</span></div><table aria-label="Tournament leaderboard"><thead><tr><th>Pos</th><th>Golfer</th><th>Score</th><th>Thru</th></tr></thead><tbody>'+rows.map(x=>'<tr class="'+(x.id==='player'?'you':'')+'"><td>'+(x.thru?place(x):'—')+'</td><td>'+esc(x.id==='player'?c.name:x.name)+'</td><td>'+(x.thru?score(x.relative):'—')+'</td><td>'+(x.thru||'—')+'</td></tr>').join('')+'</tbody></table></section>'}
function roundHead(state){const h=state.course[state.hole.index];return '<header class="round-head"><img src="'+crest+'" alt="TIP"><div><span class="eyebrow">'+esc(state.event.name)+'</span><h1>Hole '+(state.hole.index+1)+' · '+esc(h.name)+'</h1></div>'+btn('park','Exit','small',shotView?.flight&&!shotView.settled?'disabled':'')+'</header>'}
function scoreStrip(state){const s=r.summary(state),p=r.leaderboard(state).find(x=>x.id==='player');return '<div class="stats score-strip">'+stat('Thru',s.thru+'/9')+stat('Score',score(s.strokes-s.par))+stat('Position',p.thru?place(p):'—')+stat('Par',state.course[state.hole.index].par)+'</div>'}
function broadcast(){const s=current(),op=s.phase==='opportunity';const events=(op?s.events.slice(0,-1):s.events).slice(op?-3:-4);
 return '<section class="round-layout">'+roundHead(s)+scoreStrip(s)+notice()+'<section class="panel commentary"><div class="line"><h2><span class="live-dot"></span> Round commentary</h2><div class="pace">'+btn('pace',quick?'Normal pace':'Quick pace','small')+btn('pause',paused?'Resume':'Pause','small',op?'disabled':'')+'</div></div><div aria-label="Recent commentary">'+events.map(e=>'<div class="story '+esc(e.kind)+'"><b>'+ (e.kind==='rival-news'?'FIELD':'H'+e.hole)+'</b><span>'+esc(e.text)+'</span></div>').join('')+'</div></section>'+(op?'<section class="moment-card"><span class="eyebrow">Your moment · Stroke '+(s.hole.strokes+1)+'</span><h2>'+esc(s.context.title)+'</h2><p>'+esc(s.context.body)+' '+esc(s.context.stakes)+'</p>'+btn('take','Take control','primary')+'</section>':'')+'<div class="round-scroll">'+board(r.leaderboard(s))+'</div></section>'}
function parkedView(){return '<div class="stack">'+notice()+'<section class="panel stack"><span class="eyebrow">Tournament in progress</span><h1>'+esc(current().event.name)+'</h1><p>Your round is paused. Continue at your saved position.</p>'+scoreStrip(current())+btn('resume-round','Resume tournament','primary')+'</section>'+board(r.leaderboard(current()))+'</div>'}
function shotOutcome(v){const s=v.result;return s.holed?'In the cup!':s.penalty?'Penalty · replay from previous lie':s.lie==='green'?ft(s.remaining)+' to the cup':s.lie[0].toUpperCase()+s.lie.slice(1)+' · '+yd(s.remaining)+' left'}
function shotArena(){
 const v=shotView,state=v.state,h=v.h,hs=state.hole,p=v.prepared,putt=p.spec.putting,d=r.distance(hs.ball,h.pin),read=putt?r.puttingRead(h,hs.ball):null;
 const info=putt?read.break+' · '+read.pace:'Wind '+Math.round(Math.hypot(h.wind.x,h.wind.y)*2.2)+' mph';
 const end=v.settled,flight=v.flight;
 return '<section class="shot-layout">'+roundHead(state)+'<div class="shot-title"><h2>'+esc(state.context.title)+'</h2><span>Stroke '+(hs.strokes+1)+'</span></div><div class="shot-info"><strong>'+esc(p.lie)+' · '+(putt?ft(d):yd(d))+'</strong><span>'+esc(p.club.name)+'</span><span>'+esc(info)+'</span></div>'+notice()+'<div class="playfield '+(putt?'putting':'')+' '+(flight?'flight':'')+'" id="playfield"><div class="scene-layer"><canvas id="course" aria-label="'+(putt?'Putting green, cup, slope and line':'Golf course, ball, target and hazards')+'"></canvas>'+(!flight?'<button id="ball" class="ball" aria-label="'+(putt?'Pull the ball back for pace and sideways for line. Keyboard: arrow keys aim, hold and release Space.':'Pull the ball back for distance, hold and release on gold. Keyboard: hold and release Space.')+'"></button>':'')+'</div>'+(!flight?'<div class="swing-overlay">'+(!putt?'<div class="impact-label"><span>Release on gold</span><span id="power-read">'+yd(p.spec.range*p.spec.maxPower)+' max</span></div><div class="timing" id="meter" data-impact="-1"><div class="zone"></div><div class="needle"></div></div>':'<div class="impact-label"><span id="aim-read">Read the green</span><span>'+ft(p.spec.range*p.spec.maxPower)+' stroke range</span></div>')+'</div><div class="gesture-help">'+(putt?'Pull back for pace · angle for line':'Pull back · hold · release on gold')+'</div>':'<span class="scene-caption">'+(end?'Ball at rest':putt?'Watch the roll':'Ball in flight')+'</span>')+'</div>'+(end?'<section class="outcome"><div class="line"><span class="eyebrow">'+esc(v.result.club==='putter'?'Putt complete':v.result.quality)+'</span><span class="muted">'+(putt?'Roll '+ft(v.result.rollDistance):'Carry '+yd(v.result.carryDistance))+'</span></div><h2>'+esc(shotOutcome(v))+'</h2><p>'+esc(putt?puttMiss(h,v.result):v.result.penalty?'A penalty has been added.':'The actual lie carries into the round.')+'</p>'+btn('continue-round','Continue round','primary')+'</section>':flight?'<div class="flight-note" role="status">Tracking your shot…</div>':'<p class="muted shot-hint">'+(putt?'Judge distance in feet and read the slope.':'Prepared club and target · pull length sets distance.')+'</p>')+'</section>';
}
function result(){const x=c.result;return '<div class="stack">'+notice()+'<section class="panel result-hero"><span class="eyebrow">'+esc(x.event)+' · Final</span><h1>'+esc(x.place===1?(x.tied?'Shared first place':'Tournament winner'):'Round complete')+'</h1><div class="stats">'+stat('Finish',place(x))+stat('Score',score(x.score))+stat('Credits','+'+x.credits)+stat('Season points','+'+x.points)+'</div><p>'+esc('Reputation +'+x.reputation+' · '+m.readyLabel(c.readiness)+' for the next event')+'</p>'+btn('next-event',c.event===7?'Review season':'Next tournament','primary')+'</section>'+board(x.board,true)+'<details class="panel"><summary>Your scorecard · '+x.manual+' playable shots</summary><table><thead><tr><th>Hole</th><th>Par</th><th>Strokes</th></tr></thead><tbody>'+x.card.map(h=>'<tr><td>'+h.hole+'</td><td>'+h.par+'</td><td>'+h.strokes+'</td></tr>').join('')+'</tbody></table></details></div>'}
function season(){const x=c.seasons.at(-1);return '<div class="stack">'+notice()+'<section class="panel result-hero"><span class="eyebrow">Season '+x.season+' complete</span><h1>'+ (x.promoted?'A new opportunity':'Another chapter awaits')+'</h1><div class="stats">'+stat('Ranking','#'+x.rank)+stat('Wins',x.wins)+stat('Ability',m.ability(c))+stat('Credits',c.credits)+'</div><p>'+(x.promoted?'You have earned an invitation to compete in the stronger Regional Series.':'Your golfer carries all development, credits and career history into the next season.')+'</p>'+(x.promoted?btn('regional','Accept regional invitation','primary'):'')+btn('next-season','Begin season '+(c.season+1),x.promoted?'secondary':'primary')+(c.tier==='regional'?btn('local','Return to amateur series','secondary'):'')+'</section><section class="panel"><h2>Final season standings</h2>'+standingTable(m.standings(c))+'</section></div>'}
function render(focus=false){
 viewport();const active=document.activeElement?.dataset.act,roundActive=c?.phase==='round'&&!parked;
 document.documentElement.classList.toggle('round-active',roundActive);document.documentElement.classList.toggle('shot-active',!!shotView);
 main.innerHTML=!c?welcome():shotView?shotArena():c.phase==='round'?(parked?parkedView():broadcast()):c.phase==='result'?result():c.phase==='season'?season():base();
 sceneObserver?.disconnect();
 if(shotView){draw(shotView.lastT||0);if(!shotView.flight)bindGesture();if(typeof ResizeObserver==='function'){sceneObserver=new ResizeObserver(()=>{if(!shotView)return;if(drag)cancel();draw(shotView.lastT||0)});sceneObserver.observe($('#course'))}}
 if(focus)main.focus({preventScroll:true});else if(active)main.querySelector('[data-act="'+active+'"]')?.focus({preventScroll:true});
 const last=current()?.events.at(-1);if(last&&last.id!==serial){serial=last.id;announce.textContent=last.text}
}
function schedule(){
 clearTimeout(timer);if(!c||c.phase!=='round'||parked||paused||shotView||error||current().phase==='opportunity')return;
 const type=current().events.at(-1)?.kind,delay=quick?100:type==='hole-score'||type==='rival-news'?1350:750;
 timer=setTimeout(()=>{timer=null;if(!c||parked||paused||shotView)return;save(m.tick(c));render();schedule()},delay)
}
function openShot(){
 if(current()?.phase!=='opportunity')return;clearTimeout(timer);
 const s=current(),h=s.course[s.hole.index];
 shotView={state:s,h,prepared:momentSetup(h,s.hole.ball,s.profile),aim:0,flight:false,settled:false};render(true);$('#ball')?.focus({preventScroll:true})
}
function draw(t=0){
 if(!shotView||!$('#course'))return;const v=shotView,canvas=$('#course'),s=v.state;v.lastT=t;
 drawScene(canvas,v.h,s.hole.ball,v.prepared.plan,s.profile,v.flight?{t:v.settled?1:t,result:v.result}:null,v.aim);
 if(!v.flight){const ball=$('#ball');if(ball){ball.style.left=(Number(canvas.dataset.ballX)/Math.max(1,canvas.clientWidth)*100)+'%';ball.style.top=(Number(canvas.dataset.ballY)/Math.max(1,canvas.clientHeight)*100)+'%';ball.style.transform='translate(-50%,-50%)'}}
}
function clock(now){if(drag?.clock)drag.clock=advanceClock(drag.clock,now,strikeRate(shotView.prepared.spec,drag.depth))}
function displayDrag(now){
 if(!drag||!shotView)return;const v=shotView,p=v.prepared,ball=$('#ball');clock(now);
 const depth=drag.depth,impact=p.spec.putting?0:drag.clock?currentImpact(drag.clock,p.spec):-1;
 ball.style.transform='translate(calc(-50% + '+drag.drawX+'px),calc(-50% + '+depth*drag.travel+'px))';ball.dataset.depth=depth;ball.dataset.aim=v.aim;
 if(p.spec.putting){$('#aim-read').textContent=v.aim>1?'Start line right':v.aim< -1?'Start line left':'At cup';}
 else{const meter=$('#meter'),zone=impactWindow(v.state.profile,p.club,p.lie,powerAtDepth(p.spec,depth));meter.dataset.impact=impact;meter.dataset.elapsed=drag.clock?.elapsed||0;meter.dataset.power=powerAtDepth(p.spec,depth);meter.classList.toggle('in-zone',Math.abs(impact)<=zone&&depth>=CANCEL_DEPTH);meter.querySelector('.needle').style.left=(impact+1)*50+'%';meter.querySelector('.zone').style.width=zone*100+'%';$('#power-read').textContent=depth>0?yd(powerAtDepth(p.spec,depth)*p.spec.range):yd(p.spec.range*p.spec.maxPower)+' max'}
}
function updateGesture(dx,dy,now){
 if(!drag)return;clock(now);const v=shotView,p=v.prepared,g=gesture(dx,dy,drag.travel,p.spec.putting,drag.baseAim);
 drag.depth=g.depth;drag.drawX=p.spec.putting?Math.max(-45,Math.min(45,dx)):0;
 if(p.spec.putting&&g.aim!==v.aim){v.aim=g.aim;draw()}
 if(!p.spec.putting){if(drag.depth>=CANCEL_DEPTH&&!drag.clock)drag.clock=newClock(now);if(drag.depth<CANCEL_DEPTH)drag.clock=null}
 displayDrag(now);
}
function animation(now){if(!drag)return;if(drag.keyboard)updateGesture(0,Math.min(drag.travel,(now-drag.start)/1300*drag.travel),now);else displayDrag(now);raf=requestAnimationFrame(animation)}
function cancel(){if(!drag)return;cancelAnimationFrame(raf);drag=null;shotView.aim=0;draw();const meter=$('#meter');if(meter){meter.dataset.impact='-1';meter.dataset.elapsed='0';meter.dataset.power='0';meter.classList.remove('in-zone');meter.querySelector('.needle').style.left='0%';$('#power-read').textContent=yd(shotView.prepared.spec.range*shotView.prepared.spec.maxPower)+' max'}if($('#aim-read'))$('#aim-read').textContent='Read the green'}
function bindGesture(){
 const ball=$('#ball'),field=$('#playfield');if(!ball)return;
 const begin=(now,x,y,id,keyboard=false)=>{if(drag||shotView.flight)return;const b=ball.getBoundingClientRect(),f=field.getBoundingClientRect(),travel=Math.max(20,f.bottom-(b.y+b.height/2)-24);drag={start:now,x,y,id,keyboard,travel,depth:0,clock:null,drawX:0,baseAim:keyboard?shotView.aim:0};ball.dataset.travel=travel;raf=requestAnimationFrame(animation)};
 ball.addEventListener('pointerdown',ev=>{if(!ev.isPrimary||ev.button!==0)return;ev.preventDefault();begin(performance.now(),ev.clientX,ev.clientY,ev.pointerId);ball.setPointerCapture(ev.pointerId)});
 ball.addEventListener('pointermove',ev=>{if(drag?.id===ev.pointerId)updateGesture(ev.clientX-drag.x,ev.clientY-drag.y,performance.now())});
 ball.addEventListener('pointerup',ev=>{if(drag?.id!==ev.pointerId)return;updateGesture(ev.clientX-drag.x,ev.clientY-drag.y,performance.now());release()});
 ball.addEventListener('pointercancel',()=>cancel());ball.addEventListener('lostpointercapture',()=>{if(drag&&!drag.keyboard)cancel()});
 ball.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();cancel();return}if(!drag&&shotView.prepared.spec.putting&&['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();shotView.aim=Math.max(-18,Math.min(18,shotView.aim+(ev.key==='ArrowLeft'?-2:2)));draw();$('#aim-read').textContent=shotView.aim>0?'Start line right':shotView.aim<0?'Start line left':'At cup';return}if(ev.code==='Space'){ev.preventDefault();if(!ev.repeat)begin(performance.now(),0,0,'key',true)}});
 ball.addEventListener('keyup',ev=>{if(ev.code==='Space'){ev.preventDefault();if(drag?.keyboard)release()}});
 ball.addEventListener('blur',()=>{if(drag?.keyboard)cancel()});
}
function release(){
 if(!drag)return;const v=shotView,p=v.prepared;clock(performance.now());const depth=drag.depth,impact=p.spec.putting?0:currentImpact(drag.clock||newClock(performance.now()),p.spec);
 if(depth<CANCEL_DEPTH){cancel();return}
 cancelAnimationFrame(raf);drag=null;
 try{const input=shotInput(v.h,v.state.hole.ball,v.state.profile,depth,impact,v.aim),next=m.play(c,input.plan,input.timing,input.input);
 if(!save(next)){shotView=null;render();return}
 v.result=next.round.hole.shots.at(-1);v.flight=true;render();flightStart=performance.now();
 const duration=reduce.matches?80:Math.min(2500,flightDurations(v.result).duration);
 function fly(now){const t=Math.min(1,(now-flightStart)/duration);draw(t);if(t<1)flightRaf=requestAnimationFrame(fly);else{v.settled=true;render(true);main.querySelector('[data-act="continue-round"]')?.focus({preventScroll:true})}}
 flightRaf=requestAnimationFrame(fly);
 }catch(e){error=e.message;paused=true;shotView=null;render()}
}
main.addEventListener('submit',ev=>{if(ev.target.id!=='create')return;ev.preventDefault();const data=new FormData(ev.target);change(()=>m.createCareer(data.get('name'),data.get('background'),crypto.randomUUID?.()||String(Date.now())))});
main.addEventListener('change',ev=>{if(ev.target.id==='skill')skill=ev.target.value});
main.addEventListener('click',ev=>{
 const a=ev.target.closest('button[data-act]')?.dataset.act;if(!a)return;
 if(a==='reload'){location.reload();return}
 if(a==='reset'){if(!confirm('Erase only this V0.3A career? Earlier TIPTour saves will remain.'))return;try{stop();if(!temporary)reset(storage,raw);c=null;raw=null;status='empty';error='';tab='home';render(true)}catch(e){error=e.message;render()}return}
 if(a.startsWith('tab-')){tab=a.slice(4);render(true);return}
 if(a==='prep'||a==='close-prep'){prepOpen=a==='prep';render();return}
 if(['practice','rest','coaching'].includes(a)){change(x=>m.prepare(x,a,skill));return}
 if(a==='enter'){paused=parked=false;prepOpen=false;serial=0;change(m.enter);return}
 if(a==='pace'){quick=!quick;render();schedule();return}
 if(a==='pause'){paused=!paused;render();schedule();return}
 if(a==='take'){openShot();return}
 if(a==='park'){stop();shotView=null;parked=true;paused=true;render(true);return}
 if(a==='resume-round'){parked=paused=false;render(true);schedule();return}
 if(a==='continue-round'){stop();shotView=null;render(true);schedule();return}
 if(a==='next-event'){tab='home';change(m.continueCareer);return}
 if(['next-season','regional','local'].includes(a)){tab='home';change(x=>m.nextSeason(x,a==='regional'?'regional':a==='local'?'local':x.tier));return}
});
window.addEventListener('storage',ev=>{if(ev.key===m.SAVE_KEY&&ev.newValue!==raw){stop();paused=true;shotView=null;error='Career changed in another tab. Reload to resume.';render()}});
function resize(){viewport();requestAnimationFrame(()=>{viewport();if(shotView){if(drag)cancel();draw(shotView.settled?1:shotView.lastT||0)}})}window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
render(true);schedule();
