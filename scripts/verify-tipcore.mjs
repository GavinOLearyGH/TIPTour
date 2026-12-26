import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=resolve(process.argv[2]||process.env.TIPCORE_REFERENCE||resolve(root,'.reference/TIPCore'));
const pin=JSON.parse(readFileSync(resolve(root,'vendor/tipcore-0.7.0/PIN.json'),'utf8'));
const git=args=>execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim();
assert.equal(git(['rev-parse','HEAD']),pin.sourceCommit);
assert.equal(git(['status','--porcelain','--untracked-files=no']),'');
execFileSync(process.execPath,[resolve(dir,'scripts/build.mjs')],{cwd:dir,stdio:'inherit'});
const manifest=JSON.parse(readFileSync(resolve(dir,'dist/bundle-manifest.json'),'utf8'));
for(const key of ['tipCoreVersion','registryVersion','activityStatusVersion','dailyTouchVersion','designSystemVersion','golfSymbolVersion'])
  assert.equal(manifest[key],pin[key],key);
for(const {path,sha256} of pin.files){
  assert.equal(manifest.sha256[path],sha256,path);
  assert.equal(createHash('sha256').update(readFileSync(resolve(root,'vendor/tipcore-0.7.0',path))).digest('hex'),sha256,path);
}
const designPin=JSON.parse(readFileSync(resolve(root,'vendor/tipcore-design-1.1.0/PIN.json'),'utf8'));
assert.equal(designPin.sourceCommit,pin.sourceCommit);
assert.equal(designPin.designSystemVersion,manifest.designSystemVersion);
for(const {path,sha256} of designPin.files){
  assert.equal(manifest.sha256[path],sha256,path);
  assert.equal(createHash('sha256').update(readFileSync(resolve(root,'vendor/tipcore-design-1.1.0',path))).digest('hex'),sha256,path);
}
const registry=JSON.parse(readFileSync(resolve(dir,'registry/products.json'),'utf8'));
assert.equal(registry.menuProductIds.length,9);
assert.ok(!registry.menuProductIds.includes('tiptour'));
assert.ok(!registry.products.some(p=>p.id==='tiptour'));
const activity=await import(pathToFileURL(resolve(dir,'activity/status-v1.mjs')).href);
const daily=await import(pathToFileURL(resolve(dir,'daily-touch/1.1.0/event.mjs')).href);
assert.equal(activity.ACTIVITY_VERSION,'1.2.0');
assert.ok(!activity.ACTIVITY_PRODUCTS.includes('tiptour'));
assert.deepEqual(daily.activityTypesFor('tiptour'),[]);
console.log('TIPCore 0.7.0 symbol/design/identity bundle hashes and inactive Tour registry / Activity Status / Daily Touch confirmed.');
