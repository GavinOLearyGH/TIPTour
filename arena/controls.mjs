// TIPTour V0.2D interaction adapter. The tournament resolver remains V0.2C.
// Familiar nonlinear pull and repeating strike position are based on our own
// pinned TIPDaily Engine 0.1.0 controls.mjs / execution.mjs (see release notes).
import * as e from '../impact/engine.mjs';
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const CANCEL_DEPTH=.022;
export function pullFraction(depth,putting=false){depth=clamp(depth);return putting?depth:depth<=.42?.8*depth/.42:.8+.2*(depth-.42)/.58}
export function depthForFraction(fraction,putting=false){fraction=clamp(fraction);return putting?fraction:fraction<=.8?fraction*.42/.8:.42+(fraction-.8)*.58/.2}
export function prepareShot(h,ball,p){
 const plan=e.recommendedPlan(h,ball,p),prior=e.swingSpec(h,ball,p,plan),putting=prior.kind==='putt';
 // Keep the scoped putter/chipper range. Do not expose overdrive in this first
 // one-gesture arena: full pull is an ordinary full-capacity shot.
 const maxPower=prior.overdrive?1:prior.maxPower,target=clamp(plan.power/maxPower);
 const spec={...prior,overdrive:false,maxPower,target,putting,targetDepth:depthForFraction(target,putting),cycle:prior.kind==='drive'?1400:prior.kind==='approach'?1500:1700};
 return {plan,spec,club:e.clubOf(plan),lie:e.lieAt(h,ball)};
}
export function powerAtDepth(spec,depth){return pullFraction(depth,spec.putting)*spec.maxPower}
export function strikeRate(spec,depth){const p=powerAtDepth(spec,depth),x=clamp((p-.9)/.1);return 1+.1*x*x*(3-2*x)}
// Phase is accumulated in milliseconds rather than restarting on power edits.
// The same exact release timestamp is used by the visual needle and resolver.
export const newClock=now=>({at:now,elapsed:0});
export function advanceClock(clock,now,rate=1){const at=Math.max(clock.at,now);return {at,elapsed:clock.elapsed+(at-clock.at)*rate}}
export function strikePosition(elapsed,cycle=1400){return -Math.cos(Math.max(0,elapsed)*Math.PI*2/cycle)}
export function currentImpact(clock,spec){return spec.putting?0:strikePosition(clock.elapsed,spec.cycle)}
export function shotFromPull(plan,spec,depth,impact){
 const q=e.executeInput(plan,spec,pullFraction(depth,spec.putting),spec.putting?0:impact,0);
 return {...q,input:{...q.input,depth:clamp(depth),control:'arena',paceOnly:spec.putting}};
}
export function contactLabel(shot,profile,club,lie){
 if(shot.club==='putter')return 'Putt';
 const w=e.impactWindow(profile,club,lie,shot.power);
 return Math.abs(shot.timing)<=w*.22?'Perfect timing':Math.abs(shot.timing)<=w?'Clean strike':shot.timing<0?'Early release':'Late release';
}
