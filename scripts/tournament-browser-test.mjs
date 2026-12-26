import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browserName=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-tournament-'));buildPreview(site);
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
 const screenshot=async name=>{await noOverflow();await page.screenshot({path:'browser-evidence/'+browserName+'-tournament-'+name+'.png',fullPage:true})};
 const fixtures=JSON.parse(await readFile(new URL('../tests/fixtures/v01b-careers.json',import.meta.url),'utf8')).fixtures,save=fixtures[0].save;
 await page.goto(url+'tournament/');await page.getByRole('heading',{name:'The Tournament Experience'}).waitFor();
 await page.evaluate(save=>{localStorage.setItem('tiptour.career.v1',save);localStorage.setItem('tipwars.v05.save','legacy');localStorage.setItem('tipcore.activity.v1.tipwars','activity')},save);
 const original=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 await mkdir('browser-evidence',{recursive:true});
 await page.locator('.hero img').evaluate(img=>img.decode());await screenshot('home');
 await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
 await page.getByLabel('Your golfer').selectOption('club');
 await page.getByRole('button',{name:'Enter tournament'}).click();
 await page.getByRole('heading',{name:'Round commentary'}).waitFor();
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const pausedText=await page.locator('.story').innerText();await page.waitForTimeout(1100);assert.equal(await page.locator('.story').innerText(),pausedText);
 await screenshot('commentary');
 await page.getByRole('button',{name:'Quick pace'}).click();
 await page.getByRole('button',{name:'Resume',exact:true}).click();
 const take=page.getByRole('button',{name:'Take control',exact:true}),final=page.getByRole('table',{name:'Final scorecard'});
 let first=true,touchTested=false,shotCounts={gesture:0,timing:0},puttSeen=false;
 async function complete(control){
  for(let i=0;i<13;i++){
   await take.or(final).waitFor({state:'visible',timeout:30000});
   if(await final.isVisible())break;
   const chance=await page.locator('.chance-panel h2').innerText();assert.ok(chance.length>0);
   const frozen=await page.locator('.story').innerText();
   if(first){await page.waitForTimeout(650);assert.equal(await page.locator('.story').innerText(),frozen);await screenshot('opportunity')}
   await take.click();await page.locator('#course').waitFor();
   assert.ok(await page.locator('.shot-top h2').innerText());
   if(await page.locator('.map-top').innerText().then(s=>s.includes('Green')))puttSeen=true;
   if(first){
    await page.locator('#course').click({position:{x:160,y:100}});
    await page.getByRole('button',{name:/Aim safe|Read & aim/}).click();await page.getByRole('button',{name:'Adjust aim right'}).click();
    await page.getByRole('button',{name:/Aim safe|Read & aim/}).click();
    await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});await screenshot('gesture-shot');first=false;
   }
   if(control==='gesture'){
    const pad=page.locator('#pull-pad');await pad.scrollIntoViewIfNeeded();const rect=await pad.boundingBox();assert.ok(rect);
    if(browserName==='chromium'&&!touchTested){
     const cdp=await context.newCDPSession(page),x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+20);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
     for(let dy=12;dy<=72;dy+=12)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+dy}]});
     assert.match(await page.locator('#pull-read').innerText(),/100% of planned/);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();touchTested=true;
    }else{await page.mouse.move(rect.x+rect.width/2,rect.y+20);await page.mouse.down();await page.mouse.move(rect.x+rect.width/2,rect.y+92,{steps:7});assert.match(await page.locator('#pull-read').innerText(),/100% of planned/);await page.mouse.up();}
   }else{
    await page.getByRole('button',{name:'Start swing',exact:true}).click();
    await page.waitForFunction(()=>Number(document.querySelector('#meter')?.dataset.timing)<-.2);await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#meter')?.dataset.timing))<.08);
    await page.getByRole('button',{name:'Strike',exact:true}).click();
   }
   shotCounts[control]++;await page.getByRole('heading',{name:'Round commentary'}).waitFor({timeout:5000});assert.ok(await page.locator('.story-line[data-kind="manual-shot"]').count()>0);
  }
  await final.waitFor({timeout:30000});assert.equal(await final.locator('tbody tr').count(),9);
  await screenshot(control+'-result');
  return await page.getByRole('table',{name:'Tournament leaderboard'}).locator('tbody tr:not(.you)').evaluateAll(rows=>rows.map(r=>Array.from(r.cells).slice(1).map(c=>c.innerText)).sort());
 }
 const one=await complete('gesture');await page.getByRole('button',{name:'Replay same seed with timing meter'}).click();const two=await complete('timing');
 assert.deepEqual(one,two);assert.ok(shotCounts.gesture>=4&&shotCounts.gesture<=12&&shotCounts.timing>=4&&shotCounts.timing<=12);
 assert.ok(puttSeen);if(browserName==='chromium')assert.ok(touchTested);const cmp=page.getByRole('table',{name:'Control comparison'});assert.equal(await cmp.locator('tbody tr').count(),2);await screenshot('comparison');
 await page.setViewportSize({width:1280,height:800});await screenshot('desktop');
 assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 // New round button starts a fresh event; reloading never creates a save.
 await page.getByRole('button',{name:'Play again · New round'}).click();await page.getByRole('heading',{name:'Round commentary'}).waitFor();
 await page.reload();await page.getByRole('heading',{name:'The Tournament Experience'}).waitFor();assert.equal(await page.getByRole('table',{name:'Control comparison'}).count(),0);
 assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 await page.getByRole('link',{name:/V0.2A/}).click();await page.getByRole('heading',{name:'The Playable Golfer'}).waitFor();assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 await page.getByRole('link',{name:/The First Tee career/}).click();await page.getByRole('button',{name:'My Golfer',exact:true}).click();await page.getByRole('heading',{name:'Rory O’Mara'}).waitFor();assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(url)||r.startsWith('data:')));
 const denied=await browser.newContext({reducedMotion:'reduce'});await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));const q=await denied.newPage();await q.goto(url+'tournament/');await q.getByRole('radio',{name:/Quick/}).check();await q.getByRole('button',{name:'Enter tournament'}).click();await q.getByRole('button',{name:'Take control'}).click();await q.getByRole('button',{name:'Play planned shot (steady)'}).click();await q.getByRole('heading',{name:'Round commentary'}).waitFor();await denied.close();
 console.log(browserName+': V0.2B commentary pause/resume and automatic opportunity stop, real pull gesture and timed strikes, two complete nine-hole tournaments ('+shotCounts.gesture+' gesture, '+shotCounts.timing+' timing shots), matched rival cards, putting, scorecard, comparison, replay, 320/390/desktop, reduced motion, denied storage, earlier previews and saved bytes PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
