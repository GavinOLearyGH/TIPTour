import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {newCareer,applyCommand,decodeCareer,encodeCareer} from '../src/career.mjs';
import {ACTIVITY_CATALOG,STARTING_PROFILES} from '../src/engine.mjs';
import {MENTOR,BACKGROUNDS,firstTeeStage,firstTeeAdvice,debutReflection} from '../src/first-tee.mjs';
const old=JSON.parse(readFileSync(new URL('./fixtures/v01b-careers.json',import.meta.url),'utf8'));
test('V0.1B saves replay byte-identical full states across six career milestones',()=>{
  assert.equal(old.source,'4146bfdc089b8b4bbe25bf874434cf25e0ff85ca');
  for(const {label,save,stateHash} of old.fixtures){
    const c=decodeCareer(save);
    assert.equal(createHash('sha256').update(JSON.stringify(c)).digest('hex'),stateHash,label);
    assert.equal(encodeCareer(c),save,label);
  }
});
test('playing backgrounds map only to original existing profiles and do not change starting values',()=>{
  assert.equal(MENTOR.club,'Brackenwood Golf Park');
  assert.deepEqual(Object.keys(BACKGROUNDS).sort(),STARTING_PROFILES.map(p=>p.id).sort());
  for(const profile of STARTING_PROFILES){
    const c=newCareer({name:'Test Golfer',profile:profile.id,seed:'opening'});
    const raw=encodeCareer(c);
    assert.deepEqual(c.commands,[]);assert.equal(firstTeeStage(c),'preparation');
    assert.ok(firstTeeAdvice(c).activities.every(id=>ACTIVITY_CATALOG.some(a=>a.id===id)));
    assert.equal(encodeCareer(c),raw);
  }
});
test('guidance follows existing day and condition without changing resources or commands',()=>{
  let c=newCareer({name:'Test Golfer',profile:'balanced',seed:'opening'});
  const before=structuredClone(c),raw=encodeCareer(c);
  assert.deepEqual(firstTeeAdvice(c).activities,['range','job','rest']);
  assert.deepEqual(c,before);assert.equal(encodeCareer(c),raw);
  assert.match(firstTeeAdvice({...c,game:{...c.game,energy:20}}).note,/recovery/i);
  assert.match(firstTeeAdvice({...c,game:{...c.game,time:0}}).note,/available hours/i);
  c=applyCommand(c,{type:'advance'});assert.equal(firstTeeAdvice(c).day,2);
  assert.deepEqual(firstTeeAdvice(c).activities,['nine','short','rest']);
  c=applyCommand(c,{type:'advance'});assert.equal(firstTeeAdvice(c).day,3);
  assert.deepEqual(firstTeeAdvice(c).activities,['rest','short','range']);
  c=applyCommand(c,{type:'advance'});assert.equal(firstTeeStage(c),'debut');
  assert.equal(firstTeeAdvice(c),null);
  const player=c.results[0].leaderboard.find(r=>r.id==='player'),r=debutReflection(c),saved=encodeCareer(c);
  assert.equal(r.prize,player.prize);assert.equal(r.points,player.points);assert.equal(r.place,player.place);
  assert.equal(encodeCareer(c),saved);
  c=applyCommand(c,{type:'continue'});assert.equal(firstTeeStage(c),null);assert.equal(debutReflection(c),null);
});
test('resuming existing later careers never reopens tutorial or adds an invitation or reward',()=>{
  for(const f of old.fixtures.slice(3)){
    const c=decodeCareer(f.save),raw=encodeCareer(c);
    assert.equal(firstTeeStage(c),null,f.label);assert.equal(firstTeeAdvice(c),null);assert.equal(debutReflection(c),null);
    assert.equal(encodeCareer(c),raw);
  }
});
