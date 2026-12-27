import {zoneSpans,inputTime} from './precision.mjs';
import {HOLES,holeById,SURFACES,v,distance,lerp} from '../ropes/course.mjs';
import {start,prepare,play,pickUp,distanceLabel,PROFILES,PRESSURES,SCENARIOS,RHYTHMS,ZONES,PULL_ARM,armed,strikePosition,VERSION} from '../rhythm/model.mjs';
import {renderGolfSymbol} from '../vendor/tipcore-0.7.0/golf-symbols/1.0.0/index.mjs';
import {TOUR_HOLES} from '../ropes/course.mjs';
import {applyAction,careerPrepare,board,scoreText,broadcastDelay} from './director.mjs';
import * as career from './model.mjs';
import * as storage from './storage.mjs';
import {Scene,thumbnail} from '../collection/scene.mjs';
const app=document.getElementById('app'),announce=document.getElementById('announce'),crest='../vendor/tipcore-design-1.1.0/assets/identity/master-crest.png';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=null,hole=null,spec=null,scene=null,stage=null,mode='home',configuration={profile:'amateur',pressure:'competition',scenario:'tee'},overview=false,modal=false,gesture=null,raf=0,animation=0,observer=null,lastVisual=null;
let tour=null,roundTimer=0,quick=false,paused=false,pending=null;
let local;try{local=window.localStorage}catch{}
const saved=storage.read(local);let c=saved.career,raw=saved.raw;
function applySaved(action){
 const next=career.roundAction(c,action);
 const newTour=applyAction(tour,action);
 raw=storage.commit(local,next,raw);c=next;tour=newTour;return tour;
}
function fail(err){stop();app.className='shell';app.innerHTML='<section class="live-moment"><h2>Tournament paused</h2><p>Your last saved progress is intact. Return to My Golfer and try again.</p><button class="primary" data-action="home">My Golfer →</button></section>';say(err.message)}
const say=text=>announce.textContent=text;
const qualityName={gold:'Gold strike',green:'Clean strike',amber:'Off-centre',red:'Missed timing'};
const score=n=>n===0?'Par':n===-1?'Birdie':n===-2?'Eagle':n===-3?'Albatross':n===1?'Bogey':n===2?'Double bogey':n>0?'+'+n:String(n);
const wind=h=>{const a=Math.atan2(h.wind.x,h.wind.y),arrows=['N','NE','E','SE','S','SW','W','NW'];return arrows[(Math.round(a/(Math.PI/4))+8)%8]+' · '+Math.round(Math.hypot(h.wind.x,h.wind.y))+' mph'};
const profileLabel=()=>career.tierLabel(c.tier),pressureLabel=()=>PRESSURES[state.pressure].name;
function stop(){clearTimeout(roundTimer);roundTimer=0;cancelAnimationFrame(raf);cancelAnimationFrame(animation);raf=animation=0;gesture=null;observer?.disconnect();observer=null;modal=false}
function home(){stop();location.href='./'}
function header(){if(tour)return '<header class="match-head"><img class="crest" src="'+crest+'" alt="The Irish Par"><div class="name"><small>'+tour.course[tour.index].name+' · '+tour.event.name+'</small><h1>Hole '+(tour.index+1)+'/'+tour.course.length+' · '+tour.course[tour.index].hole+'</h1></div><button data-action="home">Exit</button></header>';return '<header class="match-head"><img class="crest" src="'+crest+'" alt="The Irish Par"><div class="name"><small>'+hole.name+' · Par '+hole.par+'</small><h1>'+hole.hole+'</h1></div><div class="match-score"><small>Shots</small><strong id="strokes">'+state.strokes+'</strong></div><button data-action="home">Holes</button></header>'}
function scoreStrip(){
 const me=board(tour).find(x=>x.name==='You');
 return '<section class="score-strip" aria-label="Live score"><div>Thru<strong>'+me.thru+'/'+tour.course.length+'</strong></div><div>Score<strong>'+scoreText(me.score)+'</strong></div><div>Position<strong class="gold">'+me.position+'</strong></div><div>Par<strong>'+tour.course[tour.index].par+'</strong></div></section>';
}
function broadcast(){
 stop();mode='broadcast';window.scrollTo(0,0);app.className='shell broadcast';const finished=tour.phase==='finished',waiting=tour.phase==='opportunity',rows=board(tour),me=rows.find(x=>x.name==='You');
 const compact=rows.slice(0,3);if(!compact.some(x=>x.name==='You'))compact.push(me);else compact.push(...rows.slice(3,4));
 const current=['2.0.0','3.0.0'].includes(tour.director?.version)&&waiting?tour.events.slice(0,-1).slice(-2):tour.events.slice(-3),line=e=>'<div class="news news-'+e.type+(e.source==='manual'?' your-shot':'')+'"><span>'+ (e.type==='field'?'FIELD':e.source==='manual'?'YOU':'H'+e.hole)+'</span><span>'+e.text+'</span></div>';
 const moment=waiting?'<section class="live-moment"><p class="eyebrow">Your moment'+(tour.opportunity.stake==='clubhouse'?' · Clubhouse target':tour.opportunity.stake==='challenge'?' · Club challenge':tour.opportunity.stake==='contention'?' · In contention':'')+'</p><h2>'+tour.opportunity.title+'</h2><p>'+tour.opportunity.detail+'</p><button class="primary" data-action="control">Take control →</button></section>':finished?'<section class="live-moment"><p class="eyebrow">Round complete</p><h2>'+me.position+' · '+scoreText(me.score)+'</h2><p>'+tour.card.join(' · ')+' strokes by hole · '+tour.card.reduce((a,b)=>a+b,0)+' total</p><button class="primary" data-action="record">Record result →</button></section>':'';
 const table=rs=>rs.map(r=>'<tr class="'+(r.name==='You'?'you':'')+'"><td>'+r.position+'</td><td>'+r.name+'</td><td>'+(r.thru?scoreText(r.score):'—')+'</td><td>'+(r.thru||'—')+'</td></tr>').join('');
 app.innerHTML=header()+scoreStrip()+'<section class="commentary"><div class="broadcast-head"><h2><i class="'+(waiting||paused||finished?'':'live')+'"></i>Round commentary</h2>'+(!finished?'<button data-action="pace">'+(quick?'Quick':'Normal')+'</button><button data-action="pause" '+(waiting?'disabled':'')+'>'+(paused?'Resume':'Pause')+'</button>':'')+'</div><div class="feed" aria-live="polite">'+current.map(line).join('')+'</div></section>'+moment+'<section class="live-board"><div class="broadcast-head"><h2>Leaderboard</h2><span>'+(finished?'Final':tour.director?.closing?'Cards coming in':'Live')+'</span></div><table><thead><tr><th>Pos</th><th>Golfer</th><th>Score</th><th>Thru</th></tr></thead><tbody>'+table(finished?rows:compact)+'</tbody></table>'+(!finished?'<details><summary>Full leaderboard</summary><table><tbody>'+table(rows)+'</tbody></table></details>':'')+'</section><footer class="foot-line"><span>TIPTour · V'+career.VERSION+'</span><span>Career event</span></footer>';
 if(!paused&&!waiting&&!finished)roundTimer=setTimeout(()=>{try{applySaved(tour.phase==='between'?'next':'advance');broadcast()}catch(err){fail(err)}},broadcastDelay(tour,quick));
}
function takeControl(){
 if(tour?.phase!=='opportunity')return;
 stop();hole=tour.course[tour.index];state=tour.hole;spec=careerPrepare(hole,state,tour.profile);mode='ready';overview=false;lastVisual=null;render();showModal();
}
function breakLabel(){const d=spec.aim,cross=hole.slope.x*d.y-hole.slope.y*d.x,along=hole.slope.x*d.x+hole.slope.y*d.y;return (cross>.045?'L → R':cross<-.045?'R → L':'Straight')+' · '+(along>.045?'Downhill':along<-.045?'Uphill':'Level')}
const symbolForLie=lie=>['tee','fairway','green','bunker','rough'].includes(lie)?lie:null;
function info(){return '<section class="shot-info"><span class="lie-info"><span><b><span id="lie-symbol"></span>'+ (symbolForLie(spec.lie)?'':SURFACES[spec.lie]+' · ')+distanceLabel(spec.pinDistance,spec.putting)+'</b>'+spec.club.name+'</span></span><span><strong>'+pressureLabel()+'</strong><br>'+ (spec.putting?breakLabel():'Wind '+wind(hole))+'</span></section>'}
function viewLabel(){return overview?'Full hole':spec.putting?'Green view':spec.lie==='tee'?'Tee view':distance(spec.target,hole.pin)>12?'Landing area':'Shot view'}
function context(){const type=spec.goalType;return type==='hole'?'Read the green and execute the stroke.':type==='lag'?'A long putt. Leave the next one simple.':type==='green'?'Give yourself a scoring opportunity.':type==='fairway'?'A good strike sets up your next shot.':'Find a playable position for your next shot.'}
function moment(){return '<section class="moment" id="dock"><div class="line"><span class="eyebrow">Your moment</span><span>'+profileLabel()+'</span></div><h2>'+spec.goal+'</h2><p>'+context()+'</p><button class="primary" data-action="swing">Take shot →</button></section>'}
function result(){
 const r=state.last,done=state.holed||state.pickedUp;
 const heading=state.holed?(state.scenario==='tee'?score(state.strokes-hole.par)+' · '+state.strokes+' strokes':'Holed · '+state.strokes+' strokes'):state.pickedUp?'Hole picked up':r.penalty?SURFACES[r.lie]+' · Penalty':SURFACES[r.lie]+' · '+distanceLabel(r.remaining,r.lie==='green')+' left';
 const detail=state.holed?'The ball is in the cup.':state.pickedUp?'Replay whenever you like.':r.penalty?'One penalty stroke. Ball returned.':r.quality==='gold'?(r.goalType==='lag'?'A close finish. A short putt remains.':'You executed the prepared shot.'):r.quality==='green'?'A playable result. Keep going.':r.quality==='amber'?'Contact changed the distance and direction.':'A missed strike. Make the next shot count.';
 return '<section class="result" id="dock"><div class="line"><span class="eyebrow quality-'+(r?.quality??'green')+'">'+(state.holed?'Holed':state.pickedUp?'Complete':r.contact)+'</span><span>'+(r?.club??'')+'</span></div><h2 id="outcome" data-impact="'+(r?.timing??0)+'" data-quality="'+(r?.quality??'')+'" data-lie="'+(r?.lie??'')+'">'+heading+'</h2><p>'+detail+'</p><div class="actions">'+(tour?'<button class="primary" data-action="broadcast">Return to commentary →</button>':done?'<button class="primary" data-action="next">Next course →</button><button class="secondary" data-action="retry">Replay</button>':'<button class="primary" data-action="continue">Next shot →</button>')+'</div></section>';
}
function render(){
 cancelAnimationFrame(raf);raf=0;gesture=null;observer?.disconnect();modal=false;app.className='shell playing';
 app.innerHTML=header()+(tour?scoreStrip():'')+info()+'<main class="arena" aria-label="Overhead golf environment"><canvas id="course" role="img" aria-label="'+hole.name+' overhead hole"></canvas><div class="course-tools"><span class="view-label" id="view">'+viewLabel()+'</span><button class="map-button" data-action="map" aria-pressed="'+overview+'">Hole map</button></div>'+(mode==='result'?result():moment())+'</main><footer class="foot-line"><span>TIPTour · V'+career.VERSION+'</span>'+(!tour&&!state.holed&&mode==='ready'&&state.strokes>0?'<button data-action="pickup">Pick up</button>':'<span>Career event</span>')+'</footer>';
 const symbol=symbolForLie(spec.lie);
 if(symbol){const mark=renderGolfSymbol(symbol);document.getElementById('lie-symbol').append(mark)}
 stage=app.querySelector('.arena');scene=new Scene(document.getElementById('course'));observer=new ResizeObserver(()=>draw());observer.observe(stage);draw();
 if(mode==='result'&&tour)bindReturnToCommentary(app.querySelector('[data-action=broadcast]'));
}
function dims(){
 const rect=stage.getBoundingClientRect(),dock=document.getElementById('dock'),landscape=matchMedia('(orientation:landscape) and (max-height:500px)').matches;
 // Full canvas during execution; the moment/result dock is space-reserved.
 const reserve=mode==='flight'?0:(landscape?dock?.offsetWidth:dock?.offsetHeight)??0;
 return {worldWidth:landscape?Math.max(100,rect.width-reserve):rect.width,worldHeight:landscape?rect.height:Math.max(100,rect.height-reserve)};
}
function draw(extra={}){if(!scene||!stage||!state)return;scene.render(hole,state,spec,{overview,active:mode==='ready'&&!overview,...dims(),...(lastVisual??{}),...extra})}
function showModal(){
 if(mode!=='ready'||modal||overview)return;modal=true;
 const shade=document.createElement('div');shade.className='modal-shade';shade.id='swing-shade';
 shade.innerHTML='<section class="swing-modal" role="dialog" aria-modal="true" aria-labelledby="swing-title"><div class="modal-head"><div><p class="eyebrow">'+pressureLabel()+' · '+RHYTHMS[spec.kind].name+'</p><h2 id="swing-title">'+spec.goal+'</h2></div><button data-action="cancel" aria-label="Cancel shot">×</button></div><div class="timer-label"><span>Impact</span><span>Release on gold</span></div><div id="timing" class="timing" role="img" aria-label="Strike timing zones" data-cycle="'+spec.cycle+'" data-kind="'+spec.kind+'" data-gold="'+spec.zones.gold+'" data-green="'+spec.zones.green+'">'+zoneSpans(spec.zones)+'<div id="needle" class="needle"></div></div><div class="pull" id="pull" role="button" tabindex="0" aria-label="Pull down to arm, hold and release on gold. Keyboard: hold Space to arm and release Space to strike." data-armed="false"><span class="hint">Pull back</span><span class="arrow" aria-hidden="true">↓</span><span class="lane"></span><span class="stop"></span><span class="ball"></span><span class="ready-mark">Prepare swing</span></div><p class="swing-feedback" id="swing-feedback">Pull back · hold · release on gold.</p></section>';
 stage.append(shade);for(const el of [app.querySelector('.match-head'),app.querySelector('.shot-info'),app.querySelector('.course-tools'),document.getElementById('dock'),app.querySelector('.foot-line'),app.querySelector('.score-strip')].filter(Boolean))el.inert=true;
 bindPull();document.getElementById('pull').focus({preventScroll:true});
}
function closeModal(focus=true){
 cancelAnimationFrame(raf);raf=0;gesture=null;modal=false;document.getElementById('swing-shade')?.remove();
 for(const el of [app.querySelector('.match-head'),app.querySelector('.shot-info'),app.querySelector('.course-tools'),document.getElementById('dock'),app.querySelector('.foot-line'),app.querySelector('.score-strip')].filter(Boolean))if(el)el.inert=false;
 if(focus)app.querySelector('[data-action=swing]')?.focus({preventScroll:true});
}
function needle(now=performance.now()){
 if(!gesture||!modal)return;
 const impact=strikePosition(now-gesture.when,spec.cycle),n=document.getElementById('needle');if(n){n.style.left=(impact+1)*50+'%';n.dataset.impact=String(impact)}
 raf=requestAnimationFrame(needle);
}
function begin(id,y,pad,event){
 if(!modal||gesture)return false;
 const ball=pad.querySelector('.ball'),stop=pad.querySelector('.stop'),travel=Math.max(20,stop.offsetTop-(ball.offsetTop+ball.offsetHeight/2));
 // Pull to the visible stop. Additional movement is ignored, not power.
 gesture={id,y,travel:travel/PULL_ARM,visualTravel:travel,armed:false,when:inputTime(event)};needle();return true;
}
function move(y){
 if(!gesture||gesture.armed)return;
 const depth=Math.max(0,(y-gesture.y)/gesture.travel),pad=document.getElementById('pull');
 pad.style.setProperty('--pull-y',Math.min(1,depth/PULL_ARM)*gesture.visualTravel+'px');
 if(armed(depth))arm();
}
function arm(){
 if(!gesture||gesture.armed)return;
 gesture.armed=true;const pad=document.getElementById('pull');pad.dataset.armed='true';pad.style.setProperty('--pull-y',gesture.visualTravel+'px');pad.querySelector('.hint').textContent='Hold · release';pad.querySelector('.ready-mark').textContent='Armed';document.getElementById('swing-feedback').textContent='Release when the marker reaches gold.';
}
function resetGesture(){
 cancelAnimationFrame(raf);raf=0;gesture=null;const pad=document.getElementById('pull');if(!pad)return;
 pad.dataset.armed='false';pad.style.setProperty('--pull-y','0px');pad.querySelector('.hint').textContent='Pull back';pad.querySelector('.ready-mark').textContent='Prepare swing';document.getElementById('swing-feedback').textContent='Pull back · hold · release on gold.';const n=document.getElementById('needle');n.style.left='1px';delete n.dataset.impact;
}
function release(event){
 if(!gesture||!modal)return;
 if(!gesture.armed){resetGesture();say('Swing not armed');return}
 const impact=strikePosition(inputTime(event)-gesture.when,spec.cycle),before=state;let resolved;try{resolved=applySaved(['release',impact]).hole}catch(err){fail(err);return}closeModal(false);animate(before,resolved);
}
function bindPull(){
 const pad=document.getElementById('pull');pad.addEventListener('pointerdown',e=>{if(e.isPrimary===false||e.pointerType==='mouse'&&e.button!==0)return;if(!begin(e.pointerId,e.clientY,pad,e))return;e.preventDefault();try{pad.setPointerCapture(e.pointerId)}catch{}});
 pad.addEventListener('pointermove',e=>{if(gesture?.id===e.pointerId){e.preventDefault();move(e.clientY)}});
 pad.addEventListener('pointerup',e=>{if(gesture?.id===e.pointerId){e.preventDefault();move(e.clientY);release(e)}});
 for(const event of ['pointercancel','lostpointercapture'])pad.addEventListener(event,e=>{if(gesture?.id===e.pointerId)resetGesture()});
 pad.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat&&begin('keyboard',0,pad,e))arm()}});
 pad.addEventListener('keyup',e=>{if(e.code==='Space'&&gesture?.id==='keyboard'){e.preventDefault();release(e)}});
 pad.addEventListener('blur',()=>{if(gesture?.id==='keyboard')resetGesture()});
 document.getElementById('swing-shade').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeModal()}else if(e.key==='Tab'){e.preventDefault();const cancel=app.querySelector('[data-action=cancel]');(document.activeElement===pad?cancel:pad).focus()}});
}
function animate(before,resolved){
 mode='flight';lastVisual=null;const r=resolved.last,oldSpec=spec,dock=document.getElementById('dock');document.querySelector('.map-button').disabled=true;
 dock.className='flight-note';dock.innerHTML='<span class="eyebrow quality-'+r.quality+'">'+r.contact+'</span><strong>'+(oldSpec.putting?'Rolling…':'Ball in flight')+'</strong><small>'+(oldSpec.putting?'Watch the line':'Watch the landing')+'</small>';
 const startTime=performance.now(),flightMs=oldSpec.putting?0:Math.max(400,Math.min(1250,r.carry*5)),rollMs=oldSpec.putting?Math.min(2100,Math.max(550,r.rollDistance*150)):Math.min(1000,Math.max(300,r.rollDistance*90)),duration=reduced?160:flightMs+rollMs;
 const target=distance(r.finish,before.ball)>distance(oldSpec.target,before.ball)*1.17?r.finish:oldSpec.target;
 const point=(arr,t)=>{const i=Math.min(arr.length-1,Math.max(0,t)*(arr.length-1)),lo=Math.floor(i);return lerp(arr[lo],arr[Math.min(arr.length-1,lo+1)],i-lo)};
 function step(now){
  if(mode!=='flight')return;
  const elapsed=Math.min(flightMs+rollMs,(now-startTime)/duration*(flightMs+rollMs)),air=flightMs>0&&elapsed<flightMs,t=air?elapsed/flightMs:Math.max(0,(elapsed-flightMs)/rollMs),path=air?r.flight:r.roll,progress=air?t:1-(1-t)**2,p=point(path,progress);
  const trace=air?r.flight.slice(0,Math.max(1,Math.floor(t*r.flight.length))):[...r.flight,...r.roll.slice(1,Math.max(1,Math.floor(progress*r.roll.length)))];
  draw({ball:p,target,active:false,trail:[...trace,p],air:air?Math.sin(t*Math.PI)*Math.min(25,r.carry*.16):oldSpec.putting?0:Math.max(0,Math.sin(Math.min(1,t*4)*Math.PI)*7*(1-t))});
  if(now-startTime<duration){animation=requestAnimationFrame(step);return}
  state=resolved;spec=careerPrepare(hole,state,tour.profile);mode='result';lastVisual=state.holed?null:r.penalty?{active:false}:{ball:r.finish,trail:r.roll,active:false};render();say(state.holed?'Holed in '+state.strokes+' strokes':r.penalty?'Penalty stroke':SURFACES[r.lie]+' · '+distanceLabel(r.remaining,r.lie==='green')+' remaining');
 }
 animation=requestAnimationFrame(step);
}
// One activation, one persisted resume. Explicitly complete a stationary
// touch on the result button; suppress its synthetic click. Native click
// remains available for mouse, keyboard and assistive technology.
function bindReturnToCommentary(button){
 if(!button)return;
 let pressed=null;
 button.addEventListener('touchstart',event=>{
  const t=event.changedTouches[0];
  pressed=event.touches.length===1&&t?{id:t.identifier,x:t.clientX,y:t.clientY}:null;
 },{passive:true});
 button.addEventListener('touchcancel',()=>{pressed=null},{passive:true});
 button.addEventListener('touchend',event=>{
  const t=Array.from(event.changedTouches).find(t=>t.identifier===pressed?.id),p=pressed;pressed=null;
  if(!t||!p||event.touches.length||Math.hypot(t.clientX-p.x,t.clientY-p.y)>24)return;
  const b=button.getBoundingClientRect();
  if(t.clientX<b.left||t.clientX>b.right||t.clientY<b.top||t.clientY>b.bottom)return;
  event.preventDefault();event.stopPropagation();returnToCommentary(button);
 },{passive:false});
 button.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();returnToCommentary(button);
 });
}
function returnToCommentary(button){
 if(mode!=='result'||tour?.phase!=='settled'||button.disabled)return;
 button.disabled=true;
 try{applySaved('resume');paused=false;broadcast();say('Round commentary resumed. '+(tour.events.at(-1)?.text??''));}
 catch(err){fail(err)}
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const action=b.dataset.action;
 try{
  if(action==='home'){home();return}
  if(action==='record'){const next=career.recordRound(c);raw=storage.commit(local,next,raw);c=next;home();return}
  if(action==='control')takeControl();
  else if(action==='broadcast')return;
  else if(action==='pace'&&tour){quick=!quick;broadcast()}
  else if(action==='pause'&&tour&&!['opportunity','finished'].includes(tour.phase)){paused=!paused;broadcast()}
  else if(action==='swing')showModal();
  else if(action==='cancel')closeModal();
  else if(action==='map'&&!modal&&mode!=='flight'){overview=!overview;b.setAttribute('aria-pressed',String(overview));b.textContent=overview?'Close map':'Hole map';document.getElementById('view').textContent=viewLabel();const button=app.querySelector('[data-action=swing]');if(button)button.disabled=overview;draw()}
 }catch(err){fail(err)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gesture)resetGesture()});window.addEventListener('blur',()=>{if(gesture)resetGesture()});
if(c?.phase!=='round')home();else try{
 tour=career.currentRound(c);
 if(tour.phase==='settled'){hole=tour.course[tour.index];state=tour.hole;spec=careerPrepare(hole,state,tour.profile);mode='result';lastVisual=state.holed?null:{ball:state.last.finish,trail:state.last.roll,active:false};render()}
 else broadcast()
}catch(err){fail(err)}
