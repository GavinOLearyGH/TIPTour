import * as prior from '../career-director/facilities.mjs';
export * from '../career-director/facilities.mjs';
// Strike classification is authoritative; the existing physics, lie, roll,
// landing and objective remain unchanged, even when they differ from timing.
export function outcome(c,index,impact){
 const old=prior.outcome(c,index,impact);
 if(c.practiceStandard?.inheritedTraining)return old;
 return {...old,points:old.resolved.last.quality==='gold'?3:0};
}
