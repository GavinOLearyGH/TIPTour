import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import * as model from '../golfer/model.mjs';
import {buildPreview} from './build-preview.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-golfer-v4-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';const file=join(site,p);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file))}catch{res.writeHead(404);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/',key='tiptour.golfer.v4a';
let browser;
try{
 browser=await pw[engine].launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await mkdir('browser-evidence',{recursive:true});
 const action=id=>page.locator('button[data-action="'+id+'"]'),state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-golfer-v4d-'+name+'.png',fullPage:true});
 async function fits(selector,width,height){await page.setViewportSize({width,height});await page.waitForTimeout(100);const bounds=await page.evaluate(sel=>({bottom:Math.max(...[...document.querySelectorAll(sel)].map(e=>e.getBoundingClientRect().bottom)),right:document.documentElement.scrollWidth,width:innerWidth,height:innerHeight}),selector);assert.ok(bounds.bottom<=bounds.height+1&&bounds.right<=bounds.width+1,JSON.stringify({selector,...bounds}));}
 const home=()=>action('go:home').click();
 await page.goto(url+'golfer/');await page.getByLabel('Golfer name').fill('Casey O’Neill');await page.getByRole('button',{name:'Create golfer'}).click();
 await page.getByRole('heading',{name:'Casey O’Neill',exact:true}).waitFor();assert.equal((await state()).credits,200);assert.ok(await page.getByText('Form: Unrated',{exact:true}).isVisible());await screenshot('home');
 for(const [width,height] of [[320,530],[390,650],[430,740],[740,360]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,cta:document.querySelector('.event-info button').getBoundingClientRect().bottom,buttons:[...document.querySelectorAll('.tile')].every(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>=44)}));
  assert.equal(layout.overflow,false);assert.ok(layout.buttons);if(width<500)assert.ok(layout.cta<height,JSON.stringify(layout));
 }
 await fits('.event-info button,.tile',320,530);await fits('.event-info button,.tile',390,650);await page.setViewportSize({width:390,height:650});
 await action('go:train').click();assert.equal(await page.locator('select').count(),0);assert.equal(await page.locator('.training').count(),5);for(const [w,h] of [[320,530],[390,650],[430,740]])await fits('.training button,.inline-feedback',w,h);await page.setViewportSize({width:390,height:650});await screenshot('training');
 await action('practice:putt').click();let c=await state();assert.ok(c.skills.putt>48);assert.equal(c.energy,69);assert.equal(c.period.sessions.length,1);
 await action('mode:coach').click();await action('coach:craft').click();c=await state();assert.equal(c.credits,140);assert.equal(c.coach,4);assert.equal(c.period.sessions.length,2);await action('mode:practice').click();assert.ok(await action('practice:drive').isEnabled());await fits('.training button,.inline-feedback',390,650);
 await home();await action('go:recovery').click();await fits('.row-action,.inline-feedback',320,530);await page.setViewportSize({width:390,height:650});await action('rest').click();await screenshot('recovery');assert.equal((await state()).energy,85);assert.ok(await action('rest').isDisabled());
 await home();await action('go:bag').click();await fits('.equipment button,.inline-feedback',390,650);await action('buy:putter').click();c=await state();assert.equal(c.bag.putter,1);assert.equal(c.credits,45);await screenshot('bag');
 await home();await action('go:team').click();assert.ok(await page.getByText('Tom Callaghan').isVisible());await fits('.team-row button',390,650);await action('go:coach').click();assert.ok(await action('coach:drive').isVisible());await home();
 await action('go:tour').click();await fits('.compact-table',390,650);assert.equal(await page.locator('.calendar-row').count(),8);await home();await action('go:career').click();assert.equal(await page.locator('.ability-row').count(),5);await fits('button[data-action="go:journey"],button[data-action="go:opportunities"]',320,530);await action('go:journey').click();await fits('.journey-list',320,530);await page.setViewportSize({width:390,height:650});await screenshot('journey');await action('go:career').click();await home();
 await page.reload();assert.deepEqual(await state(),c);
 for(let i=0;i<16;i++){
  if(i>0){await action('go:recovery').click();if(await action('rest').isEnabled())await action('rest').click();await home()}
  await action('go:event').click();assert.ok(await page.getByRole('heading',{name:'Simulated tournament'}).isVisible());if(i===0)await fits('button[data-action="simulate"]',390,650);await action('simulate').click();
  let s=await state();assert.equal(s.phase,'result');assert.equal(s.results.length,i+1);assert.equal(s.result.card.length,9);assert.equal(s.result.simulated,true);
  if(i===0){assert.ok(await page.locator('.result-form').isVisible());await screenshot('result');await page.reload();assert.deepEqual(await state(),s)}
  await action('return').click();
  s=await state();
  if(i===0){
   assert.equal(s.dispatches[0].status,'new');await fits('.event-actions button,.tile',320,530);await page.setViewportSize({width:390,height:650});await screenshot('home-with-update');
   await page.reload();assert.deepEqual(await state(),s);await page.locator('.event-actions button[data-action="go:dispatch"]').click();await fits('.journal-story button,button[data-action="go:event"]',320,530);await page.setViewportSize({width:390,height:650});await screenshot('journal');
   await action('dispatch-read:dispatch-1').click();assert.equal((await state()).dispatches[0].status,'read');await fits('.offer button',320,530);await page.setViewportSize({width:390,height:650});await screenshot('club-offer');await action('accept:club-challenge').click();assert.equal((await state()).opportunities[0].status,'accepted');await action('go:career').click();await home();
   await action('go:tour').click();await action('go:rivals').click();assert.equal(await page.locator('.rival-row').count(),7);await fits('.rival-row',320,530);await page.setViewportSize({width:390,height:650});await screenshot('rivals');await action('go:tour').click();await home();
  }
  if(i%8===7){assert.equal(s.phase,'season');const before=s;await action('season:'+s.tier).click();await page.reload();const n=await state();assert.equal(n.season,before.season+1);assert.deepEqual(n.bag,before.bag);assert.deepEqual(n.skills,before.skills);assert.equal(n.credits,before.credits)}
  else{assert.equal(s.phase,'home');assert.ok(await page.getByRole('heading',{name:'Casey O’Neill',exact:true}).isVisible());assert.equal(s.event,(i+1)%8)}
 }
 assert.equal((await state()).season,3);assert.equal((await state()).results.length,16);assert.deepEqual(errors,[]);
 await page.evaluate(()=>localStorage.setItem('tiptour.career.v3a','previous preview'));await action('go:career').click();await action('confirm-reset').click();await action('cancel-reset').click();assert.equal((await state()).season,3);await action('confirm-reset').click();await action('reset').click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);assert.equal(await page.evaluate(()=>localStorage.getItem('tiptour.career.v3a')),'previous preview');
 // Check a deferred update keeps the direct tournament path open and is not replayed on reload.
 const defer=model.returnHome(model.simulate(model.createGolfer('Deferred tester','living-0')));
 await page.evaluate(({key,defer})=>localStorage.setItem(key,JSON.stringify(defer)),{key,defer});await page.reload();
 await page.locator('.event-actions button[data-action="go:dispatch"]').click();await action('dispatch-dismiss:dispatch-1').click();
 const deferred=await state();assert.equal(deferred.dispatches[0].status,'dismissed');assert.equal(deferred.credits,defer.credits);assert.equal(deferred.energy,defer.energy);await page.reload();assert.deepEqual(await state(),deferred);assert.equal(await page.locator('.event-actions').count(),0);
 // Use a real deterministic three-event V0.4C career for invitation, migration and persistence coverage.
 let fixture=model.createGolfer('Invitation tester','living-0');for(let e=0;e<3;e++){if(model.available(fixture,'rest'))fixture=model.recover(fixture);fixture=model.returnHome(model.simulate(fixture))}
 const {dispatches,...older}=fixture;const old={...older,version:'0.4C.0'};await page.evaluate(({key,old})=>localStorage.setItem(key,JSON.stringify(old)),{key,old});await page.reload();assert.deepEqual(await state(),old);
 await action('go:career').click();await action('go:opportunities').click();await fits('.offer button',390,650);await action('decline:club-challenge').click();
 await fits('.offer button',320,530);await page.setViewportSize({width:390,height:650});await screenshot('invitation');await action('accept:invite-1').click();
 const entered=await state();assert.equal(entered.version,model.VERSION);assert.deepEqual(entered.dispatches,[]);assert.equal(entered.results.length,3);assert.equal(entered.event,3);assert.equal(entered.opportunities.at(-1).status,'completed');await page.reload();assert.deepEqual(await state(),entered);await action('go:career').click();await action('go:opportunities').click();assert.ok(await page.getByText('Latest decision').isVisible());assert.equal(await action('accept:invite-1').count(),0);await screenshot('invitation-result');assert.deepEqual(errors,[]);
 console.log(engine+': new golfer, 6 working destinations, mobile layouts, development, bag, recovery, 16 real simulated events / two seasons, career journey, club challenge, declined offer, optional invitation, club journal read/defer, form, recurring competitors, V0.4C migration, compact action fit, reload and scoped reset PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
