// Seeded, context-aware and repetition-safe. No new player attribute;
// every selection is locked before the first stroke.
import {seedValue} from '../connection/world.mjs';
import {activeEvent} from './world.mjs';
import {DRILL_VERSION,drillsFor,drillById} from './drills.mjs';
import {FOCUS_SKILLS,currentPlan} from '../golfer-life/life.mjs';
const wind=['atlantic-head','northfell'],water=['glenmere','silverstrand','willowbank'],sand=['heather-ridge','atlantic-head'];
const preferred=(skill,location)=>skill==='drive'?(wind.includes(location)?'against-wind':water.includes(location)?'carry-challenge':'fairway-finder'):skill==='approach'?(water.includes(location)||location==='fernridge'?'guarded-green':wind.includes(location)?'distance-ladder':'pin-hunter'):skill==='touch'?(sand.includes(location)?'sand-save':location==='fernridge'?'the-escape':'chip-and-stop'):(wind.includes(location)?'reading-break':water.includes(location)?'lag-challenge':'inside-ten');
export function newGround(c){return {version:DRILL_VERSION,since:{season:c.season,event:c.event,session:c.period.sessions.length},active:null,inheritedTraining:c.phase==='training',history:[]}}
export function selectDrill(c,skill){
 const pool=drillsFor(skill);if(!pool.length)throw Error('Not a playable discipline.');
 const history=c.ground.history.filter(x=>x.skill===skill),recent=history.slice(-2).map(x=>x.drill),event=activeEvent(c),pref=preferred(skill,event.location);
 const candidates=pool.filter(d=>!recent.includes(d.id));
 const random=d=>seedValue(c.seed,'training-ground',DRILL_VERSION,c.season,c.event,c.period.sessions.length,skill,d.id);
 // Course preference wins often, never overrides the two-drill cooldown.
 const rank=d=>random(d)+(d.id===pref?0.6:0);
 const chosen=[...candidates].sort((a,b)=>rank(b)-rank(a)||a.id.localeCompare(b.id))[0];
 const variants=[0,1,2].map(i=>Math.floor(seedValue(c.seed,'training-ground',c.season,c.event,c.period.sessions.length,i,skill,chosen.id,'ball-config-v1')*3));
 if(variants.every(v=>v===variants[0]))variants[2]=(variants[2]+1)%3;
 return {version:DRILL_VERSION,drill:chosen.id,skill,tier:c.tier,variants};
}
export function recommendation(c){
 const p=currentPlan(c);
 if(p&&p.uses.length<4)return {skill:p.focus,reason:'Specialist focus'};
 const recent=c.ground.history.slice(-6),weak=[...FOCUS_SKILLS].filter(k=>c.skills[k]<90).sort((a,b)=>c.skills[a]-c.skills[b]||FOCUS_SKILLS.indexOf(a)-FOCUS_SKILLS.indexOf(b));
 if(!weak.length)return null;
 const repeat=recent.slice().reverse().find(x=>x.points<=3&&weak.includes(x.skill));
 if(repeat&&c.skills[repeat.skill]<=c.skills[weak[0]]+5)return {skill:repeat.skill,reason:'Build on recent practice'};
 const loc=activeEvent(c).location;
 const context=wind.includes(loc)?'drive':water.includes(loc)?'approach':sand.includes(loc)?'touch':null;
 if(context&&weak.includes(context)&&c.skills[context]<=c.skills[weak[0]]+5)return {skill:context,reason:'Prepare for the next course'};
 return {skill:weak[0],reason:'Develop your game'};
}
export const drillName=id=>drillById(id)?.name??null;
