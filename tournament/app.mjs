import * as e from './engine.mjs';
import {drawMap} from './map.mjs';
const main=document.querySelector('#main'),announce=document.querySelector('#announce');
const $=s=>main.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=null,profile='rookie',control='gesture',pace='normal',paused=false,shotView=false,plan=null,aimStyle='safe',projection=null,timer=null,frame=0,flightTimer=null,animating=false,swingStarted=null,drag=null,roundNumber=1,seed='brackenwood-1',startTime=0,lastAnnounced=0,results={};
const fmt=d=>d<15?Math.round(d*3)+' ft':Math.round(d)+' yd';
const modeName=m=>m==='gesture'?'Pull & release':'Timing meter';
const stat=(label,value,clazz='')=>`<div class="stat ${clazz}"><span>${label}</span><strong>${value}</strong></div>`;
const player=()=>e.leaderboard(state).find(r=>r.id==='player');
const wind=h=>(h.wind.y>=0?(h.wind.x>=0?'↗':'↖'):(h.wind.x>=0?'↘':'↙'))+' '+Math.round(Math.hypot(h.wind.x,h.wind.y)*4)+' mph';
function focusMain(){window.scrollTo(0,0);main.focus({preventScroll:true})}
function holes(){
 return `<div class="hole-strip" aria-label="Nine-hole scorecard">${e.HOLES.map((h,i)=>`<div class="${state?.cards[i]?'done':state?.hole.index===i&&state.phase!=='finished'?'current':''}"><span>${i+1}</span><strong>${state?.cards[i]?e.scoreLabel(state.cards[i].strokes,h.par):h.par}</strong></div>`).join('')}</div>`;
}
function radio(name,value,title,desc,selected){
 return `<label class="choice"><input type="radio" name="${name}" value="${value}" ${value===selected?'checked':''}><span><strong>${title}</strong><small>${desc}</small></span></label>`;
}
function home(){
 const p=e.profileById(profile);
 return `<div class="stack"><section class="hero"><img src="../assets/first-tee.webp" alt="Golfer walking toward a quiet course at sunrise" width="1100" height="619"><div><span class="eyebrow">Brackenwood Amateur Open</span><h1>The Tournament Experience</h1><p>Follow the round. Step in when it matters. Every stroke you play shapes the tournament.</p></div></section>
 <section class="panel settings"><div class="golfer"><label for="profile">Your golfer</label><select id="profile">${e.PROFILES.map(x=>`<option value="${x.id}" ${x.id===profile?'selected':''}>${x.name}</option>`).join('')}</select><div class="abilities">${[['Drive',p.drive],['Approach',p.approach],['Touch',p.touch],['Putt',p.putt],['Nerve',p.composure]].map(([a,b])=>`<div class="ability"><span>${a}</span><strong>${b}</strong></div>`).join('')}</div></div>
 <fieldset class="choices"><legend>Shot control</legend><div class="choice-grid">${radio('control','gesture','Pull &amp; release','Aim, pull back and let go',control)}${radio('control','timing','Timing meter','Tap in the gold zone',control)}</div></fieldset>
 <fieldset class="choices"><legend>Commentary pace</legend><div class="choice-grid">${radio('pace','normal','Normal','Follow the action',pace)}${radio('pace','quick','Quick','Faster updates',pace)}</div></fieldset></section>
 <button class="primary entry" data-action="start">Enter tournament</button>
 <section class="panel course-info"><div class="line"><h2>Brackenwood Golf Club</h2><span class="gold">Par ${e.PAR}</span></div>${holes()}<p class="muted">Nine fictional holes · Eight golfers · Around four to six featured opportunities. Session-only practice; no career data is read or written.</p></section></div>`;
}
function head(){
 const sum=e.summary(state),r=player(),h=e.HOLES[state.hole.index];
 return `<section class="round-head"><div class="line"><div><span class="eyebrow">Brackenwood Amateur Open</span><h1>Hole ${state.hole.index+1} · ${esc(h.name)}</h1></div><button class="exit" data-action="exit">Exit</button></div><div class="score-strip">${stat('Thru',sum.thru+'/9')}${stat('Score',e.scoreLabel(sum.strokes,sum.par))}${stat('Position',sum.thru?e.placeLabel(r):'—','position')}${stat('Par',h.par)}</div>${holes()}</section>`;
}
function board(){
 const rows=e.leaderboard(state);
 return `<section class="panel board-panel"><div class="line"><h2>Leaderboard</h2><span class="muted">${state.phase==='finished'?'Final':'Live'}</span></div>
 <table class="table" aria-label="Tournament leaderboard"><thead><tr><th>Pos</th><th>Golfer</th><th class="num">Score</th><th class="num">Thru</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.id==='player'?'you':''}"><td>${r.thru?e.placeLabel(r):'—'}</td><td>${esc(r.name)}</td><td class="num">${r.thru?e.scoreLabel(r.relative,0):'—'}</td><td class="num">${r.thru||'—'}</td></tr>`).join('')}</tbody></table></section>`;
}
const storyClass=event=>event.kind==='hole-score'?'score':event.kind==='opportunity'||event.kind==='follow-up'?'chance':event.kind==='manual-shot'?'shot':'';
function commentary(){
 const live=state.phase!=='opportunity'&&!paused;
 const lines=(state.phase==='opportunity'?state.events.slice(0,-1):state.events).slice(-4);
 return `<section class="panel broadcast"><div class="story-head"><span class="live-mark ${live?'':'paused'}" aria-hidden="true"></span><h2>Round commentary</h2><button class="pace-button" data-action="pace">${pace==='normal'?'Quick pace':'Normal pace'}</button><button class="pace-button" data-action="pause" ${state.phase==='opportunity'?'disabled':''}>${paused?'Resume':'Pause'}</button></div>
 <div class="story" aria-label="Recent commentary">${lines.map((event,i)=>`<div class="story-line ${storyClass(event)} ${i===lines.length-1?'latest':''}" data-kind="${event.kind}"><span>H${event.hole}</span><p>${esc(event.text)}</p></div>`).join('')}</div>
 ${state.phase==='opportunity'?`<div class="chance-panel"><span class="eyebrow">Your moment · Stroke ${state.hole.strokes+1}</span><h2>${esc(state.context.title)}</h2><p>${esc(state.context.body)}</p><button class="primary take-shot" data-action="take">Take control</button></div>`:`<div class="status-line"><span class="status">${paused?'Commentary paused':'Round in progress'}</span><span>${state.hole.holed||state.hole.pickedUp?'Card being recorded':state.phase==='between'?'Heading to next tee':'Your golfer is playing…'}</span></div>`}
 </section>`;
}
function broadcast(){
 return `<div class="stack">${head()}${commentary()}${board()}<details class="panel"><summary>Full round story</summary><div class="history-list">${state.events.map(ev=>`<div class="history-row"><strong>Hole ${ev.hole}</strong>${esc(ev.text)}</div>`).join('')}</div></details></div>`;
}
function controls(){
 const h=e.HOLES[state.hole.index],hs=state.hole,p=state.profile,lie=e.lieAt(h,hs.ball),putt=lie==='green',read=putt?e.puttingRead(h,hs.ball):null,club=e.clubOf(plan),zone=e.sweetSpot(p,club);
 const type=state.context.type;
 return `<div class="stack shot-view">${head()}<div class="shot-top"><span class="eyebrow">Your moment · Stroke ${hs.strokes+1}</span><h2>${esc(state.context.title)}</h2><p>${esc(state.context.body)}</p></div>
 <section class="map-panel"><div class="map-top"><span>${lie[0].toUpperCase()+lie.slice(1)} · ${fmt(e.distance(hs.ball,h.pin))} to pin</span><span>${putt?read.break:'Wind '+wind(h)}</span></div><canvas id="course" aria-label="${putt?'Green view with slope arrows and cup':'Schematic golf hole'}; tap the map to change target, or use aim buttons"></canvas><div class="map-foot"><span>${putt?read.pace+' · arrows show slope':'Tap course to aim'}</span><span>Gold = intended line</span></div></section>
 <div class="aims"><button data-action="safe" aria-pressed="${aimStyle==='safe'}">${putt?'Read &amp; aim':'Aim safe'}</button><button data-action="flag" aria-pressed="${aimStyle==='flag'}">${putt?'Aim at cup':'Attack flag'}</button></div>
 <div class="planned"><div><span class="muted">Planned shot · </span><strong id="club-name">${club.name}</strong><div id="planned-distance">${fmt(e.carry(hs.ball,p,h,plan))} planned</div></div><div class="fine"><button data-action="left" aria-label="Adjust aim left">←</button><button data-action="right" aria-label="Adjust aim right">→</button></div></div>
 <section class="execution">${control==='gesture'?`<div class="line"><span class="exec-title">Pull &amp; release</span><span class="muted">Match the gold marker</span></div><div class="strike-pad" id="pull-pad" role="img" aria-label="Pull the ball straight down to the gold marker and release. Use Play planned shot for an accessible alternative."><div class="rail"></div><div class="target-zone"></div><span class="target-text">Planned power</span><div class="marker"></div><div class="ball" id="pull-ball"></div><span class="pull-tip">Pull the ball ↓</span><span class="pull-read" id="pull-read">Ready</span></div><p class="strike-note" id="strike-note">Pull further for more power; sideways movement affects the strike.</p><button class="fallback" data-action="steady">Play planned shot (steady)</button>`:`<div class="line"><span class="exec-title">Timing meter</span><span class="muted">Strike in gold</span></div><div class="meter-track" id="meter" data-timing="0" aria-hidden="true"><span class="zone" style="left:${50-zone*50}%;width:${zone*100}%"></span><span class="needle" id="needle"></span></div><button id="strike" class="primary" data-action="strike">Start swing</button><p class="strike-note" id="strike-note">Tap Start swing, then Strike when the marker reaches gold.</p><button class="fallback" data-action="steady">Play planned shot (steady)</button>`}</section>
 </div>`;
}
function compare(){
 const records=['gesture','timing'].map(k=>results[profile+'|'+seed+'|'+k]).filter(Boolean);
 if(records.length<2)return '';
 return `<section class="panel"><h2>Same-course control comparison</h2><table class="table" aria-label="Control comparison"><thead><tr><th>Control</th><th class="num">Score</th><th class="num">Shots</th><th class="num">Time</th></tr></thead><tbody>${records.map(r=>`<tr><td>${modeName(r.control)}</td><td class="num">${e.scoreLabel(r.strokes,r.par)}</td><td class="num">${r.manual}</td><td class="num">${Math.floor(r.seconds/60)}:${String(r.seconds%60).padStart(2,'0')}</td></tr>`).join('')}</tbody></table><p class="muted">Matched golfer and seed; includes decision time, commentary and any pauses.</p></section>`;
}
function result(){
 const sum=e.summary(state),r=player(),record=results[profile+'|'+seed+'|'+control],other=control==='gesture'?'timing':'gesture';
 return `<div class="stack"><section class="result-hero panel"><span class="eyebrow">Brackenwood Amateur Open · Final</span><h1>${r.place===1?(r.tied?'Shared first place':'Tournament winner'):'Round complete'}</h1><p class="muted">${sum.strokes} strokes · Par ${sum.par} · ${modeName(control)}</p><div class="result-stats">${stat('Finish',e.placeLabel(r))}${stat('To par',e.scoreLabel(sum.strokes,sum.par))}${stat('Moments',sum.windows)}</div><p>${sum.manual} shots played, ${sum.auto} simulated · ${Math.floor(record.seconds/60)}m ${record.seconds%60}s</p></section>
 <div class="result-actions"><button class="primary" data-action="again">Play again · New round</button><button data-action="compare">Replay same seed with ${modeName(other).toLowerCase()}</button><button data-action="home">Back to tournament setup</button></div>
 ${compare()}${board()}<section class="panel"><h2>Your scorecard</h2><table class="table scorecard" aria-label="Final scorecard"><thead><tr><th>Hole</th><th class="num">Par</th><th class="num">Strokes</th><th class="num">To par</th></tr></thead><tbody>${state.cards.map((h,i)=>`<tr><td>${i+1} · ${esc(e.HOLES[i].name)}</td><td class="num">${e.HOLES[i].par}</td><td class="num">${h.strokes}</td><td class="num">${e.scoreLabel(h.strokes,e.HOLES[i].par)}</td></tr>`).join('')}</tbody></table></section><details class="panel"><summary>Round story · ${sum.manual} manual strokes</summary><div class="history-list">${state.events.filter(x=>x.kind==='manual-shot'||x.kind==='hole-score'||x.kind==='opportunity'||x.kind==='follow-up').map(ev=>`<div class="history-row"><strong>Hole ${ev.hole}</strong>${esc(ev.text)}</div>`).join('')}</div></details></div>`;
}
function redraw(flight=null){
 if(!shotView||!state||!$('#course'))return;
 projection=drawMap($('#course'),e.HOLES[state.hole.index],state.hole.ball,plan,state.profile,flight);
}
function render(focus=false){
 const active=document.activeElement,action=active?.dataset?.action,id=active?.id;
 const expanded=[...main.querySelectorAll('details')].map(d=>d.open);
 main.innerHTML=!state?home():state.phase==='finished'?result():shotView?controls():broadcast();
 if(shotView)redraw();
 [...main.querySelectorAll('details')].forEach((d,i)=>{if(expanded[i])d.open=true});
 if(focus)focusMain();else if(action)main.querySelector(`[data-action="${action}"]`)?.focus({preventScroll:true});else if(id)document.getElementById(id)?.focus({preventScroll:true});
 const last=state?.events.at(-1);
 if(last&&last.id!==lastAnnounced){announce.textContent=last.text;lastAnnounced=last.id}
 if(!state)announce.textContent='';
}
function clear(){clearTimeout(timer);timer=null}
function schedule(){
 clear();if(!state||paused||shotView||animating||state.phase==='opportunity'||state.phase==='finished')return;
 const last=state.events.at(-1)?.kind;
 const delay=pace==='quick'?(last==='manual-shot'?600:240):(last==='manual-shot'?2300:last==='hole-score'?2300:last==='hole-start'?1800:1500);
 timer=setTimeout(()=>{
  timer=null;if(!state||paused||animating||shotView)return;
  state=e.tick(state);
  if(state.phase==='finished'){results[profile+'|'+seed+'|'+control]={...e.summary(state),control,seconds:Math.max(1,Math.round((performance.now()-startTime)/1000))};render(true)}
  else{render();schedule()}
 },delay);
}
function start(newSeed=false){
 clear();cancelAnimationFrame(frame);clearTimeout(flightTimer);if(newSeed)seed='brackenwood-'+(++roundNumber);
 paused=false;shotView=false;animating=false;swingStarted=null;drag=null;lastAnnounced=0;state=e.newTournament({seed,profile});startTime=performance.now();render(true);schedule();
}
function openShot(){
 if(state?.phase!=='opportunity')return;clear();shotView=true;aimStyle='safe';plan=e.recommendedPlan(e.HOLES[state.hole.index],state.hole.ball,state.profile);render(true);
}
function refreshPlan(){
 const h=e.HOLES[state.hole.index],p=state.profile,ball=state.hole.ball,club=e.clubOf(plan);
 $('#club-name').textContent=club.name;$('#planned-distance').textContent=fmt(e.carry(ball,p,h,plan))+' planned';
 for(const a of ['safe','flag'])main.querySelector(`[data-action="${a}"]`)?.setAttribute('aria-pressed',String(aimStyle===a));
 const met=$('#meter .zone');if(met){const z=e.sweetSpot(p,club);met.style.left=(50-z*50)+'%';met.style.width=z*100+'%'}
 redraw();
}
function setTarget(target){plan=e.planShot(e.HOLES[state.hole.index],state.hole.ball,state.profile,target);aimStyle='custom';refreshPlan()}
function lock(b){main.querySelectorAll('.aims button,.fine button,.round-head .exit,.fallback').forEach(x=>x.disabled=b)}
function execute(chosen,timing){
 if(!shotView||animating||state?.phase!=='opportunity')return;
 clear();cancelAnimationFrame(frame);swingStarted=null;drag=null;animating=true;lock(true);const strike=$('#strike');if(strike){strike.disabled=true;strike.textContent='Ball in motion…'}const pad=$('#pull-pad');if(pad)pad.style.pointerEvents='none';$('#strike-note').textContent='Watch the result.';
 const next=e.playOpportunity(state,chosen,timing),shot=next.hole.shots.at(-1);
 // Use the actual released power for the flight, not the nominal target.
 const planned=plan;plan=chosen;redraw({t:0,result:shot});
 const finish=()=>{if(!animating)return;clearTimeout(flightTimer);cancelAnimationFrame(frame);state=next;plan=planned;animating=false;shotView=false;render(true);schedule()};
 if(reduce){finish();return}
 const start=performance.now(),duration=shot.club==='putter'?760:900;
 function animate(now){if(!animating)return;const t=Math.min(1,(now-start)/duration);redraw({t,result:shot});if(t>=1)finish();else frame=requestAnimationFrame(animate)}
 frame=requestAnimationFrame(animate);flightTimer=setTimeout(finish,duration+400);
}
function timingAt(now){const x=((now-swingStarted)%1600)/1600;return (x<.5?x*4:4-4*x)-1}
function swingTick(now){if(swingStarted===null)return;const t=timingAt(now);$('#needle').style.left=(50+t*50)+'%';$('#meter').dataset.timing=t.toFixed(4);frame=requestAnimationFrame(swingTick)}
function strike(){
 if(animating||!shotView)return;
 if(swingStarted===null){swingStarted=performance.now();lock(true);$('#strike').textContent='Strike';$('#strike-note').textContent='Tap as the marker crosses gold.';frame=requestAnimationFrame(swingTick)}
 else execute(plan,timingAt(performance.now()));
}
function pullDown(ev){
 const pad=ev.target.closest('#pull-pad');if(!pad||!shotView||animating||drag||!ev.isPrimary)return;
 const r=pad.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
 if(Math.abs(x-r.width/2)>40||Math.abs(y-20)>28){$('#pull-read').textContent='Start on the ball';return}
 ev.preventDefault();drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:0,dy:0};pad.setPointerCapture(ev.pointerId);pad.classList.add('dragging');lock(true);
}
function pullMove(ev){
 if(!drag||ev.pointerId!==drag.id)return;ev.preventDefault();
 drag.dx=Math.max(-55,Math.min(55,ev.clientX-drag.x));drag.dy=Math.max(0,Math.min(108,ev.clientY-drag.y));
 $('#pull-ball').style.transform=`translate(calc(-50% + ${drag.dx}px),calc(-50% + ${drag.dy}px))`;
 const off=Math.abs(drag.dx);
 $('#pull-read').textContent=Math.round(drag.dy/72*100)+'% of planned · '+(off<8?'Centred':off<18?'Off-centre':'Mishit');
}
function pullUp(ev){
 if(!drag||ev.pointerId!==drag.id)return;pullMove(ev);const {dx,dy}=drag;
 const cancel=ev.type==='pointercancel'||dy<10;drag=null;
 const pad=$('#pull-pad');pad?.classList.remove('dragging');if(pad?.hasPointerCapture(ev.pointerId))pad.releasePointerCapture(ev.pointerId);
 if(cancel){$('#pull-ball').style.transform='translate(-50%,-50%)';$('#pull-read').textContent='Ready';lock(false);return}
 const chosen=e.gestureShot(plan,dx,dy);execute(chosen.plan,chosen.timing);
}
main.addEventListener('pointerdown',pullDown);main.addEventListener('pointermove',pullMove);main.addEventListener('pointerup',pullUp);main.addEventListener('pointercancel',pullUp);
main.addEventListener('click',ev=>{
 if(ev.target.id==='course'&&shotView&&!animating&&swingStarted===null&&!drag&&projection){const r=ev.target.getBoundingClientRect();setTarget(projection.world(ev.clientX-r.left,ev.clientY-r.top));return}
 const b=ev.target.closest('button');if(!b||b.disabled||animating||drag)return;
 const a=b.dataset.action;
 if(a==='start'){start();return}
 if(a==='again'){start(true);return}
 if(a==='compare'){control=control==='gesture'?'timing':'gesture';start();return}
 if(a==='home'){clear();state=null;shotView=false;render(true);return}
 if(!state)return;
 if(a==='exit'){if(swingStarted!==null)return;clear();if(confirm('Leave this tournament? Your career and earlier previews are unchanged.')){state=null;shotView=false;render(true)}else schedule();return}
 if(a==='pace'){pace=pace==='normal'?'quick':'normal';render();schedule();return}
 if(a==='pause'){paused=!paused;render();schedule();return}
 if(a==='take'){paused=false;openShot();return}
 if(a==='strike'){strike();return}
 if(a==='steady'&&shotView&&swingStarted===null){execute(plan,0);return}
 if(!shotView||swingStarted!==null)return;
 const h=e.HOLES[state.hole.index],ball=state.hole.ball;
 if(a==='safe'){aimStyle='safe';plan=e.recommendedPlan(h,ball,state.profile,'safe');refreshPlan()}
 if(a==='flag'){aimStyle='flag';plan=e.lieAt(h,ball)==='green'?e.planShot(h,ball,state.profile,h.pin):e.recommendedPlan(h,ball,state.profile,'flag');refreshPlan()}
 if(a==='left'||a==='right'){aimStyle='custom';plan={...plan,angle:plan.angle+(a==='left'?1:-1)*Math.PI/(e.lieAt(h,ball)==='green'?90:40)};refreshPlan()}
});
main.addEventListener('change',ev=>{
 if(ev.target.id==='profile'){profile=ev.target.value;render();return}
 if(ev.target.name==='control')control=ev.target.value;
 if(ev.target.name==='pace')pace=ev.target.value;
});
window.addEventListener('resize',()=>{if(!animating)redraw()});
render();
