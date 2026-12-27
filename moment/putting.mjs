// Player-owned start line and pace; the preserved resolver still computes
// actual curve, dispersion, speed and cup capture. No preview of the solution.
import {prepareShot,shotFromPull} from '../arena/controls.mjs';
import {distance,puttingRead} from '../impact/shots.mjs';
export const AIM_LIMIT=18,AIM_STEP=2;
export const clampAim=n=>Math.min(AIM_LIMIT,Math.max(-AIM_LIMIT,n));
export function aimLabel(offset){return offset===0?'At cup':Math.abs(offset)+'° '+(offset<0?'left':'right')}
export function momentSetup(h,ball,profile,offset=0){
 const a=prepareShot(h,ball,profile);
 if(!a.spec.putting)return a;
 return {...a,plan:{...a.plan,angle:Math.atan2(h.pin.y-ball.y,h.pin.x-ball.x)-clampAim(offset)*Math.PI/180},read:puttingRead(h,ball)};
}
export function puttLine(h,ball,offset=0){
 const angle=Math.atan2(h.pin.y-ball.y,h.pin.x-ball.x)-clampAim(offset)*Math.PI/180,d=distance(ball,h.pin);
 return {x:ball.x+Math.cos(angle)*d,y:ball.y+Math.sin(angle)*d};
}
export function momentInput(prepared,depth,impact){return shotFromPull(prepared.plan,prepared.spec,depth,impact)}
export function puttMiss(h,shot){
 if(shot.holed||shot.penalty)return '';
 const a=shot.from,b=shot.landing,dx=h.pin.x-a.x,dy=h.pin.y-a.y,d=Math.hypot(dx,dy)||1;
 const x=b.x-h.pin.x,y=b.y-h.pin.y,along=(x*dx+y*dy)/d,side=(x*dy-y*dx)/d;
 const f=n=>Math.max(1,Math.round(Math.abs(n)*3))+' ft';
 const pieces=[];if(Math.abs(along)>.3)pieces.push(f(along)+(along<0?' short':' past'));
 if(Math.abs(side)>.3)pieces.push(f(side)+(side<0?' left':' right'));
 return pieces.length?'Finished '+pieces.join(' · ')+'.':'Just beside the cup.';
}
