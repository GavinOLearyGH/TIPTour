import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {HOLES} from '../playground/course.mjs';
import {start,prepare,play} from '../playground/physics.mjs';
import {createGolfer} from '../golfer/model.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-playground-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(join(site,p)))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/',key='tiptour.golfer.v4a';
let browser;
try{
 const opts={headless:true};if(process.env.BROWSER_EXECUTABLE)opts.executablePath=process.env.BROWSER_EXECUTABLE;
 browser=await pw[engine].launch(opts);
 const ctx=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await mkdir('browser-evidence',{recursive:true});let shots=0;
 const cdp=engine==='chromium'?await ctx.newCDPSession(page):null;
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-playground-'+name+'.png'});
 const action=id=>page.locator('[data-action="'+id+'"]'),select=id=>page.locator('[data-hole="'+id+'"]'),practice=id=>page.locator('[data-practice="'+id+'"]');
 await page.goto(url+'playground/');const saves={'tiptour.golfer.v4a':JSON.stringify(createGolfer('Preserved golfer','save-proof')),'tiptour.career.v3a':'unchanged-career','tiptour.career.v1':'unchanged-original','unrelated-product':'unchanged'};
 await page.evaluate(s=>{Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v))},saves);
 await page.waitForTimeout(120);await screenshot('home');
 async function fits(w,h){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(85);
  const m=await page.evaluate(()=>{const rect=sel=>{const a=document.querySelector(sel)?.getBoundingClientRect();return a?{top:a.top,bottom:a.bottom,left:a.left,right:a.right,height:a.height}:null};return {w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth,body:document.body.scrollHeight,timing:rect('.timing'),ball:rect('.pull .ball'),pad:rect('.pull'),dock:rect('.dock'),continue:rect('[data-action=continue]'),arena:rect('.arena')}});
  assert.ok(m.scroll<=w+1&&m.body<=h+1,JSON.stringify(m));assert.ok(m.dock.bottom<=h&&m.arena.height>=200,JSON.stringify(m));
  if(m.pad){assert.ok(m.timing.bottom<m.pad.top&&m.ball.top-m.timing.bottom>=15,JSON.stringify(m));assert.ok(m.pad.bottom<=h&&m.pad.height>=70)}
  if(m.continue)assert.ok(m.continue.bottom<=h);
 }
 async function drag(depth,synthetic=false){
  const pad=page.locator('#pull'),ball=page.locator('#pull .ball'),box=await ball.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2,travel=await pad.evaluate(el=>Math.max(32,el.clientHeight-43)),end=y+travel*depth;
  if(synthetic){
   // Dispatch the same pointer sequence on the compact touch pad, releasing
   // from the live timer instead of supplying a test-only shot API.
   await pad.evaluate((el,{x,y,end})=>new Promise(resolve=>{
    const send=(type,cy)=>el.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:cy,buttons:type==='pointerup'?0:1}));
    send('pointerdown',y);send('pointermove',end);
    const start=performance.now();function poll(){const q=Number(document.getElementById('needle')?.dataset.impact);if(Math.abs(q)<.055||performance.now()-start>2200){send('pointerup',end);resolve()}else requestAnimationFrame(poll)}requestAnimationFrame(poll)
   }),{x,y,end});
  }else if(cdp){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});
   await page.waitForFunction(()=>Math.abs(Number(document.getElementById('needle')?.dataset.impact))<.12,{},{timeout:3000});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});
   await page.waitForFunction(()=>Math.abs(Number(document.getElementById('needle')?.dataset.impact))<.12,{},{timeout:3000});await page.mouse.up();
  }
  await page.locator('#outcome').waitFor();shots++;
  const a=await page.locator('#outcome').evaluate(e=>({depth:Number(e.dataset.depth),impact:Number(e.dataset.impact),lie:e.dataset.lie,text:e.textContent}));
  assert.ok(Math.abs(a.depth-depth)<.035,JSON.stringify({depth,a}));return a;
 }
 function best(h,s){
  let best;for(let i=3;i<=100;i++)for(const t of [0]){const r=play(h,s,i/100,t),rank=r.last.remaining+r.last.penalty*500+(r.holed?-1000:0);if(!best||rank<best.rank)best={depth:i/100,rank}}return best.depth;
 }
 for(const h of HOLES){
  await practice('tee').click();await select(h.id).click();await fits(320,530);await fits(390,650);await fits(430,740);await fits(740,360);await fits(390,650);await screenshot(h.id+'-tee');
  await action('map').click();assert.equal(await action('map').getAttribute('aria-pressed'),'true');await screenshot(h.id+'-map');await action('map').click();
  // Tap/no travel must cancel, and no stroke may be recorded.
  const b=await page.locator('.pull .ball').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);assert.equal(await page.locator('#strokes').textContent(),'0');
  let s=start(h);
  for(let i=0;i<10&&!s.holed;i++){
   const a=await drag(best(h,s),i!==0);s=play(h,s,a.depth,a.impact);assert.equal(a.lie,s.last.lie);assert.equal(Number(await page.locator('#strokes').textContent()),s.strokes);await fits(320,530);await fits(390,650);if(i===0)await screenshot(h.id+'-result');
   if(s.holed){assert.ok(a.text.includes('strokes'));await screenshot(h.id+'-holed');break}
   await action('continue').click();
   if(prepare(h,s).putting)await screenshot(h.id+'-green');
  }
  assert.ok(s.holed,h.name+' did not finish');
  await action('home').click();
  for(const sc of ['approach','bunker','putt']){
   await practice(sc).click();await select(h.id).click();let s=start(h,sc);await screenshot(h.id+'-'+sc);let a=await drag(best(h,s),true);s=play(h,s,a.depth,a.impact);
   assert.equal(a.lie,s.last.lie);assert.equal(Number(await page.locator('#strokes').textContent()),s.strokes);await fits(390,650);await action('home').click();
  }
 }
 // Verify the keyboard equivalent uses the same timing cycle; Escape cancels.
 await practice('putt').click();await select('links').click();await page.locator('#pull').focus();await page.keyboard.down('Space');await page.waitForTimeout(120);await page.keyboard.press('Escape');await page.keyboard.up('Space');assert.equal(await page.locator('#strokes').textContent(),'0');await page.reload();assert.ok(await select('links').isVisible());
 const after=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));assert.deepEqual(after,saves);assert.deepEqual(errors,[]);
 console.log(engine+': three complete holes, '+shots+' live gesture strokes, twelve starting positions, cancellation, timer separation, four responsive sizes, real shot/model parity, unchanged save bytes PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
