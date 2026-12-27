import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {HOLES} from '../ropes/course.mjs';
import {start,prepare,play,ZONES} from '../rhythm/model.mjs';
import {createGolfer} from '../golfer/model.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-connection-'));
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
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-connection-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),option=(key,value)=>page.locator('[data-option="'+key+'"][data-value="'+value+'"]');
 await page.goto(url+'connection/');
 const saves={[key]:JSON.stringify(createGolfer('Preserved golfer','rhythm-proof')),'tiptour.career.v3a':'preserved-career','tiptour.career.v1':'preserved-original','another-product':'untouched'};
 await page.evaluate(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),saves);
 await page.waitForTimeout(120);await screenshot('home');
 const careerKey='tiptour.connection.v5c';
 const snapshot=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),careerKey);
 const action2=id=>page.locator('[data-action="'+id+'"]');
 await page.locator('#golfer-name').fill('Career playtest');await page.locator('#start-form button[type=submit]').click();await action2('go:train').click();
 const before=await snapshot();await action2('practice:drive').click();const trained=await snapshot();assert.ok(trained.skills.drive>before.skills.drive);assert.ok(trained.energy<before.energy);
 await action2('go:home').click();await action2('go:recovery').click();await action2('rest').click();const recovered=await snapshot();assert.ok(recovered.energy>trained.energy);await action2('go:home').click();await screenshot('career');
 async function enter(){
  await action2('go:event').click();await action2('play-event').click();await page.waitForURL('**/connection/play.html');
  await action2('pace').click();await action2('control').waitFor();assert.equal((await snapshot()).phase,'round')
 }
 async function fits(w,h,sel){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(70);const b=await page.locator(sel).boundingBox();assert.ok(b&&b.y>=0&&b.y+b.height<=h+1&&b.x>=0&&b.x+b.width<=w+1,JSON.stringify({w,h,b,sel}));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 async function sendShot(real=false){
  const pad=page.locator('#pull'),b=await page.locator('.pull .ball').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,end=y+await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2))+8;
  const prev=await snapshot();
  if(real&&cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.09);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else if(real){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.09);await page.mouse.up()}
  else await pad.evaluate((el,{x,y,end})=>new Promise(resolve=>{const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));send('pointerdown',y);send('pointermove',end);const t=performance.now();function poll(){if(Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.07||performance.now()-t>3000){send('pointerup',end);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)}),{x,y,end});
  await page.locator('#outcome').waitFor();const next=await snapshot();assert.equal(next.round.actions.length,prev.round.actions.length+1);assert.equal(next.round.actions.at(-1)[0],'release');assert.deepEqual(next.results,prev.results);return next;
 }
 let manual=0;
 // First complete round in each browser; entire first season via real timed browser releases.
 for(let event=0;event<8;event++){
  await enter();
  if(event===0){
   const started=await snapshot();await fits(320,530,'[data-action=control]');await fits(390,650,'[data-action=control]');await screenshot('broadcast');
   await action2('home').click();await page.waitForURL('**/connection/');assert.deepEqual(await snapshot(),started);await page.locator('.round-link').click();await page.waitForURL('**/connection/play.html');await action2('pace').click();await action2('control').waitFor();
  }
  for(let i=0;i<5;i++){
   await page.waitForFunction(()=>document.querySelector('[data-action=control]')||document.querySelector('[data-action=record]'),{},{timeout:45000});
   if(await action2('record').count())break;
   await action2('control').click();
   if(event===0&&i===0){await fits(320,530,'.swing-modal');await fits(390,650,'.swing-modal');await screenshot('swing');await fits(740,360,'.swing-modal');await fits(390,650,'.swing-modal');const saved=await snapshot();await action2('cancel').click();assert.deepEqual(await snapshot(),saved);await action2('swing').click()}
   const shot=await sendShot(event===0&&i===0);manual++;
   if(event===0&&i===0){await screenshot('shot-result');await page.reload();await page.locator('#outcome').waitFor();assert.deepEqual(await snapshot(),shot);await fits(320,530,'[data-action=broadcast]');await fits(390,650,'[data-action=broadcast]');await action2('broadcast').click();await action2('pace').click()}else await action2('broadcast').click();
  }
  await action2('record').waitFor();const finished=await snapshot();assert.equal(finished.results.length,event);await action2('record').click();await page.waitForURL('**/connection/');const result=await snapshot();assert.equal(result.results.length,event+1);assert.equal(result.phase,'result');assert.equal(result.result.card.length,3);assert.equal(result.result.simulated,false);assert.ok(result.credits>=finished.credits+result.result.credits);
  if(event===0){await screenshot('event-result');await page.reload();assert.deepEqual(await snapshot(),result)}
  await action2('return').click();const returned=await snapshot();assert.equal(returned.phase,event===7?'season':'home');if(event!==7){await action2('go:recovery').click();if(await action2('rest').isEnabled())await action2('rest').click();await action2('go:home').click()}
 }
 await screenshot('season-complete');assert.ok((await snapshot()).seasons.length===1);
 await page.locator('[data-action^="season:"]').first().click();assert.equal((await snapshot()).season,2);assert.equal((await snapshot()).results.length,8);await screenshot('season-two');
 for(const [k,v] of Object.entries(saves))assert.equal(await page.evaluate(k=>localStorage.getItem(k),k),v);
 assert.deepEqual(errors,[]);console.log(engine+': full eight-event playable career, '+manual+' releases, season two, reload/resume, exact previous save bytes');
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
