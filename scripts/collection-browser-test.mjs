import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {HOLES} from '../ropes/course.mjs';
import {start,prepare,play,ZONES} from '../rhythm/model.mjs';
import * as m from '../collection/model.mjs';
import * as d from '../collection/director.mjs';
import {CLUB_CALENDAR,HOLE_LIBRARY} from '../collection/world.mjs';
import * as old from '../regional/model.mjs';
import * as oldCareer from '../connection/model.mjs';
import {exercise} from '../broadcast/facilities.mjs';
import {career} from './connection-playtest.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-collection-'));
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
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-collection-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),option=(key,value)=>page.locator('[data-option="'+key+'"][data-value="'+value+'"]');

 const prior=old.createGolfer('Gav','collection-browser'),oldSave=JSON.stringify(prior),saves={[old.SAVE_KEY]:oldSave,'tiptour.golfer.v4a':'preserved','another-product':'untouched'};
 await page.goto(url+'regional/');await page.evaluate(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),saves);
 await page.goto(url+'collection/');await action('import').waitFor();await screenshot('continue');await action('import').click();
 const snapshot=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),m.SAVE_KEY);
 assert.deepEqual(await snapshot(),m.migrate(prior));assert.equal(m.calendarFor(await snapshot()).length,8);
 await page.locator('.event-map').waitFor();assert.match(await page.locator('.next-event').innerText(),/Brackenwood Golf Club/);
 const fit=async(w,h,sel)=>{await page.setViewportSize({width:w,height:h});await page.waitForTimeout(80);const b=await page.locator(sel).boundingBox();assert.ok(b&&b.y>=0&&b.y+b.height<=h+1&&b.x>=0&&b.x+b.width<=w+1,JSON.stringify({w,h,b,sel}));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))};
 async function shot(real=false,red=false){
  const pad=page.locator('#pull'),b=await page.locator('.pull .ball').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,end=y+await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2))+8;
  if(real&&cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.08);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else if(real){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.08);await page.mouse.up()}
  else await pad.evaluate((el,{x,y,end,red})=>new Promise(resolve=>{const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));send('pointerdown',y);send('pointermove',end);const t=performance.now();function poll(){const a=Number(document.querySelector('#needle')?.dataset.impact);if((red?Math.abs(a)>.92:Math.abs(a)<.07)||performance.now()-t>3000){send('pointerup',end);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)}),{x,y,end,red});
  await page.locator('#outcome').waitFor();
 }
 const previews=new Set(),venues=[],states=[];let c=await snapshot();
 function complete(c){c=m.beginEvent(c);let r=m.currentRound(c),actions=[];while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';r=d.applyAction(r,a);actions.push(a)}return m.returnHome(m.recordRound({...c,round:{...c.round,actions}}))}
 // Visit every actual home and event card from eight real sequential engine states.
 for(let i=0;i<8;i++){
  if(c.energy<76&&m.available(c,'rest'))c=m.recover(c);
  states.push(c);const e=m.activeEvent(c);venues.push(e.location);
  await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:m.SAVE_KEY,value:c});await page.reload();
  await page.locator('.event-map').waitFor();assert.ok((await page.locator('.next-event').innerText()).includes(e.venue));
  previews.add(await page.locator('.event-map').evaluate(el=>el.toDataURL()));await screenshot(e.location+'-home');
  await action('go:event').click();await page.locator('summary').filter({hasText:'Today’s holes'}).click();assert.equal(await page.locator('.hole-preview').count(),3);
  assert.deepEqual(await page.locator('.hole-preview').evaluateAll(els=>els.map(x=>x.dataset.holeMap)),e.holeIds);
  for(const id of e.holeIds)assert.ok((await page.locator('.compact-details').innerText()).includes(HOLE_LIBRARY[id].hole));
  await screenshot(e.location+'-holes');c=complete(c);
 }
 assert.equal(previews.size,8);assert.deepEqual(venues,CLUB_CALENDAR.map(e=>e.location));
 // The actual tournament route must launch the same new maps and retain manual interaction.
 const initial=states[2],event=m.activeEvent(initial);await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:m.SAVE_KEY,value:initial});await page.reload();
 await action('go:event').click();await action('play-event').click();await page.waitForURL('**/collection/play.html');await action('pace').click();let count=0;
 while(count<5){
  await page.waitForFunction(()=>document.querySelector('[data-action=control]')||document.querySelector('[data-action=record]'),{},{timeout:45000});
  if(await action('record').count())break;
  const live=m.currentRound(await snapshot());assert.deepEqual(live.course.map(h=>h.id),event.holeIds);assert.equal(live.course[live.index].name,'Glenmere');
  await action('control').click();if(count===0){await fit(320,530,'.swing-modal');await fit(390,650,'.swing-modal');await screenshot('glenmere-swing')}
  await shot(count===0);count++;await action('broadcast').click();
 }
 await action('record').waitFor();assert.ok(count>0&&count<=4);await screenshot('glenmere-final');await action('record').click();await page.waitForURL('**/collection/');const saved=await snapshot();
 assert.equal(saved.result.location,'glenmere');assert.equal(saved.result.manual,count);assert.deepEqual(saved.result.card.map(h=>h.holeId),event.holeIds);
 assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(saves)),saves);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({engine,venues,distinctPreviews:previews.size,manualMoments:count,sourceSavePreserved:true}));
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
