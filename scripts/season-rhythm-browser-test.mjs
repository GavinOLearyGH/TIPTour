import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {play,ZONES} from '../rhythm/model.mjs';
import * as m from '../season-rhythm/model.mjs';
import * as d from '../season-rhythm/director.mjs';
import {CLUB_CALENDAR} from '../collection/world.mjs';
import * as old from '../tournament-director/model.mjs';
import * as oldDirector from '../tournament-director/director.mjs';
import {exercise} from '../broadcast/facilities.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-director-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(join(site,p)))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/',key='tiptour.golfer.v4a';
let browser;
try{
 const opts={headless:true};if(process.env.BROWSER_EXECUTABLE)opts.executablePath=process.env.BROWSER_EXECUTABLE;
 browser=await pw[engine].launch(opts);const ctx=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await mkdir('browser-evidence',{recursive:true});
 const cdp=engine==='chromium'?await ctx.newCDPSession(page):null;
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-season-rhythm-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),option=(key,value)=>page.locator('[data-option="'+key+'"][data-value="'+value+'"]');

 // Start with an actual V0.6A.1 career stopped at an offered shot.
 let source=old.beginEvent(old.createGolfer('Gav','director-browser')),oldRound=old.currentRound(source);
 while(oldRound.phase!=='opportunity'){source=old.roundAction(source,oldRound.phase==='between'?'next':'advance');oldRound=old.currentRound(source)}
 const oldSave=JSON.stringify(source),saves={[old.SAVE_KEY]:oldSave,'another-product':'untouched'};
 await page.goto(url+'tournament-director/');await page.evaluate(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),saves);
 await page.goto(url+'season-rhythm/');await action('import').waitFor();await screenshot('continue');await action('import').click();
 const snapshot=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),m.SAVE_KEY);
 assert.deepEqual(await snapshot(),m.migrate(source));assert.deepEqual(m.calendarFor(await snapshot()),old.calendarFor(source));
 await page.locator('.round-link').click();await page.waitForURL('**/season-rhythm/play.html');await action('control').waitFor();assert.deepEqual(m.currentRound(await snapshot()),oldRound);assert.equal(await page.locator('.live-moment h2').innerText(),oldRound.opportunity.title);
 const fit=async(w,h,sel)=>{await page.setViewportSize({width:w,height:h});await page.waitForTimeout(80);const b=await page.locator(sel).boundingBox();assert.ok(b&&b.y>=0&&b.y+b.height<=h+1&&b.x>=0&&b.x+b.width<=w+1,JSON.stringify({w,h,b,sel}));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))};
 async function shot(real=false,red=false){
  const pad=page.locator('#pull'),b=await page.locator('.pull .ball').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,end=y+await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2))+8;
  if(real&&cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.08);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else if(real){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.08);await page.mouse.up()}
  else await pad.evaluate((el,{x,y,end,red})=>new Promise(resolve=>{const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));send('pointerdown',y);send('pointermove',end);const t=performance.now();function poll(){const a=Number(document.querySelector('#needle')?.dataset.impact);if((red?Math.abs(a)>.92:Math.abs(a)<.07)||performance.now()-t>3000){send('pointerup',end);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)}),{x,y,end,red});
  await page.locator('#outcome').waitFor();
 }
 // Finish the old round with a real release and resume; then play a new
 // Director round at Fernridge, verifying the same swing and course data.
 let total=0,newMoments=0,seenManualFeed=0;
 for(let eventIndex=0;eventIndex<2;eventIndex++){
  let count=0;
  if(eventIndex===1){
   await action('pause').click();const frozen=await snapshot();await page.waitForTimeout(1200);assert.deepEqual(await snapshot(),frozen);await action('pace').click();await action('pause').click();
  }else await action('pace').click();
  for(let i=0;i<5;i++){
   await page.waitForFunction(()=>document.querySelector('[data-action=control]')||document.querySelector('[data-action=record]'),{},{timeout:45000});
   if(await action('record').count())break;
   const saved=await snapshot(),live=m.currentRound(saved);assert.equal(live.director.version,eventIndex===0?oldDirector.DIRECTOR_VERSION:d.DIRECTOR_VERSION);
   assert.deepEqual(live.course.map(h=>h.id),m.activeEvent(saved).holeIds);
   assert.equal(await page.locator('.live-moment h2').innerText(),live.opportunity.title);
   assert.ok(await page.evaluate(()=>{const c=document.querySelector('.commentary'),m=document.querySelector('.live-moment'),b=document.querySelector('.live-board');return !!(c.compareDocumentPosition(m)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(m.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)}));
   if(eventIndex===1&&count===0){await fit(320,530,'[data-action=control]');await fit(390,650,'[data-action=control]');await screenshot('new-moment')}
   await action('control').click();await page.locator('.swing-modal').waitFor();
   const prepared=d.careerPrepare(live.course[live.index],live.hole,live.profile);
   assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),prepared.cycle);assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),ZONES.gold);
   if(count===0){await fit(320,530,'.swing-modal');await fit(390,650,'.swing-modal');await screenshot('swing-'+eventIndex);const pending=await snapshot();await action('cancel').click();assert.deepEqual(await snapshot(),pending);await action('swing').click()}
   await shot(count===0,eventIndex===1&&count===1);count++;const settled=await snapshot(),actual=m.currentRound(settled),x=actual.shots.at(-1);assert.deepEqual(x.after,play(live.course[live.index],live.hole,x.impact));
   if(count===1){await screenshot('shot-'+eventIndex);await page.reload();await page.locator('#outcome').waitFor();assert.deepEqual(await snapshot(),settled)}
   await action('broadcast').click();if(eventIndex===1){await page.locator('.feed .your-shot').filter({hasText:actual.events.at(-1).text}).last().waitFor();seenManualFeed++;}
  }
  await action('record').waitFor();const final=m.currentRound(await snapshot());assert.ok(final.field.every(f=>f.thru===3));assert.equal(final.moments,count);await screenshot('final-'+eventIndex);await action('record').click();await page.waitForURL('**/season-rhythm/');const saved=await snapshot();
  assert.equal(saved.result.manual,count);assert.equal(saved.result.location,CLUB_CALENDAR[eventIndex].location);assert.deepEqual(saved.result.card.map(h=>h.holeId),CLUB_CALENDAR[eventIndex].holeIds);
  if(eventIndex===0)assert.equal(saved.result.directorVersion,oldDirector.DIRECTOR_VERSION);else{assert.equal(saved.result.directorVersion,d.DIRECTOR_VERSION);newMoments=count}
  total+=count;await action('return').click();assert.equal((await snapshot()).event,eventIndex+1);
  if(eventIndex===0){await page.locator('.event-map').waitFor();assert.match(await page.locator('.next-event').innerText(),/Fernridge Golf Club/);await action('go:event').click();await action('play-event').click();await page.waitForURL('**/season-rhythm/play.html')}
 }
 assert.ok(newMoments>=1&&newMoments<=4);assert.equal(seenManualFeed,newMoments);
 // Same training flow: new release starts the next ball immediately.
 await action('go:train').click();await action('practice:drive').click();await page.waitForURL('**/season-rhythm/training.html');await action('swing').click();
 assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),exercise(await snapshot(),0).spec.cycle);await shot(true);await action('next').click();await page.locator('.swing-modal').waitFor();assert.equal(await page.locator('#pull').getAttribute('data-armed'),'false');
 assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(saves)),saves);
 // A clean golfer gets the revised calendar and course geometry immediately.
 await page.goto(url+'season-rhythm/');await page.evaluate(k=>localStorage.removeItem(k),m.SAVE_KEY);await page.reload();
 await page.locator('#golfer-name').fill('New golfer');await page.locator('#start-form button').click();
 const fresh=await snapshot();assert.equal(fresh.worldVersion,'1.3.0');assert.deepEqual(m.activeEvent(fresh).holeIds,['parkland','parkland-4','parkland-2']);
 await action('go:event').click();await page.locator('details summary').filter({hasText:'Today’s holes'}).click();assert.match(await page.locator('details[open]').innerText(),/The Mill Pond/);
 await screenshot('new-calendar');await action('play-event').click();await page.waitForURL('**/season-rhythm/play.html');await action('pace').click();
 await action('control').waitFor({timeout:45000});const newRound=m.currentRound(await snapshot());assert.equal(newRound.director.version,d.DIRECTOR_VERSION);
 await action('control').click();await page.locator('.swing-modal').waitFor();const newSpec=d.careerPrepare(newRound.course[newRound.index],newRound.hole,newRound.profile);
 assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),newSpec.cycle);await shot(true);await screenshot('new-season-release');
 assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(saves)),saves);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({engine,priorRoundPreserved:true,manualMoments:total,newDirectorMoments:newMoments,seenManualFeed,sourceSavePreserved:true,trainingNextBall:true,layout:'320x530,390x650'}));
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
