import {bindResultActivation} from './activation.mjs';
import {zoneSpans,inputTime} from './precision.mjs';
import {SURFACES,distance,lerp} from '../ropes/course.mjs';
import {distanceLabel,RHYTHMS,ZONES,PULL_ARM,armed,strikePosition} from '../rhythm/model.mjs';
import {renderGolfSymbol} from '../vendor/tipcore-0.7.0/golf-symbols/1.0.0/index.mjs';
import {Scene} from '../ropes/scene.mjs';
import * as career from './model.mjs';
import {RELEASE_VERSION} from './rotation-model.mjs';
import * as storage from './storage.mjs';
import {exercise,outcome} from './facilities.mjs';

const app=document.querySelector('#app'),announce=document.querySelector('#announce'),crest='../vendor/tipcore-design-1.1.0/assets/identity/master-crest.png';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let local;try{local=window.localStorage}catch{}
const saved=storage.read(local);let c=saved.career,raw=saved.raw;
let state,hole,spec,scene,stage,index,facility,label,drillExercise,mode='ready',overview=false,modal=false,gesture=null,raf=0,animation=0,observer=null,lastVisual=null;
const say=text=>announce.textContent=text;
const goldRule=()=>career.goldScoring(c);
const strikeFeedback=o=>o.resolved.last.quality==='gold'?'Successful · Gold strike':o.resolved.last.quality==='green'?'Satisfactory · No development':'Unsuccessful · No development';
const pressureLabel=()=>c.training.action==='coach'?'Coaching':'Practice';
const wind=h=>{const a=Math.atan2(h.wind.x,h.wind.y),arrows=['N','NE','E','SE','S','SW','W','NW'];return arrows[(Math.round(a/(Math.PI/4))+8)%8]+' · '+Math.round(Math.hypot(h.wind.x,h.wind.y))+' mph'};
function save(next){raw=storage.commit(local,next,raw);c=next}
function fail(err){cancelAnimationFrame(raf);cancelAnimationFrame(animation);app.className='shell';app.innerHTML='<section class="live-moment"><h2>Training paused</h2><p>Your last saved progress is intact.</p><button data-action="home" class="primary">My Golfer →</button></section>';say(err.message)}
function home(){location.href='./?screen=train'}
function header(){return '<header class="match-head"><img class="crest" src="'+crest+'" alt="The Irish Par"><div class="name"><small>'+pressureLabel()+' · Brackenwood</small><h1>'+facility.name+'</h1></div><button data-action="home">Exit</button></header>'}
function scoreStrip(){const s=career.trainingSummary(c);return '<section class="score-strip training-strip" aria-label="Training score"><div>Ball<strong>'+(index+1)+'/3</strong></div><div>'+(goldRule()?'Gold strikes':'Points')+'<strong class="gold">'+(goldRule()?s.points/3+'/3':s.points+'/9')+'</strong></div><div>Energy cost<strong>'+s.energy+'</strong></div></section>'}
function viewLabel(){return overview?'Practice area':spec.putting?'Green view':spec.lie==='tee'?'Range view':'Shot view'}
function moment(){return '<section class="moment" id="dock"><div class="line"><span class="eyebrow">'+label+'</span><span>Ball '+(index+1)+' of 3</span></div><h2>'+facility.goal+'</h2><p>'+(facility.description??'Pull back, hold and release on gold.')+(goldRule()?' Only gold earns development.':'')+'</p><button class="primary" data-action="swing">Take shot →</button></section>'}
function result(){
 const o=outcome(c,index,c.training.releases[index]),r=o.resolved.last,s=career.trainingSummary(c),done=index===2;
 const heading=o.resolved.holed?'Holed!':r.penalty?'Penalty':(drillExercise?.carryLine!=null&&!o.cleared)?'Short of the crossing':c.training.skill==='drive'?Math.round(o.miss)+' yd from target':drillExercise?.centre==='target'&&c.ground.active&&!spec.putting?distanceLabel(o.miss,true)+' from target':distanceLabel(o.remaining,true)+' to cup';
 const detail=done?(goldRule()?s.golds+'/3 gold · '+['No development','Limited development','Good development','Excellent development'][s.golds]:'Session total '+s.points+'/9')+' · Ability +'+s.gain+' · '+s.energy+' energy'+(s.cost?' · '+s.cost+' credits':''):SURFACES[r.lie]+' · '+(goldRule()?strikeFeedback(o):o.points+'/3 points');
 return '<section class="result" id="dock"><div class="line"><span class="eyebrow quality-'+r.quality+'">'+r.contact+'</span><span>'+(goldRule()?(o.points?'Gold ✓':'No gain'):o.points+'/3 points')+'</span></div><h2 id="outcome" data-quality="'+r.quality+'" data-impact="'+r.timing+'">'+heading+'</h2><p>'+detail+'</p><div class="actions"><button class="primary" data-action="'+(done?'finish':'next')+'">'+(done?'Finish session →':'Next ball →')+'</button></div></section>';
}
function loadShot(){
 index=c.training.reviewed;drillExercise=exercise(c,index);({facility,label,hole,state,spec}=drillExercise);
 overview=false;lastVisual=null;mode=c.training.releases.length>index?'result':'ready';
 if(mode==='result'){const r=outcome(c,index,c.training.releases[index]).resolved.last;lastVisual={ball:r.finish,trail:[...r.flight,...r.roll.slice(1)],active:false}}
 render();
}
function breakLabel(){const d=spec.aim,cross=hole.slope.x*d.y-hole.slope.y*d.x,along=hole.slope.x*d.x+hole.slope.y*d.y;return (cross>.045?'L → R':cross<-.045?'R → L':'Straight')+' · '+(along>.045?'Downhill':along<-.045?'Uphill':'Level')}
const symbolForLie=lie=>['tee','fairway','green','bunker','rough'].includes(lie)?lie:null;
function info(){return '<section class="shot-info"><span class="lie-info"><span><b><span id="lie-symbol"></span>'+ (symbolForLie(spec.lie)?'':SURFACES[spec.lie]+' · ')+distanceLabel(c.training.skill==='drive'?spec.distance:spec.pinDistance,spec.putting)+'</b>'+spec.club.name+'</span></span><span><strong>'+pressureLabel()+'</strong><br>'+ (spec.putting?breakLabel():'Wind '+wind(hole))+'</span></section>'}
function render(){
 cancelAnimationFrame(raf);raf=0;gesture=null;observer?.disconnect();modal=false;app.className='shell playing';
 app.innerHTML=header()+scoreStrip()+info()+'<main class="arena" aria-label="Overhead golf environment"><canvas id="course" role="img" aria-label="'+hole.name+' overhead hole"></canvas><div class="course-tools"><span class="view-label" id="view">'+viewLabel()+'</span><button class="map-button" data-action="map" aria-pressed="'+overview+'">Area map</button></div>'+(mode==='result'?result():moment())+'</main><footer class="foot-line"><span>TIPTour · V'+RELEASE_VERSION+'</span>'+'<span>Training</span>'+'</footer>';
 const symbol=symbolForLie(spec.lie);
 if(symbol){const mark=renderGolfSymbol(symbol);document.getElementById('lie-symbol').append(mark)}
 stage=app.querySelector('.arena');scene=new Scene(document.getElementById('course'));observer=new ResizeObserver(()=>draw());observer.observe(stage);draw();
 if(mode==='result')bindResultActivation(app.querySelector('.result [data-action]'),continueTraining);
}
function dims(){
 const rect=stage.getBoundingClientRect(),dock=document.getElementById('dock'),landscape=matchMedia('(orientation:landscape) and (max-height:500px)').matches;
 // Full canvas during execution; the moment/result dock is space-reserved.
 const reserve=mode==='flight'?0:(landscape?dock?.offsetWidth:dock?.offsetHeight)??0;
 return {worldWidth:landscape?Math.max(100,rect.width-reserve):rect.width,worldHeight:landscape?rect.height:Math.max(100,rect.height-reserve)};
}
function draw(extra={}){
 if(!scene||!stage||!state)return;
 const cam=scene.render(hole,state,spec,{overview,active:mode==='ready'&&!overview,...dims(),...(lastVisual??{}),...extra});
 // Render the actual top-scoring target, not a new aiming control.
 const radius=c.ground.active?drillExercise.radius:c.training.skill==='drive'?12:null;
 if(radius){
  const ctx=scene.canvas.getContext('2d'),p=cam.project(c.ground.active?drillExercise.target:spec.target);ctx.save();ctx.beginPath();ctx.rect(0,0,cam.w,cam.height);ctx.clip();ctx.beginPath();ctx.arc(p.x,p.y,radius*cam.zoom,0,Math.PI*2);ctx.setLineDash([3,3]);ctx.strokeStyle='#f7e5a8';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
 }
}
function showModal(){
 if(mode!=='ready'||modal||overview)return;modal=true;
 const shade=document.createElement('div');shade.className='modal-shade';shade.id='swing-shade';
 shade.innerHTML='<section class="swing-modal" role="dialog" aria-modal="true" aria-labelledby="swing-title"><div class="modal-head"><div><p class="eyebrow">'+pressureLabel()+' · '+RHYTHMS[spec.kind].name+'</p><h2 id="swing-title">'+(c.ground.active?facility.goal:spec.goal)+'</h2></div><button data-action="cancel" aria-label="Cancel shot">×</button></div><div class="timer-label"><span>Impact</span><span>Release on gold</span></div><div id="timing" class="timing" role="img" aria-label="Strike timing zones" data-cycle="'+spec.cycle+'" data-kind="'+spec.kind+'" data-gold="'+spec.zones.gold+'" data-green="'+spec.zones.green+'">'+zoneSpans(spec.zones)+'<div id="needle" class="needle"></div></div><div class="pull" id="pull" role="button" tabindex="0" aria-label="Pull down to arm, hold and release on gold. Keyboard: hold Space to arm and release Space to strike." data-armed="false"><span class="hint">Pull back</span><span class="arrow" aria-hidden="true">↓</span><span class="lane"></span><span class="stop"></span><span class="ball"></span><span class="ready-mark">Prepare swing</span></div><p class="swing-feedback" id="swing-feedback">Pull back · hold · release on gold.</p></section>';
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
 const impact=strikePosition(inputTime(event)-gesture.when,spec.cycle),before=state;let resolved;try{save(career.trainingRelease(c,impact));resolved=outcome(c,index,impact).resolved}catch(err){fail(err);return}closeModal(false);animate(before,resolved);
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
  mode='result';lastVisual={ball:r.finish,trail:[...r.flight,...r.roll.slice(1)],active:false};render();const o=outcome(c,index,c.training.releases[index]);say('Practice ball complete. '+(goldRule()?strikeFeedback(o):o.points+' points.'));
 }
 animation=requestAnimationFrame(step);
}
function continueTraining(button){
 if(mode!=='result'||button.disabled)return;
 button.disabled=true;
 try{
  if(button.dataset.action==='next'){save(career.reviewTraining(c));loadShot();showModal()}
  else if(button.dataset.action==='finish'){save(career.completeTraining(c));home()}
 }catch(err){fail(err)}
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 try{switch(b.dataset.action){
 case 'home':home();break;
 case 'swing':showModal();break;
 case 'cancel':closeModal();break;
 case 'map':if(!modal&&mode!=='flight'){overview=!overview;b.setAttribute('aria-pressed',String(overview));b.textContent=overview?'Close map':'Area map';document.getElementById('view').textContent=viewLabel();const btn=app.querySelector('[data-action=swing]');if(btn)btn.disabled=overview;draw()}break;
 case 'next':case 'finish':break; // Bound once to each rendered result button.
 }}catch(err){fail(err)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gesture)resetGesture()});window.addEventListener('blur',()=>{if(gesture)resetGesture()});
if(c?.phase!=='training')home();else try{loadShot()}catch(err){fail(err)}
