import {HOLES,holeById,SURFACES,v,add,sub,mul,distance,lerp} from './course.mjs';
import {start,prepare,play,pickUp,powerForDepth,newClock,advanceClock,strikePosition,CANCEL_DEPTH,distanceLabel,VERSION} from './physics.mjs';
import {Scene,thumbnail} from './scene.mjs';
const app=document.getElementById('app'),announce=document.getElementById('announce'),crest='../vendor/tipcore-design-1.1.0/assets/identity/master-crest.png';
const motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=null,hole=null,spec=null,scene=null,stage=null,mode='home',practice='tee',overview=false,gesture=null,frame=0,animation=0,resizeObserver=null,lastVisual=null,keyboardDepth=.5;
const say=text=>announce.textContent=text;
const score=s=>s===0?'Par':s===-1?'Birdie':s===-2?'Eagle':s===-3?'Albatross':s===1?'Bogey':s===2?'Double bogey':s>0?'+'+s:String(s);
const wind=h=>{const angle=Math.atan2(h.wind.x,h.wind.y),arrows=['↑','↗','→','↘','↓','↙','←','↖'];return arrows[(Math.round(angle/(Math.PI/4))+8)%8]+ '\uFE0E '+Math.round(Math.hypot(h.wind.x,h.wind.y))+' mph'};
const title=()=>state.scenario==='tee'?hole.hole:({approach:'Approach practice',bunker:'Bunker practice',putt:'Putting practice'})[state.scenario];
const scenarioName={tee:'Full hole',approach:'Approach',bunker:'Bunker',putt:'Putting'};
function stop(){cancelAnimationFrame(frame);cancelAnimationFrame(animation);frame=animation=0;gesture=null;resizeObserver?.disconnect();resizeObserver=null}
function home(){
 stop();mode='home';state=null;app.className='shell';
 app.innerHTML='<header class="mast"><img src="'+crest+'" alt="The Irish Par"><div><strong>TIPTour</strong><small>The Golf Playground</small></div><div class="right"><span>V0.5A</span><a href="../golfer/">Career ›</a></div></header><main class="home"><div class="intro"><div><h1>Choose a hole</h1><p class="subtitle">Three courses. One swing.</p></div></div><div class="hole-list">'+HOLES.map(h=>'<article class="hole-card"><canvas data-thumb="'+h.id+'" aria-hidden="true"></canvas><div><p class="eyebrow">'+h.biome+' · Par '+h.par+'</p><h2>'+h.name+'</h2><p class="detail">'+h.hole+' · '+h.yards+' yd</p></div><button class="primary" data-hole="'+h.id+'" aria-label="Play '+h.name+'">Play</button></article>').join('')+'</div><div class="practice"><span>Start from</span>'+Object.entries(scenarioName).map(([id,n])=>'<button data-practice="'+id+'" aria-pressed="'+(practice===id)+'">'+n+'</button>').join('')+'</div><p class="home-note">Practice preview · No effect on your career or saved progress.</p></main>';
 requestAnimationFrame(()=>{app.querySelectorAll('[data-thumb]').forEach(cv=>thumbnail(cv,holeById(cv.dataset.thumb)))});
}
function open(h,scenario=practice){stop();hole=h;state=start(h,scenario);spec=prepare(h,state);overview=false;keyboardDepth=.5;mode='ready';lastVisual=null;render();}
function viewLabel(){return overview?'Full hole':spec.putting?'Green view':distance(spec.target,hole.pin)>1?'Landing area · '+distanceLabel(spec.distance):state.scenario==='tee'&&state.strokes===0?'Tee view':'Shot view'}
function header(){
 return '<header class="match-head"><img src="'+crest+'" alt="The Irish Par"><div class="name"><small>'+hole.name+' · Par '+hole.par+'</small><h1>'+title()+'</h1></div><div class="match-score"><small>Shots</small><strong id="strokes">'+state.strokes+'</strong></div><button data-action="home">Holes</button></header>';
}
function status(){
 const remaining=distance(state.ball,hole.pin),green=spec.putting;
 return '<section class="statusbar" aria-label="Shot information"><div><span>'+SURFACES[spec.lie]+' · '+(green?'to cup':'to pin')+'</span><strong>'+distanceLabel(remaining,green)+'</strong></div><div><span>'+spec.club.name+'</span><strong>'+distanceLabel(spec.range,green)+' max</strong></div><div class="condition"><span>'+(green?'Green read':'Wind')+'</span><strong>'+(green?breakLabel():wind(hole))+'</strong></div></section>';
}
function breakLabel(){const line=spec.aim,side=v(line.y,-line.x),cross=hole.slope.x*side.x+hole.slope.y*side.y,along=hole.slope.x*line.x+hole.slope.y*line.y;return (cross>.045?'L → R':cross<-.045?'R → L':'Straight')+' · '+(along>.045?'Downhill':along<-.045?'Uphill':'Level')}
function readyDock(){
 return '<div class="dock ready" id="dock"><div class="dock-top"><span>Release on gold</span><span>'+ (spec.putting?'Judge the pace':'Pull for distance')+'</span></div><div class="timing" id="timing" role="img" aria-label="Moving timing indicator"><div class="gold-zone" style="left:'+((1-spec.window*.75)*50)+'%;width:'+(spec.window*.75*100)+'%"></div><div class="needle" id="needle"></div></div><div class="pull" id="pull" tabindex="0" role="button" aria-label="Pull down for power, hold, then release on gold. Keyboard: arrow keys adjust pull, Space holds and releases"><span class="hint">Pull back</span><span class="arrow" aria-hidden="true">↓</span><span class="lane"></span><span class="pull-progress"></span><span class="ball"></span><span class="pace">Soft · Firm</span></div><p class="instruction">Hold · time your release</p></div>';
}
function resultDock(){
 const r=state.last,done=state.holed||state.pickedUp,remaining=distance(state.ball,hole.pin),lie=SURFACES[r?.lie??spec.lie];
 const heading=state.holed?(state.scenario==='tee'?score(state.strokes-hole.par)+' · '+state.strokes+' strokes':'Holed · '+state.strokes+' strokes'):state.pickedUp?'Hole picked up':r.penalty?lie+' · One penalty stroke':lie+' · '+distanceLabel(remaining, spec.putting)+' left';
 const detail=state.holed?(state.scenario==='tee'?'Hole complete.':'Practice complete.'):state.pickedUp?'Play the hole again whenever you like.':r.penalty?'Ball returned to previous position.':r.carry?Math.round(r.carry)+' yd carry · '+distanceLabel(r.rollDistance,true)+' roll':distanceLabel(r.rollDistance,true)+' rolled';
 return '<div class="dock result" id="dock"><div class="result-meta"><span class="eyebrow">'+(done?'Complete':r.contact)+'</span><span>'+(state.holed?'In the cup':r?.club??'')+'</span></div><h2 id="outcome" data-depth="'+(r?.depth??0)+'" data-impact="'+(r?.impact??0)+'" data-lie="'+(r?.lie??spec.lie)+'">'+heading+'</h2><p>'+detail+'</p><div class="actions">'+(done?'<button class="primary" data-action="next">'+(state.scenario==='tee'?'Next hole':'Next course')+'</button><button class="secondary" data-action="retry">Replay</button>':'<button class="primary" data-action="continue">Continue →</button>')+'</div></div>';
}
function render(){
 cancelAnimationFrame(frame);frame=0;gesture=null;resizeObserver?.disconnect();
 app.className='shell playing';app.innerHTML=header()+status()+'<main class="arena" aria-label="Overhead golf hole"><canvas id="course" role="img" aria-label="'+hole.name+' overhead course view"></canvas><div class="view-label" id="view">'+viewLabel()+'</div><button class="map-button" data-action="map" aria-pressed="'+overview+'">'+(overview?'Close map':'Hole map')+'</button>'+(mode==='result'?resultDock():readyDock())+'</main><footer class="foot-line"><span class="version">Playground · V0.5A</span>'+(!state.holed&&mode==='ready'&&state.strokes>0?'<button data-action="pickup">Pick up</button>':'<span>Practice only</span>')+'</footer>';
 scene=new Scene(document.getElementById('course'));stage=app.querySelector('.arena');bindPull();
 resizeObserver=new ResizeObserver(()=>draw());resizeObserver.observe(stage);draw();
}
function dims(){
 const dock=document.getElementById('dock'),landscape=matchMedia('(orientation:landscape) and (max-height:500px)').matches,rect=stage.getBoundingClientRect();
 return {worldWidth:landscape?Math.max(100,rect.width-dock.offsetWidth):rect.width,worldHeight:landscape?rect.height:Math.max(100,rect.height-dock.offsetHeight)};
}
function draw(extra={}){
 if(!scene||!stage||!state)return;
 const d=dims(),visual=lastVisual??{};
 scene.render(hole,state,spec,{overview,active:mode==='ready'&&!overview, ...d,...visual,...extra});
}
function updateNeedle(now=performance.now()){
 if(!gesture||mode!=='ready')return;
 gesture.clock=advanceClock(gesture.clock,now);gesture.impact=strikePosition(gesture.clock.elapsed,spec.cycle);
 const needle=document.getElementById('needle');if(needle){needle.style.left=((gesture.impact+1)*50)+'%';needle.dataset.impact=String(gesture.impact)}
 frame=requestAnimationFrame(updateNeedle);
}
function setDepth(depth){if(!gesture)return;gesture.depth=Math.max(0,Math.min(1,depth));const pad=document.getElementById('pull');pad.style.setProperty('--pull-y',gesture.depth*gesture.travel+'px');pad.dataset.depth=String(gesture.depth)}
function begin(key,startY,pad,depth=0){
 if(mode!=='ready'||gesture||overview)return false;
 gesture={id:key,startY,travel:Math.max(32,pad.clientHeight-43),depth:0,clock:newClock(performance.now()),impact:-1};pad.dataset.holding='true';
 pad.querySelector('.hint').textContent='Hold · release';setDepth(depth);app.querySelector('.map-button').disabled=true;updateNeedle();return true;
}
function abort(){
 if(!gesture)return;cancelAnimationFrame(frame);frame=0;gesture=null;let pad=document.getElementById('pull');if(pad){pad.dataset.holding='false';pad.dataset.depth='0';pad.style.setProperty('--pull-y','0px');pad.querySelector('.hint').textContent='Pull back';const n=document.getElementById('needle');n.style.left='1px';delete n.dataset.impact;app.querySelector('.map-button').disabled=false}
}
function release(){
 if(!gesture||mode!=='ready')return;
 const g=gesture;g.clock=advanceClock(g.clock,performance.now());const impact=strikePosition(g.clock.elapsed,spec.cycle),depth=g.depth;abort();
 if(depth<CANCEL_DEPTH){say('Swing cancelled');return}
 const previous=state,resolved=play(hole,state,depth,impact);animate(previous,resolved);
}
function bindPull(){
 const pad=document.getElementById('pull');if(!pad)return;
 pad.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;if(!begin(e.pointerId,e.clientY,pad))return;e.preventDefault();try{pad.setPointerCapture(e.pointerId)}catch{}});
 pad.addEventListener('pointermove',e=>{if(gesture?.id===e.pointerId){e.preventDefault();setDepth((e.clientY-gesture.startY)/gesture.travel)}});
 pad.addEventListener('pointerup',e=>{if(gesture?.id===e.pointerId){e.preventDefault();setDepth((e.clientY-gesture.startY)/gesture.travel);release()}});
 for(const event of ['pointercancel','lostpointercapture'])pad.addEventListener(event,e=>{if(gesture?.id===e.pointerId)abort()});
 pad.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();abort();return}
  if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();keyboardDepth=Math.max(.025,Math.min(1,keyboardDepth+(e.key==='ArrowDown'?.05:-.05)));if(gesture?.id==='keyboard')setDepth(keyboardDepth);else{pad.style.setProperty('--pull-y',keyboardDepth*Math.max(32,pad.clientHeight-43)+'px');pad.setAttribute('aria-label','Pull depth adjusted. Hold Space and release on gold.')}return}
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)begin('keyboard',0,pad,keyboardDepth)}
 });
 pad.addEventListener('keyup',e=>{if(e.code==='Space'&&gesture?.id==='keyboard'){e.preventDefault();release()}});
 pad.addEventListener('blur',()=>{if(gesture?.id==='keyboard')abort()});
}
function animate(previous,resolved){
 mode='flight';lastVisual=null;const r=resolved.last,oldSpec=spec,dock=document.getElementById('dock');document.querySelector('.map-button').disabled=true;
 dock.className='dock flight';dock.innerHTML='<span class="eyebrow">'+r.contact+'</span><strong>'+ (oldSpec.putting?'Rolling…':'Ball in flight')+'</strong><p>'+ (oldSpec.putting?'Watch the line':'Watch the landing')+'</p>';
 const startTime=performance.now(),flightMs=oldSpec.putting?0:Math.max(420,Math.min(1150,r.carry*5)),rollMs=oldSpec.putting?Math.min(1600,Math.max(340,r.rollDistance*140)):Math.min(650,Math.max(200,r.rollDistance*80)),duration=motion?180:flightMs+rollMs;
 const visualTarget=oldSpec.putting?oldSpec.target:distance(r.finish,previous.ball)>distance(oldSpec.target,previous.ball)*1.20?r.finish:oldSpec.target;
 const point=(arr,t)=>{const i=Math.min(arr.length-1,Math.max(0,t)*(arr.length-1)),lo=Math.floor(i);return lerp(arr[lo],arr[Math.min(arr.length-1,lo+1)],i-lo)};
 function step(now){
  if(mode!=='flight')return;
  const elapsed=Math.min(flightMs+rollMs,(now-startTime)/duration*(flightMs+rollMs)),inAir=flightMs>0&&elapsed<flightMs,t=inAir?elapsed/flightMs:Math.max(0,(elapsed-flightMs)/rollMs),path=inAir?r.flight:r.roll,p=point(path,t);
  const trace=inAir?r.flight.slice(0,Math.max(1,Math.floor(t*r.flight.length))):[...r.flight,...r.roll.slice(1,Math.max(1,Math.floor(t*r.roll.length)))];
  draw({ball:p,target:visualTarget,active:false,trail:[...trace,p],air:inAir?Math.sin(t*Math.PI)*Math.min(19,r.carry*.15):0});
  if(now-startTime<duration){animation=requestAnimationFrame(step);return}
  state=resolved;spec=prepare(hole,state);mode='result';lastVisual=state.holed?null:{ball:r.finish,trail:r.penalty?[]:r.roll,impactPoint:r.landing,active:false};if(r.penalty)lastVisual={active:false};
  render();say(state.holed?'Holed in '+state.strokes+' strokes':r.penalty?'Penalty. Ball returned.':SURFACES[r.lie]+'. '+distanceLabel(r.remaining,spec.putting)+' remaining.');
 }
 animation=requestAnimationFrame(step);
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.practice){practice=b.dataset.practice;app.querySelectorAll('[data-practice]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.practice===practice)));return}
 if(b.dataset.hole){open(holeById(b.dataset.hole));return}
 const action=b.dataset.action;
 if(action==='home')home();
 else if(action==='retry')open(hole,state.scenario);
 else if(action==='next')open(HOLES[(HOLES.indexOf(hole)+1)%HOLES.length],state.scenario);
 else if(action==='continue'&&mode==='result'&&!state.holed){mode='ready';lastVisual=null;overview=false;render()}
 else if(action==='map'&&mode!=='flight'&&!gesture){overview=!overview;b.setAttribute('aria-pressed',String(overview));b.textContent=overview?'Close map':'Hole map';document.getElementById('view').textContent=viewLabel();const pad=document.getElementById('pull');if(pad){pad.setAttribute('aria-disabled',String(overview));pad.style.opacity=overview?'.5':'1';pad.querySelector('.hint').textContent=overview?'Close hole map':'Pull back'}draw()}
 else if(action==='pickup'&&mode==='ready'){abort();state=pickUp(state);mode='result';lastVisual=null;overview=false;render()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)abort()});
window.addEventListener('blur',()=>abort());
home();
