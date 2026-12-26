import * as e from './engine.mjs';
import {drawMap} from './map.mjs';
const main=document.querySelector('#main');
const $=s=>main.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=null,profile='rookie',seed='brackenwood-01',steady=reduced,plan=null,projection=null,feedback=null,roundStarted=0,reports={},swingStarted=null,frame=0,flightTimeout=null,animating=false;
const modeName=m=>m==='full'?'Full round':'Featured moments';
const stat=(label,value)=>`<div class="stat"><span>${label}</span><strong>${value}</strong></div>`;
const rankText=r=>r?.place?(r.tied?'T':'')+r.place:'—';
const yd=d=>d<15?(d*3).toFixed(0)+' ft':Math.round(d)+' yd';
const wind=h=>{const direction=h.wind.y>0?(h.wind.x>0?'↗':'↖'):(h.wind.x>0?'↘':'↙');return direction+' '+Math.round(Math.hypot(h.wind.x,h.wind.y)*4)+' mph'};
function focusMain(){window.scrollTo(0,0);main.focus({preventScroll:true})}
function home(){
 const p=e.profileById(profile);
 return `<div class="stack"><section class="hero"><img src="../assets/first-tee.webp" width="1100" height="619" alt="Golfer walking towards a quiet course at sunrise"><div><span class="eyebrow">Gameplay lab · Brackenwood Challenge</span><h1>The Playable Golfer</h1><p>Three original holes. Your decisions and strike influence every score. Try two ways to compete on the same course.</p></div></section>
 <section class="panel profile-picker"><label for="profile">Your golfer</label><select id="profile">${e.PROFILES.map(x=>`<option value="${x.id}" ${x.id===profile?'selected':''}>${x.name}</option>`).join('')}</select><div class="abilities">${[['Drive',p.drive],['Approach',p.approach],['Touch',p.touch],['Putt',p.putt],['Nerve',p.composure]].map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div><p class="muted">Better abilities mean more reach, smaller dispersion and a larger timing zone. Same course and rivals for both modes.</p></section>
 <section class="stack"><h2>Choose how to play</h2><button class="mode-card" data-start="full"><strong>Full round</strong><span>Play every stroke across all three holes.</span><b aria-hidden="true">›</b></button><button class="mode-card secondary" data-start="moments"><strong>Featured moments</strong><span>Play one deciding shot per hole; your golfer plays the rest.</span><b aria-hidden="true">›</b></button></section>
 <label class="checkbox-row"><input type="checkbox" id="steady" ${steady?'checked':''}>Steady strike (no timing challenge)</label>
 ${comparison()}
 <section class="panel course-card"><div class="line"><h2>Brackenwood Challenge</h2><span class="gold">Par ${e.PAR}</span></div><div class="hole-list">${e.HOLES.map((h,i)=>`<div><b>${i+1}</b><span>${h.name}</span><span>Par ${h.par} · ${h.length} yd</span></div>`).join('')}</div><p class="muted">Six fictional golfers. Rounds are session-only; your existing TIPTour career is never accessed or changed.</p></section></div>`;
}
function board(){
 const cards=e.playedCards(state),rows=e.leaderboard(state);
 return `<section class="panel"><div class="line"><h2>Leaderboard</h2><span class="muted">${cards.length?cards.length+'/3 holes':'Before the first hole'}</span></div><table aria-label="Tournament leaderboard"><thead><tr><th>Pos</th><th>Golfer</th><th class="num">Strokes</th><th class="num">To par</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.id==='player'?'you':''}"><td>${rankText(r)}</td><td>${esc(r.name)}</td><td class="num">${cards.length?r.total:'—'}</td><td class="num">${cards.length?e.scoreLabel(r.total,e.HOLES.slice(0,cards.length).reduce((n,h)=>n+h.par,0)):'—'}</td></tr>`).join('')}</tbody></table></section>`;
}
function feedbackHtml(f){if(!f)return '';return `<div class="feedback ${f.penalty?'bad':''}" role="status"><strong>${esc(f.quality)}</strong> · ${f.holed?'Holed!':f.penalty?(f.landingLie==='water'?'Water':'Out of bounds')+' · penalty stroke, replay from previous lie':esc(f.lie)+' · '+yd(f.remaining)+' remaining'}</div>`;}
function playing(){
 const h=e.HOLES[state.hole.index],hs=state.hole,lie=e.lieAt(h,hs.ball),sum=e.roundSummary(state),rank=e.leaderboard(state).find(r=>r.id==='player'),remain=e.distance(hs.ball,h.pin);
 const clubs=e.availableClubs(lie),club=e.CLUBS.find(c=>c.id===plan.club),zone=e.sweetSpot(state.profile,club);
 return `<div class="stack"><section class="round-top"><div class="round-title"><div><span class="eyebrow">${modeName(state.mode)} · Hole ${hs.index+1} of 3</span><h1>${h.name}</h1><p class="muted">Par ${h.par} · ${h.length} yd · ${h.description}</p></div><button type="button" class="end" data-action="end">Exit</button></div><div class="score-strip">${stat('Stroke',hs.strokes+1)}${stat('To pin',yd(remain))}${stat('Round',sum.holes?e.scoreLabel(sum.strokes,sum.par):'E')}${stat('Position',rankText(rank))}</div></section>
 ${state.mode==='moments'?`<section class="moment"><strong>${e.currentMoment(state)} · Your featured shot</strong><span>${hs.shots.length?`${hs.shots.length} prior ${hs.shots.length===1?'stroke':'strokes'} simulated (${hs.strokes} on card). `:''}Play this shot. Your golfer completes the remaining strokes.</span></section>`:''}
 ${feedbackHtml(feedback)}
 <section class="map-panel"><div class="map-top"><span>${esc(lie[0].toUpperCase()+lie.slice(1))} · ${yd(remain)} to pin</span><span>Wind ${wind(h)}</span></div><canvas id="course" aria-label="Schematic golf hole. Tap the course to aim; use the aim buttons and fine aim controls for keyboard access."></canvas><p class="map-help">Tap the course to aim. Gold ring is your intended landing area.</p></section>
 <div class="map-key" aria-hidden="true"><span><i style="background:#65865a"></i>Fairway</span><span><i style="background:#9dbd73"></i>Green</span><span><i style="background:#cdbb8a"></i>Sand</span><span><i style="background:#326b7a"></i>Water</span></div>
 <div class="aim-actions"><button class="target" data-action="safe">Aim safe</button><button data-action="flag">Aim at flag</button></div>
 <section class="panel controls"><div class="club-line"><div><label for="club">Club</label><select id="club">${clubs.map(c=>`<option value="${c.id}" ${c.id===club.id?'selected':''}>${c.name} · ${Math.round(e.clubRange(c,state.profile,lie))} yd</option>`).join('')}</select></div><div><span class="muted">Planned</span><strong id="planned">${yd(e.clubRange(club,state.profile,lie)*plan.power)}</strong></div></div>
 <div class="power"><div class="line"><label for="power">Power</label><strong id="power-label">${Math.round(plan.power*100)}%</strong></div><input id="power" type="range" min="1" max="100" step="1" value="${Math.round(plan.power*100)}"></div><div class="fine-aim"><button data-action="left" aria-label="Adjust aim left">← Aim left</button><button data-action="right" aria-label="Adjust aim right">Aim right →</button></div></section>
 <div class="meter-panel"><div class="meter-track" id="meter" data-timing="0" aria-hidden="true"><span class="zone" style="left:${50-zone*50}%;width:${zone*100}%"></span><span class="needle" id="needle"></span></div><button id="strike" class="primary" data-action="strike">${steady?'Play shot':'Start swing'}</button><p class="strike-note" id="strike-note">${steady?'Steady strike: ability and chosen shot still affect the result.':'Start your swing; tap Strike in the gold zone.'}</p></div>
 </div>`;
}
function shotLog(hs){return `<div class="shot-log">${hs.shots.map(s=>`<div class="shot-row"><div><strong>${s.stroke} · ${esc(e.CLUBS.find(c=>c.id===s.club)?.name||s.club)} · ${s.holed?'Holed':s.penalty?esc(s.landingLie)+' (+1)':esc(s.lie)}</strong><small>${esc(s.quality)}${s.holed?'':' · '+yd(s.remaining)+' left'}</small></div><span class="${s.source}">${s.source==='manual'?'You':'Simulated'}</span></div>`).join('')}</div>`;}
function recap(){
 const hs=state.hole,h=e.HOLES[hs.index],sum=e.roundSummary(state),rank=e.leaderboard(state).find(r=>r.id==='player'),manual=hs.shots.find(s=>s.source==='manual');
 return `<div class="stack"><section class="panel recap"><span class="eyebrow">Hole ${hs.index+1} complete · ${h.name}</span><h1>${hs.pickedUp?'Maximum score':e.holeLabel(hs.strokes,h.par)}</h1><p class="muted">${hs.strokes} strokes · Par ${h.par}${hs.pickedUp?' · picked up at 10 strokes':''}</p><div class="result-metrics">${stat('Hole score',e.scoreLabel(hs.strokes,h.par))}${stat('Round',e.scoreLabel(sum.strokes,sum.par))}${stat('Position',rankText(rank))}</div></section>
 ${state.mode==='moments'?feedbackHtml(manual):feedbackHtml(feedback)}
 <button class="primary full" data-action="next">${hs.index===2?'Round results':'Next hole'}</button>
 <section class="panel"><h2>How the hole played out</h2>${shotLog(hs)}<p class="muted">${hs.shots.filter(x=>x.source==='manual').length} played · ${hs.shots.filter(x=>x.source==='auto').length} simulated${hs.pickedUp?' · maximum-score pickup':''}</p></section>${board()}</div>`;
}
function comparison(){
 const results=['full','moments'].map(m=>reports[profile+'|'+seed+'|'+m]).filter(Boolean);
 if(!results.length)return '';
 return `<section class="panel stack"><h2>Compare your rounds</h2><table aria-label="Mode comparison"><thead><tr><th>Mode</th><th class="num">Score</th><th class="num">Played</th><th class="num">Time</th></tr></thead><tbody>${results.map(r=>`<tr><td>${modeName(r.mode)}${r.steady?' <small class="muted">(steady)</small>':''}</td><td class="num">${e.scoreLabel(r.strokes,r.par)}</td><td class="num">${r.manual}</td><td class="num">${Math.floor(r.seconds/60)}:${String(r.seconds%60).padStart(2,'0')}</td></tr>`).join('')}</tbody></table><p class="muted">Same golfer, course, weather and opponent scores. Time is wall-clock time in your round; this is a playtest, not a ranked record.</p></section>`;
}
function result(){
 const sum=e.roundSummary(state),rank=e.leaderboard(state).find(r=>r.id==='player'),other=state.mode==='full'?'moments':'full';
 return `<div class="stack"><section class="panel recap"><span class="eyebrow">Brackenwood Challenge · ${modeName(state.mode)}</span><h1>${rank.place===1?'You lead the field!':'Round complete'}</h1><p class="muted">${sum.strokes} strokes across three holes · Par ${e.PAR}</p><div class="result-metrics">${stat('Finish',rankText(rank))}${stat('To par',e.scoreLabel(sum.strokes,sum.par))}${stat('Played',sum.manual+' shots')}</div></section>
 <div class="actions"><button data-start="${other}" class="primary">Try ${modeName(other).toLowerCase()}</button><button data-action="home">Back to gameplay lab</button></div>
 ${comparison()}${board()}<section class="panel"><h2>Your scorecard</h2><table aria-label="Your scorecard"><thead><tr><th>Hole</th><th class="num">Par</th><th class="num">Score</th><th class="num">To par</th></tr></thead><tbody>${state.cards.map((h,i)=>`<tr><td>${i+1} · ${e.HOLES[i].name}</td><td class="num">${e.HOLES[i].par}</td><td class="num">${h.strokes}</td><td class="num">${e.scoreLabel(h.strokes,e.HOLES[i].par)}</td></tr>`).join('')}</tbody></table><details><summary>Shot breakdown · ${sum.manual} played, ${sum.auto} simulated</summary>${state.cards.map(h=>`<h3>${e.HOLES[h.index].name}</h3>${shotLog(h)}`).join('')}</details></section></div>`;
}
function redraw(flight=null){if(!state||state.phase!=='playing'||!$('#course'))return;projection=drawMap($('#course'),e.HOLES[state.hole.index],state.hole.ball,plan,state.profile,flight)}
function render(focus=false){
 main.innerHTML=!state?home():state.phase==='playing'?playing():state.phase==='recap'?recap():result();
 if(state?.phase==='playing')redraw();
 if(focus)focusMain();
}
function start(mode){
 if(animating)return;
 cancelAnimationFrame(frame);swingStarted=null;feedback=null;state=e.newRound({mode,profile,seed});plan=e.defaultPlan(e.HOLES[0],state.hole.ball,state.profile);roundStarted=performance.now();render(true);
}
function refreshPlan(){
 const lie=e.lieAt(e.HOLES[state.hole.index],state.hole.ball),club=e.CLUBS.find(c=>c.id===plan.club),zone=e.sweetSpot(state.profile,club);
 $('#club').value=plan.club;$('#power').value=Math.round(plan.power*100);$('#power-label').textContent=Math.round(plan.power*100)+'%';$('#planned').textContent=yd(e.clubRange(club,state.profile,lie)*plan.power);
 $('#meter .zone').style.left=(50-zone*50)+'%';$('#meter .zone').style.width=(zone*100)+'%';redraw();
}
function setTarget(target){plan=e.planShot(e.HOLES[state.hole.index],state.hole.ball,state.profile,target);refreshPlan()}
function lockControls(locked){main.querySelectorAll('#club,#power,.aim-actions button,.fine-aim button,.round-title button').forEach(x=>x.disabled=locked)}
function meterTiming(now){const x=((now-swingStarted)%1700)/1700;return (x<.5?x*4:4-4*x)-1}
function tick(now){if(swingStarted===null)return;const t=meterTiming(now);$('#needle').style.left=(50+t*50)+'%';$('#meter').dataset.timing=t.toFixed(4);frame=requestAnimationFrame(tick)}
function strike(){
 if(!state||state.phase!=='playing'||animating)return;
 if(!steady&&swingStarted===null){swingStarted=performance.now();lockControls(true);$('#strike').textContent='Strike';$('#strike-note').textContent='Tap when the marker crosses gold.';frame=requestAnimationFrame(tick);return}
 const timing=steady?0:meterTiming(performance.now());
 cancelAnimationFrame(frame);swingStarted=null;animating=true;lockControls(true);$('#strike').disabled=true;$('#strike').textContent='Ball in flight…';
 const before=state,idx=before.hole.shots.length,next=e.playShot(before,plan,timing),shot=next.hole.shots[idx];
 const finish=()=>{if(!animating)return;clearTimeout(flightTimeout);cancelAnimationFrame(frame);animating=false;state=next;feedback=shot;if(state.phase==='playing')plan=e.defaultPlan(e.HOLES[state.hole.index],state.hole.ball,state.profile);render(state.phase!=='playing');if(state.phase==='playing')$('#strike')?.focus({preventScroll:true})};
 if(reduced){finish();return}
 const started=performance.now();const animate=now=>{if(!animating)return;const t=(now-started)/460;redraw({t,result:shot});if(t>=1)finish();else frame=requestAnimationFrame(animate)};
 frame=requestAnimationFrame(animate);flightTimeout=setTimeout(finish,800);
}
main.addEventListener('click',ev=>{
 if(ev.target.id==='course'&&state?.phase==='playing'&&!animating&&swingStarted===null&&projection){
  const r=ev.target.getBoundingClientRect();setTarget(projection.world(ev.clientX-r.left,ev.clientY-r.top));return;
 }
 const b=ev.target.closest('button');if(!b||b.disabled||animating)return;
 if(b.dataset.start){start(b.dataset.start);return}
 const action=b.dataset.action;
 if(action==='home'){state=null;feedback=null;render(true);return}
 if(action==='end'){if(swingStarted===null&&confirm('Leave this practice round? This will not affect your existing career.')){state=null;feedback=null;render(true)}return}
 if(action==='next'&&state?.phase==='recap'){
  state=e.nextHole(state);feedback=null;
  if(state.phase==='finished'){reports[profile+'|'+seed+'|'+state.mode]={...e.roundSummary(state),mode:state.mode,steady,seconds:Math.max(1,Math.round((performance.now()-roundStarted)/1000))};}
  else plan=e.defaultPlan(e.HOLES[state.hole.index],state.hole.ball,state.profile);
  render(true);return;
 }
 if(action==='strike'){strike();return}
 if(!state||state.phase!=='playing'||swingStarted!==null)return;
 const h=e.HOLES[state.hole.index],ball=state.hole.ball,lie=e.lieAt(h,ball);
 if(action==='safe')setTarget(lie==='green'?h.pin:e.safeTarget(h,ball,Math.max(...e.availableClubs(lie).map(c=>e.clubRange(c,state.profile,lie)))));
 if(action==='flag')setTarget(h.pin);
 if(action==='left'||action==='right'){plan={...plan,angle:plan.angle+(action==='left'?1:-1)*Math.PI/36};refreshPlan()}
});
main.addEventListener('change',ev=>{
 if(ev.target.id==='profile'){profile=ev.target.value;render();$('#profile').focus({preventScroll:true});return}
 if(ev.target.id==='steady'){steady=ev.target.checked;return}
 if(ev.target.id==='club'&&state&&!animating&&swingStarted===null){plan={...plan,club:ev.target.value};refreshPlan()}
});
main.addEventListener('input',ev=>{if(ev.target.id==='power'&&state&&!animating&&swingStarted===null){plan={...plan,power:Number(ev.target.value)/100};refreshPlan()}});
window.addEventListener('resize',()=>{if(!animating)redraw()});
render();
