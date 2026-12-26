import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {buildPreview,previewFiles} from '../scripts/build-preview.mjs';
function list(dir,prefix=''){return readdirSync(dir).flatMap(f=>statSync(join(dir,f)).isDirectory()?list(join(dir,f),prefix+f+'/'):[prefix+f]).sort()}
test('isolated Pages build publishes exact allowlist and no legacy weekly modules, tests, secrets or source checkouts',()=>{
  const dir=mkdtempSync(join(tmpdir(),'tiptour-test-'));
  try{buildPreview(dir);assert.deepEqual(list(dir),[...previewFiles,'.nojekyll'].sort());
    assert.ok(!previewFiles.some(f=>/weekly|\.reference|tests\/|PIN\.json|decision-feedback|campaign-review|results-view|registry/.test(f)));
    for(const f of previewFiles)assert.deepEqual(readFileSync(resolve(dir,f)),readFileSync(new URL('../'+f,import.meta.url)));
  }finally{rmSync(dir,{recursive:true,force:true})}
});
test('TIPCore design and identity files remain byte-pinned to the original release',()=>{
  const root=new URL('../vendor/tipcore-design-1.1.0/',import.meta.url);
  const p=JSON.parse(readFileSync(new URL('PIN.json',root)));
  assert.equal(p.sourceCommit,'569e313b644cc4486080ccee0699d2e4a7da4121');
  assert.equal(p.designSystemVersion,'1.1.0');
  for(const f of p.files)assert.equal(createHash('sha256').update(readFileSync(new URL(f.path,root))).digest('hex'),f.sha256);
});
