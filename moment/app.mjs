import * as e from '../impact/engine.mjs';
import {configure,effect} from '../impact/feedback.mjs';
import {drawScene} from './scene.mjs';
import {broadcastScore,positionImproved,outcome as describeOutcome,theatreDuration} from '../theatre/presentation.mjs';
import {perspective} from './camera.mjs';
import {momentSetup,momentInput,aimLabel,clampAim,AIM_STEP,AIM_LIMIT,puttMiss} from './putting.mjs';
import {flightSample} from '../impact/map.mjs';
import {powerAtDepth,advanceClock,newClock,currentImpact,strikeRate,CANCEL_DEPTH} from '../arena/controls.mjs';
const main=document.querySelector('#main'),announce=document.querySelector('#announce');
const $=s=>main.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=null,profile='club',pace='normal',paused=false,shotView=false,prepared=null,timer=null,frame=0,flightTimer=null,animating=false,drag=null,roundNumber=1,seed='brackenwood-1',startTime=0,lastAnnounced=0,record=null,audio=false,haptic=false,shotResult=null,flight=null,detailsOpen=false,rankRise=false,puttAim=0;
const feet=d=>Math.max(0,Math.round(d*3))+' ft';
const fmt=d=>d<15?feet(d):Math.round(d)+' yd';
const shotDistance=(spec,d)=>spec.putting?feet(d):fmt(d);
const stat=(label,value,clazz='')=>`<div class="stat ${clazz}"><span>${label}</span><strong>${value}</strong></div>`;
const player=()=>e.leaderboard(state).find(r=>r.id==='player');
const wind=h=>(h.wind.y>=0?(h.wind.x>=0?'↗':'↖'):(h.wind.x>=0?'↘':'↙'))+' '+Math.round(Math.hypot(h.wind.x,h.wind.y)*4)+' mph';
const crest='../vendor/tipcore-design-1.1.0/assets/identity/master-crest.png';
function focusMain(){window.scrollTo(0,0);main.focus({preventScroll:true})}
function holes(){
 return `<div class="hole-strip" aria-label="Nine-hole scorecard">${e.HOLES.map((h,i)=>`<div class="${state?.cards[i]?'done':state?.hole.index===i&&state.phase!=='finished'?'current':''}"><span>${i+1}</span><strong>${state?.cards[i]?e.scoreLabel(state.cards[i].strokes,h.par):h.par}</strong></div>`).join('')}</div>`;
}
function radio(name,value,title,desc,selected){
 return `<label class="choice"><input type="radio" name="${name}" value="${value}" ${value===selected?'checked':''}><span><strong>${title}</strong><small>${desc}</small></span></label>`;
}
function home(){
 const p=e.profileById(profile);
 return `<div class="stack"><section class="hero"><img src="../assets/first-tee.webp" alt="Golfer walking toward a quiet course at sunrise" width="1100" height="619"><div><span class="eyebrow">Brackenwood Amateur Open</span><h1>The Golfing Moment</h1><p>Follow the tournament. Step into the shots that matter.</p></div></section>
 <section class="panel settings"><div class="golfer"><label for="profile">Your golfer</label><select id="profile">${e.PROFILES.map(x=>`<option value="${x.id}" ${x.id===profile?'selected':''}>${x.name}</option>`).join('')}</select><div class="abilities">${[['Drive',p.drive],['Approach',p.approach],['Touch',p.touch],['Putt',p.putt],['Nerve',p.composure]].map(([a,b])=>`<div class="ability"><span>${a}</span><strong>${b}</strong></div>`).join('')}</div></div>
 <fieldset class="choices"><legend>Commentary pace</legend><div class="choice-grid">${radio('pace','normal','Normal','Follow the action',pace)}${radio('pace','quick','Quick','Faster updates',pace)}</div></fieldset><div class="effects"><label><input type="checkbox" id="audio" ${audio?'checked':''}>Shot sounds</label><label><input type="checkbox" id="haptic" ${haptic?'checked':''}>Haptics where supported</label></div></section>
 <button class="primary entry" data-action="start">Enter tournament</button>
 <section class="panel course-info"><div class="line"><h2>Brackenwood Golf Club</h2><span class="gold">Par ${e.PAR}</span></div>${holes()}<p class="muted">Nine fictional holes · Eight golfers · Around four to six featured opportunities. Session-only tournament. Your career is unchanged.</p></section></div>`;
}
function board(){
 const rows=e.leaderboard(state);
 return `<section class="panel board-panel"><div class="line"><h2>Leaderboard</h2><span class="muted">${state.phase==='finished'?'Final':'Live'}</span></div>
 <table class="table" aria-label="Tournament leaderboard"><thead><tr><th>Pos</th><th>Golfer</th><th class="num">Score</th><th class="num">Thru</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.id==='player'?'you':''}"><td>${r.thru?e.placeLabel(r):'—'}</td><td>${esc(r.name)}</td><td class="num">${r.thru?e.scoreLabel(r.relative,0):'—'}</td><td class="num">${r.thru||'—'}</td></tr>`).join('')}</tbody></table></section>`;
}
function head(broadcastMode=false){
 const sum=e.summary(state),r=player(),h=e.HOLES[state.hole.index];
 if(broadcastMode)return `<header class="arena-head broadcast-head"><img class="arena-crest" src="${crest}" alt="The Irish Par"><div class="hole-title"><span>BRACKENWOOD AMATEUR OPEN</span><h1>Hole ${state.hole.index+1} · ${esc(h.name)}</h1></div><button class="arena-exit" data-action="exit" aria-label="Exit tournament">Exit</button></header>`;
 return `<header class="arena-head"><img class="arena-crest" src="${crest}" alt="The Irish Par"><div class="hole-title"><span>BRACKENWOOD OPEN</span><h1>Hole ${state.hole.index+1}/9 <small>· Par ${h.par}</small></h1></div><div class="round-score"><span>Score</span><strong>${e.scoreLabel(sum.strokes,sum.par)}</strong></div><div class="round-score place"><span>Pos.</span><strong>${sum.thru?e.placeLabel(r):'—'}</strong></div><button class="arena-exit" data-action="exit" aria-label="Exit tournament">Exit</button></header>`;
}
const storyClass=event=>event.kind==='rival-news'?'rival':event.kind==='hole-score'?'score':event.kind==='opportunity'||event.kind==='follow-up'?'chance':event.kind==='manual-shot'?'shot':'';
function scorebar(){const s=broadcastScore(state);return `<section class="score-strip broadcast-scorebar ${rankRise?'rank-rise':''}" aria-label="Live round score">${stat('Thru',s.thru)}${stat('Score',s.score)}${stat('Position',s.position,'position')}${stat('Par',s.par)}</section>`;}
function broadcast(){
 const live=state.phase!=='opportunity'&&!paused,lines=(state.phase==='opportunity'?state.events.slice(0,-1):state.events).slice(state.phase==='opportunity'?-3:-4),opportunity=state.phase==='opportunity';
 const commentary=`<section class="panel broadcast"><div class="story-head"><span class="live-mark ${live?'':'paused'}" aria-hidden="true"></span><h2>Round commentary</h2><button class="pace-button" data-action="pace">${pace==='normal'?'Quick pace':'Normal pace'}</button><button class="pace-button" data-action="pause" ${opportunity?'disabled':''}>${paused?'Resume':'Pause'}</button></div>
 <div class="story" aria-label="Recent commentary">${lines.map((event,i)=>`<div class="story-line ${storyClass(event)} ${i===lines.length-1?'latest':''}" data-kind="${event.kind}"><span>${event.kind==='rival-news'?'FIELD':'H'+event.hole}</span><p>${esc(event.text)}</p></div>`).join('')}</div>${!opportunity?`<div class="status-line"><span class="status">${paused?'Commentary paused':'Round in progress'}</span><span>${state.hole.holed||state.hole.pickedUp?'Card being recorded':state.phase==='between'?'Heading to next tee':'Your golfer is playing…'}</span></div>`:''}</section>`;
 const dock=opportunity?`<section class="opportunity-dock"><div class="opportunity-copy"><span class="eyebrow">Your moment · Stroke ${state.hole.strokes+1}</span><h2>${esc(state.context.title)}</h2><p>${esc(state.context.body)}${state.context.stakes?' '+esc(state.context.stakes):''}</p></div><button class="primary" data-action="take">Take control</button></section>`:'';
 const history=`<details class="panel"><summary>Full round story</summary><div class="history-list">${state.events.map(ev=>`<div class="history-row" data-kind="${ev.kind}"><strong>${ev.kind==='rival-news'?'Field update':'Hole '+ev.hole}</strong>${esc(ev.text)}</div>`).join('')}</div></details>`;
 return `<div class="broadcast-view ${opportunity?'has-opportunity':''}">${head(true)}${scorebar()}${opportunity?`<div class="opportunity-layout">${commentary}${dock}<div class="broadcast-scroll" id="broadcast-scroll">${board()}${history}</div></div>`:`<div class="broadcast-scroll" id="broadcast-scroll">${commentary}${board()}${history}</div>`}</div>`;
}
function shotInfo(){
 const h=e.HOLES[state.hole.index],hs=state.hole,d=e.distance(hs.ball,h.pin),{club,spec,lie}=prepared,read=spec.putting?e.puttingRead(h,hs.ball):null;
 return `<div class="moment"><div><h2>${esc(state.context.title)}</h2><span class="stroke">Stroke ${hs.strokes+1}</span></div><p>${esc(state.context.stakes|| (spec.putting?'Read the green and judge your pace.':lie==='bunker'?'Escape the sand and give yourself a putt.':'Play the shot to the prepared target.'))}</p></div>
 <div class="shot-line"><span>${lie[0].toUpperCase()+lie.slice(1)} · <strong>${shotDistance(spec,d)}</strong></span><span>${esc(club.name)}</span><span>${read?esc(read.break+' · '+read.pace):'Wind '+wind(h)}</span></div>`;
}
function meterMarkup(spec,zone){
 const target=spec.target,width=Math.min(1,target+spec.band)-Math.max(0,target-spec.band);
 if(spec.putting)return `<div class="meter pace-meter unassisted" id="meter" data-impact="0" data-elapsed="0" data-depth="0" data-power="0" data-putting="true" aria-hidden="true"><span class="meter-needle" id="needle" style="left:0%"></span></div>`;
 return `<div class="meter ${spec.putting?'pace-meter':'impact-meter'}" id="meter" data-impact="-1" data-elapsed="0" data-depth="0" data-power="0" data-putting="${spec.putting}" aria-hidden="true"><span class="meter-zone" id="meter-zone" style="left:${spec.putting?100*Math.max(0,target-spec.band):50-zone*50}%;width:${spec.putting?100*width:zone*100}%"></span>${spec.putting?'':'<span class="perfect-zone" id="perfect-zone" style="left:'+(50-zone*.22*50)+'%;width:'+(zone*.22*100)+'%"></span>'}<span class="meter-needle" id="needle" style="left:0%"></span></div>`;
}
function executionControls(){
 const {spec,club,lie}=prepared,zone=e.impactWindow(state.profile,club,lie,prepared.plan.power),d=spec.targetDepth;
 if(spec.putting)return `<section class="execution putting-execution" aria-label="Putt execution"><div class="putt-aim" role="group" aria-label="Putt start line"><button data-action="aim-left" aria-label="Aim left" ${puttAim<=-AIM_LIMIT?'disabled':''}>←</button><div><span>Start line</span><strong id="aim-read">${aimLabel(puttAim)}</strong></div><button data-action="aim-right" aria-label="Aim right" ${puttAim>=AIM_LIMIT?'disabled':''}>→</button></div><div class="meter-label"><span id="impact-label">Judge the pace</span><span id="pull-read">${feet(spec.range*spec.maxPower)} max</span></div>${meterMarkup(spec,zone)}<div class="strike-pad" id="pull-pad" role="button" tabindex="0" data-max-power="${spec.maxPower}" data-range-feet="${spec.range*spec.maxPower*3}" data-putting="true" aria-label="Pull back to judge putting pace and release. Hold Space for keyboard stroke; Escape to cancel."><div class="pad-rail"></div><div class="pull-ball" id="pull-ball"></div><span class="pad-label">Draw for pace</span><span class="pad-arrow" aria-hidden="true">↓</span><span class="range-label">Soft · Firm</span></div><div class="execution-note">Read the break · choose the line · judge the pace.<span class="keyboard-hint"> Hold Space.</span></div></section>`;
 return `<section class="execution" aria-label="Shot execution"><div class="meter-label"><span id="impact-label">${spec.putting?'Putting pace':'Release on gold'}</span><span id="pull-read">Target ${shotDistance(spec,spec.required)}</span></div>${meterMarkup(spec,zone)}
 <div class="strike-pad" id="pull-pad" role="button" tabindex="0" data-target-depth="${d}" data-target-power="${spec.target}" data-max-power="${spec.maxPower}" data-putting="${spec.putting}" aria-label="${spec.putting?'Pull the ball to the pace guide and release.':'Pull the ball back for distance; release when the moving timing marker crosses gold.'} Hold Space for keyboard swing; Escape to cancel.">
 <div class="pad-rail"></div><div class="power-guide" style="top:calc(23px + ${d*100}% - ${d*46}px)"><span></span><b>${shotDistance(spec,spec.required)}</b></div><div class="pull-ball" id="pull-ball"></div><span class="pad-label">${spec.putting?'Draw for pace':'Pull back'}</span><span class="pad-arrow" aria-hidden="true">↓</span><span class="range-label">${shotDistance(spec,spec.range*spec.maxPower)} max</span></div>
 <div class="execution-note" id="strike-note">${spec.putting?'Match the guide to judge distance.':'Pull for power · hold and release on gold.'}<span class="keyboard-hint"> Hold Space on the ball.</span></div></section>`;
}
function outcome(result){const info=describeOutcome(state,result,prepared);if(result.shot.club==='putter'&&!result.shot.holed&&!result.shot.penalty&&!result.next.hole.pickedUp)info.line=puttMiss(e.HOLES[state.hole.index],result.shot)+' '+(info.category==='near-miss'?'It passed close to the cup.':'');return info}
function resultFeedback(){
 const r=shotResult.shot,info=outcome(shotResult),perfect=info.contact==='Perfect timing',detail=detailsOpen?`<div class="shot-details" role="group" aria-label="Shot statistics">${r.club==='putter'?stat('Roll',feet(r.rollDistance)):stat('Carry',fmt(r.carryDistance))+stat('Roll',fmt(r.rollDistance))}${stat('Power',r.club==='putter'?feet(prepared.spec.range*r.power):Math.round(r.power*100)+'%')}</div>`:'';
 return `<section class="result-dock ${info.tone} ${perfect?'perfect':''}" data-outcome="${info.category}" aria-label="Shot result"><div class="result-copy"><div class="line"><span class="contact-tag ${perfect?'perfect':''}">${esc(info.contact)}</span><button class="details-toggle" data-action="details" aria-expanded="${detailsOpen}">${detailsOpen?'Hide stats':'Shot stats'}</button></div><h2>${esc(info.title)}</h2><p>${esc(info.line)}</p>${detail}</div><button class="primary continue-button" data-action="continue">Continue round <span aria-hidden="true">→</span></button></section>`;
}
function arena(){
 const h=e.HOLES[state.hole.index],putt=prepared.spec.putting;
 const view=perspective(h,state.hole.ball,prepared.club.id),status=shotResult?(shotResult.shot.penalty?'Penalty incurred':'Ball at rest'):animating?'Ball in motion':({green:'Green view',tee:'Tee view',approach:'Approach view',short:'Short game'})[view];
 return `<div class="arena-view ${putt?'putting':''} ${shotResult?'settled':animating?'in-flight':'ready'}" data-shot-state="${shotResult?'settled':animating?'flight':'ready'}">${head()}<div class="arena-context">${shotInfo()}</div><div class="scene ${shotResult?outcome(shotResult).tone:''}" data-perspective="${view}"><canvas id="course" aria-label="${putt?'Green view with slope, ball and cup':'Perspective course view with golfer’s prepared target and hazards'}"></canvas><span class="scene-status" id="flight-status">${status}</span>${!shotResult&&!animating?'<span class="scene-target">'+(putt?'Selected start line':'Prepared target')+'</span>':''}</div>
 ${shotResult?resultFeedback():animating?'<section class="flight-dock"><span class="flight-indicator" aria-hidden="true"></span><strong id="flight-copy">Tracking the shot</strong><span id="flight-contact"></span></section>':executionControls()}</div>`;
}
function result(){
 const sum=e.summary(state),r=player();return `<div class="stack"><section class="result-hero panel"><span class="eyebrow">Brackenwood Amateur Open · Final</span><h1>${r.place===1?(r.tied?'Shared first place':'Tournament winner'):'Round complete'}</h1><p class="muted">${sum.strokes} strokes · Par ${sum.par}</p><div class="result-stats">${stat('Finish',e.placeLabel(r))}${stat('To par',e.scoreLabel(sum.strokes,sum.par))}${stat('Moments',sum.windows)}</div><p>${sum.manual} shots played, ${sum.auto} simulated · ${Math.floor(record.seconds/60)}m ${record.seconds%60}s</p></section><div class="result-actions"><button class="primary" data-action="again">Play again · New round</button><button data-action="replay">Replay same tournament</button><button data-action="home">Back to tournament setup</button></div>${board()}<section class="panel"><h2>Your scorecard</h2><table class="table scorecard" aria-label="Final scorecard"><thead><tr><th>Hole</th><th class="num">Par</th><th class="num">Strokes</th><th class="num">To par</th></tr></thead><tbody>${state.cards.map((h,i)=>`<tr><td>${i+1} · ${esc(e.HOLES[i].name)}</td><td class="num">${h.strokes}</td><td class="num">${e.scoreLabel(h.strokes,e.HOLES[i].par)}</td></tr>`).join('')}</tbody></table></section><details class="panel"><summary>Round story · ${sum.manual} manual strokes</summary><div class="history-list">${state.events.filter(x=>['manual-shot','hole-score','opportunity','follow-up','rival-news'].includes(x.kind)).map(ev=>`<div class="history-row" data-kind="${ev.kind}"><strong>${ev.kind==='rival-news'?'Field update':'Hole '+ev.hole}</strong>${esc(ev.text)}</div>`).join('')}</div></details></div>`;
}
function setViewport(){
 const v=window.visualViewport;document.documentElement.style.setProperty('--visible-height',`${Math.floor(v?.height||innerHeight)}px`);document.documentElement.style.setProperty('--visible-top',`${Math.floor(v?.offsetTop||0)}px`);
}
function redraw(){if(shotView&&state&&$('#course'))drawScene($('#course'),e.HOLES[state.hole.index],state.hole.ball,prepared.plan,state.profile,shotResult?{t:1,result:shotResult.shot}:flight?{t:flight.t,result:flight.shot}:null,puttAim)}
function render(focus=false){
 const active=document.activeElement,action=active?.dataset?.action,id=active?.id,scroll=$('#broadcast-scroll')?.scrollTop||0,expanded=[...main.querySelectorAll('details')].map(d=>d.open);
 const fixed=!!state&&state.phase!=='finished';document.documentElement.classList.toggle('round-active',fixed);setViewport();
 main.innerHTML=!state?home():state.phase==='finished'?result():shotView?arena():broadcast();
 if(shotView)redraw();if(!focus&&$('#broadcast-scroll'))$('#broadcast-scroll').scrollTop=scroll;
 [...main.querySelectorAll('details')].forEach((d,i)=>{if(expanded[i])d.open=true});
 if(focus)focusMain();else if(action)main.querySelector(`[data-action="${action}"]`)?.focus({preventScroll:true});else if(id)document.getElementById(id)?.focus({preventScroll:true});
 const last=state?.events.at(-1);if(last&&last.id!==lastAnnounced){announce.textContent=last.text;lastAnnounced=last.id}if(!state)announce.textContent='';
}
function clear(){clearTimeout(timer);timer=null}
function schedule(){
 clear();if(!state||paused||shotView||animating||state.phase==='opportunity'||state.phase==='finished')return;
 const last=state.events.at(-1)?.kind,delay=pace==='quick'?(last==='manual-shot'?380:last==='rival-news'?330:190):(last==='manual-shot'?1750:last==='hole-score'?2000:last==='rival-news'?1900:last==='hole-start'?1400:1150);
 timer=setTimeout(()=>{timer=null;if(!state||paused||animating||shotView)return;const before=state;state=e.tick(state);rankRise=positionImproved(before,state);if(state.phase==='finished'){record={...e.summary(state),seconds:Math.max(1,Math.round((performance.now()-startTime)/1000))};render(true)}else{render();schedule()}},delay);
}
function start(newSeed=false){
 clear();cancelAnimationFrame(frame);clearTimeout(flightTimer);if(newSeed)seed='brackenwood-'+(++roundNumber);
 paused=false;shotView=false;animating=false;drag=null;shotResult=null;flight=null;detailsOpen=false;lastAnnounced=0;rankRise=false;configure({audio,vibrate:haptic});state=e.newTournament({seed,profile});startTime=performance.now();render(true);schedule();
}
function openShot(){if(state?.phase!=='opportunity')return;clear();shotView=true;shotResult=null;flight=null;detailsOpen=false;puttAim=0;prepared=momentSetup(e.HOLES[state.hole.index],state.hole.ball,state.profile,puttAim);render(true)}
function tickClock(now){if(drag?.clock)drag.clock=advanceClock(drag.clock,now,strikeRate(prepared.spec,drag.depth))}
function updateMeter(){
 const {spec,club,lie}=prepared,depth=drag?.depth||0,power=powerAtDepth(spec,depth),impact=spec.putting?0:drag?.clock?currentImpact(drag.clock,spec):-1,meter=$('#meter'),needle=$('#needle');if(!meter||!needle)return;
 meter.dataset.depth=depth.toFixed(5);meter.dataset.power=power.toFixed(5);meter.dataset.impact=impact.toFixed(5);meter.dataset.elapsed=(drag?.clock?.elapsed||0).toFixed(2);
 const v=spec.putting?power/spec.maxPower:(1+impact)/2;needle.style.left=(v*100)+'%';const zone=e.impactWindow(state.profile,club,lie,power);
 if(!spec.putting){$('#meter-zone').style.left=(50-zone*50)+'%';$('#meter-zone').style.width=zone*100+'%';$('#perfect-zone').style.left=(50-zone*.22*50)+'%';$('#perfect-zone').style.width=zone*.22*100+'%'}
 const active=!!drag&&depth>=CANCEL_DEPTH,clean=active&&!spec.putting&&Math.abs(impact)<=zone,perfect=clean&&!spec.putting&&Math.abs(impact)<=zone*.22;
 meter.classList.toggle('in-zone',clean);meter.classList.toggle('in-perfect',perfect);
 $('#impact-label').textContent=spec.putting?'Judge the pace':perfect?'PERFECT':clean?'Clean window':'Release on gold';
 $('#pull-read').textContent=spec.putting?(active?Math.round(v*100)+'% pace':feet(spec.range*spec.maxPower)+' max'):active?shotDistance(spec,power*spec.range)+' / '+shotDistance(spec,spec.required):'Target '+shotDistance(spec,spec.required);
 const ball=$('#pull-ball');if(ball)ball.style.transform=`translate(-50%,calc(-50% + ${depth*(drag?.travel||0)}px))`;
}
function drawTick(now){if(!drag||animating)return;if(drag.type==='keyboard'){
 const d=Math.min(1,(now-drag.keyStart)/1350);setDepth(d,now);
 }else{tickClock(now);updateMeter()}
 frame=requestAnimationFrame(drawTick);
}
function setDepth(depth,now){if(!drag)return;tickClock(now);drag.depth=Math.min(1,Math.max(0,depth));if(drag.depth>=CANCEL_DEPTH&&!drag.clock&&!prepared.spec.putting)drag.clock=newClock(now);else if(drag.depth<CANCEL_DEPTH)drag.clock=null;updateMeter()}
function lock(on){const exit=$('[data-action="exit"]');if(exit)exit.disabled=on;const l=$('[data-action="aim-left"]'),r=$('[data-action="aim-right"]');if(l)l.disabled=on||puttAim<=-AIM_LIMIT;if(r)r.disabled=on||puttAim>=AIM_LIMIT}
function beginPull(type,now,travel,id=null,y=0){drag={type,id,y,depth:0,clock:null,travel,keyStart:now};$('#pull-pad').classList.add('dragging');lock(true);frame=requestAnimationFrame(drawTick)}
function cancelPull(){if(!drag)return;const a=drag;drag=null;cancelAnimationFrame(frame);const pad=$('#pull-pad');if(a.type==='pointer'&&pad?.hasPointerCapture(a.id))pad.releasePointerCapture(a.id);pad?.classList.remove('dragging');lock(false);updateMeter()}
function acceptPull(now){if(!drag)return;tickClock(now);const a=drag,spec=prepared.spec;if(a.depth<CANCEL_DEPTH){cancelPull();return}const input=momentInput(prepared,a.depth,a.clock?currentImpact(a.clock,spec):-1);cancelPull();execute(input)}
function pullDown(ev){const pad=ev.target.closest('#pull-pad');if(!pad||!shotView||animating||shotResult||drag||!ev.isPrimary||ev.button!==0)return;const r=pad.getBoundingClientRect(),b=$('#pull-ball').getBoundingClientRect();if(Math.hypot(ev.clientX-(b.x+b.width/2),ev.clientY-(b.y+b.height/2))>48)return;ev.preventDefault();beginPull('pointer',performance.now(),Math.max(22,r.height-46),ev.pointerId,ev.clientY);pad.setPointerCapture(ev.pointerId)}
function pullMove(ev){if(!drag||drag.type!=='pointer'||ev.pointerId!==drag.id)return;ev.preventDefault();setDepth((ev.clientY-drag.y)/drag.travel,performance.now())}
function pullEnd(ev){if(!drag||drag.type!=='pointer'||ev.pointerId!==drag.id)return;if(ev.type==='lostpointercapture'&&$('#pull-pad')?.hasPointerCapture(ev.pointerId))return;if(ev.type!=='pointerup'){cancelPull();return}pullMove(ev);acceptPull(performance.now())}
function execute(q){
 if(!shotView||animating||shotResult||state.phase!=='opportunity')return;
 const next=e.playOpportunity(state,q.plan,q.timing,q.input),shot=next.hole.shots.at(-1);animating=true;flight={t:0,shot,chosen:q.plan};render();lock(true);$('#flight-contact').textContent=describeOutcome(state,{next,shot},prepared).contact;effect('impact',shot.club);
 const duration=theatreDuration(shot),started=performance.now();let lastPhase='',lastCopy='';
 const finish=()=>{if(!animating)return;clearTimeout(flightTimer);cancelAnimationFrame(frame);animating=false;shotResult={next,shot,chosen:q.plan};flight=null;if(shot.holed)effect('cup',shot.club);else if(shot.penalty&&shot.landingLie==='water')effect('water',shot.club);render();announce.textContent=outcome(shotResult).title+'. '+outcome(shotResult).line;$('[data-action="continue"]')?.focus({preventScroll:true})};
 if(reduce){finish();return}
 function animate(now){if(!animating)return;const t=Math.min(1,(now-started)/duration),phase=e.flightPhase(shot,t);flight.t=t;redraw();if(phase!==lastPhase){const text=phase==='flight'?'Ball in flight':phase==='settled'?(shot.penalty?'Penalty incurred':'Ball at rest'):shot.rollDistance===0?'Ball landed':phase==='bounce'?'First bounce':'Rolling…';$('#flight-status').textContent=text;if(phase==='bounce'&&!shot.penalty)effect('bounce',shot.club);lastPhase=phase}const sample=flightSample(shot,t),pin=e.HOLES[state.hole.index].pin,d=e.distance(sample.point,pin),carryLie=shot.carryLie||shot.landingLie;const copy=phase==='settled'?(shot.holed?'In the cup!':shot.penalty?'Penalty incurred':'Shot settled'):phase==='flight'?'Tracking the shot':phase==='bounce'||shot.rollDistance===0?'Lands '+(carryLie==='green'?'on the green':carryLie==='water'?'in water':carryLie==='bunker'?'in sand':carryLie==='out'?'out of bounds':'in the '+carryLie):d<1?'Close to the cup…':'Watch the roll';if(copy!==lastCopy){$('#flight-copy').textContent=copy;lastCopy=copy}if(t>=1){clearTimeout(flightTimer);flightTimer=setTimeout(finish,280)}else frame=requestAnimationFrame(animate)}
 frame=requestAnimationFrame(animate);flightTimer=setTimeout(finish,duration+600);
}
main.addEventListener('pointerdown',pullDown);main.addEventListener('pointermove',pullMove);for(const ev of ['pointerup','pointercancel','lostpointercapture'])main.addEventListener(ev,pullEnd);
main.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&drag){ev.preventDefault();cancelPull();return}if(ev.code!=='Space'||ev.target.id!=='pull-pad')return;ev.preventDefault();if(!drag&&!ev.repeat&&shotView&&!animating&&!shotResult){const pad=$('#pull-pad');beginPull('keyboard',performance.now(),Math.max(22,pad.clientHeight-46))}});
window.addEventListener('keyup',ev=>{if(ev.code==='Space'&&drag?.type==='keyboard'){ev.preventDefault();setDepth(Math.min(1,(performance.now()-drag.keyStart)/1350),performance.now());acceptPull(performance.now())}});
window.addEventListener('blur',cancelPull);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPull()});
main.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||b.disabled||animating||drag)return;const a=b.dataset.action;
 if(a==='start'||a==='replay'){start();return}if(a==='again'){start(true);return}if(a==='home'){clear();state=null;shotView=false;render(true);return}
 if(a==='continue'&&shotResult){state=shotResult.next;rankRise=false;shotResult=null;shotView=false;detailsOpen=false;render(true);schedule();return}
 if((a==='aim-left'||a==='aim-right')&&shotView&&prepared.spec.putting&&!shotResult){puttAim=clampAim(puttAim+(a==='aim-left'?-AIM_STEP:AIM_STEP));prepared=momentSetup(e.HOLES[state.hole.index],state.hole.ball,state.profile,puttAim);$('#aim-read').textContent=aimLabel(puttAim);lock(false);redraw();announce.textContent='Start line '+aimLabel(puttAim);return}
 if(a==='details'&&shotResult){detailsOpen=!detailsOpen;render();return}
 if(!state)return;if(a==='exit'){clear();if(confirm('Leave this tournament? Your career and earlier previews are unchanged.')){state=null;shotView=false;shotResult=null;flight=null;render(true)}else schedule();return}
 if(a==='pace'){pace=pace==='normal'?'quick':'normal';render();schedule();return}if(a==='pause'){paused=!paused;render();schedule();return}if(a==='take'){paused=false;openShot()}
});
main.addEventListener('change',ev=>{if(ev.target.id==='profile'){profile=ev.target.value;render();return}if(ev.target.id==='audio'){audio=ev.target.checked;configure({audio,vibrate:haptic});return}if(ev.target.id==='haptic'){haptic=ev.target.checked;configure({audio,vibrate:haptic});return}if(ev.target.name==='pace')pace=ev.target.value});
let viewportFrame=0,viewportTimer=0;
function resize(){setViewport();if(drag)cancelPull();redraw();cancelAnimationFrame(viewportFrame);clearTimeout(viewportTimer);viewportFrame=requestAnimationFrame(()=>{setViewport();redraw()});viewportTimer=setTimeout(()=>{setViewport();redraw()},100)}
window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',()=>{setViewport()});
render();
