import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import * as m from '../practice-standard/model.mjs';
import * as d from '../practice-standard/director.mjs';
import * as prior from '../career-director/model.mjs';
import {commentaryEntries,playerCommentary,commentaryLabel} from '../practice-standard/commentary.mjs';
import {exercise,DRILLS} from '../practice-standard/drills.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-ground-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';const body=await readFile(join(site,p));res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/practice-standard/';
let browser;
function laterMoment(c){
 let r=m.currentRound(c),actions=[];
 while(r.phase!=='finished'){
  if(r.phase==='opportunity'&&commentaryEntries(r).length===5&&commentaryEntries(r).some(playerCommentary)&&commentaryEntries(r).some(e=>!playerCommentary(e)))return {...c,round:{...c.round,actions}};
  const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a);assert.ok(actions.length<=200);
 }throw Error('No five-entry opportunity in selected seed');
}
try{
 const opts={headless:true};if(process.env.BROWSER_EXECUTABLE)opts.executablePath=process.env.BROWSER_EXECUTABLE;
 browser=await pw[engine].launch(opts);
 const ctx=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,isMobile:true,reducedMotion:'reduce',deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await mkdir('browser-evidence',{recursive:true});
 const act=id=>page.locator('[data-action="'+id+'"]'),read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),m.SAVE_KEY),seed=async c=>{await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:m.SAVE_KEY,v:JSON.stringify(c)});await page.goto(url)};
 const visible=async loc=>{const b=await loc.boundingBox();assert.ok(b&&b.y>=0&&b.y+b.height<=650,JSON.stringify(b))};
 await page.goto(url);const old=prior.createGolfer('Gav','ground-browser'),oldRaw=JSON.stringify(old);
 await page.evaluate(({k,v})=>{localStorage.setItem(k,v);localStorage.setItem('unrelated','keep')},{k:prior.SAVE_KEY,v:oldRaw});await page.reload();await act('import').tap();
 assert.deepEqual(await read(),m.migrate(old));assert.match(await page.locator('.identity').innerText(),/Age 16/);assert.equal(await page.locator('.destinations button').count(),6);
 await act('go:career').tap();assert.match(await page.locator('.director-goal').innerText(),/Finding your feet/);assert.match(await page.locator('.director-goal').innerText(),/0\/1/);await act('go:home').tap();
 await act('go:train').tap();assert.equal(await page.locator('.drill-name').count(),4);await visible(act('practice:putt'));await visible(act('practice:craft'));await page.screenshot({path:'browser-evidence/'+engine+'-journey-training.png'});
 let c=await read(),ids=[];
 const shoot=async(i,c)=>{
  const timer=page.locator('#timing');await timer.waitFor();await visible(timer);
  const spec=exercise(c,i).spec;
  for(const k of ['gold','green'])assert.equal(Number(await timer.getAttribute('data-'+k)),spec.zones[k]);
  assert.equal(Number(await timer.getAttribute('data-cycle')),spec.cycle);
  const pull=page.locator('#pull');await pull.focus();await page.keyboard.down('Space');await page.keyboard.up('Space');await page.locator('#outcome').waitFor();
  const saved=await read(),summary=m.trainingSummary(saved);
  assert.match(await page.locator('.training-strip').innerText(),new RegExp('Gold strikes\\s*'+summary.golds+'/3'));
  assert.equal(summary.points,3*summary.shots.filter(x=>x.resolved.last.quality==='gold').length);
 };
 for(let session=0;session<3;session++){
  const p=m.selectDrill(c,'drive'),previous=c;assert.ok(!ids.includes(p.drill));ids.push(p.drill);assert.match(await page.locator('[aria-label="Training disciplines"]').innerText(),new RegExp(m.drillName(p.drill)));
  await act('practice:drive').tap();await page.waitForURL(/training.html/);let active=await read();assert.deepEqual(active.ground.active,p);assert.equal(await page.locator('.match-head h1').innerText(),m.drillName(p.drill));await act('swing').tap();
  for(let i=0;i<3;i++){
   await shoot(i,active);
   if(session===0&&i===0){const saved=await read();await page.reload();await page.locator('#outcome').waitFor();assert.deepEqual(await read(),saved);await page.screenshot({path:'browser-evidence/'+engine+'-journey-result.png'});}
   const b=act(i===2?'finish':'next');await visible(b);await b.tap();
   if(i<2){await page.locator('#timing').waitFor();active=await read();assert.deepEqual(active.ground.active,p);assert.equal(active.training.reviewed,i+1)}
  }
  await page.waitForURL(/screen=train/);c=await read();assert.equal(c.credits,previous.credits);assert.equal(c.energy,previous.energy-16);assert.equal(c.ground.history.at(-1).drill,p.drill);assert.equal(c.period.sessions.length,session+1);
 }
 // Render genuine deterministic green and gold results from saved releases,
 // rather than depending on machine scheduling for a sub-frame timing target.
 const rehearsal=m.beginTraining(m.createGolfer('Gav','practice-standard-feedback'),'practice','approach');
 for(const band of ['green','gold']){
  const z=exercise(rehearsal,0).spec.zones,impact=band==='gold'?0:(z.gold+z.green)/2;
  const ball=m.trainingRelease(rehearsal,impact);
  await seed(ball);await page.locator('a[href="./training.html"]').tap();await page.waitForURL(/training.html/);
  assert.equal(await page.locator('#outcome').getAttribute('data-quality'),band);
  assert.match(await page.locator('.training-strip').innerText(),new RegExp('Gold strikes\\s*'+(band==='gold'?1:0)+'/3'));
  assert.match(await page.locator('#dock').innerText(),band==='gold'?/Successful · Gold strike/:/Satisfactory · No development/);
  await visible(act('next'));await page.screenshot({path:'browser-evidence/'+engine+'-practice-'+band+'.png'});
  await act('next').tap();await page.locator('#timing').waitFor();
 }
 let zero=rehearsal;
 for(let i=0;i<3;i++){const z=exercise(zero,i).spec.zones;zero=m.trainingRelease(zero,(z.gold+z.green)/2);if(i<2)zero=m.reviewTraining(zero)}
 await seed(zero);await page.locator('a[href="./training.html"]').tap();await page.waitForURL(/training.html/);
 assert.match(await page.locator('#dock').innerText(),/0\/3 gold · No development · Ability \+0/);
 await visible(act('finish'));await act('finish').tap();await page.waitForURL(/screen=train/);
 const failed=await read();assert.equal(failed.skills.approach,rehearsal.skills.approach);assert.equal(failed.energy,rehearsal.energy-16);
 assert.match(await page.locator('.inline-feedback').innerText(),/0\/3 gold strikes/);
 // Find a real locked long-putt drill from the director, without tampering with its save.
 let lag;for(let i=0;i<100;i++){const candidate=m.createGolfer('Gav','ground-lag-'+i);if(m.selectDrill(candidate,'putt').drill==='lag-challenge'){lag=m.beginTraining(candidate,'practice','putt');break}}
 assert.ok(lag);await seed(lag);await page.locator('a[href="./training.html"]').tap();await page.waitForURL(/training.html/);
 assert.match(await page.locator('#dock').innerText(),/foot lag putt/i);await act('swing').tap();assert.equal(await page.locator('#timing').getAttribute('data-kind'),'lag-putt');await visible(page.locator('#timing'));await page.screenshot({path:'browser-evidence/'+engine+'-journey-lag.png'});
 // Use a real replay at a later player moment so five lines actually exist.
 const active=laterMoment(m.beginEvent(c));await seed(active);await page.locator('a[href="./play.html"]').tap();await page.waitForURL(/play.html/);
 assert.equal(await page.locator('.feed .news').count(),5);
 const expected=commentaryEntries(m.currentRound(active)).map(x=>x.text);assert.deepEqual(await page.locator('.feed .news>span:nth-child(2)').allTextContents(),expected);
 const entries=commentaryEntries(m.currentRound(active)),rendered=await page.locator('.feed .news').evaluateAll(rows=>rows.map(e=>({personal:e.classList.contains('your-golfer'),label:e.firstElementChild.textContent,border:getComputedStyle(e).borderLeftColor,width:getComputedStyle(e).borderLeftWidth})));
 assert.deepEqual(rendered.map(x=>x.personal),entries.map(playerCommentary));assert.deepEqual(rendered.map(x=>x.label),entries.map(commentaryLabel));
 for(const row of rendered){assert.equal(row.width,'3px');assert.equal(row.border,row.personal?'rgb(212, 184, 121)':'rgba(0, 0, 0, 0)')}
 
 await visible(act('control'));await page.screenshot({path:'browser-evidence/'+engine+'-journey-five-commentary.png'});
 await act('control').tap();const live=m.currentRound(await read()),spec=d.careerPrepare(live.course[live.index],live.hole,live.profile);assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),spec.zones.gold);await visible(page.locator('#timing'));await page.locator('#pull').focus();await page.keyboard.down('Space');await page.keyboard.up('Space');await page.locator('#outcome').waitFor();await page.reload();await visible(act('broadcast'));await act('broadcast').tap();await page.locator('.commentary').waitFor();assert.equal(await page.locator('.feed .news').count(),5);assert.notEqual(m.currentRound(await read()).phase,'settled');
 // Finish this real saved round, then review the real result and season.
 const finish=c=>{let r=m.currentRound(c),actions=[...c.round.actions];while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a)}return m.recordRound({...c,round:{...c.round,actions}})};
 let result=finish(await read());await seed(result);
 const panel=page.locator('.journey-performance');assert.equal(await panel.count(),1);const info=m.roundInsights(result);
 assert.match(await panel.innerText(),new RegExp(info.manual.success+'/'+info.manual.count));assert.match(await panel.innerText(),/Simulated shot objectives met/);
 await page.screenshot({path:'browser-evidence/'+engine+'-journey-tournament.png'});await act('return').tap();let season=await read();
 // The existing actionable club offer must take priority. Review that note
 // (not the offer itself), then inspect and dismiss the real director story.
 if(m.pendingDispatch(season)?.kind==='opportunity')season=m.reviewDispatch(season,m.pendingDispatch(season).id,'dismissed');
 const story=m.pendingDispatch(season);assert.ok(story?.id.startsWith('career-'));await seed(season);await act('go:dispatch').first().tap();
 assert.ok((await page.locator('.journal-story').innerText()).includes(story.title));
 await page.screenshot({path:'browser-evidence/'+engine+'-career-director-journal.png'});
 await act('dispatch-dismiss:'+story.id).tap();await page.reload();season=await read();assert.equal(season.careerDirector.stories.find(x=>x.id===story.id).status,'dismissed');
 assert.equal(await page.locator('.destinations button').count(),6);await visible(act('go:event'));
 await act('go:train').tap();assert.equal(await page.locator('.coach-focus').count(),1);await visible(act('practice:craft'));await page.screenshot({path:'browser-evidence/'+engine+'-journey-coach.png'});
 while(season.phase!=='season'){season=m.returnHome(finish(m.beginEvent(season)))}await seed(season);
 assert.match(await page.locator('.season-development').innerText(),/Golfer development/);assert.match(await page.locator('.season-development').innerText(),/Long game/);
 const growth=m.seasonGrowth(season);assert.match(await page.locator('.season-development').innerText(),new RegExp(growth.startAbility+' → '+growth.endAbility));
 await page.screenshot({path:'browser-evidence/'+engine+'-journey-season.png'});
 const next=m.nextInvitation(season)||season.tier;await act('season:'+next).tap();assert.equal((await read()).season,2);
 await act('go:career').tap();await page.locator('details').filter({hasText:'Career history'}).locator('summary').tap();assert.match(await page.locator('.history-season').innerText(),/Season 1/);assert.match(await page.locator('.director-goal').innerText(),/event/);
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),prior.SAVE_KEY),oldRaw);assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated')),'keep');assert.deepEqual(errors,[]);
 console.log('Practice Standard: gold-only green/gold result feedback, no-gain completion, prior save copy, four compact drill previews, three distinct driving sessions, locked recipe reload, one-tap next ball, exact timing zones and speed, long putt, five commentary lines, gold personal rows, career note, persisted ambition and one-tap tournament return passed.');
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
