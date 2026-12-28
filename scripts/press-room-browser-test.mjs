import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import * as m from '../press-room/model.mjs';
import * as rotating from '../press-room/rotation-model.mjs';
import {NEW_HOLES,courseNumber,HOLE_LIBRARY} from '../rotation/course.mjs';
import * as d from '../practice-standard/director.mjs';
import * as prior from '../practice-standard/model.mjs';
import {commentaryEntries,playerCommentary,commentaryLabel} from '../practice-standard/commentary.mjs';
import {exercise,DRILLS} from '../practice-standard/drills.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-ground-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';const body=await readFile(join(site,p));res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/press-room/';
let browser;
function laterMoment(c){
 let r=m.currentRound(c),actions=[];
 while(r.phase!=='finished'){
  if(r.phase==='opportunity'&&commentaryEntries(r).length===5&&commentaryEntries(r).some(playerCommentary)&&commentaryEntries(r).some(e=>!playerCommentary(e)))return {...c,round:{...c.round,actions}};
  const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a);assert.ok(actions.length<=200);
 }throw Error('No five-entry opportunity in selected seed');
}
function finish(c,impact=0){
 let r=m.currentRound(c),actions=[...c.round.actions];
 while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',impact]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a)}
 return m.recordRound({...c,round:{...c.round,actions}});
}
try{
 const opts={headless:true};if(process.env.BROWSER_EXECUTABLE)opts.executablePath=process.env.BROWSER_EXECUTABLE;
 browser=await pw[engine].launch(opts);
 const ctx=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,isMobile:true,reducedMotion:'reduce',deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await mkdir('browser-evidence',{recursive:true});
 const act=id=>page.locator('[data-action="'+id+'"]'),read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),m.SAVE_KEY),seed=async c=>{await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:m.SAVE_KEY,v:JSON.stringify(c)});await page.goto(url)};
 const visible=async loc=>{const b=await loc.boundingBox();assert.ok(b&&b.y>=0&&b.y+b.height<=650,JSON.stringify(b))};
 await page.goto(url);
 const old=prior.createGolfer('Gav','test'),oldRaw=JSON.stringify(old);
 await page.evaluate(({k,v})=>{localStorage.setItem(k,v);localStorage.setItem('unrelated','keep')},{k:prior.SAVE_KEY,v:oldRaw});
 await page.reload();await act('import').tap();assert.deepEqual(await read(),m.migrate(old));
 const stats=await page.locator('.home .stats').boundingBox(),news=await page.locator('.press-news').boundingBox(),event=await page.locator('.next-event').boundingBox();assert.ok(stats.y+stats.height<=news.y&&news.y+news.height<=event.y);
 assert.equal(await page.locator('.destinations button').count(),6);await visible(act('go:event'));assert.match(await page.locator('.mast').innerText(),/V0\.6H/);
 await act('go:news').tap();assert.match(await page.locator('main').innerText(),/No reports yet/);await act('go:home').tap();
 let c=finish(m.beginEvent(await read()));assert.equal(m.resultAmbition(c)?.status,'achieved');const interview=m.pendingInterview(c);assert.ok(interview);await seed(c);
 assert.match(await page.locator('.director-goal').innerText(),/Achieved/);
 // A previously saved V0.6G result must expose both actions without migration.
 const pending=c,dialog=page.locator('#press-interview');
 assert.deepEqual(await read(),pending);
 assert.match(await page.locator('.result .press-request').innerText(),/The press would like your reaction/);
 assert.equal(await page.locator('.result .press-actions button').count(),2);
 assert.equal(await act('interview-open').getAttribute('aria-haspopup'),'dialog');
 assert.equal(await act('return').getAttribute('aria-label'),'Return to My Golfer');
 assert.equal(await dialog.isVisible(),false);
 await page.setViewportSize({width:402,height:710});
 const offerBox=await act('interview-open').boundingBox(),returnBox=await act('return').boundingBox();
 assert.ok(offerBox&&returnBox&&offerBox.y===returnBox.y&&offerBox.height>=44&&returnBox.height>=44&&offerBox.y+offerBox.height<=710,JSON.stringify({offerBox,returnBox}));
 await page.screenshot({path:'browser-evidence/'+engine+'-media-request.png'});
 await act('interview-open').tap();
 assert.equal(await dialog.evaluate(e=>e.open&&e.matches(':modal')),true);
 assert.equal(await dialog.locator('.press-choices .secondary').count(),3);
 assert.equal(await dialog.locator('#press-question').innerText(),interview.question);
 assert.deepEqual(await read(),pending);
 await page.screenshot({path:'browser-evidence/'+engine+'-media-dialog.png'});
 // Small phone: all response targets are visible and the overlay never covers
 // or requires tapping the result screen behind it.
 await page.setViewportSize({width:320,height:568});
 const bounds=await dialog.boundingBox();
 assert.ok(bounds&&bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=320&&bounds.y+bounds.height<=568,JSON.stringify(bounds));
 for(const action of await dialog.locator('button').all()){
  const b=await action.boundingBox();assert.ok(b&&b.height>=44&&b.y>=0&&b.y+b.height<=568,JSON.stringify(b));
 }
 assert.equal(await dialog.evaluate(e=>e.scrollHeight<=e.clientHeight+1),true);
 await act('interview-close').tap();assert.equal(await dialog.isVisible(),false);
 assert.deepEqual(await read(),pending);
 await page.setViewportSize({width:390,height:650});await act('interview-open').tap();
 await page.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);
 assert.deepEqual(await read(),pending);
 await page.reload();assert.equal(await act('interview-open').isVisible(),true);
 // Skipping the press with the existing return action and explicitly declining
 // are both valid; the result and career state must match the original model.
 await act('return').tap();assert.deepEqual(await read(),m.returnHome(pending));
 await seed(pending);await act('interview-open').tap();await act('interview:'+interview.id+':declined').tap();
 assert.deepEqual(await read(),m.answerInterview(pending,interview.id,'declined'));
 assert.equal(await act('interview-open').count(),0);assert.equal(await page.locator('.press-reply').count(),0);
 assert.equal(await act('return').innerText(),'Return to My Golfer');
 await seed(pending);await act('interview-open').tap();await act('interview:'+interview.id+':steady').tap();
 assert.deepEqual(await read(),m.answerInterview(pending,interview.id,'steady'));
 assert.equal(await page.locator('.result .press-reply').isVisible(),true);
 assert.equal(await act('interview-open').count(),0);
 assert.equal(await act('return').innerText(),'Return to My Golfer');await page.reload();
 assert.match(await page.locator('.result .press-reply').innerText(),/One tournament at a time/);assert.equal(m.latestArticle(await read()).quote,'One tournament at a time.');
 await act('return').tap();c=await read();assert.equal(m.activeAmbition(c),null);
 assert.match(await page.locator('.press-news').innerText(),new RegExp(m.latestArticle(c).headline));await visible(act('go:event'));await page.screenshot({path:'browser-evidence/'+engine+'-press-home.png'});
 await act('go:news').tap();assert.match(await page.locator('.press-latest').innerText(),/One tournament at a time/);await page.screenshot({path:'browser-evidence/'+engine+'-press-article.png'});
 await act('go:home').tap();await act('go:career').tap();assert.equal(await page.locator('.director-goal').count(),0);
 await page.locator('details').filter({hasText:'Personal ambitions · 1 achieved'}).locator('summary').first().tap();await page.locator('.ambition-season summary').first().tap();assert.match(await page.locator('.ambition-season').first().innerText(),/Finding your feet/);
 c=finish(m.beginEvent(c));await seed(c);assert.equal(await page.locator('.director-goal').count(),0);assert.equal(await page.locator('.press-interview').count(),0);assert.equal(await act('interview-open').count(),0);assert.equal(await act('return').innerText(),'Return to My Golfer');await act('return').tap();c=await read();
 await act('go:news').tap();await page.locator('.press-season summary').first().tap();assert.match(await page.locator('.press-season').first().innerText(),/One tournament at a time/);await page.screenshot({path:'browser-evidence/'+engine+'-press-archive.png'});
 await act('go:dispatch').tap();assert.match(await page.locator('main h1').innerText(),/Private club updates/);await act('go:home').tap();
 // The screenshot's long event name and real report must fit the iPhone-sized
 // home viewport both with a club update and with the single tournament action.
 await page.setViewportSize({width:402,height:710});
 let compact=m.createGolfer('Gav','test');
 for(let i=0;i<5;i++)compact=m.returnHome(finish(m.beginEvent(compact)));
 assert.equal(m.activeEvent(compact).name,'Heather Ridge Challenge');
 assert.ok(m.pendingDispatch(compact));assert.ok(m.latestArticle(compact));
 const checkCompact=async()=>{
  const card=page.locator('.home>.next-event'),title=card.locator('h2');
  assert.equal(await title.innerText(),'Heather Ridge Challenge');
  assert.equal(await card.locator('.venue-line').isVisible(),false);
  const box=await card.boundingBox(),footer=await act('go:abilities').boundingBox();
  assert.ok(box&&box.height<=145,JSON.stringify(box));
  assert.ok(footer&&footer.y+footer.height<=710,JSON.stringify(footer));
  assert.equal(await page.locator('.destinations button').count(),6);
  for(const action of await card.locator('button').all()){
   const b=await action.boundingBox();assert.ok(b&&b.height>=44&&b.y+b.height<=710,JSON.stringify(b));
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 };
 await seed(compact);await checkCompact();assert.equal(await act('go:dispatch').count(),1);
 await page.screenshot({path:'browser-evidence/'+engine+'-press-compact-update.png'});
 while(m.pendingDispatch(compact))compact=m.reviewDispatch(compact,m.pendingDispatch(compact).id,'dismissed');
 await seed(compact);await checkCompact();assert.equal(await act('go:dispatch').count(),0);
 await page.screenshot({path:'browser-evidence/'+engine+'-press-compact-home.png'});
 await act('go:event').tap();
 assert.match(await page.locator('.compact-event .venue-line').innerText(),/Heather Ridge Golf Club/);
 assert.equal(await page.locator('.compact-event .venue-line').isVisible(),true);
 await page.setViewportSize({width:390,height:650});await seed(c);
 // A genuine season finale with a pending press invitation retains the season
 // review path and never changes promotion, standings or rewards.
 let finale=m.createGolfer('Gav','media-finale-2');
 for(let j=0;j<8;j++){finale=finish(m.beginEvent(finale),j===7?0:.99);if(j<7)finale=m.returnHome(finale)}
 const fi=m.pendingInterview(finale);assert.ok(fi);assert.equal(finale.event,m.calendarFor(finale).length-1);
 await seed(finale);assert.equal(await act('return').innerText(),'Review season');await act('interview-open').tap();
 await act('interview:'+fi.id+':work').tap();assert.equal(await act('return').innerText(),'Review season');
 await act('return').tap();assert.deepEqual(await read(),m.returnHome(m.answerInterview(finale,fi.id,'work')));
 assert.match(await page.locator('main h1').innerText(),/Your next chapter/);await seed(c);
 // The gold-only practice standard and familiar swing presentation are preserved.
 const practice=m.beginTraining(c,'practice','approach'),z=exercise(practice,0).spec.zones;
 await seed(m.trainingRelease(practice,(z.gold+z.green)/2));await page.locator('a[href="./training.html"]').tap();await page.waitForURL(/training.html/);
 assert.match(await page.locator('#dock').innerText(),/Satisfactory · No development/);
 assert.equal(await page.locator('#outcome').getAttribute('data-quality'),'green');
 await act('next').tap();await page.locator('#timing').waitFor();assert.equal(m.trainingSummary(await read()).points,0);
 // Real replay at a five-entry moment: verify personal gold bars and single return.
 const active=laterMoment(m.beginEvent(m.createGolfer('Gav','test')));await seed(active);await page.locator('a[href="./play.html"]').tap();await page.waitForURL(/play.html/);
 const entries=commentaryEntries(m.currentRound(active));assert.equal(await page.locator('.feed .news').count(),5);
 assert.deepEqual(await page.locator('.feed .news').evaluateAll(rows=>rows.map(e=>e.classList.contains('your-golfer'))),entries.map(playerCommentary));
 await act('control').tap();const live=m.currentRound(await read()),spec=d.careerPrepare(live.course[live.index],live.hole,live.profile);
 assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),spec.zones.gold);
 await page.locator('#pull').focus();await page.keyboard.down('Space');await page.keyboard.up('Space');await page.locator('#outcome').waitFor();
 await page.reload();await act('broadcast').tap();await page.locator('.commentary').waitFor();assert.notEqual(m.currentRound(await read()).phase,'settled');
 // Same installed career: legacy season review remains intact, next season
 // starts the pinned course rotation in-place, with the existing save key.
 let veteran=m.createGolfer('Gav','rotation-browser');
 for(let year=1;year<=4;year++){while(veteran.phase==='home')veteran=m.returnHome(finish(m.beginEvent(veteran)));if(year<4)veteran=m.nextSeason(veteran,veteran.tier)}
 await seed(veteran);assert.deepEqual(await read(),veteran);
 await act('season:'+veteran.tier).tap();
 const returning=await read(),expected=rotating.nextSeason(veteran,veteran.tier);
 assert.deepEqual(returning,expected);assert.equal(returning.season,5);
 const rotatedEvent=rotating.activeEvent(returning);assert.ok(rotatedEvent.rotationVersion);
 await act('go:event').tap();const drawer=page.locator('details').filter({hasText:'Today’s holes'});
 await drawer.locator('summary').tap();assert.match(await drawer.innerText(),/3 of 9/);
 assert.deepEqual(await drawer.locator('.calendar-index').allTextContents(),rotatedEvent.holeIds.map(id=>String(courseNumber(rotatedEvent.location,id))));
 assert.deepEqual(await drawer.locator('canvas').evaluateAll(cv=>cv.map(x=>x.dataset.holeMap)),rotatedEvent.holeIds);
 for(const id of rotatedEvent.holeIds)assert.match(await drawer.innerText(),new RegExp(HOLE_LIBRARY[id].hole));
 await page.screenshot({path:'browser-evidence/'+engine+'-rotated-venue-route.png',fullPage:true});
 // Open a real triggered playable moment on an authored new hole. Reload
 // confirms the same route, hole, and swing state from storage.
 let rotationActive=null;
 for(let i=0;i<20&&!rotationActive;i++){
  const start=rotating.beginEvent(rotating.createGolfer('Gav','new-course-browser-'+i));
  let r=rotating.currentRound(start),actions=[];
  while(r.phase!=='finished'){
   if(r.phase==='opportunity'&&NEW_HOLES.some(h=>h.id===r.course[r.index].id)){rotationActive={...start,round:{...start.round,actions}};break}
   const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a);
  }
 }
 assert.ok(rotationActive);await seed(rotationActive);await page.locator('a[href="./play.html"]').tap();await page.waitForURL(/play.html/);
 await act('control').tap();await page.locator('#course').waitFor();
 assert.deepEqual(await read(),rotationActive);await page.screenshot({path:'browser-evidence/'+engine+'-new-course-moment.png'});
 await page.reload();assert.deepEqual(await read(),rotationActive);assert.ok(rotating.currentRound(await read()).course.some(h=>NEW_HOLES.some(n=>n.id===h.id)));
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),prior.SAVE_KEY),oldRaw);assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated')),'keep');assert.deepEqual(errors,[]);
 console.log('Press Room: verified compact news position, actual report, visible media actions, accessible overlay, close/decline/skip, season finale and quote reload, ambition archive and stale-result removal, older articles, private notes, previous save copy, practice and five-line commentary, one-tap return.');
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
