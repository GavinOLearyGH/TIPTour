// V0.6A.4: bounded, earned strike tolerance; no changes to sweep periods.
import {ZONES} from '../rhythm/model.mjs';
export const STRIKE_VERSION='1.0.0';
export const START_SKILLS=Object.freeze({drive:44,approach:42,touch:45,putt:48});
export function strikeZones(skills,skill){
 if(!skills||!Object.hasOwn(START_SKILLS,skill))return ZONES;
 const start=START_SKILLS[skill],value=skills[skill];
 if(!Number.isFinite(value))throw Error('Invalid strike skill');
 const progress=Math.max(0,Math.min(1,(value-start)/(90-start)));
 const gold=Math.round((.08+.02*progress)*10000)/10000;
 return {gold,green:Math.round((gold+.12)*10000)/10000,amber:ZONES.amber};
}
export function withZones(spec,zones){return {...spec,window:zones.gold,zones}}
export function zoneSpans(z){
 const widths=[(1-z.amber)/2,(z.amber-z.green)/2,(z.green-z.gold)/2,z.gold,(z.green-z.gold)/2,(z.amber-z.green)/2,(1-z.amber)/2],names=['red','amber','green','gold','green','amber','red'];
 return widths.map((v,i)=>'<span class="zone '+names[i]+'" style="width:'+(v*100)+'%"></span>').join('');
}
// Use the input event time when it shares the performance time origin.
// Avoid grading from the last drawn frame, especially on 60Hz touchscreens.
export function inputTime(event,now=performance.now()){
 const t=event?.timeStamp;
 return Number.isFinite(t)&&t>0&&t<=now&&now-t<1000?t:now;
}
