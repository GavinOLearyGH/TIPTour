import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {HOLES} from '../rhythm/course.mjs';
import {start,prepare,play,ZONES} from '../rhythm/model.mjs';
import {createGolfer} from '../golfer/model.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-rhythm-'));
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
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-rhythm-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),option=(key,value)=>page.locator('[data-option="'+key+'"][data-value="'+value+'"]');
 await page.goto(url+'rhythm/');
 const saves={[key]:JSON.stringify(createGolfer('Preserved golfer','rhythm-proof')),'tiptour.career.v3a':'preserved-career','tiptour.career.v1':'preserved-original','another-product':'untouched'};
 await page.evaluate(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),saves);
 await page.waitForTimeout(120);await screenshot('home');
 let count=0;
 async function fits(w,h){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(80);
  const x=await page.evaluate(()=>{const rect=sel=>{const a=document.querySelector(sel)?.getBoundingClientRect();return a?{top:a.top,bottom:a.bottom,left:a.left,right:a.right,height:a.height,width:a.width}:null};return {w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth,body:document.body.scrollHeight,modal:rect('.swing-modal'),timer:rect('.timing'),ball:rect('.pull .ball'),pad:rect('.pull'),arena:rect('.arena'),cta:rect('#dock button')}});
  assert.ok(x.scroll<=w+1&&x.body<=h+1,JSON.stringify(x));assert.ok(x.arena.height>=180,JSON.stringify(x));if(x.modal){assert.ok(x.modal.top>=x.arena.top-1&&x.modal.bottom<=h,JSON.stringify(x));assert.ok(x.timer.bottom<x.pad.top&&x.ball.top-x.timer.bottom>=12,JSON.stringify(x))}if(x.cta)assert.ok(x.cta.bottom<=h,JSON.stringify(x));
 }
 async function begin(h,s){if(!await page.locator('#swing-shade').isVisible())await action('swing').click();const spec=prepare(h,s);assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),spec.cycle);assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),ZONES.gold);const fraction=await page.locator('#timing').evaluate(el=>el.querySelector('.gold').getBoundingClientRect().width/el.getBoundingClientRect().width);assert.ok(Math.abs(fraction-ZONES.gold)<.015);return spec}
 async function release(h,s,wanted=0,trusted=false){
  await begin(h,s);
  const pad=page.locator('#pull'),ball=page.locator('#pull .ball'),b=await ball.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,travel=await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2)),end=y+travel+6;
  if(trusted&&cdp){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});
   await page.waitForFunction(v=>Math.abs(Number(document.getElementById('needle')?.dataset.impact)-v)<.065,wanted,{timeout:3000});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else if(trusted){
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(v=>Math.abs(Number(document.getElementById('needle')?.dataset.impact)-v)<.075,wanted,{timeout:3000});await page.mouse.up();
  }else{
   await pad.evaluate((el,{x,y,end,wanted})=>new Promise(resolve=>{
    const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));
    send('pointerdown',y);send('pointermove',end);
    const begin=performance.now();function poll(){const i=Number(document.getElementById('needle')?.dataset.impact);if(Math.abs(i-wanted)<.045||performance.now()-begin>3000){send('pointerup',end+8);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)
   }),{x,y,end,wanted});
  }
  await page.locator('#outcome').waitFor();count++;assert.equal(await page.locator('#swing-shade').count(),0);
  const a=await page.locator('#outcome').evaluate(e=>({impact:Number(e.dataset.impact),quality:e.dataset.quality,lie:e.dataset.lie,text:e.textContent})),r=play(h,s,a.impact);
  assert.equal(a.quality,r.last.quality);assert.equal(a.lie,r.last.lie);assert.equal(Number(await page.locator('#strokes').textContent()),r.strokes);return r;
 }
 // All nine profile/pressure combinations use one visibly fixed gold zone,
 // with different predictable cycles and no career/save writes.
 const h0=HOLES[0],cycles={};
 for(const p of ['amateur','developing','professional'])for(const q of ['practice','competition','championship']){
  await option('profile',p).click();await option('pressure',q).click();await option('scenario','tee').click();await select(h0.id).click();const s=start(h0,'tee',p,q),spec=await begin(h0,s);cycles[p+'-'+q]=spec.cycle;
  if(p==='amateur'&&q==='practice'){
   // A real grab starts the sweep before arming. A subsequent drag must not restart it.
   const phase=await page.locator('#pull').evaluate(el=>new Promise(resolve=>{
    const send=(type,y)=>el.dispatchEvent(new PointerEvent(type,{pointerId:91,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientY:y,buttons:1}));
    const n=document.getElementById('needle');send('pointerdown',40);
    setTimeout(()=>{const before=Number(n.dataset.impact),unarmed=el.dataset.armed;send('pointermove',140);
    const after=Number(n.dataset.impact),armed=el.dataset.armed;send('pointercancel',140);resolve({before,after,unarmed,armed,reset:el.dataset.armed})},130)
   }));
   assert.ok(phase.before>-.99);assert.equal(phase.before,phase.after);assert.equal(phase.unarmed,'false');assert.equal(phase.armed,'true');assert.equal(phase.reset,'false');
   await fits(320,530);await fits(390,650);await fits(430,740);await fits(740,360);await fits(390,650);await screenshot('modal-amateur');
   const b=await page.locator('.pull .ball').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);assert.equal(await page.locator('#strokes').textContent(),'0');assert.equal(await page.locator('#pull').getAttribute('data-armed'),'false');
  }
  if(p==='professional'&&q==='championship')await screenshot('modal-championship');
  if(p==='amateur'&&q==='practice'||p==='professional'&&q==='championship'){const r=await release(h0,s,0,true);assert.ok(r.strokes>=1&&r.strokes<=2);assert.ok(await page.locator('#outcome').isVisible())}else await action('cancel').click();
  assert.equal(await page.locator('#swing-shade').count(),0);await action('home').click();
 }
 assert.ok(cycles['professional-championship']<cycles['professional-practice']);assert.ok(cycles['professional-competition']/cycles['amateur-competition']>1.35);
 // Real full-hole journeys with all strokes generated by the modal's live
 // timing indicator; no shot is injected directly.
 for(const h of HOLES){
  await option('profile','developing').click();await option('pressure','competition').click();await option('scenario','tee').click();await select(h.id).click();await fits(390,650);await screenshot(h.id+'-tee');
  await action('map').click();await screenshot(h.id+'-map');assert.ok(await action('swing').isDisabled());await action('map').click();
  let s=start(h,'tee','developing','competition');
  for(let i=0;i<10&&!s.holed;i++){
   s=await release(h,s,0,i===0);await fits(320,530);await fits(390,650);if(i===0)await screenshot(h.id+'-result');
   if(s.holed){await screenshot(h.id+'-holed');break}
   await action('continue').click();assert.ok(await page.locator('#swing-shade').isVisible());
  }
  assert.ok(s.holed,h.name+' did not finish');await action('home').click();
  for(const sc of ['approach','bunker','putt']){
   await option('scenario',sc).click();await select(h.id).click();let s=start(h,sc,'developing','competition');await screenshot(h.id+'-'+sc);s=await release(h,s,sc==='bunker'?-.52:0);await fits(390,650);if(sc==='bunker')assert.ok(['amber','red'].includes(s.last.quality));await action('home').click();
  }
 }
 await option('scenario','putt').click();await option('pressure','championship').click();await select('links').click();await action('swing').click();await page.locator('#pull').focus();await page.keyboard.down('Space');await page.waitForTimeout(100);assert.equal(await page.locator('#pull').getAttribute('data-armed'),'true');await page.keyboard.press('Escape');await page.keyboard.up('Space');assert.equal(await page.locator('#strokes').textContent(),'0');await page.reload();assert.ok(await select('links').isVisible());
 // Normal-motion flight is distinct from the result. Keep the impact label,
 // but never expose the final lie or score until the visual path settles.
 await page.emulateMedia({reducedMotion:'no-preference'});await page.reload();
 await option('scenario','approach').click();await select('parkland').click();await action('swing').click();
 await page.locator('#pull').focus();await page.keyboard.down('Space');await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#needle')?.dataset.impact))<.09);await page.keyboard.up('Space');
 await page.locator('.flight-note').waitFor();assert.equal(await page.locator('#outcome').count(),0);assert.equal(await page.locator('#strokes').textContent(),'0');
 await screenshot('normal-motion-flight');await page.locator('#outcome').waitFor();assert.ok(Number(await page.locator('#strokes').textContent())>=1);count++;
 const after=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));assert.deepEqual(after,saves);assert.deepEqual(errors,[]);
 console.log(engine+': '+count+' live releases, 3 full holes, all 12 starts, 9 profile/pressure combinations, fixed gold, modal cancellation, 4 responsive sizes, model parity and unchanged save bytes PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
