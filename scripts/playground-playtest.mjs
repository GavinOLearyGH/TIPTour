import assert from 'node:assert/strict';
import {HOLES,lieAt,distance} from '../playground/course.mjs';
import {start,prepare,play,depthForFraction} from '../playground/physics.mjs';
let n=0,penalties=0,greens=0,holed=0;
for(const h of HOLES)for(const scenario of ['tee','approach','bunker','putt']){
 const initial=start(h,scenario),p=prepare(h,initial);
 for(let i=1;i<=31;i++)for(const timing of [-1,-.55,-.12,0,.12,.55,1]){
  const s=play(h,initial,i/31,timing);n++;
  assert.deepEqual(s,play(h,initial,i/31,timing));assert.equal(s.last.lie,lieAt(h,s.last.finish));assert.ok(Number.isFinite(s.last.remaining)&&s.last.remaining>=0);assert.ok(s.last.flight.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)));assert.ok(s.last.roll.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)));
  if(s.last.penalty){penalties++;assert.deepEqual(s.ball,initial.ball);assert.equal(s.strokes,2)}else assert.equal(s.strokes,1);
  if(s.last.lie==='green')greens++;if(s.holed)holed++;
 }
}
assert.ok(penalties>0&&greens>0&&holed>0);
console.log('PASS: '+n+' deterministic shots across 12 starting positions; '+penalties+' genuine penalties, '+greens+' green finishes, '+holed+' holed shots.');
