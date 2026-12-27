// Perspective stage over the already-tested camera and the same world geometry.
// The monotonic ground warp is applied to terrain, flag, target and shot
// samples alike. A low horizon and narrowing depth suggest an illustrated
// playing position, not a newly simulated elevation or obstruction.
import {makeCamera as overhead,perspective} from '../theatre/camera.mjs';
export {perspective};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const settings={tee:{horizon:.19,k:2.75,far:.43},approach:{horizon:.15,k:2.35,far:.49},short:{horizon:.11,k:1.85,far:.58},green:{horizon:0,k:1.45,far:.71}};
export function stageProjection(w,h,kind){
 const {horizon,k,far}=settings[kind]||settings.approach,top=h*horizon,ground=h-top;
 // Convex rational map: distant turf compresses and near turf expands.
 function depth(t){if(t<0)return t/k;if(t>1)return 1+(t-1)*k;return t/(k-(k-1)*t)}
 function inverse(v){return v*k/(1+v*(k-1))}
 function widthFactor(t){return far+(1-far)*clamp(depth(t),0,1)}
 function warp(p){const t=p.y/h;return {x:w/2+(p.x-w/2)*widthFactor(t),y:top+ground*depth(t)}}
 return {top,ground,far,depth,inverse,widthFactor,warp};
}
export function makeCamera(h,ball,target,w,ht,kind,shot=null){
 const cam=overhead(h,ball,target,w,ht,kind,shot),stage=stageProjection(w,ht,kind);
 // To fill the whole foreground, the source raster needs a little more
 // horizontal overscan than the previous overhead view. The world geometry
 // and actual camera fit remain unchanged; rendering uses exact transforms.
 function frame(t=0){
  const base=cam.frame(t),project=q=>stage.warp(base.project(q));
  const height=(q,z)=>{const raw=base.project(q),p=stage.warp(raw);return Math.min(Math.max(0,p.y-8),z*base.heightScale*(.56+.44*clamp(raw.y/ht,0,1)))};
  return {...base,baseProject:base.project,project,height};
 }
 const extra=Math.ceil(cam.raster.width*(1/stage.far-1)/2)+4,raster={...cam.raster,width:cam.raster.width+extra*2,project:q=>{const p=cam.raster.project(q);return {x:p.x+extra,y:p.y}}};
 function crop(f){const r=cam.crop(f);return {...r,x:r.x+extra}}
 return {...cam,stage,frame,raster,crop};
}
