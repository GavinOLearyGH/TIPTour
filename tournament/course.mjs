// Fictional nine-hole Brackenwood routing for the tournament lab.
// Independent holes use the existing V0.2A yardage-book coordinate convention.
import {HOLES as FOUNDING} from '../lab/course.mjs';
const ellipse=(x,y,rx,ry)=>({x,y,rx,ry});
function hole({id,name,par,length,teeX=0,pinX=0,centres,widths,greenX=pinX-3,greenRX=19,greenRY=21,bunkers=[],water=[],wind,slope,description,layup}){
 const route=centres.map(([x,f])=>[x,Math.round(length*f)]);
 const points=[[teeX,16],...route.slice(0,-1),[greenX,length-20]];
 const fairway=[...points.map(([x,y],i)=>[x+widths[i],y]),...points.slice().reverse().map(([x,y],j)=>[x-widths[points.length-1-j],y])];
 return {id,name,par,length,tee:{x:teeX,y:0},pin:{x:pinX,y:length},green:ellipse(greenX,length-4,greenRX,greenRY),fairway,bunkers:bunkers.map(x=>ellipse(...x)),water:water.map(x=>ellipse(...x)),route:[...route.slice(0,-1),[greenX,length-4]],wind,slope,description,layup};
}
const slopes=[{x:.035,y:-.014},{x:-.045,y:.018},{x:.025,y:.024}];
export const HOLES=Object.freeze([
 ...FOUNDING.map((h,i)=>({...h,slope:slopes[i]})),
 hole({id:'ridge',name:'The Ridge',par:4,length:337,teeX:-9,pinX:-12,centres:[[2,.25],[22,.48],[10,.70],[-10,.95]],widths:[16,22,19,18,17],bunkers:[[40,168,11,22],[-26,317,10,14],[14,338,11,11]],wind:{x:-2.0,y:-.7},slope:{x:-.039,y:-.017},description:'A right-hand dogleg closes into a narrow green.'}),
 hole({id:'orchard',name:'Old Orchard',par:4,length:318,teeX:4,pinX:17,centres:[[-3,.23],[-21,.53],[0,.77],[14,.94]],widths:[15,22,20,21,17],water:[[31,205,20,27]],bunkers:[[-41,168,9,18],[31,299,11,13]],wind:{x:1.5,y:1.6},slope:{x:.043,y:.01},layup:{x:-4,y:264},description:'Water protects the right. A layup leaves a short wedge.'}),
 hole({id:'pond',name:'The Glass Pond',par:3,length:167,teeX:-4,pinX:-12,centres:[[-8,.27],[-20,.56],[-9,.80],[-9,.92]],widths:[13,15,15,16,17],greenX:-8,water:[[16,121,26,27]],bunkers:[[-30,164,9,14],[8,181,9,12]],wind:{x:2.4,y:-1.2},slope:{x:-.026,y:.029},description:'A long par three with water protecting the right.'}),
 hole({id:'long-acre',name:'Long Acre',par:5,length:465,teeX:6,pinX:-8,centres:[[17,.19],[10,.38],[-23,.61],[-12,.80],[-8,.96]],widths:[17,23,19,19,23,18],bunkers:[[36,155,10,17],[-42,291,10,19],[4,443,11,11]],water:[[31,341,22,31]],wind:{x:-1.3,y:1.4},slope:{x:.032,y:.023},layup:{x:-15,y:411},description:'Water guards the long approach. A layup leaves a short wedge.'}),
 hole({id:'oaks',name:'The Oaks',par:4,length:349,teeX:-12,pinX:6,centres:[[-10,.27],[-1,.5],[19,.75],[3,.94]],widths:[17,21,22,19,16],bunkers:[[-26,183,9,21],[38,257,11,18],[-14,334,10,12]],wind:{x:-1.8,y:-1.2},slope:{x:-.04,y:.02},description:'A broad fairway gives way to a protected green.'}),
 hole({id:'home',name:'Homeward',par:4,length:328,teeX:1,pinX:12,centres:[[5,.25],[-9,.48],[-4,.76],[9,.93]],widths:[18,23,20,18,16],water:[[29,271,18,21]],bunkers:[[-28,196,10,16],[28,326,11,12]],wind:{x:1.4,y:-1.0},slope:{x:.038,y:-.021},description:'A guarded finishing green and a final chance to score.'})
].map(h=>Object.freeze(h)));
export const PAR=HOLES.reduce((a,h)=>a+h.par,0);
