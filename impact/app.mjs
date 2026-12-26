import * as e from './engine.mjs';
import {drawMap} from './map.mjs';
import {configure,effect} from './feedback.mjs';
const main=document.querySelector('#main'),announce=document.querySelector('#announce');
const $=s=>main.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=null,profile='rookie',control='gesture',pace='normal',paused=false,shotView=false,plan=null,aimStyle='safe',projection=null,timer=null,frame=0,flightTimer=null,animating=false,swingStarted=null,drag=null,roundNumber=1,seed='brackenwood-1',startTime=0,lastAnnounced=0,results={},audio=false,haptic=false,shotResult=null,activeSwing=null;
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
 return `<div class="stack"><section class="hero"><img src="../assets/first-tee.webp" alt="Golfer walking toward a quiet course at sunrise" width="1100" height="619"><div><span class="eyebrow">Brackenwood Amateur Open</span><h1>The Moment of Impact</h1><p>Follow the tournament, feel the swing and watch the shot unfold.</p></div></section>
 <section class="panel settings"><div class="golfer"><label for="profile">Your golfer</label><select id="profile">${e.PROFILES.map(x=>`<option value="${x.id}" ${x.id===profile?'selected':''}>${x.name}</option>`).join('')}</select><div class="abilities">${[['Drive',p.drive],['Approach',p.approach],['Touch',p.touch],['Putt',p.putt],['Nerve',p.composure]].map(([a,b])=>`<div class="ability"><span>${a}</span><strong>${b}</strong></div>`).join('')}</div></div>
 <fieldset class="choices"><legend>Shot control</legend><div class="choice-grid">${radio('control','gesture','Pull &amp; release','Pull for power, release on impact',control)}${radio('control','timing','Timing meter','Set power, then time impact',control)}</div></fieldset>
 <fieldset class="choices"><legend>Commentary pace</legend><div class="choice-grid">${radio('pace','normal','Normal','Follow the action',pace)}${radio('pace','quick','Quick','Faster updates',pace)}</div></fieldset><div class="effects"><label><input type="checkbox" id="audio" ${audio?'checked':''}>Shot sounds</label><label><input type="checkbox" id="haptic" ${haptic?'checked':''}>Haptics where supported</label></div></section>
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
const storyClass=event=>event.kind==='rival-news'?'rival':event.kind==='hole-score'?'score':event.kind==='opportunity'||event.kind==='follow-up'?'chance':event.kind==='manual-shot'?'shot':'';
function commentary(){
 const live=state.phase!=='opportunity'&&!paused;
 const lines=(state.phase==='opportunity'?state.events.slice(0,-1):state.events).slice(-4);
 return `<section class="panel broadcast"><div class="story-head"><span class="live-mark ${live?'':'paused'}" aria-hidden="true"></span><h2>Round commentary</h2><button class="pace-button" data-action="pace">${pace==='normal'?'Quick pace':'Normal pace'}</button><button class="pace-button" data-action="pause" ${state.phase==='opportunity'?'disabled':''}>${paused?'Resume':'Pause'}</button></div>
 <div class="story" aria-label="Recent commentary">${lines.map((event,i)=>`<div class="story-line ${storyClass(event)} ${i===lines.length-1?'latest':''}" data-kind="${event.kind}"><span>${event.kind==='rival-news'?'FIELD':'H'+event.hole}</span><p>${esc(event.text)}</p></div>`).join('')}</div>
 ${state.phase==='opportunity'?`<div class="chance-panel"><span class="eyebrow">Your moment · Stroke ${state.hole.strokes+1}</span><h2>${esc(state.context.title)}</h2><p>${esc(state.context.body)}</p>${state.context.stakes?`<div class="stakes">${esc(state.context.stakes)}</div>`:''}<button class="primary take-shot" data-action="take">Take control</button></div>`:`<div class="status-line"><span class="status">${paused?'Commentary paused':'Round in progress'}</span><span>${state.hole.holed||state.hole.pickedUp?'Card being recorded':state.phase==='between'?'Heading to next tee':'Your golfer is playing…'}</span></div>`}
 </section>`;
}
function broadcast(){
 return `<div class="stack">${head()}${commentary()}${board()}<details class="panel"><summary>Full round story</summary><div class="history-list">${state.events.map(ev=>`<div class="history-row" data-kind="${ev.kind}"><strong>${ev.kind==='rival-news'?'Field update':'Hole '+ev.hole}</strong>${esc(ev.text)}</div>`).join('')}</div></details></div>`;
}
function swingData(){const h=e.HOLES[state.hole.index],ball=state.hole.ball,p=state.profile;return e.swingSpec(h,ball,p,plan)}
function powerLabel(spec,fraction){return spec.kind==='putt'||spec.kind==='touch'&&spec.maxPower<1?fmt(spec.range*spec.maxPower*fraction):Math.round(fraction*spec.maxPower*100)+'%'}
function targetLabel(spec){return fmt(spec.required)+' · '+powerLabel(spec,spec.target)}
function zoneMarkup(spec,mode){
 const left=Math.max(0,(spec.target-spec.band)*100),width=Math.min(100-left,spec.band*200),over=spec.overdrive?(1/spec.maxPower)*100:100;
 return mode==='horizontal'?`<span class="power-zone" style="left:${left}%;width:${width}%"></span>${spec.overdrive?`<span class="over-zone" style="left:${over}%"></span>`:''}`:'';
}
function impactMarkup(zone){return `<div class="meter-track impact-meter" id="meter" data-impact="-1" data-timing="-1" aria-hidden="true"><span class="zone" style="left:${50-zone*50}%;width:${zone*100}%"></span><span class="needle" id="needle" style="left:0%"></span></div>`}
function executionControls(spec,zone){
 const read=targetLabel(spec),top=Math.max(7,Math.min(122,20+104*spec.target));
 if(control==='gesture')return `<div class="line"><span class="exec-title">Pull &amp; release</span><span class="muted" id="target-power">Target ${read}</span></div>
 <div class="strike-pad" id="pull-pad" role="img" data-target="${spec.target}" data-range="${spec.maxPower}" aria-label="Pull the ball to the gold power guide, hold briefly, then release as the strike marker passes gold. Return to the start to cancel.">
 <div class="rail"></div>${spec.overdrive?`<div class="overdrive-pad" style="top:${20+104/spec.maxPower}px">OVERDRIVE</div>`:''}
 <div class="target-zone" id="pull-zone" style="top:${top-7}px;height:14px"></div><span class="target-text" id="pull-target-text" style="top:${Math.max(5,top-10)}px">${powerLabel(spec,spec.target)}</span><div class="marker" id="pull-mark" style="top:${top}px"></div><div class="ball" id="pull-ball"></div><span class="pull-tip">Draw the ball ↓</span><span class="pull-read" id="pull-read">Range ${spec.rangeLabel}</span></div>
 <div class="line mini"><span>Impact</span><span id="impact-label">Hold at your power</span></div>${impactMarkup(zone)}
 <p class="strike-note" id="strike-note">Pull to your desired power. Hold briefly; release as impact crosses gold.</p><button class="fallback" data-action="steady">Play planned shot (steady)</button>`;
 return `<div class="line"><span class="exec-title">Power · Impact</span><span class="muted" id="target-power">Target ${read}</span></div>
 <div class="meter-track power-meter" id="power-meter" data-power="0" data-target="${spec.target}" aria-hidden="true">${zoneMarkup(spec,'horizontal')}<span class="power-fill" id="power-fill"></span><span class="needle" id="power-needle" style="left:0%"></span></div>
 <div class="line mini"><span id="power-read">Range ${spec.rangeLabel}</span><span id="impact-label">Impact ready</span></div>${impactMarkup(zone)}
 <button id="strike" class="primary" data-action="strike">Start swing</button><p class="strike-note" id="strike-note">Tap to start, set your power, then strike during the gold impact window.</p><div class="alternatives"><button class="fallback" data-action="cancel" hidden>Cancel swing</button><button class="fallback" data-action="steady">Play planned shot (steady)</button></div>`;
}
function resultFeedback(result){
 const r=result.shot,inp=r.input,delta=inp?Math.round((inp.power-inp.planned)*100):0;
 return `<section class="impact-result panel" aria-label="Shot result"><div class="line"><span class="eyebrow">Shot complete</span><span class="strike-quality ${r.quality==='Pure strike'?'pure':''}">${esc(r.quality)}</span></div>
 <h2>${r.holed?'In the cup!':r.penalty?(r.landingLie==='water'?'Water':'Out of bounds'):r.lie==='green'?fmt(r.remaining)+' to the cup':r.lie[0].toUpperCase()+r.lie.slice(1)+' · '+fmt(r.remaining)+' left'}</h2>
 <p>${esc(result.next.events.at(-1).text)}</p>
 <div class="flight-stats">${r.club==='putter'?stat('Roll',fmt(r.rollDistance)):stat('Carry',fmt(r.carryDistance))+stat('Roll',fmt(r.rollDistance))}${stat('Power',r.club==='putter'?fmt(e.clubRange(e.clubOf(result.chosen),state.profile,'green')*r.power):Math.round(r.power*100)+'%')}</div>
 <p class="muted">${r.overdrive?'Overdrive · ':''}${inp&&Math.abs(delta)>1?(delta>0?'More power than planned.':'Less power than planned.'):'Power close to plan.'}${inp&&Math.abs(inp.lateral)>.2?' Off-centre face.':''}</p>
 <button class="primary entry" data-action="continue">Continue round</button></section>`;
}
function controls(){
 const h=e.HOLES[state.hole.index],hs=state.hole,p=state.profile,lie=e.lieAt(h,hs.ball),putt=lie==='green',read=putt?e.puttingRead(h,hs.ball):null,club=e.clubOf(plan),spec=swingData(),zone=e.impactWindow(p,club,lie,plan.power);
 return `<div class="stack shot-view">${head()}<div class="shot-top"><span class="eyebrow">Your moment · Stroke ${hs.strokes+1}</span><h2>${esc(state.context.title)}</h2><p>${esc(state.context.body)}</p>${state.context.stakes?`<div class="stakes">${esc(state.context.stakes)}</div>`:''}</div>
 <section class="map-panel"><div class="map-top"><span>${lie[0].toUpperCase()+lie.slice(1)} · ${fmt(e.distance(hs.ball,h.pin))} to pin</span><span>${putt?read.break:'Wind '+wind(h)}</span></div><canvas id="course" aria-label="${putt?'Green view with slope arrows and cup':'Schematic golf hole'}; tap the map to change target, or use aim buttons"></canvas><div class="map-foot"><span id="flight-status">${putt?read.pace+' · arrows show slope':'Tap course to aim'}</span><span>${shotResult?'Actual shot':'Gold = intended total'}</span></div></section>
 ${shotResult?resultFeedback(shotResult):`<div class="aims"><button data-action="safe" aria-pressed="${aimStyle==='safe'}">${putt?'Read &amp; aim':'Aim safe'}</button><button data-action="flag" aria-pressed="${aimStyle==='flag'}">${putt?'Aim at cup':'Attack flag'}</button></div>
 <div class="planned"><div><label class="muted" for="club">Club · <span id="planned-distance">${fmt(e.nominalTotal(hs.ball,p,h,plan))} planned</span></label><select id="club">${e.availableClubs(lie).map(c=>`<option value="${c.id}" ${c.id===club.id?'selected':''}>${c.name} · ${fmt(e.clubRange(c,p,lie))}</option>`).join('')}</select></div><div class="fine"><button data-action="left" aria-label="Adjust aim left">←</button><button data-action="right" aria-label="Adjust aim right">→</button></div></div>
 <section class="execution">${executionControls(spec,zone)}</section>`}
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
 ${compare()}${board()}<section class="panel"><h2>Your scorecard</h2><table class="table scorecard" aria-label="Final scorecard"><thead><tr><th>Hole</th><th class="num">Par</th><th class="num">Strokes</th><th class="num">To par</th></tr></thead><tbody>${state.cards.map((h,i)=>`<tr><td>${i+1} · ${esc(e.HOLES[i].name)}</td><td class="num">${e.HOLES[i].par}</td><td class="num">${h.strokes}</td><td class="num">${e.scoreLabel(h.strokes,e.HOLES[i].par)}</td></tr>`).join('')}</tbody></table></section><details class="panel"><summary>Round story · ${sum.manual} manual strokes</summary><div class="history-list">${state.events.filter(x=>x.kind==='manual-shot'||x.kind==='hole-score'||x.kind==='opportunity'||x.kind==='follow-up'||x.kind==='rival-news').map(ev=>`<div class="history-row" data-kind="${ev.kind}"><strong>${ev.kind==='rival-news'?'Field update':'Hole '+ev.hole}</strong>${esc(ev.text)}</div>`).join('')}</div></details></div>`;
}
function redraw(flight=null){
 if(!shotView||!state||!$('#course'))return;
 projection=drawMap($('#course'),e.HOLES[state.hole.index],state.hole.ball,plan,state.profile,flight);
}
function render(focus=false){
 const active=document.activeElement,action=active?.dataset?.action,id=active?.id;
 const expanded=[...main.querySelectorAll('details')].map(d=>d.open);
 main.innerHTML=!state?home():state.phase==='finished'?result():shotView?controls():broadcast();
 if(shotView)redraw(shotResult?{t:1,result:shotResult.shot}:null);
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
 const delay=pace==='quick'?(last==='manual-shot'?600:last==='rival-news'?480:240):(last==='manual-shot'?2300:last==='hole-score'?2450:last==='rival-news'?2400:last==='hole-start'?1800:1450);
 timer=setTimeout(()=>{
  timer=null;if(!state||paused||animating||shotView)return;
  state=e.tick(state);
  if(state.phase==='finished'){results[profile+'|'+seed+'|'+control]={...e.summary(state),control,seconds:Math.max(1,Math.round((performance.now()-startTime)/1000))};render(true)}
  else{render();schedule()}
 },delay);
}
function start(newSeed=false){
 clear();cancelAnimationFrame(frame);clearTimeout(flightTimer);if(newSeed)seed='brackenwood-'+(++roundNumber);
 paused=false;shotView=false;animating=false;swingStarted=null;activeSwing=null;shotResult=null;drag=null;lastAnnounced=0;configure({audio,vibrate:haptic});state=e.newTournament({seed,profile});startTime=performance.now();render(true);schedule();
}
function openShot(){
 if(state?.phase!=='opportunity')return;clear();shotView=true;shotResult=null;activeSwing=null;aimStyle='safe';plan=e.recommendedPlan(e.HOLES[state.hole.index],state.hole.ball,state.profile);render(true);
}
function refreshPlan(){
 const h=e.HOLES[state.hole.index],p=state.profile,ball=state.hole.ball,club=e.clubOf(plan),spec=swingData();
 // Reset the small execution surface when a plan changes, without moving
 // the viewport or silently substituting the player's club after a swing.
 const exec=$('.execution');if(exec)exec.innerHTML=executionControls(spec,e.impactWindow(p,club,e.lieAt(h,ball),plan.power));
 $('#club').value=club.id;$('#planned-distance').textContent=fmt(e.nominalTotal(ball,p,h,plan))+' planned';
 for(const a of ['safe','flag'])main.querySelector(`[data-action="${a}"]`)?.setAttribute('aria-pressed',String(aimStyle===a));redraw();
}
function setTarget(target){plan=e.planShot(e.HOLES[state.hole.index],state.hole.ball,state.profile,target);aimStyle='custom';refreshPlan()}
function lock(b){main.querySelectorAll('.aims button,.fine button,.round-head .exit,.fallback[data-action="steady"],#club').forEach(x=>x.disabled=b)}
function setImpact(value,power){
 const h=e.HOLES[state.hole.index],zone=e.impactWindow(state.profile,e.clubOf(plan),e.lieAt(h,state.hole.ball),power);
 const met=$('#meter'),needle=$('#needle');if(!met||!needle)return;
 met.dataset.impact=value.toFixed(4);met.dataset.timing=value.toFixed(4);
 needle.style.left=(50+value*50)+'%';met.querySelector('.zone').style.left=(50-zone*50)+'%';met.querySelector('.zone').style.width=(zone*100)+'%';
 met.classList.toggle('in-zone',Math.abs(value)<=zone);
 $('#impact-label').textContent=value>=1?'Late · release or cancel':Math.abs(value)<=zone?'Impact!':value<0?'Downswing':'Late impact';
}
function execute(chosen,timing,input){
 if(!shotView||animating||shotResult||state?.phase!=='opportunity')return;
 clear();cancelAnimationFrame(frame);swingStarted=null;activeSwing=null;drag=null;animating=true;lock(true);const strike=$('#strike');if(strike){strike.disabled=true;strike.textContent='Ball in motion…'}
 const cancel=$('[data-action="cancel"]');if(cancel)cancel.hidden=true;
 const pad=$('#pull-pad');if(pad){pad.style.pointerEvents='none';pad.classList.remove('dragging')}
 $('#strike-note').textContent='Watch the shot unfold.';
 const next=e.playOpportunity(state,chosen,timing,input),shot=next.hole.shots.at(-1),planned=plan;
 plan=chosen;redraw({t:0,result:shot});effect('impact',shot.club);
 const dynamics=e.flightDurations(shot),duration=dynamics.duration,started=performance.now();let lastPhase='';
 const finish=()=>{
  if(!animating)return;clearTimeout(flightTimer);cancelAnimationFrame(frame);animating=false;plan=chosen;shotResult={next,shot,chosen,planned};
  if(shot.holed)effect('cup',shot.club);else if(shot.penalty&&shot.landingLie==='water')effect('water',shot.club);
  render();$('#flight-status').textContent='Ball at rest';announce.textContent=next.events.at(-1).text;$('[data-action="continue"]')?.focus({preventScroll:true});
 };
 if(reduce){finish();return}
 function animate(now){
  if(!animating)return;const t=Math.min(1,(now-started)/duration),phase=e.flightPhase(shot,t);redraw({t,result:shot});
  if(phase!==lastPhase){$('#flight-status').textContent=phase==='flight'?'Ball in flight':phase==='bounce'?'First bounce':phase==='roll'?'Rolling…':'Ball at rest';if(phase==='bounce'&&!shot.penalty)effect('bounce',shot.club);lastPhase=phase}
  if(t>=1)finish();else frame=requestAnimationFrame(animate)
 }
 frame=requestAnimationFrame(animate);flightTimer=setTimeout(finish,duration+500);
}
function tickSwing(now){
 if(!activeSwing||animating||!shotView)return;
 const spec=activeSwing.spec;
 if(activeSwing.phase==='power'){
  const f=e.powerAt(now-activeSwing.start,spec);$('#power-meter').dataset.power=f.toFixed(4);$('#power-fill').style.width=f*100+'%';$('#power-needle').style.left=f*100+'%';$('#power-read').textContent=powerLabel(spec,f)+' · '+fmt(spec.range*spec.maxPower*f);if(spec.overdrive&&f*spec.maxPower>1)$('#impact-label').textContent='Overdrive · smaller impact window';
 }else{
  const value=e.impactAt(now-activeSwing.start,spec.downswing);setImpact(value,activeSwing.fraction*spec.maxPower);
 }
 frame=requestAnimationFrame(tickSwing);
}
function strike(){
 if(animating||!shotView||shotResult)return;
 if(!activeSwing){const spec=swingData();swingStarted=performance.now();activeSwing={phase:'power',start:swingStarted,spec};lock(true);$('#strike').textContent='Set power';$('[data-action="cancel"]').hidden=false;$('#strike-note').textContent='Set power when the backswing reaches your desired range.';frame=requestAnimationFrame(tickSwing);return}
 if(activeSwing.phase==='power'){
  const f=e.powerAt(performance.now()-activeSwing.start,activeSwing.spec);
  activeSwing={...activeSwing,phase:'impact',start:performance.now(),fraction:Math.max(.001,f)};
  $('#power-meter').dataset.power=f.toFixed(4);$('#power-fill').style.width=f*100+'%';$('#power-needle').style.left=f*100+'%';$('#power-read').textContent=powerLabel(activeSwing.spec,f)+' · locked';$('#strike').textContent='Strike';$('#strike-note').textContent='Tap as the downswing crosses gold.';return;
 }
 const a=activeSwing,chosen=e.executeInput(plan,a.spec,a.fraction,e.impactAt(performance.now()-a.start,a.spec.downswing));execute(chosen.plan,chosen.timing,chosen.input);
}
function cancelSwing(){
 cancelAnimationFrame(frame);activeSwing=null;swingStarted=null;drag=null;lock(false);refreshPlan();
}
const PULL=104,START_MIN=4;
function resetPull(){
 const pad=$('#pull-pad');pad?.classList.remove('dragging');$('#pull-ball').style.transform='translate(-50%,-50%)';$('#pull-read').textContent='Ready';$('#impact-label').textContent='Hold at your power';$('#needle').style.left='0%';$('#meter').dataset.impact='-1';$('#meter').dataset.timing='-1';$('#meter').classList.remove('in-zone');
}
function dragTick(now){
 if(!drag||animating)return;
 // A stable draw arms just one downswing. Holding indefinitely never cycles
 // back into the sweet spot; return the ball to the start to reset.
 if(drag.dy<START_MIN){drag.impactStart=null;$('#impact-label').textContent='Hold at your power'}
 else if(drag.impactStart===null&&now-drag.lastMove>=125){drag.impactStart=now;$('#strike-note').textContent='Release when the strike marker crosses gold.'}
 if(drag.impactStart!==null){const t=e.impactAt(now-drag.impactStart,drag.spec.downswing);setImpact(t,drag.dy/PULL*drag.spec.maxPower)}
 frame=requestAnimationFrame(dragTick);
}
function pullDown(ev){
 const pad=ev.target.closest('#pull-pad');if(!pad||!shotView||animating||shotResult||drag||!ev.isPrimary)return;
 const r=pad.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
 if(Math.abs(x-r.width/2)>40||Math.abs(y-20)>28){$('#pull-read').textContent='Start on the ball';return}
 ev.preventDefault();drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:0,dy:0,spec:swingData(),lastMove:performance.now(),impactStart:null};pad.setPointerCapture(ev.pointerId);pad.classList.add('dragging');lock(true);frame=requestAnimationFrame(dragTick);
}
function pullMove(ev){
 if(!drag||ev.pointerId!==drag.id)return;ev.preventDefault();
 const dx=Math.max(-48,Math.min(48,ev.clientX-drag.x)),dy=Math.max(0,Math.min(PULL,ev.clientY-drag.y));
 if(Math.abs(dy-drag.dy)>1||Math.abs(dx-drag.dx)>1)drag.lastMove=performance.now();
 drag.dx=dx;drag.dy=dy;$('#pull-ball').style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
 const fraction=dy/PULL,over=fraction*drag.spec.maxPower>1,off=Math.abs(dx);
 $('#pull-read').textContent=powerLabel(drag.spec,fraction)+' · '+fmt(fraction*drag.spec.maxPower*drag.spec.range)+(over?' · Overdrive':off>12?' · Off-centre':'');
 if(dy<START_MIN&&drag.impactStart!==null){drag.impactStart=null;$('#needle').style.left='0%';$('#meter').dataset.impact='-1';$('#impact-label').textContent='Hold at your power'}
}
function pullUp(ev){
 if(!drag||ev.pointerId!==drag.id)return;if(ev.type!=='pointercancel'&&ev.type!=='lostpointercapture')pullMove(ev);const a=drag,aborted=ev.type!=='pointerup'||a.dy<START_MIN;
 drag=null;cancelAnimationFrame(frame);const pad=$('#pull-pad');if(pad?.hasPointerCapture(ev.pointerId))pad.releasePointerCapture(ev.pointerId);
 if(aborted){resetPull();lock(false);$('#strike-note').textContent='Pull to your desired power. Hold briefly; release as impact crosses gold.';return}
 const timing=a.impactStart===null?-1:e.impactAt(performance.now()-a.impactStart,a.spec.downswing);
 const chosen=e.executeInput(plan,a.spec,a.dy/PULL,timing,a.dx/40);execute(chosen.plan,chosen.timing,chosen.input);
}
main.addEventListener('pointerdown',pullDown);main.addEventListener('pointermove',pullMove);main.addEventListener('pointerup',pullUp);main.addEventListener('pointercancel',pullUp);main.addEventListener('lostpointercapture',pullUp);
main.addEventListener('click',ev=>{
 if(ev.target.id==='course'&&shotView&&!animating&&!shotResult&&swingStarted===null&&!drag&&projection){const r=ev.target.getBoundingClientRect();setTarget(projection.world(ev.clientX-r.left,ev.clientY-r.top));return}
 const b=ev.target.closest('button');if(!b||b.disabled||animating||drag)return;
 const a=b.dataset.action;
 if(a==='start'){start();return}
 if(a==='continue'&&shotResult){state=shotResult.next;plan=shotResult.planned;shotResult=null;shotView=false;render(true);schedule();return}
 if(a==='cancel'){cancelSwing();return}
 if(a==='again'){start(true);return}
 if(a==='compare'){control=control==='gesture'?'timing':'gesture';start();return}
 if(a==='home'){clear();state=null;shotView=false;render(true);return}
 if(!state)return;
 if(a==='exit'){if(swingStarted!==null)return;clear();if(confirm('Leave this tournament? Your career and earlier previews are unchanged.')){state=null;shotView=false;render(true)}else schedule();return}
 if(a==='pace'){pace=pace==='normal'?'quick':'normal';render();schedule();return}
 if(a==='pause'){paused=!paused;render();schedule();return}
 if(a==='take'){paused=false;openShot();return}
 if(a==='strike'){strike();return}
 if(a==='steady'&&shotView&&swingStarted===null&&!shotResult){const spec=swingData(),q=e.executeInput(plan,spec,spec.target,0);execute(q.plan,q.timing,q.input);return}
 if(!shotView||swingStarted!==null||shotResult)return;
 const h=e.HOLES[state.hole.index],ball=state.hole.ball;
 if(a==='safe'){aimStyle='safe';plan=e.recommendedPlan(h,ball,state.profile,'safe');refreshPlan()}
 if(a==='flag'){aimStyle='flag';plan=e.lieAt(h,ball)==='green'?e.planShot(h,ball,state.profile,h.pin):e.recommendedPlan(h,ball,state.profile,'flag');refreshPlan()}
 if(a==='left'||a==='right'){aimStyle='custom';plan={...plan,angle:plan.angle+(a==='left'?1:-1)*Math.PI/(e.lieAt(h,ball)==='green'?90:40)};refreshPlan()}
});
main.addEventListener('change',ev=>{
 if(ev.target.id==='profile'){profile=ev.target.value;render();return}
 if(ev.target.id==='audio'){audio=ev.target.checked;configure({audio,vibrate:haptic});return}
 if(ev.target.id==='haptic'){haptic=ev.target.checked;configure({audio,vibrate:haptic});return}
 if(ev.target.id==='club'&&shotView&&!shotResult&&!animating&&!drag&&!activeSwing){const h=e.HOLES[state.hole.index];plan=e.chooseClub(h,state.hole.ball,state.profile,plan,ev.target.value);aimStyle='custom';refreshPlan();return}
 if(ev.target.name==='control')control=ev.target.value;
 if(ev.target.name==='pace')pace=ev.target.value;
});
window.addEventListener('resize',()=>{if(!animating)redraw(shotResult?{t:1,result:shotResult.shot}:null)});
render();
