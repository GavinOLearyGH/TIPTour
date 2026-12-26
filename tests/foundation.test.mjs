import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as e from '../src/engine.mjs';
import * as identity from '../src/identity.mjs';
import { GOLF_SYMBOL_VERSION, GOLF_SYMBOLS, validateGolfSymbolCatalog, getGolfSymbol } from '../vendor/tipcore-0.7.0/golf-symbols/1.0.0/index.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(resolve(root,p));
const json=p=>JSON.parse(read(p));
const vend='vendor/tipwars-engine-0.1.0';
const core='vendor/tipcore-0.7.0';
function walk(dir,base=''){
  return readdirSync(dir).flatMap(name=>{
    const next=resolve(dir,name), path=base+name;
    return statSync(next).isDirectory()?walk(next,path+'/'):[path];
  }).sort();
}
function checkPin(folder){
  const pin=json(folder+'/PIN.json');
  assert.deepEqual(walk(resolve(root,folder)).filter(p=>p!=='PIN.json'),pin.files.map(f=>f.path).sort());
  for(const {path,sha256} of pin.files)assert.equal(createHash('sha256').update(read(folder+'/'+path)).digest('hex'),sha256,path);
  return pin;
}
test('source and TIPCore bundle pins cover every vendored byte',()=>{
  const p=checkPin(vend),c=checkPin(core);
  assert.equal(p.sourceCommit,'bf6f552d6d4ed3c7dcf5ac8093a2eac9f178741a');
  assert.equal(p.sourceAppVersion,'0.26.3');
  assert.equal(p.defaultRulesVersion,e.VERSION);
  assert.equal(p.engineVersion,e.EXTRACTED_ENGINE_VERSION);
  assert.equal(p.ruleVersions.length,13);
  assert.equal(c.sourceCommit,'569e313b644cc4486080ccee0699d2e4a7da4121');
  assert.equal(c.tipCoreVersion,'0.7.0');
  assert.equal(c.registryVersion,'2.0.0');
  assert.equal(c.activityStatusVersion,'1.2.0');
  assert.equal(c.dailyTouchVersion,'1.1.0');
});
test('runtime entry point has only the audited headless simulation dependency closure',()=>{
  const pin=json(vend+'/PIN.json');
  const expected=new Set(pin.files.filter(f=>f.role==='simulation').map(f=>resolve(root,vend,f.path)));
  const visited=new Set(),entry=resolve(root,'src/engine.mjs');
  function visit(file){
    if(visited.has(file))return;visited.add(file);
    if(file!==entry)assert.ok(expected.has(file),`Unapproved import: ${file}`);
    const body=readFileSync(file,'utf8');
    assert.doesNotMatch(body,/\b(?:localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|WebSocket|document|window)\b/,`Side effects: ${file}`);
    for(const m of body.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)){
      assert.ok(m[1].startsWith('.'));
      visit(resolve(dirname(file),m[1].split('?')[0]));
    }
  }
  visit(entry);visited.delete(entry);
  assert.deepEqual([...visited].sort(),[...expected].sort());
});
test('engine is usable with storage, document and networking unavailable; no legacy save access',()=>{
  const entry=new URL('../src/engine.mjs',import.meta.url).href;
  execFileSync(process.execPath,['--input-type=module','-e',`
    for(const k of ['localStorage','sessionStorage','indexedDB','document','window','fetch','XMLHttpRequest','WebSocket'])
      Object.defineProperty(globalThis,k,{configurable:true,get(){throw Error('Access to '+k)}});
    const e=await import(${JSON.stringify(entry)});
    let s=e.newCampaign('isolation','balanced');
    const a=e.ACTIVITY_CATALOG.find(a=>!e.activityAvailability(s,a.id));
    s=e.performActivity(s,a.id);s=e.endDay(s);
    if(!e.validateSave(s)||s.day!==2)throw Error('Invalid isolated simulation');
  `],{stdio:'pipe'});
  assert.equal(identity.PROPOSED_PRODUCT_ID,'tiptour');
  assert.equal(identity.SAVE_NAMESPACE,'tiptour.');
  assert.equal(identity.CAREER_SAVE_KEY,'tiptour.career.v1');
  assert.ok(Object.values(identity.RUNTIME_INTEGRATIONS).every(v=>v===false));
});
test('Golf Symbol Library is pinned and retains canonical semantics without affecting gameplay',()=>{
  const c=json(core+'/golf-symbols/1.0.0/catalog.json');
  assert.equal(GOLF_SYMBOL_VERSION,'1.0.0');
  assert.deepEqual(validateGolfSymbolCatalog(c),[]);
  assert.deepEqual(c.symbols,GOLF_SYMBOLS);
  assert.equal(GOLF_SYMBOLS.length,10);
  assert.equal(getGolfSymbol('putt').label,'One Putt');
  assert.equal(getGolfSymbol('fairway').glyph,getGolfSymbol('rough').glyph);
  assert.notEqual(getGolfSymbol('fairway').category,getGolfSymbol('rough').category);
  assert.equal(getGolfSymbol('tee').origin,'lab-proposal');
  assert.equal(getGolfSymbol('not-a-symbol'),null);
});
