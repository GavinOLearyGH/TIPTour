import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
const require=createRequire(import.meta.url);
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browserName=process.env.BROWSER||'chromium';
const site=await mkdtemp(join(tmpdir(),'tip-tour-preview-'));buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
  try{const pathname=new URL(req.url,'http://127.0.0.1').pathname;
    const rel=pathname.replace(/^\/TIPTour\/?/,'')||'index.html';
    const p=resolve(site,rel);
    if(!p.startsWith(site+'/'))throw Error('outside');
    res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(await readFile(p));
  }catch{res.statusCode=404;res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/TIPTour/';
const launch={headless:true,...(browserName==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})};
let browser;
try{
  browser=await pw[browserName].launch(launch);
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:browserName==='webkit',hasTouch:true});
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  const requests=[];page.on('request',req=>requests.push(req.url()));
  async function noOverflow(){const s=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert.ok(s.scroll<=s.width+1,JSON.stringify(s));}
  const key='tiptour.career.v1';
  await page.goto(url);await page.getByRole('heading',{name:'Every golfer starts somewhere.'}).waitFor();
  await mkdir('browser-evidence',{recursive:true});
  await page.locator('.first-tee-cover img').evaluate(img=>img.decode());
  assert.ok(await page.locator('.first-tee-cover img').evaluate(img=>img.naturalWidth>0));
  await noOverflow();await page.screenshot({path:'browser-evidence/'+browserName+'-welcome.png',fullPage:true});
  await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{localStorage.setItem('tipwars.v05.save','legacy-classic');localStorage.setItem('tipwars.v17.week.x','legacy-weekly');localStorage.setItem('tipcore.activity.v1.tipwars','legacy-status')});
  await page.getByRole('button',{name:'Begin your journey'}).click();
  await page.getByLabel('Golfer name').fill('Alex O’Rowan');
  await page.getByRole('radio',{name:/Natural Talent/}).check();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Begin your journey'}).click();
  assert.equal(await page.getByLabel('Golfer name').inputValue(),'Alex O’Rowan');
  assert.equal(await page.getByRole('radio',{name:/Natural Talent/}).isChecked(),true);
  await page.getByRole('radio',{name:/Balanced Amateur/}).check();
  await noOverflow();await page.screenshot({path:'browser-evidence/'+browserName+'-identity.png',fullPage:true});
  await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Meet your club professional'}).click();
  await page.getByRole('heading',{name:"You're invited."}).waitFor();
  await page.getByText('Eoin Mercer',{exact:true}).waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await noOverflow();await page.screenshot({path:'browser-evidence/'+browserName+'-invitation.png',fullPage:true});
  await page.setViewportSize({width:320,height:740});await noOverflow();await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Back',exact:true}).click();
  assert.equal(await page.getByLabel('Golfer name').inputValue(),'Alex O’Rowan');
  await page.getByRole('button',{name:'Meet your club professional'}).click();
  await page.getByRole('button',{name:'Accept invitation',exact:true}).click();
  await page.getByRole('heading',{name:'Brackenwood Open'}).waitFor();
  const initialSave=await page.evaluate(k=>localStorage.getItem(k),key);
  assert.equal(JSON.parse(initialSave).commands.length,0);
  await page.reload();await page.getByRole('heading',{name:'Brackenwood Open'}).waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),initialSave);
  await page.getByRole('heading',{name:'Find your balance'}).waitFor();
  assert.equal(await page.locator('.activity').count(),3);
  await page.getByRole('button',{name:'All activities',exact:true}).click();assert.ok(await page.locator('.activity').count()>3);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),initialSave);
  await page.getByRole('button',{name:'Suggested',exact:true}).click();
  await page.screenshot({path:'browser-evidence/'+browserName+'-preparation.png',fullPage:true});
  await noOverflow();
  const first=page.locator('button[data-activity="range"]:not([disabled])').first();await first.click();
  let raw=await page.evaluate(()=>localStorage.getItem('tiptour.career.v1'));assert.equal(JSON.parse(raw).commands.length,1);
  await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('tiptour.career.v1')),raw);
  await page.getByRole('button',{name:'My Golfer',exact:true}).click();await page.getByRole('heading',{name:'Alex O’Rowan'}).waitFor();await noOverflow();
  await page.getByRole('button',{name:'Next Tournament',exact:true}).click();
  for(let i=0;i<8;i++){
    for(let day=0;day<3;day++){
      if(i===0)await page.getByRole('heading',{name:['Find your balance','Prepare for the course','Arrive ready to compete'][day]}).waitFor();
      else assert.equal(await page.locator('.first-tee-guide').count(),0);
      const b=page.locator('button[data-activity]:not([disabled])').first();if(await b.count())await b.click();
      await page.getByRole('button',{name:day===2?'Play tournament':'Next preparation day',exact:true}).click();
    }
    await page.getByRole('table',{name:'Tournament results'}).waitFor();
    assert.equal(await page.getByRole('table',{name:'Tournament results'}).locator('tbody tr').count(),12);
    await noOverflow();
    if(i===0){
      await page.getByRole('heading',{name:'First tournament completed'}).waitFor();
      await page.screenshot({path:'browser-evidence/'+browserName+'-result.png',fullPage:true});
      await page.locator('details summary').filter({hasText:'Round statistics'}).click();
      await page.getByRole('table',{name:'Round 1 scorecard'}).waitFor();
      assert.equal(await page.getByRole('table',{name:'Round 1 scorecard'}).locator('tbody tr').count(),18);
      assert.ok(await page.locator('[data-golf-category]').count()>=2);
      const saved=await page.evaluate(()=>localStorage.getItem('tiptour.career.v1'));
      await page.reload();await page.getByRole('table',{name:'Tournament results'}).waitFor();await page.getByRole('heading',{name:'First tournament completed'}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('tiptour.career.v1')),saved);
      await page.getByRole('button',{name:'Standings',exact:true}).click();await page.getByRole('table',{name:'Season standings'}).waitFor();
      await page.getByRole('button',{name:'Next Tournament',exact:true}).click();
    }
    if(i<7)await page.getByRole('button',{name:'Next tournament',exact:true}).last().click();
  }
  await page.getByRole('heading',{name:'Season 1 complete',exact:true}).waitFor();await page.screenshot({path:'browser-evidence/'+browserName+'-season-complete.png',fullPage:true});
  await page.getByRole('button',{name:'Career',exact:true}).click();await page.getByRole('heading',{name:'Season calendar'}).waitFor();assert.equal(await page.locator('.calendar-row').count(),8);
  await page.getByRole('button',{name:'Next Tournament',exact:true}).click();
  await page.getByRole('button',{name:'Start season 2',exact:true}).click();await page.getByRole('heading',{name:'Brackenwood Open'}).waitFor();
  await page.reload();assert.equal(await page.locator('.hero .eyebrow').textContent(),'Season 2 · Event 1 of 8');assert.equal(await page.locator('.first-tee-guide').count(),0);
  assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('tipwars.v05.save'),localStorage.getItem('tipwars.v17.week.x'),localStorage.getItem('tipcore.activity.v1.tipwars')]),['legacy-classic','legacy-weekly','legacy-status']);
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('tiptour.')).length),1);
  await page.setViewportSize({width:320,height:740});await noOverflow();
  await page.setViewportSize({width:1280,height:800});await noOverflow();
  await page.screenshot({path:'browser-evidence/'+browserName+'-desktop.png',fullPage:true});
  assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(url)||r.startsWith('data:')),JSON.stringify(requests.filter(r=>!r.startsWith(url))));
  await context.close();
  const bad=await browser.newContext();const recover=await bad.newPage();await recover.goto(url);await recover.evaluate(()=>localStorage.setItem('tiptour.career.v1','bad-save'));await recover.reload();await recover.getByRole('heading',{name:'Career recovery'}).waitFor();assert.equal(await recover.evaluate(()=>localStorage.getItem('tiptour.career.v1')),'bad-save');await bad.close();
  const denied=await browser.newContext();await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));const p=await denied.newPage();await p.goto(url);await p.getByText('Storage unavailable',{exact:true}).waitFor();await p.getByRole('button',{name:'Begin your journey'}).click();await p.getByLabel('Golfer name').fill('Guest');await p.getByRole('button',{name:'Meet your club professional'}).click();await p.getByRole('button',{name:'Accept invitation · unsaved'}).click();await p.getByRole('heading',{name:'Brackenwood Open'}).waitFor();await denied.close();
  const fixtures=JSON.parse(await readFile(new URL('../tests/fixtures/v01b-careers.json',import.meta.url),'utf8')).fixtures;
  for(const [i,f] of fixtures.entries()){
    const ctx=await browser.newContext({viewport:{width:390,height:844}}),q=await ctx.newPage();await q.goto(url);
    await q.evaluate(({key,save})=>localStorage.setItem(key,save),{key,save:f.save});await q.reload();
    assert.equal(await q.getByRole('button',{name:'Begin your journey'}).count(),0,f.label);
    assert.equal(await q.locator('.first-tee-guide').count(),i<2?1:0,f.label);
    assert.equal(await q.locator('.debut-summary').count(),i===2?1:0,f.label);
    assert.equal(await q.evaluate(k=>localStorage.getItem(k),key),f.save,f.label);
    await q.getByRole('button',{name:'My Golfer',exact:true}).click();await q.getByRole('heading',{name:'Rory O’Mara'}).waitFor();
    await ctx.close();
  }
  console.log(browserName+': First Tee welcome, identity, invitation, guided debut, complete 8-event journey, scorecards, reload, season continuation, 6 V0.1B saves, desktop/320px layout, legacy isolation, corrupt and denied storage PASS');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true});}
