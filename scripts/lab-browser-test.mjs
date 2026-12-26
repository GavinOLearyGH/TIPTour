import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browserName=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-lab-'));buildPreview(site);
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
 const screenshot=async name=>{await noOverflow();await page.screenshot({path:'browser-evidence/'+browserName+'-lab-'+name+'.png',fullPage:true})};
 const fixtures=JSON.parse(await readFile(new URL('../tests/fixtures/v01b-careers.json',import.meta.url),'utf8')).fixtures,save=fixtures[0].save;
 await page.goto(url+'lab/');await page.getByRole('heading',{name:'The Playable Golfer'}).waitFor();
 await page.evaluate(save=>{localStorage.setItem('tiptour.career.v1',save);localStorage.setItem('tipwars.v05.save','legacy');localStorage.setItem('tipcore.activity.v1.tipwars','activity')},save);
 const original=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 await mkdir('browser-evidence',{recursive:true});
 await page.locator('.hero img').evaluate(img=>img.decode());await screenshot('home');
 await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
 await page.getByLabel('Your golfer').selectOption('club');
 await page.getByRole('button',{name:/Full round/}).click();await page.getByRole('heading',{name:'Bracken Hollow'}).waitFor();
 await page.locator('#course').click({position:{x:170,y:120}});await page.getByRole('button',{name:'Aim safe',exact:true}).click();
 const power=page.locator('#power');await power.focus();await power.press('ArrowLeft');assert.ok(Number(await power.inputValue())<100);
 await page.getByRole('button',{name:'Adjust aim right'}).click();await page.getByRole('button',{name:'Aim safe',exact:true}).click();
 await page.getByLabel('Club',{exact:true}).selectOption('hybrid');await page.getByRole('button',{name:'Aim safe',exact:true}).click();
 await screenshot('shot');await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Start swing',exact:true}).click();
 await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#meter')?.dataset.timing))<.06);
 await page.getByRole('button',{name:'Strike',exact:true}).click();
 await page.getByRole('status').waitFor();assert.match(await page.getByRole('status').innerText(),/strike|Mishit/);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Exit',exact:true}).click();
 await page.getByRole('heading',{name:'The Playable Golfer'}).waitFor();
 await page.getByLabel('Steady strike (no timing challenge)').check();
 await page.getByRole('button',{name:/Full round/}).click();
 async function complete(mode){
  let count=0;
  for(let h=0;h<3;h++){
   const next=page.locator('[data-action=next]');
   while(!(await next.isVisible())){
    assert.ok(++count<=30);
    await page.getByRole('button',{name:'Play shot',exact:true}).click();
    await page.getByRole('button',{name:'Play shot',exact:true}).or(next).waitFor({state:'visible'});
   }
   const manual=await page.locator('.shot-log .manual').count();
   const auto=await page.locator('.shot-log .auto').count();
   if(mode==='moments')assert.equal(manual,1);else assert.equal(auto,0);
   if(h===0)await screenshot(mode+'-recap');
   await next.click();
  }
  await page.getByRole('table',{name:'Your scorecard'}).waitFor();await screenshot(mode+'-result');
  assert.equal(await page.getByRole('table',{name:'Your scorecard'}).locator('tbody tr').count(),3);
  return await page.getByRole('table',{name:'Tournament leaderboard'}).locator('tbody tr:not(.you)').evaluateAll(rows=>rows.map(r=>Array.from(r.cells).slice(1).map(c=>c.innerText)).sort());
 }
 const full=await complete('full');await page.getByRole('button',{name:'Try featured moments',exact:true}).click();await page.getByText(/Your featured shot/).waitFor();
 const featured=await complete('moments');assert.deepEqual(full,featured);
 const compare=page.getByRole('table',{name:'Mode comparison'});assert.equal(await compare.locator('tbody tr').count(),2);assert.equal(await compare.locator('tbody tr').last().locator('td').nth(2).innerText(),'3');
 await screenshot('compare');await page.setViewportSize({width:1280,height:800});await screenshot('desktop');
 assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 await page.reload();await page.getByRole('heading',{name:'The Playable Golfer'}).waitFor();assert.equal(await page.getByRole('table',{name:'Mode comparison'}).count(),0);
 assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 await page.getByRole('link',{name:/The First Tee career/}).click();await page.getByRole('button',{name:'My Golfer',exact:true}).click();await page.getByRole('heading',{name:'Rory O’Mara'}).waitFor();assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),original);
 assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(url)||r.startsWith('data:')));
 const denied=await browser.newContext({reducedMotion:'reduce'});await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));const q=await denied.newPage();await q.goto(url+'lab/');await q.getByRole('button',{name:/Featured moments/}).click();await q.getByRole('button',{name:'Play shot',exact:true}).click();await q.getByRole('button',{name:'Next hole',exact:true}).waitFor();await denied.close();
 console.log(browserName+': lab timed strike, aim/club/power, both complete three-hole rounds, same rival scores, exactly three featured shots, scorecard and comparison, 320/390/desktop, preserved byte-identical career and legacy saves, old career reopened, denied storage and reduced motion PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
