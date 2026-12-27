import test from 'node:test';
import assert from 'node:assert/strict';
import {HOLES as previous} from '../rhythm/course.mjs';
import {HOLES,TOUR_HOLES,lieAt} from '../ropes/course.mjs';
import {newRound,advance,playOpportunity,board} from '../ropes/round.mjs';
import {start,prepare,play,ZONES} from '../rhythm/model.mjs';
import {journey} from '../scripts/ropes-playtest.mjs';
test('original three holes unchanged, two authored parkland holes physically playable',()=>{
 assert.deepEqual(HOLES.slice(0,3),previous);assert.equal(new Set(TOUR_HOLES.map(h=>h.id)).size,3);
 for(const h of TOUR_HOLES){assert.equal(h.biome,'Parkland');assert.equal(lieAt(h,h.tee),'tee');assert.equal(lieAt(h,h.pin),'green');let s=start(h);for(let i=0;i<10&&!s.holed;i++)s=play(h,s,0);assert.ok(s.holed,h.hole)}
});
test('deterministic broadcast and exact shared-engine strokes',()=>{
 assert.deepEqual(journey('A'),journey('A'));assert.notDeepEqual(journey('A').field,journey('B').field);
 for(const profile of ['amateur','developing','professional'])for(const pressure of ['competition','championship'])journey(profile+pressure,.3,profile,pressure);
});
test('no duplicate release or score mutation before hole completed',()=>{
 const r=newRound('guard'),opp=advance(r);assert.equal(opp.phase,'opportunity');assert.equal(advance(opp),opp);assert.equal(playOpportunity(r,0),r);
 const done=playOpportunity(opp,0);assert.equal(playOpportunity(done,0),done);assert.equal(advance(done),done);assert.deepEqual(board(opp),board(done));assert.equal(done.shots.length,1);
});
test('same fixed timing zone and distinct amateur/professional and recovery rhythms',()=>{
 const h=TOUR_HOLES[0],a=prepare(h,start(h,'tee','amateur','competition')),b=prepare(h,start(h,'tee','professional','competition')),c=prepare(h,start(h,'bunker','amateur','competition'));
 assert.equal(a.window,ZONES.gold);assert.equal(b.window,a.window);assert.ok(b.cycle>a.cycle*1.35);assert.ok(c.cycle<a.cycle);
});
test('poor strikes cost more and follow-up opportunities occur',()=>{let good=0,bad=0,follow=0;for(let seed=0;seed<12;seed++){const a=journey(seed,0),b=journey(seed,.95);good+=a.card.reduce((n,s)=>n+s,0);bad+=b.card.reduce((n,s)=>n+s,0);follow+=b.followUsed?1:0}assert.ok(bad>good);assert.ok(follow>0)});
