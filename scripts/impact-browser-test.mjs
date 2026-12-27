import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browserName=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-impact-'));buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try{let rel=new URL(req.url,'http://127.0.0.1').pathname.replace(/^\/TIPTour\/?/,'');if(!rel||rel.endsWith('/'))rel+='index.html';const p=resolve(site,rel);if(!p.startsWith(site+'/'))throw Error('outside');res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(await readFile(p))}
 catch{res.statusCode=404;res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/TIPTour/';
const launch={headless:true,...(browserName==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})};
let browser;
try{
 browser=await pw[browserName].launch(launch);
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:browserName==='webkit',hasTouch:true});
 const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
 const screenshot=async name=>{await noOverflow();await page.screenshot({path:'browser-evidence/'+browserName+'-impact-'+name+'.png',fullPage:true})};
 const fixtures=JSON.parse(await readFile(new URL('../tests/fixtures/v01b-careers.json',import.meta.url),'utf8')).fixtures,save=fixtures[0].save;
 await page.goto(url+'impact/');await page.getByRole('heading',{name:'The Moment of Impact'}).waitFor();
 await page.evaluate(save=>{localStorage.setItem('tiptour.career.v1',save);localStorage.setItem('tipwars.v05.save','legacy');localStorage.setItem('tipcore.activity.v1.tipwars','activity')},save);
 const original=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 await mkdir('browser-evidence',{recursive:true});await page.locator('.hero img').evaluate(img=>img.decode());await screenshot('home');
 await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('#audio').isChecked(),false);assert.equal(await page.locator('#haptic').isChecked(),false);
 await page.getByLabel('Your golfer').selectOption('club');
 await page.getByRole('button',{name:'Enter tournament'}).click();await page.getByRole('heading',{name:'Round commentary'}).waitFor();
 await page.getByRole('button',{name:'Pause',exact:true}).click();const paused=await page.locator('.story').innerText();await page.waitForTimeout(1000);assert.equal(await page.locator('.story').innerText(),paused);
 await page.getByRole('button',{name:'Quick pace'}).click();await page.getByRole('button',{name:'Resume',exact:true}).click();
 const take=page.getByRole('button',{name:'Take control',exact:true}),final=page.getByRole('table',{name:'Final scorecard'}),continueRound=page.getByRole('button',{name:'Continue round',exact:true});
 let first=true,touchTested=false,timingCancel=false,puttSeen=false,clubChanged=false,counts={gesture:0,timing:0},targets=new Set();
 // Release as soon as the actual one-pass meter reaches the zone. A bounded
 // upper test predicate can miss an entire display interval on a slower CI
 // runner and then wait forever on a meter which intentionally never cycles.
 const waitImpact=async()=>{
  try{await page.waitForFunction(()=>Number(document.querySelector('#meter')?.dataset.impact)>=-.18,{}, {polling:10,timeout:5000});}
  catch(error){const details=await page.locator('.execution').innerText();throw Error('Impact sweep did not advance: '+details,{cause:error});}
 };
 async function playGesture(){
  const pad=page.locator('#pull-pad');await pad.scrollIntoViewIfNeeded();const rect=await pad.boundingBox(),target=Number(await pad.getAttribute('data-target'));
  assert.ok(rect&&target>0&&target<=1);targets.add(target.toFixed(2));const dy=Math.max(5,Math.round(target*104));
  if(browserName==='chromium'&&!touchTested){
   const cdp=await context.newCDPSession(page),x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+20);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+Math.round(dy*i/6)}]});
   await waitImpact();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();touchTested=true;
  }else{
   await page.mouse.move(rect.x+rect.width/2,rect.y+20);await page.mouse.down();await page.mouse.move(rect.x+rect.width/2,rect.y+20+dy,{steps:6});
   assert.ok(await pad.evaluate(el=>el.classList.contains('dragging')),'mouse draw not active');
   assert.notEqual(await page.locator('#pull-read').innerText(),'Ready');await waitImpact();await page.mouse.up();
  }
 }
 async function playTiming(){
  if(!timingCancel){
   await page.getByRole('button',{name:'Start swing',exact:true}).click();await page.getByRole('button',{name:'Cancel swing',exact:true}).click();await page.getByRole('button',{name:'Start swing',exact:true}).waitFor();timingCancel=true;
  }
  const met=page.locator('#power-meter'),target=Number(await met.getAttribute('data-target'));targets.add(target.toFixed(2));await page.getByRole('button',{name:'Start swing',exact:true}).click();
  await page.waitForFunction(()=>{const el=document.querySelector('#power-meter');return Number(el?.dataset.power)>=Math.max(0,Number(el?.dataset.target)-.04)},{},{timeout:5000});
  await page.getByRole('button',{name:'Set power',exact:true}).click();await waitImpact();await page.getByRole('button',{name:'Strike',exact:true}).click();
 }
 async function complete(control){
  for(let i=0;i<13;i++){
   await take.or(final).waitFor({state:'visible',timeout:35000});if(await final.isVisible())break;
   assert.ok(await page.locator('.chance-panel h2').innerText());
   const frozen=await page.locator('.story').innerText();
   if(first){await page.waitForTimeout(700);assert.equal(await page.locator('.story').innerText(),frozen);await screenshot('opportunity');}
   await take.click();await page.locator('#course').waitFor();if((await page.locator('.map-top').innerText()).includes('Green'))puttSeen=true;
   if(first){
    await page.locator('#course').click({position:{x:164,y:100}});await page.getByRole('button',{name:/Aim safe|Read & aim/}).click();
    const select=page.locator('#club'),opts=await select.locator('option').evaluateAll(a=>a.map(x=>x.value));if(opts.length>1){const before=await select.inputValue(),other=opts.find(x=>x!==before);await select.selectOption(other);assert.equal(await select.inputValue(),other);clubChanged=true}
    await page.getByRole('button',{name:/Aim safe|Read & aim/}).click();await page.getByRole('button',{name:'Adjust aim right'}).click();await page.getByRole('button',{name:/Aim safe|Read & aim/}).click();
    await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});await screenshot('gesture-shot');
    const pad=page.locator('#pull-pad');await pad.scrollIntoViewIfNeeded();const r=await pad.boundingBox();
    await page.mouse.move(r.x+r.width/2,r.y+20);await page.mouse.down();await page.mouse.move(r.x+r.width/2,r.y+50,{steps:4});await page.mouse.move(r.x+r.width/2,r.y+20,{steps:4});await page.mouse.up();
    assert.equal(await continueRound.count(),0);assert.equal(await page.locator('#pull-read').innerText(),'Ready');first=false;
   }
   if(control==='gesture')await playGesture();else await playTiming();
   counts[control]++;
   // Result is revealed only after the animated shot; no premature return to commentary.
   assert.equal(await page.getByRole('heading',{name:'Round commentary'}).count(),0);
   await continueRound.waitFor({timeout:7000});assert.equal(await page.locator('#flight-status').innerText(),'Ball at rest');assert.ok(await page.locator('.impact-result h2').innerText());
   if(counts[control]===1)await screenshot(control+'-feedback');
   await continueRound.click();await page.getByRole('heading',{name:'Round commentary'}).waitFor();assert.ok(await page.locator('.story-line[data-kind="manual-shot"]').count()>0);
  }
  await final.waitFor({timeout:35000});assert.equal(await final.locator('tbody tr').count(),9);await screenshot(control+'-result');
  const history=page.locator('details').filter({hasText:'Round story'});await history.locator('summary').click();assert.ok(await history.locator('[data-kind="rival-news"]').count()>0);
  return await page.getByRole('table',{name:'Tournament leaderboard'}).locator('tbody tr:not(.you)').evaluateAll(rows=>rows.map(r=>Array.from(r.cells).slice(1).map(c=>c.innerText)).sort());
 }
 const one=await complete('gesture');await page.getByRole('button',{name:'Replay same seed with timing meter'}).click();const two=await complete('timing');assert.deepEqual(one,two);
 assert.ok(counts.gesture>=4&&counts.gesture<=12&&counts.timing>=4&&counts.timing<=12);assert.ok(puttSeen&&clubChanged&&timingCancel&&targets.size>3);if(browserName==='chromium')assert.ok(touchTested);
 assert.equal(await page.getByRole('table',{name:'Control comparison'}).locator('tbody tr').count(),2);await screenshot('comparison');await page.setViewportSize({width:1280,height:800});await screenshot('desktop');
 assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 await page.getByRole('button',{name:'Play again · New round'}).click();await page.getByRole('heading',{name:'Round commentary'}).waitFor();await page.reload();await page.getByRole('heading',{name:'The Moment of Impact'}).waitFor();
 await page.getByRole('link',{name:/V0.2B/}).click();await page.getByRole('heading',{name:'The Tournament Experience'}).waitFor();assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 await page.getByRole('link',{name:/V0.2A/}).click();await page.getByRole('heading',{name:'The Playable Golfer'}).waitFor();
 await page.getByRole('link',{name:/The First Tee career/}).click();await page.getByRole('button',{name:'My Golfer',exact:true}).click();await page.getByRole('heading',{name:'Rory O’Mara'}).waitFor();assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(url)||r.startsWith('data:')));
 const denied=await browser.newContext({reducedMotion:'reduce'});await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));const q=await denied.newPage();await q.goto(url+'impact/');await q.getByRole('radio',{name:/Quick/}).check();await q.getByLabel('Shot sounds').check();await q.getByRole('button',{name:'Enter tournament'}).click();await q.getByRole('button',{name:'Take control'}).click();await q.getByRole('button',{name:'Play planned shot (steady)'}).click();await q.getByRole('button',{name:'Continue round'}).click();await q.getByRole('heading',{name:'Round commentary'}).waitFor();await denied.close();
 console.log(browserName+': V0.2C actual variable-power pull/impact and three-tap timing, cancellation, shot-specific range, club and aim, complete matched nine-hole journeys ('+counts.gesture+' gesture, '+counts.timing+' timing), flight then feedback, real rival news, pause/resume and opportunity stop, 320/390/desktop, reduced motion and optional audio, no storage, prior previews and career save unchanged PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
