// A presentation-only camera. All coordinates come from the existing resolver.
import {distance,lieAt} from '../impact/shots.mjs';
import {flightSample} from '../impact/map.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
export function perspective(h,ball,club){
 return club==='putter'?'green':lieAt(h,ball)==='tee'?'tee':distance(ball,h.pin)<=65?'short':'approach';
}
export function makeCamera(h,ball,target,w,ht,kind,shot=null){
 const angle=Math.atan2(target.y-ball.y,target.x-ball.x),fx=Math.cos(angle),fy=Math.sin(angle),rx=fy,ry=-fx;
 const aspect=kind==='green'?.88:kind==='tee'?.60:.73;
 const local=q=>({u:(q.x-ball.x)*rx+(q.y-ball.y)*ry,v:(q.x-ball.x)*fx+(q.y-ball.y)*fy});
 const putt=kind==='green',near=putt||distance(ball,h.pin)<=distance(ball,target)*1.22+12;
 const pad=Math.min(22,ht*.14,w*.09),top=Math.min(40,ht*.25),availW=w-2*pad,availH=ht-top-pad;
 const fit=(points,minW,minH,margin)=>{
   const pos=points.map(local),u0=Math.min(...pos.map(p=>p.u)),u1=Math.max(...pos.map(p=>p.u)),v0=Math.min(...pos.map(p=>p.v)),v1=Math.max(...pos.map(p=>p.v));
   return {u:(u0+u1)/2,v:(v0+v1)/2,scale:Math.min(availW/Math.max(minW,u1-u0+margin*2),availH/(Math.max(minH,v1-v0+margin*2)*aspect))};
 };
 const initial=fit([ball,target,...(near?[h.pin]:[])],putt?6:kind==='tee'?125:kind==='short'?26:75,putt?6:kind==='tee'?65:24,putt?1:kind==='tee'?14:8);
 const end=shot?.landing||target, close=distance(end,h.pin)<(putt?12:34),finalPoints=[end,...(close?[h.pin]:[])];
 const final=fit(finalPoints,putt?4.5:kind==='tee'?55:30,putt?4.5:kind==='tee'?42:24,putt?.9:7);
 const heightScale=clamp(ht/285,.25,1.05);
 function frame(t=0){
   const s=shot?flightSample(shot,t):null,progress=shot?ease((t-.08)/.92):0;
   // Slide from wide setup toward the actual resting position. The ball's
   // projected position is constrained inside the safe frame at every sample.
   let scale=shot?mix(initial.scale,Math.min(final.scale,initial.scale*(putt?1.65:2.75)),progress):initial.scale;
   let u=mix(initial.u,final.u,progress),v=mix(initial.v,final.v,progress);
   const yCenter=ht/2+(top-pad)/2;
   if(s){
     const p=local(s.point),z=s.z*heightScale;
     if(t>0){
       const focus=close&&t>.70?[s.point,h.pin]:[s.point];
       const bounds=fit(focus,0,0,0.01);scale=Math.min(scale,bounds.scale);
     }
     const lowU=p.u-(w/2-pad)/scale,highU=p.u+(w/2-pad)/scale;
     u=clamp(u,lowU,highU);
     v=clamp(v,p.v+(top+z-yCenter)/(scale*aspect),p.v+(ht-pad+z-yCenter)/(scale*aspect));
     if(close&&t>.70){
       const f=local(h.pin);u=clamp(u,f.u-(w/2-pad)/scale,f.u+(w/2-pad)/scale);
       v=clamp(v,f.v+(top-yCenter)/(scale*aspect),f.v+(ht-pad-yCenter)/(scale*aspect));
     }
   }
   const project=q=>{const p=local(q);return {x:w/2+(p.u-u)*scale,y:yCenter-(p.v-v)*scale*aspect}};
   return {project,scale,aspect,u,v,yCenter,heightScale,local,angle};
 }
 // Rasterize the full camera sweep once, with enough overscan for all frames.
 // Its world transform is also used for the live trajectory and flag.
 const frames=Array.from({length:shot?65:1},(_,i)=>frame(i/64));
 const loU=Math.min(...frames.map(f=>f.u-w/2/f.scale)),hiU=Math.max(...frames.map(f=>f.u+w/2/f.scale));
 const loV=Math.min(...frames.map(f=>f.v-(ht-f.yCenter)/(f.scale*aspect))),hiV=Math.max(...frames.map(f=>f.v+f.yCenter/(f.scale*aspect)));
 const rasterScale=Math.min(Math.max(...frames.map(f=>f.scale)),1800/(hiU-loU),1800/((hiV-loV)*aspect));
 const margin=12/rasterScale,rasterWidth=Math.ceil((hiU-loU+margin*2)*rasterScale),rasterHeight=Math.ceil((hiV-loV+margin*2)*rasterScale*aspect);
 const raster={scale:rasterScale,aspect,project:q=>{const p=local(q);return {x:(p.u-loU+margin)*rasterScale,y:(hiV+margin-p.v)*rasterScale*aspect}},width:rasterWidth,height:rasterHeight};
 const origin={u:loU-margin,v:hiV+margin};
 function crop(f){return {x:(f.u-w/2/f.scale-origin.u)*rasterScale,y:(origin.v-f.v-f.yCenter/(f.scale*aspect))*rasterScale*aspect,width:w*rasterScale/f.scale,height:ht*rasterScale/f.scale}}
 return {frame,raster,crop,initial};
}
