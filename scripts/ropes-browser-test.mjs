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
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-ropes-'));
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
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-ropes-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),option=(key,value)=>page.locator('[data-option="'+key+'"][data-value="'+value+'"]');
 await page.goto(url+'ropes/');
 const saves={[key]:JSON.stringify(createGolfer('Preserved golfer','rhythm-proof')),'tiptour.career.v3a':'preserved-career','tiptour.career.v1':'preserved-original','another-product':'untouched'};
 await page.evaluate(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),saves);
 await page.waitForTimeout(120);await screenshot('home');
 async function fits(w,h,sel){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(90);
  const a=await page.evaluate(sel=>{const r=document.querySelector(sel)?.getBoundingClientRect(),timer=document.querySelector('.timing')?.getBoundingClientRect(),pad=document.querySelector('.pull')?.getBoundingClientRect();return {w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth,cta:r&&{top:r.top,bottom:r.bottom,left:r.left,right:r.right},timer:timer?.bottom,pad:pad?.top}},sel);
  assert.ok(a.scroll<=w+1&&a.cta&&a.cta.top>=0&&a.cta.bottom<=h+1&&a.cta.left>=0&&a.cta.right<=w+1,JSON.stringify(a));if(a.timer)assert.ok(a.timer<a.pad,JSON.stringify(a));
 }
 async function release(real=false){
  const pad=page.locator('#pull'),b=await page.locator('.pull .ball').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,end=y+await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2))+8;
  const before=await page.locator('.score-strip').innerText();
  if(real&&cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.09);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else if(real){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.09);await page.mouse.up()}
  else await pad.evaluate((el,{x,y,end})=>new Promise(resolve=>{const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));send('pointerdown',y);send('pointermove',end);const t=performance.now();function poll(){if(Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.065||performance.now()-t>3000){send('pointerup',end);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)}),{x,y,end});
  await page.locator('.flight-note').waitFor();assert.equal(await page.locator('#outcome').count(),0);assert.equal(await page.locator('.score-strip').innerText(),before);
  await page.locator('#outcome').waitFor();assert.equal(await page.locator('.score-strip').innerText(),before);
 }
 // All three course illustrations, original controls, no mutation of prior saves.
 for(const id of ['parkland','links','desert']){
  await select(id).click();await page.waitForTimeout(200);await screenshot(id+'-tee');await action('map').click();await screenshot(id+'-map');await action('map').click();await action('swing').click();const cycle=await page.locator('#timing').getAttribute('data-cycle');assert.equal(Number(cycle),prepare(HOLES.find(h=>h.id===id),start(HOLES.find(h=>h.id===id))).cycle);await action('cancel').click();await action('home').click();
 }
 await action('start-tour').click();
 // Pause before an opportunity and ensure commentary doesn't advance.
 await action('pause').click();const feed=await page.locator('.feed').innerText();await page.waitForTimeout(1450);assert.equal(await page.locator('.feed').innerText(),feed);await action('pause').click();
 await action('control').waitFor();assert.ok(await page.locator('.commentary').evaluate(e=>e.nextElementSibling.classList.contains('live-moment')&&e.nextElementSibling.nextElementSibling.classList.contains('live-board')));
 await fits(320,530,'[data-action=control]');await fits(390,650,'[data-action=control]');await screenshot('commentary');await fits(430,740,'[data-action=control]');await fits(740,360,'[data-action=control]');await fits(390,650,'[data-action=control]');
 await action('pace').click();
 await page.emulateMedia({reducedMotion:'no-preference'});
 let moments=0;
 for(;moments<5;moments++){
  await page.waitForFunction(()=>document.querySelector('[data-action=control]')||document.querySelector('.live-moment [data-action=start-tour]'),{},{timeout:45000});
  if(await page.locator('.live-moment [data-action=start-tour]').count())break;
  await action('control').click();assert.ok(await page.locator('#swing-shade').isVisible());
  if(moments===0){await fits(320,530,'.swing-modal');await fits(390,650,'.swing-modal');await fits(430,740,'.swing-modal');await fits(740,360,'.swing-modal');await fits(390,650,'.swing-modal');await screenshot('swing');await action('cancel').click();await action('swing').click()}
  await release(moments===0);await fits(320,530,'[data-action=broadcast]');await fits(390,650,'[data-action=broadcast]');await screenshot('moment-'+moments);await action('broadcast').click();
 }
 assert.ok(moments>=3&&moments<=4);assert.match(await page.locator('.live-moment').innerText(),/Round complete/i);assert.equal(await page.locator('.score-strip strong').first().innerText(),'3/3');await screenshot('final');
 assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),saves);assert.deepEqual(errors,[]);console.log(engine+': three course illustrations, '+moments+' timed releases, completed tournament, save bytes unchanged');
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
