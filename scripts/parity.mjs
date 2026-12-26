// Reproducible, dependency-free deterministic verification.
// Generate only from a clean independently checked-out immutable TIPWars baseline.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as extracted from '../src/engine.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const vendor = resolve(root, 'vendor/tipwars-engine-0.1.0');
const pin = JSON.parse(readFileSync(resolve(vendor, 'PIN.json'), 'utf8'));
const fixturePath = resolve(root, 'tests/fixtures/source-parity.json');
const profiles = ['balanced','talent','grinder','veteran'];
const scenarios = [
  {policy:'balanced', course:'balanced', choices:['job','gym','mobility','range','short','nine','rest']},
  {policy:'economy', course:'long', choices:['job','mobility','rest','range','short','fitting']},
  {policy:'course-first', course:'links', choices:['nine','twilight','job','rest','short','range']},
  {policy:'coaching', course:'precision', choices:['lesson','clinic','masterclass','range','short','job','rest']},
  {policy:'specialists', course:'short', choices:['range','short','nine','job','rest','mobility','lesson']},
  {policy:'recovery', course:'balanced', choices:['rest','mobility','gym','job','range','short']}
];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const bytesHash = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceDir = arg => resolve(arg || process.env.TIPWARS_REFERENCE || resolve(root,'.reference/TIPWars'));
const git = (dir,args) => execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim();

async function openReference(dir) {
  assert.equal(git(dir,['rev-parse','HEAD']),pin.sourceCommit,'TIPWars source SHA differs');
  assert.equal(git(dir,['status','--porcelain','--untracked-files=no']),'','TIPWars reference has tracked edits');
  for (const f of pin.files) {
    assert.equal(bytesHash(readFileSync(resolve(dir,f.path))),f.sha256,`Source file differs: ${f.path}`);
    assert.equal(bytesHash(readFileSync(resolve(vendor,f.path))),f.sha256,`Extracted file differs: ${f.path}`);
  }
  return import(pathToFileURL(resolve(dir,'src/rules.js')).href);
}

function findSeed(e,scenario,index) {
  for(let n=0;n<500;n++){
    const seed = `tiptour-v01a-${scenario.policy}-${index}-${n}`;
    if(e.championshipIntelligence(seed,30,'0.25.0').id===scenario.course)return seed;
  }
  throw Error('Coverage seed not found');
}

function apply(e,s,c) {
  if(c[0]==='d')return e.resolveDecision(s,c[1]);
  if(c[0]==='a')return e.performActivity(s,c[1],c[2]);
  if(c[0]==='e')return e.endDay(s);
  throw Error('Unknown verification command');
}

function run(e, spec, commands, peer) {
  let s=e.newCampaign(spec.seed,spec.profile,spec.version);
  let other=peer?.newCampaign(spec.seed,spec.profile,spec.version);
  const trace=createHash('sha256'), list=[];
  const counts={activities:0,decisions:0,days:0,focused:0,competition:0,lessons:0,course:0,work:0,recovery:0,external:0};
  const focusIds=new Set(), eventIds=new Set(), conditions=new Set();
  const check=()=>{
    assert.ok(e.validateSave(s),`Invalid state: ${spec.version} ${spec.profile} day ${s.day}`);
    if(peer){
      assert.deepEqual(other,s,'Source/extraction state mismatch');
      assert.equal(peer.validateSave(other),true);
    }
    trace.update(JSON.stringify(s)+'\n');
    eventIds.add(s.market.event.id);
    if(s.market.external)conditions.add(s.market.external.kind);
  };
  const execute=c=>{
    assert.equal(s.phase,'playing','Extra commands after completion');
    const before=s;
    s=apply(e,s,c);
    if(peer)other=apply(peer,other,c);
    list.push(c);
    if(c[0]==='a'){
      counts.activities++;
      if(c[2]){counts.focused++;focusIds.add(c[2]);}
      if(['lesson','clinic','masterclass','puttinglab','launchmonitor'].includes(c[1]))counts.lessons++;
      if(['nine','twilight'].includes(c[1]))counts.course++;
      if(['job','caddie','demo'].includes(c[1]))counts.work++;
      if(['rest','mobility'].includes(c[1]))counts.recovery++;
    } else if(c[0]==='d'){
      counts.decisions++;
      if(s.decisions.at(-1)?.result?.holes)counts.competition++;
    } else {
      counts.days++;
      if(before.market.external)counts.external++;
      // Test the original save shape after each committed virtual day, including results.
      s=JSON.parse(JSON.stringify(s));
      if(peer)other=JSON.parse(JSON.stringify(other));
    }
    check();
  };
  check();
  if(commands){
    for(const c of commands)execute(c);
  } else {
    const scenario=scenarios.find(x=>x.policy===spec.policy);
    while(s.phase==='playing'){
      const d=e.currentDecision(s);
      if(d&&!d.result){
        const preferred=spec.policy==='economy'?['help','decline','independent']:
          spec.policy==='recovery'?['recover','help','decline']:
          spec.policy==='course-first'?['enter','practice','meet','recover','train']:
          ['enter','meet','practice','recover','train','help'];
        const chosen=preferred.find(id=>d.options.some(o=>o.id===id)&&!e.decisionAvailability(s,id));
        if(chosen)execute(['d',chosen]);
      }
      const choices=scenario.choices;
      for(let i=0;i<4;i++){
        // Work when funds are scarce except recovery-first; otherwise rotate priority.
        let order=[...choices.slice((s.day+i)%choices.length),...choices.slice(0,(s.day+i)%choices.length)];
        if(spec.policy==='economy'&&s.money<360)order=['job','caddie','demo',...order];
        else if(s.money<70)order=['job','caddie','demo',...order];
        if(spec.policy==='recovery')order=s.fatigue>18||s.energy<55?['rest','mobility',...order]:order;
        if(spec.policy==='course-first')order=['nine','twilight',...order];
        if(spec.policy==='coaching')order=['lesson','clinic','masterclass','puttinglab','launchmonitor',...order];
        if(spec.policy==='specialists'){
          const focused=['range','short','nine'].flatMap(id=>(e.focusOptions(s,id)||[]).map(f=>[id,f.id]));
          const rotated=[...focused.slice((s.day+i)%Math.max(1,focused.length)),...focused.slice(0,(s.day+i)%Math.max(1,focused.length))];
          const f=rotated.find(([id,focus])=>!e.activityAvailability(s,id,focus));
          if(f&&s.money>=70){execute(['a',...f]);continue;}
        }
        const id=order.find(id=>!e.activityAvailability(s,id));
        if(!id)break;
        execute(['a',id]);
      }
      execute(['e']);
    }
  }
  assert.equal(s.phase,'complete');
  assert.equal(counts.days,30);
  assert.equal(s.history.length,30);
  const t=s.tournament;
  assert.equal(t.holes.length,36);
  assert.equal(t.holes.reduce((sum,h)=>sum+h.score,0),t.score);
  assert.equal(t.holes.reduce((sum,h)=>sum+h.par,0),t.par);
  assert.equal(t.relative,t.score-t.par);
  assert.equal(t.first+t.second,t.score);
  return {...spec,commands:list,traceSha256:trace.digest('hex'),finalSha256:digest(s),tournamentSha256:digest(t),
    score:t.score,relative:t.relative,first:t.first,second:t.second,counts,
    focusIds:[...focusIds].sort(),eventIds:[...eventIds].sort(),externalKinds:[...conditions].sort()};
}

function coverage(cases){
  const counts={};
  for(const c of cases)for(const [k,v] of Object.entries(c.counts))counts[k]=(counts[k]||0)+v;
  return {campaigns:cases.length,transitions:counts.activities+counts.decisions+counts.days,
    simulatedHoles:cases.length*36,counts,focusIds:[...new Set(cases.flatMap(c=>c.focusIds))].sort(),
    eventIds:[...new Set(cases.flatMap(c=>c.eventIds))].sort(),externalKinds:[...new Set(cases.flatMap(c=>c.externalKinds))].sort(),
    courses:[...new Set(cases.map(c=>c.course))].sort()};
}

function specs(e){
  return pin.ruleVersions.flatMap(version=>profiles.flatMap(profile=>scenarios.map((scenario,i)=>({
    version,profile,policy:scenario.policy,course:scenario.course,seed:findSeed(e,scenario,i)
  }))));
}
function description(c){return {version:c.version,profile:c.profile,policy:c.policy,course:c.course,seed:c.seed};}

function readFixture(){
  const f=JSON.parse(readFileSync(fixturePath,'utf8'));
  assert.equal(f.sourceCommit,pin.sourceCommit);
  assert.equal(f.schema,1);
  assert.deepEqual(f.cases.map(description),specs(extracted));
  assert.deepEqual(coverage(f.cases),f.coverage);
  return f;
}

export function verifyGolden(){
  const f=readFixture();
  for(const c of f.cases)assert.deepEqual(run(extracted,description(c),c.commands),c,`Golden mismatch: ${c.version}/${c.profile}/${c.policy}`);
  return f.coverage;
}

export async function compareSource(dir){
  const e=await openReference(sourceDir(dir));
  const f=readFixture();
  for(const c of f.cases){
    // Execute precisely the same original legal decisions on both engines in lockstep,
    // comparing the complete object after every single transition, not only final score.
    assert.deepEqual(run(e,description(c),c.commands,extracted),c,`Pinned source mismatch: ${c.version}/${c.profile}/${c.policy}`);
  }
  return f.coverage;
}

async function generate(dir){
  const e=await openReference(sourceDir(dir));
  const cases=specs(e).map(spec=>run(e,spec));
  const f={schema:1,sourceCommit:pin.sourceCommit,sourceAppVersion:pin.sourceAppVersion,coverage:coverage(cases),cases};
  // One compact line per campaign so the fixture is diffable without excessive whitespace.
  const header=JSON.stringify({...f,cases:undefined});
  writeFileSync(fixturePath,header.slice(0,-1)+',\n"cases":[\n'+cases.map(c=>JSON.stringify(c)).join(',\n')+'\n]}\n');
  return f.coverage;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const mode=process.argv[2];
  if(!['generate','verify','compare-source'].includes(mode))throw new Error('Use generate, verify, or compare-source [reference path]');
  const summary=mode==='generate'?await generate(process.argv[3]):mode==='compare-source'?await compareSource(process.argv[3]):verifyGolden();
  console.log(JSON.stringify({mode,...summary},null,2));
}
