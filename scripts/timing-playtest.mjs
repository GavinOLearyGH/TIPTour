import assert from 'node:assert/strict';
import {HOLES,lieAt,distance} from '../playground/course.mjs';
import {PROFILES,PRESSURES,SCENARIOS,ZONES,start,prepare,play,grade} from '../timing/model.mjs';
let n=0,penalties=0,holed=0,greens=0,completed=0;const grades={gold:0,green:0,amber:0,red:0},cadences={};
for(const h of HOLES)for(const sc of Object.keys(SCENARIOS))for(const p of Object.keys(PROFILES))for(const q of Object.keys(PRESSURES)){
 const initial=start(h,sc,p,q),spec=prepare(h,initial);assert.equal(spec.window,ZONES.gold);
 const key=p+' '+q;const bounds=cadences[key]??{min:Infinity,max:0};bounds.min=Math.min(bounds.min,spec.cycle);bounds.max=Math.max(bounds.max,spec.cycle);cadences[key]=bounds;
 const positions=sc==='putt'?[initial,play(h,initial,0)]:[initial];
 for(const position of positions)for(let i=-20;i<=20;i++){
  const impact=i/20,s=play(h,position,impact);n++;grades[s.last.quality]++;assert.deepEqual(s,play(h,position,impact));assert.equal(s.last.lie,lieAt(h,s.last.finish));assert.equal(s.last.quality,grade(impact));assert.ok(s.last.flight.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)));assert.ok(s.last.roll.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)));
  if(s.last.penalty){penalties++;assert.deepEqual(s.ball,position.ball);assert.equal(s.strokes,position.strokes+2)}else assert.equal(s.strokes,position.strokes+1);
  if(s.last.lie==='green')greens++;if(s.holed)holed++;
 }
 let state=initial;for(let i=0;i<10&&!state.holed;i++)state=play(h,state,0);assert.ok(state.holed);completed++;
}
assert.ok(penalties>0&&greens>0&&holed>0&&completed===108);
console.log('PASS: '+n+' deterministic releases, '+penalties+' actual penalties, '+greens+' green finishes, '+holed+' holed strikes; '+completed+' completed gold-sequence journeys.');
console.log('Fixed zone grades',JSON.stringify(grades),'cycle ranges (ms)',JSON.stringify(cadences));
