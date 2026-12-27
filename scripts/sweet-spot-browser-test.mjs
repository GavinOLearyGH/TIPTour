import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rm,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {buildPreview} from './build-preview.mjs';
import {play,ZONES} from '../rhythm/model.mjs';
import * as m from '../sweet-spot/model.mjs';
import * as d from '../sweet-spot/director.mjs';
import * as old from '../season-rhythm/model.mjs';
import * as od from '../season-rhythm/director.mjs';
import {exercise} from '../sweet-spot/facilities.mjs';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.BROWSER||'chromium',site=await mkdtemp(join(tmpdir(),'tiptour-sweet-spot-'));
buildPreview(site);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(join(site,p)))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/sweet-spot/';
let browser;
function fixtures(){
 const cases={};
 for(let i=0;i<100&&Object.keys(cases).length<3;i++){
  const c=m.beginEvent(m.createGolfer('Gav','sweet-browser-'+i));let r=m.currentRound(c),actions=[];
  while(r.phase!=='finished'){
   const a=r.phase==='opportunity'?['release',.87]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
   if(r.phase==='opportunity'){
    const p=d.careerPrepare(r.course[r.index],r.hole,r.profile),kind=p.putting?'putt':['rough','bunker'].includes(p.kind)?'recovery':p.lie==='tee'?'tee':null;
    if(kind&&!cases[kind])cases[kind]={...c,round:{...c.round,actions:[...actions]}};
   }
   actions.push(a);r=d.applyAction(r,a);
  }
 }
 assert.deepEqual(Object.keys(cases).sort(),['putt','recovery','tee']);return cases;
}
try{
 const opts={headless:true};if(process.env.BROWSER_EXECUTABLE)opts.executablePath=process.env.BROWSER_EXECUTABLE;
 browser=await pw[engine].launch(opts);
 const ctx=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,isMobile:true,reducedMotion:'no-preference',deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await mkdir('browser-evidence',{recursive:true});
 const action=id=>page.locator('[data-action="'+id+'"]'),snapshot=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),m.SAVE_KEY);
 const screenshot=name=>page.screenshot({path:'browser-evidence/'+engine+'-sweet-spot-'+name+'.png'});
 await page.goto(url);
 const cdp=engine==='chromium'?await ctx.newCDPSession(page):null;
 const oldCareer=old.beginEvent(old.createGolfer('Gav','sweet-old')),oldSave=JSON.stringify(oldCareer);
 await page.evaluate(({key,raw})=>{localStorage.setItem(key,raw);localStorage.setItem('another-product','untouched')},{key:old.SAVE_KEY,raw:oldSave});
 await page.reload();await action('import').tap();assert.deepEqual(await snapshot(),m.migrate(oldCareer));
 const seed=async c=>{await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:m.SAVE_KEY,v:JSON.stringify(c)});await page.goto(url+'play.html')};
 async function shot(){
  const pad=page.locator('#pull'),b=await page.locator('.pull .ball').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,end=y+await pad.evaluate(el=>el.querySelector('.stop').offsetTop-(el.querySelector('.ball').offsetTop+el.querySelector('.ball').offsetHeight/2))+8;
  if(cdp){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:end,id:1}]});
   await page.waitForFunction(()=>document.querySelector('#pull')?.dataset.armed==='true');await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,end,{steps:4});await page.waitForFunction(()=>document.querySelector('#pull')?.dataset.armed==='true');await page.mouse.up();
  }
  await page.locator('#outcome').waitFor();
 }
 async function returnOnce(label){
  const settled=await snapshot(),r=m.currentRound(settled);assert.equal(r.phase,'settled');
  assert.equal(await action('broadcast').count(),1);
  const button=action('broadcast'),b=await button.boundingBox();assert.ok(b.y>=0&&b.y+b.height<=650+1);
  await page.evaluate(()=>{window.returnEvents=[];for(const type of ['pointerdown','pointerup','touchstart','touchend','click'])document.addEventListener(type,e=>{window.returnEvents.push({type,target:e.target?.closest?.('button')?.dataset.action??e.target?.tagName})},{capture:true,once:true})});
  await button.tap(); // Single native touch activation, not a mouse click.
  try{await page.locator('.commentary').waitFor({timeout:1000})}catch(err){await screenshot(label+'-failure');console.error(label,await page.evaluate(()=>({events:window.returnEvents,body:document.querySelector('#app').innerText,announcement:document.querySelector('#announce').textContent})));throw err}assert.equal(await action('broadcast').count(),0);
  assert.equal(await page.locator('.feed .your-shot').filter({hasText:r.events.at(-1).text}).count(),1);
  assert.ok(await page.locator('.broadcast-head i.live').count());
  const after=await snapshot();assert.deepEqual(after.round.actions,[...settled.round.actions,'resume']);
  await page.waitForFunction(({key,n})=>JSON.parse(localStorage.getItem(key)).round.actions.length>n,{key:m.SAVE_KEY,n:after.round.actions.length},{timeout:4500});
  const later=await snapshot();assert.equal(later.round.actions.filter(a=>a==='resume').length,after.round.actions.filter(a=>a==='resume').length);
  await screenshot(label);
 }
 for(const [kind,c] of Object.entries(fixtures())){
  await seed(c);await action('control').tap();const live=m.currentRound(c),p=d.careerPrepare(live.course[live.index],live.hole,live.profile);
  assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),p.zones.gold);
  assert.equal(Number(await page.locator('#timing').getAttribute('data-green')),p.zones.green);
  assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),p.cycle);
  await screenshot(kind+'-swing');await shot();const r=m.currentRound(await snapshot()),q=r.shots.at(-1);
  assert.deepEqual(q.after,play(live.course[live.index],live.hole,q.impact,p.zones));
  if(kind==='putt'){const save=await snapshot();await page.reload();await page.locator('#outcome').waitFor();assert.deepEqual(await snapshot(),save)}
  await returnOnce(kind+'-commentary');
 }
 // Existing active round: original width and exact state on reload, same one-tap return.
 let c=oldCareer,r=old.currentRound(c);while(r.phase!=='settled'){const a=r.phase==='opportunity'?['release',.12]:r.phase==='between'?'next':'advance';c=old.roundAction(c,a);r=old.currentRound(c)}
 await seed(m.migrate(c));assert.deepEqual(m.currentRound(await snapshot()),r);await returnOnce('legacy-commentary');
 // Normal-motion training stays in the three-ball rhythm.
 const t=m.beginTraining(m.createGolfer('Gav','training-browser'),'practice','approach');
 await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:m.SAVE_KEY,v:JSON.stringify(t)});await page.goto(url+'training.html');
 await action('swing').tap();assert.equal(Number(await page.locator('#timing').getAttribute('data-gold')),.08);assert.equal(Number(await page.locator('#timing').getAttribute('data-cycle')),exercise(t,0).spec.cycle);
 await shot();const first=await snapshot();await action('next').tap();await page.locator('.swing-modal').waitFor({timeout:1500});assert.equal((await snapshot()).training.reviewed,first.training.reviewed+1);assert.equal(await page.locator('#pull').getAttribute('data-armed'),'false');assert.match(await page.locator('.foot-line').innerText(),/V0.6A.4/);await screenshot('practice-next');
 await shot();await action('next').tap();await page.locator('.swing-modal').waitFor({timeout:1500});await shot();await action('finish').tap();await page.waitForURL('**/sweet-spot/?screen=train');assert.equal((await snapshot()).phase,'home');
 assert.deepEqual(await page.evaluate(k=>[localStorage.getItem(k),localStorage.getItem('another-product')],old.SAVE_KEY),[oldSave,'untouched']);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({engine,oneTap:['tee','putt','recovery','legacy'],normalMotion:true,trainingNextBall:true,sourceSavePreserved:true}));
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(site,{recursive:true,force:true})}
