import assert from 'node:assert/strict';
import {createRequire} from 'node:module';import {createServer} from 'node:http';import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,extname} from 'node:path';import {buildPreview} from './build-preview.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),browserName=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-career-v3-'));buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(path.endsWith('/'))path+='index.html';const file=join(site,path);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file))}catch{res.writeHead(404);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port+'/';
let browser;const key='tiptour.career.v3a';
try{
 browser=await pw[browserName].launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:650},reducedMotion:'reduce',hasTouch:true});const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',q=>requests.push(q.url()));await mkdir('browser-evidence',{recursive:true});
 const wait=ms=>page.waitForTimeout(ms),btn=name=>page.getByRole('button',{name,exact:true}),state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),shot=()=>page.locator('#ball');
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+browserName+'-career-v3-'+name+'.png'});
 async function bounds(selectors){const boxes=await page.evaluate(sels=>{const v=window.visualViewport||{width:innerWidth,height:innerHeight};return sels.map(s=>{const e=document.querySelector(s);if(!e)return {s,ok:false};const b=e.getBoundingClientRect();return {s,x:b.x,y:b.y,b:b.bottom,r:b.right,h:b.height,ok:b.x>=-1&&b.y>=-1&&b.right<=v.width+1&&b.bottom<=v.height+1&&b.height>1}})},selectors);assert.ok(boxes.every(b=>b.ok),JSON.stringify(boxes))}
 async function layout(selectors){for(const [width,height] of [[320,530],[390,650],[430,740],[740,360]]){await page.setViewportSize({width,height});await wait(200);await bounds(selectors)}await page.setViewportSize({width:390,height:650});await wait(200)}
 await page.addInitScript(()=>Object.defineProperty(crypto,'randomUUID',{value:()=> 'career-browser-v03a',configurable:true}));await page.goto(url+'career/');await page.evaluate(()=>{localStorage.setItem('tiptour.career.v1','legacy-career-bytes');localStorage.setItem('tipwars.legacy','protected');});await page.getByLabel('Golfer name').fill('Casey O’Neill');await btn('Begin career').click();await page.getByRole('heading',{name:'Casey O’Neill'}).waitFor();assert.equal((await state()).name,'Casey O’Neill');await screenshot('home');await btn('Prepare for tournament').click();await page.getByLabel('Area of development').selectOption('putt');await btn('Practice · free').click();assert.ok((await state()).skills.putt>48);await page.reload();assert.ok(await page.getByText('Practice complete').isVisible());await btn('Tour').click();assert.equal(await page.locator('.list-row').count(),8);await btn('My golfer').click();
 let shots=0,putts=0,clockChecked=false,reloadChecked=false,touchChecked=false,layoutChecked=false,continuedReload=false,keyboardChecked=false;
 async function makeShot(){
  const ball=shot();await ball.waitFor();const putting=await page.locator('.playfield').evaluate(e=>e.classList.contains('putting'));
  if(!layoutChecked){await layout(['.playfield','#ball','.shot-hint']);if(!putting)await bounds(['#meter']);await screenshot('shot');layoutChecked=true}
  const bb=await ball.boundingBox(),x=bb.x+bb.width/2,y=bb.y+bb.height/2,field=await page.locator('#playfield').boundingBox(),dy=Math.max(18,Math.min(field.y+field.height-y-30,75)*.60);
  // A true touch gesture in Chromium; pointer gesture in WebKit.
  if(!touchChecked&&browserName==='chromium'){
   const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(putting?-13:0),y:y+dy}]});await wait(120);assert.ok(Number(await ball.getAttribute('data-depth'))>0);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();touchChecked=true;
  }else if(!keyboardChecked){
   await ball.focus();await page.keyboard.down('Space');await wait(200);await page.keyboard.press('Escape');await page.keyboard.up('Space');await ball.waitFor();await ball.focus();await page.keyboard.down('Space');await wait(500);await page.keyboard.up('Space');keyboardChecked=true;
  }else{
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+(putting?12:0),y+dy,{steps:3});assert.ok(Number(await ball.getAttribute('data-depth'))>0);
   if(putting){assert.ok(Number(await ball.getAttribute('data-aim'))<0);assert.equal(await page.locator('#meter').count(),0)}
   else if(!clockChecked){await page.waitForFunction(()=>Number(document.querySelector('#meter')?.dataset.elapsed)>1650);await bounds(['#meter','#ball']);clockChecked=true}
   await page.mouse.up();
  }
  await btn('Continue round').waitFor({timeout:10000});await bounds(['.playfield','button[data-act="continue-round"]']);shots++;if(putting)putts++;
  if(shots===1){await layout(['.playfield','button[data-act="continue-round"]']);await screenshot('result-shot')}
  if(!continuedReload&&shots>=2){const s=await state(),n=s.round.hole.shots.length;await page.reload();assert.equal((await state()).round.hole.shots.length,n);continuedReload=true;await btn('Quick pace').click()}
  else await btn('Continue round').click();
 }
 // One complete UI season, then a persisted new season and one full new event;
 // six-season policy test separately exercises thousands of full events.
 for(let event=0;event<9;event++){
  if(event>0){await btn('Prepare for tournament').click();await btn('Recovery · free').click()}
  await btn('Play tournament').click();if(await btn('Quick pace').isVisible())await btn('Quick pace').click();
  if(!reloadChecked){await btn('Take control').waitFor({timeout:30000});const prior=await state();await btn('Exit').click();await btn('Resume tournament').click();await page.reload();await btn('Take control').waitFor();assert.deepEqual((await state()).round.hole,prior.round.hole);await btn('Quick pace').click();reloadChecked=true}
  for(let n=0;n<7;n++){
   const action=page.locator('button[data-act="take"],button[data-act="next-event"]');await action.first().waitFor({timeout:30000});if(await btn(event===7?'Review season':'Next tournament').isVisible())break;
   // Take control must be directly between commentary and leaderboard.
   const order=await page.evaluate(()=>{const a=document.querySelector('.commentary'),b=document.querySelector('.moment-card'),d=document.querySelector('.board');return !!(a&&b&&d&&a.compareDocumentPosition(b)&4&&b.compareDocumentPosition(d)&4)});assert.ok(order);await bounds(['.moment-card','button[data-act="take"]']);await btn('Take control').click();await makeShot();
  }
  await btn(event===7?'Review season':'Next tournament').waitFor({timeout:30000});const s=await state();assert.equal(s.results.length,event+1);assert.equal(s.phase,'result');assert.equal(s.result.card.length,9);
  if(event===0){const credits=s.credits;await page.reload();assert.equal((await state()).credits,credits);assert.equal((await state()).results.length,1);await screenshot('event-result')}
  await btn(event===7?'Review season':'Next tournament').click();
  if(event===7){await screenshot('season-result');const before=await state();assert.equal(before.phase,'season');await btn('Begin season 2').click();await page.reload();const next=await state();assert.equal(next.season,2);assert.deepEqual(next.skills,before.skills);assert.equal(next.credits,before.credits);assert.equal(next.results.length,8)}
 }
 assert.ok(shots>=16&&putts>0&&clockChecked&&reloadChecked&&continuedReload&&keyboardChecked);if(browserName==='chromium')assert.ok(touchChecked);
 const saved=await page.evaluate(()=>[localStorage.getItem('tiptour.career.v1'),localStorage.getItem('tipwars.legacy')]);assert.deepEqual(saved,['legacy-career-bytes','protected']);assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(url)||r.startsWith('data:')));
 await page.goto(url+'moment/');await page.getByRole('heading',{name:'The Golfing Moment'}).waitFor();assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('tiptour.career.v1'),localStorage.getItem('tipwars.legacy')]),saved);
 // blocked and corrupt storage, no implicit overwrite
 const denied=await browser.newContext({viewport:{width:375,height:600}});await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));const q=await denied.newPage();await q.goto(url+'career/');await q.getByLabel('Golfer name').fill('Temporary golfer');await q.getByRole('button',{name:'Begin career'}).click();assert.ok(await q.getByText(/Storage is unavailable/).isVisible());await denied.close();
 await page.goto(url+'career/');await page.evaluate(k=>localStorage.setItem(k,'corrupt-save'),key);await page.reload();await page.getByRole('heading',{name:'Saved career needs attention'}).waitFor();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'corrupt-save');
 console.log(browserName+': full first season + second-season event, '+shots+' actual gestures ('+putts+' putts), visible clock and continuation, direct line/pace, reload, career preservation, denied/corrupt saves, mobile layouts PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
