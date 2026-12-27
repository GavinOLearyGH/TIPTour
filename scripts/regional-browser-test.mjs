import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {HOLES} from '../ropes/course.mjs';
import {start,prepare,play,ZONES} from '../rhythm/model.mjs';
import * as m from '../regional/model.mjs';
import * as old from '../broadcast/model.mjs';
import * as oldCareer from '../connection/model.mjs';
import {exercise} from '../broadcast/facilities.mjs';
import {career} from './connection-playtest.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-regional-'));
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
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-regional-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),option=(key,value)=>page.locator('[data-option="'+key+'"][data-value="'+value+'"]');

 const season=career('regional-smoke',0,1).c,prior=old.migrate(oldCareer.nextSeason(season,season.seasons.at(-1).promoted?'regional':season.tier));
 const oldSave=JSON.stringify({...prior,name:'Gav',credits:200,energy:100,developmentSeason:{season:prior.season,sessions:3}}),saves={[old.SAVE_KEY]:oldSave,'tiptour.golfer.v4a':'preserved','another-product':'untouched'};
 await page.goto(url+'broadcast/');await page.evaluate(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),saves);
 await page.goto(url+'regional/');await action('import').waitFor();await screenshot('continue');await action('import').click();
 const snapshot=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),m.SAVE_KEY);
 assert.deepEqual(await snapshot(),m.migrate(JSON.parse(oldSave)));
 assert.equal((await snapshot()).tier,'regional');assert.equal(m.calendarFor(await snapshot()).length,12);await page.locator('.event-map').waitFor();assert.match(await page.locator('.next-event').innerText(),/Brackenwood Regional Open/);
 const fit=async(w,h,sel)=>{await page.setViewportSize({width:w,height:h});await page.waitForTimeout(80);const b=await page.locator(sel).boundingBox();assert.ok(b&&b.y>=0&&b.y+b.height<=h+1&&b.x>=0&&b.x+b.width<=w+1,JSON.stringify({w,h,b,sel}));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))};
 async function shot(real=false,red=false){
  const pad=page.locator('#pull'),b=await page.locator('.pull .ball').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,end=y+await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2))+8;
  if(real&&cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.08);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else if(real){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.08);await page.mouse.up()}
  else await pad.evaluate((el,{x,y,end,red})=>new Promise(resolve=>{const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));send('pointerdown',y);send('pointermove',end);const t=performance.now();function poll(){const a=Number(document.querySelector('#needle')?.dataset.impact);if((red?Math.abs(a)>.92:Math.abs(a)<.07)||performance.now()-t>3000){send('pointerup',end);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)}),{x,y,end,red});
  await page.locator('#outcome').waitFor();
 }
 await action('go:train').click();await screenshot('training-list');
 let shots=0;
 for(const [i,skill] of ['drive','approach','touch','putt'].entries()){
  if(i===3)await action('mode:coach').click();
  const before=await snapshot();await action((i===3?'coach':'practice')+':'+skill).click();await page.waitForURL('**/regional/training.html');
  for(let ball=0;ball<3;ball++){
   if(ball===0)await action('swing').click();
   await page.locator('.swing-modal').waitFor();
   assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),exercise(await snapshot(),ball).spec.cycle);
   assert.equal(await page.locator('#pull').getAttribute('data-armed'),'false');
   if(i===0&&ball===0){
    await fit(320,530,'.swing-modal');await fit(390,650,'.swing-modal');await screenshot('swing');await fit(740,360,'.swing-modal');await fit(390,650,'.swing-modal');
    const pending=await snapshot();await action('cancel').click();assert.deepEqual(await snapshot(),pending);await action('swing').click();
   }
   await shot(ball===0,i===1&&ball===1);shots++;const pending=await snapshot();assert.equal(pending.training.releases.length,ball+1);assert.deepEqual(pending.skills,before.skills);assert.equal(pending.credits,before.credits);
   if(ball===0){await screenshot(skill+'-result');await page.reload();await page.locator('#outcome').waitFor();assert.deepEqual(await snapshot(),pending)}
   if(i===2&&ball===1){await action('home').click();await page.waitForURL('**/regional/?screen=train');await page.locator('.round-link').click();await page.waitForURL('**/regional/training.html');await page.locator('#outcome').waitFor();assert.deepEqual(await snapshot(),pending)}
   if(ball<2){await fit(320,530,'[data-action=next]');await fit(390,650,'[data-action=next]');await action('next').click();await page.locator('.swing-modal').waitFor();assert.equal(await page.locator('#pull').getAttribute('data-armed'),'false')}else{await screenshot(skill+'-summary');await action('finish').click();await page.waitForURL('**/regional/?screen=train')}
  }
  const after=await snapshot();assert.equal(after.phase,'home');assert.equal(after.energy,before.energy-(i===3?12:16));assert.equal(after.credits,before.credits-(i===3?old.coachingCost(before):0));assert.ok(after.skills[skill]>before.skills[skill]);assert.equal(after.period.sessions.at(-1).performance.shots.length,3);
 }
 assert.equal(shots,12);await screenshot('trained');await action('go:home').click();await action('go:tour').click();await page.locator('summary').filter({hasText:'Full tournament calendar'}).click();assert.equal(await page.locator('.calendar-row').count(),12);await screenshot('calendar');await action('go:home').click();
 let moments=0,venues=[];
 for(let e=0;e<3;e++){
  const initial=await snapshot(),event=m.activeEvent(initial);venues.push(event.location);
  await page.locator('.event-map').waitFor();await screenshot(event.location+'-home');await action('go:event').click();await page.locator('summary').filter({hasText:'Today’s holes'}).click();assert.equal(await page.locator('.hole-preview').count(),3);await page.locator('summary').filter({hasText:'Today’s holes'}).click();await action('play-event').click();await page.waitForURL('**/regional/play.html');
  await action('pace').click();let count=0;
  for(let i=0;i<5;i++){
   await page.waitForFunction(()=>document.querySelector('[data-action=control]')||document.querySelector('[data-action=record]'),{},{timeout:45000});
   if(await action('record').count())break;
   const live=m.currentRound(await snapshot());assert.equal(live.course[live.index].name,event.location==='brackenwood'?'Brackenwood':event.location==='fernridge'?'Fernridge':'Atlantic Head');
   await action('control').click();if(count===0){await screenshot(event.location+'-swing');await fit(320,530,'.swing-modal');await fit(390,650,'.swing-modal')}
   await shot(count===0);count++;await action('broadcast').click();
  }
  await action('record').waitFor();const live=m.currentRound(await snapshot());assert.ok(live.field.every(f=>f.thru===3));await screenshot(event.location+'-final');await action('record').click();await page.waitForURL('**/regional/');
  const saved=await snapshot();assert.equal(saved.results.length,prior.results.length+e+1);assert.equal(saved.result.manual,count);assert.equal(saved.result.location,event.location);assert.deepEqual(saved.result.card.map(h=>h.holeId),event.holeIds);assert.ok(count>=1&&count<=4);moments+=count;
  await action('return').click();assert.equal((await snapshot()).event,e+1);
 }
 assert.deepEqual(venues,['brackenwood','fernridge','atlantic-head']);
 assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(saves)),saves);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({engine,trainingBalls:shots,tournamentMoments:moments,venues,sourceSavePreserved:true,layout:'320x530,390x650,740x360'}));
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
