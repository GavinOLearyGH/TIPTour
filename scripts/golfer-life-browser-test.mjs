import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import * as m from '../golfer-life/model.mjs';
import * as d from '../golfer-life/director.mjs';
import * as prior from '../career-ladder/model.mjs';
import {commentaryEntries} from '../golfer-life/commentary.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-life-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';const body=await readFile(join(site,p));res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/golfer-life/';
let browser;
function laterMoment(c){
 let r=m.currentRound(c),actions=[];
 while(r.phase!=='finished'){
  if(r.phase==='opportunity'&&commentaryEntries(r).length===5)return {...c,round:{...c.round,actions}};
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
 await page.goto(url);const old={...prior.createGolfer('Gav','life-browser'),energy:55},oldRaw=JSON.stringify(old);
 await page.evaluate(({k,v})=>{localStorage.setItem(k,v);localStorage.setItem('unrelated','keep')},{k:prior.SAVE_KEY,v:oldRaw});await page.reload();await act('import').tap();
 assert.deepEqual(await read(),m.migrate(old));assert.match(await page.locator('.identity').innerText(),/Age 16/);assert.equal(await page.locator('.destinations button').count(),6);
 await act('go:team').tap();assert.match(await page.locator('#main').innerText(),/Specialist plan/);await visible(act('plan'));await act('plan').tap();let c=await read();assert.equal(c.credits,125);assert.equal(c.life.plans.length,1);await page.screenshot({path:'browser-evidence/'+engine+'-life-team.png'});
 await act('go:home').tap();await act('go:recovery').tap();await visible(act('enhanced-rest'));await act('enhanced-rest').tap();c=await read();assert.equal(c.credits,107);assert.equal(c.energy,91);assert.equal(await act('rest').isDisabled(),true);await page.screenshot({path:'browser-evidence/'+engine+'-life-recovery.png'});
 await act('go:home').tap();await act('go:train').tap();await act('practice:'+c.life.plans[0].focus).tap();await page.waitForURL(/training.html/);
 await act('swing').tap();
 for(let i=0;i<3;i++){
  const timer=page.locator('#timing');await timer.waitFor();await visible(timer);const pull=page.locator('#pull');await pull.focus();await page.keyboard.down('Space');await page.keyboard.up('Space');await page.locator('#outcome').waitFor();
  const b=act(i===2?'finish':'next');await visible(b);await b.tap();
 }
 await page.waitForURL(/screen=train/);c=await read();assert.equal(c.life.plans[0].uses.length,1);assert.equal(c.period.sessions.length,1);assert.match(await page.locator('#main').innerText(),/3 sessions left/);
 // Use a real replay at a later player moment so five lines actually exist.
 const active=laterMoment(m.beginEvent(c));await seed(active);await page.locator('a[href="./play.html"]').tap();await page.waitForURL(/play.html/);
 assert.equal(await page.locator('.feed .news').count(),5);
 const expected=commentaryEntries(m.currentRound(active)).map(x=>x.text);assert.deepEqual(await page.locator('.feed .news>span:nth-child(2)').allTextContents(),expected);
 await visible(act('control'));await page.screenshot({path:'browser-evidence/'+engine+'-life-five-commentary.png'});
 await act('control').tap();const live=m.currentRound(await read()),spec=d.careerPrepare(live.course[live.index],live.hole,live.profile);assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),spec.zones.gold);await visible(page.locator('#timing'));await page.locator('#pull').focus();await page.keyboard.down('Space');await page.keyboard.up('Space');await page.locator('#outcome').waitFor();await page.reload();await visible(act('broadcast'));await act('broadcast').tap();await page.locator('.commentary').waitFor();assert.equal(await page.locator('.feed .news').count(),5);assert.notEqual(m.currentRound(await read()).phase,'settled');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),prior.SAVE_KEY),oldRaw);assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated')),'keep');assert.deepEqual(errors,[]);
 console.log('Golfer’s Life: migration, age, compact team, paid recovery, three-ball session, five real commentary lines, one-tap return, exact timing zones and save isolation passed.');
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
