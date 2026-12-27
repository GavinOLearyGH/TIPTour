import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../golfer/model.mjs';
import * as s from '../golfer/storage.mjs';
const start=()=>m.createGolfer('Gavin O’Leary','golfer-tests');
test('a golfer starts at a club with a starter bag and usable resources',()=>{
 const c=start();assert.equal(c.name,'Gavin O’Leary');assert.equal(c.phase,'home');assert.equal(c.season,1);assert.equal(c.event,0);assert.equal(c.credits,200);assert.equal(m.SKILLS.length,5);assert.ok(Object.values(c.bag).every(x=>x===0));assert.equal(m.activeEvent(c).name,'Brackenwood Amateur Open');assert.throws(()=>m.createGolfer('','test'));assert.equal(m.ability(c),42);
});
test('individual practice and coaching improve abilities and consume meaningful resources',()=>{
 const c=start(),a=m.develop(c,'practice','putt'),b=m.develop(a,'coach','craft');
 assert.ok(a.skills.putt>c.skills.putt);assert.equal(a.energy,69);assert.equal(a.credits,c.credits);assert.equal(b.energy,57);assert.equal(b.credits,140);assert.ok(b.skills.craft>c.skills.craft);assert.equal(b.coach,4);
 assert.ok(m.available(b,'practice','drive'));const d=m.develop(b,'practice','drive');assert.equal(d.period.sessions.length,3);assert.ok(d.energy>=m.ENERGY_RESERVE);assert.throws(()=>m.develop({...c,credits:0},'coach','craft'));assert.throws(()=>m.develop({...c,energy:5},'practice','putt'));assert.ok(m.profile(b).composure>m.profile({...b,skills:c.skills}).composure);
});
test('recovery is useful once per event, does not prevent training or create farming loops',()=>{
 const c=m.develop(start(),'practice','drive'),a=m.recover(c);assert.equal(a.energy,97);assert.throws(()=>m.recover(a));assert.ok(m.available(a,'practice','putt'));assert.ok(m.profile(a).drive>m.profile(c).drive);
});
test('bag purchases change effective skill, not permanent ability',()=>{
 const c=start(),a=m.buy(c,'driver');assert.equal(a.credits,80);assert.equal(a.bag.driver,1);assert.equal(m.ability(a),m.ability(c));assert.equal(m.profile(a).drive-m.profile(c).drive,3);assert.throws(()=>m.buy(a,'driver'));assert.throws(()=>m.buy(a,'irons'));assert.ok(m.available(a,'rest'));
});
test('seeded round simulation gives actual cards, earned points and rewards once',()=>{
 const c=start(),a=m.simulate(c),b=m.simulate(c);assert.deepEqual(a,b);assert.equal(a.phase,'result');assert.equal(a.result.card.length,9);assert.equal(a.result.board.length,8);assert.equal(a.result.score,a.result.card.reduce((n,h)=>n+h.strokes-h.par,0));assert.equal(a.credits,c.credits+a.result.credits);assert.equal(a.energy,c.energy-12);assert.equal(a.result.simulated,true);assert.throws(()=>m.simulate(a));assert.throws(()=>m.develop(a,'practice','drive'));const home=m.returnHome(a);assert.equal(home.phase,'home');assert.equal(home.event,1);assert.equal(home.results.length,1);assert.equal(home.credits,a.credits);assert.throws(()=>m.returnHome(home));
});
test('season end returns to golfer with career state and independently earned invitation',()=>{
 let c=m.buy(m.develop(start(),'practice','touch'),'putter');for(let i=0;i<8;i++){c=m.returnHome(m.simulate(c));assert.equal(c.results.length,i+1)}assert.equal(c.phase,'season');assert.equal(c.seasons.length,1);const summary=c.seasons[0],next=m.nextSeason(c,'local');assert.equal(next.season,2);assert.equal(next.event,0);assert.deepEqual(next.skills,c.skills);assert.deepEqual(next.bag,c.bag);assert.equal(next.credits,c.credits);assert.deepEqual(next.results,c.results);assert.equal(next.energy>=85,true);assert.equal(next.period.sessions.length,0);
 if(summary.promoted)assert.equal(m.nextSeason(c,'regional').tier,'regional');else assert.throws(()=>m.nextSeason(c,'regional'));assert.throws(()=>m.nextSeason(next,'regional'));
});
test('storage isolates new career and rejects corrupt concurrent writes',()=>{
 const map=new Map([['tiptour.career.v3a','old'],['tipwars','keep']]),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const c=start(),raw=s.commit(store,c,null);assert.deepEqual(s.read(store).career,c);assert.throws(()=>s.commit(store,c,null));assert.throws(()=>s.decode(JSON.stringify({...c,credits:-1})));assert.throws(()=>s.decode(JSON.stringify({...c,phase:'season'})));s.reset(store,raw);assert.equal(s.read(store).status,'empty');assert.equal(map.get('tiptour.career.v3a'),'old');assert.equal(map.get('tipwars'),'keep');
});

test('energy and diminishing gains govern extended training, without a fixed two-session cap',()=>{
 let c=start();c=m.recover(c);const first=m.develop(c,'practice','putt');const second=m.develop(first,'practice','putt');let d=m.develop(second,'practice','putt');assert.ok(d.period.sessions[2].gain<first.period.sessions[0].gain);assert.ok(d.period.sessions[2].gain<second.period.sessions[1].gain);while(m.available(d,'practice','putt'))d=m.develop(d,'practice','putt');assert.ok(d.period.sessions.length>2);assert.ok(d.energy>=m.ENERGY_RESERVE);assert.throws(()=>m.develop(d,'practice','putt'));assert.throws(()=>m.recover(d));
});
test('career level derives from results and unlocks non-stacking equipment tiers',()=>{
 const c=start(),starter=m.buy(c,'putter');assert.equal(m.careerLevel(c).level,1);assert.equal(m.careerLevel(c).xp,0);assert.equal(m.nextUpgrade(starter,m.BAG[3]).level,3);assert.equal(m.available({...starter,credits:9999},'buy','putter'),false);
 let d=starter;
 for(let event=0;event<24&&m.careerLevel(d).level<3;event++){d=m.returnHome(m.simulate(d));if(d.phase==='season')d=m.nextSeason(d,d.tier)}
 assert.ok(m.careerLevel(d).level>=3);assert.equal(m.careerLevel(d).xp,d.results.reduce((n,r)=>n+m.rewardXP(r),0));const cash={...d,credits:1000},up=m.buy(cash,'putter');assert.equal(up.bag.putter,2);assert.equal(m.profile(up).putt-m.profile(cash).putt,2);assert.equal(m.ability(up),m.ability(cash));assert.equal(m.nextUpgrade(up,m.BAG[3]).level,5);assert.equal(m.available(up,'buy','putter'),false);
});
test('V0.4A local career is a compatible subset and retains exact data on V0.4B read',()=>{
 const c=m.buy(m.develop(start(),'practice','drive'),'putter'),old={...c,version:'0.4A.0'};assert.deepEqual(s.decode(JSON.stringify(old)),c);
});
test('coach relationship unlocks an earned development benefit',()=>{
 const c={...start(),coach:20},old=m.coachingCost(start());assert.equal(old,60);assert.equal(m.coachingCost(c),50);const a=m.develop(c,'coach','putt');assert.equal(a.credits,c.credits-50);assert.equal(a.energy,c.energy-12);assert.equal(a.coach,24);
});
