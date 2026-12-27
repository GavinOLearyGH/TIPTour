// New independent illustration/geometry revision. Preserve the original yardage,
// tee, pin, practice starts, fairway, green and water geometry. Only bunker
// shapes are revised here; the renderer and lie queries use the same polygons.
import {HOLES as original,add,mul,sub,v} from '../playground/course.mjs';
export * from '../playground/course.mjs';
function organic(poly,seed){
 const center=mul(poly.reduce((a,b)=>add(a,b),v(0,0)),1/poly.length);
 return poly.map((p,i)=>{
  const angle=i/poly.length*Math.PI*2;
  return add(center,mul(sub(p,center),1+.20*Math.cos(3*angle+seed)+.095*Math.sin(2*angle-seed*.7)));
 });
}
export const HOLES=Object.freeze(original.map((h,i)=>({
 ...h, geometryRevision:'rhythm-1',bunkers:h.bunkers.map((p,j)=>organic(p,i*1.35+j*1.7))
})));
export const holeById=id=>HOLES.find(h=>h.id===id);
