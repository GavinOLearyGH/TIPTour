// Original TIPTour illustrated world. Large, organic colour fields and
// hand-authored silhouettes rather than photographic textures. Playable
// surfaces are the independently revised V0.5A-derived polygons, in yards.
import {v,add,sub,mul,dot,distance,lerp,unit,inside,ellipse,contour} from '../ropes/course.mjs';
import {makeCamera as priorCamera} from '../playground/scene.mjs';
export function makeCamera(h,ball,target,w,height,options={}){
 if(!options.overview){
  const c=priorCamera(h,ball,target,w,height,options);
  if(options.putting&&distance(ball,target)>7){
   const span=distance(ball,target)+10,cameraZoom=Math.min(c.zoom,height/span,w/(span*.7));
   return {...c,zoom:cameraZoom,project(p){const q=v(p.x-c.center.x,p.y-c.center.y);return v(w/2+dot(q,c.right)*cameraZoom,height/2-dot(q,c.dir)*cameraZoom)}};
  }
  return c;
 }
 // Fit the actual authored bounds, including flag height and a small margin,
 // while keeping the same world-space projection for art and ball.
 const b=h.bounds,center=v((b.minX+b.maxX)/2,(b.minY+b.maxY)/2);
 const zoom=Math.min((w-22)/(b.maxX-b.minX),(height-35)/(b.maxY-b.minY));
 return {center,dir:v(0,1),right:v(1,0),zoom,w,height,project(p){return v(w/2+(p.x-center.x)*zoom,height/2-(p.y-center.y)*zoom)}};
}
// TIPTour's flat illustrative palette. Core brand deep green #073E28 and
// heritage cream #F5F2E9 anchor the world; each biome has its own turf.
const P={
 parkland:{ground:'#6b9b45',deep:'#39763d',rough:'#81aa48',fringe:'#8cbc4d',fairway:'#94c54c',light:'#acd15d',green:'#add45c',inside:'#b7d96a',sand:'#f6d6a1',sandEdge:'#6d9850',water:'#58b3b5',waterEdge:'#91c686',path:'#ecd3a0',tree:'#08763d',treeLight:'#299150',treeShadow:'#276a40'},
 links:{ground:'#a4ab62',deep:'#718948',rough:'#aeb369',fringe:'#93b455',fairway:'#a0c155',light:'#b5cb6e',green:'#b8d56a',inside:'#c5df7c',sand:'#f8d9a5',sandEdge:'#768e4e',water:'#378d9e',waterEdge:'#a1c5a1',path:'#e8d2a2',tree:'#527b4b',treeLight:'#79994d',treeShadow:'#677c43'},
 desert:{ground:'#d4a577',deep:'#ba8b61',rough:'#dcb786',fringe:'#81a04b',fairway:'#8eb94c',light:'#a4c65c',green:'#add25d',inside:'#b9d970',sand:'#f7d8a7',sandEdge:'#ad8b5e',water:'#58b3b5',waterEdge:'#b2bc78',path:'#f1d5ad',tree:'#41784a',treeLight:'#7d9d57',treeShadow:'#b78d62'}
};
// Each new venue has a terrain vocabulary, not merely a recoloured hole.
const palettes={
 lake:{...P.parkland,ground:'#709e60',deep:'#407c53',rough:'#87aa63',water:'#429da8',waterEdge:'#a2d2ad'},
 mountain:{...P.parkland,ground:'#82976e',deep:'#617660',rough:'#a3b184',fairway:'#92b462',light:'#afc780',tree:'#426c50',treeLight:'#63865d'},
 resort:{...P.links,ground:'#c2bd87',deep:'#8da972',rough:'#a5bd7a',water:'#43aabb',waterEdge:'#efd4a0',tree:'#285c4f',treeLight:'#5a9761'},
 meadow:{...P.parkland,ground:'#a1bb67',deep:'#77934f',rough:'#b0c679',fairway:'#8eb84f',tree:'#3d8151',treeLight:'#68a05f'},
 heath:{...P.links,ground:'#9aab68',deep:'#817d63',rough:'#a9b67b',fairway:'#94be58',sandEdge:'#7d9260',tree:'#4f7957',treeLight:'#729752'}
};
const palette=h=>palettes[h.style]??P[h.biome.toLowerCase()];
function venueTerrain(ctx,h,p){
 for(const [j,[x,y,rx,ry,a]] of (h.masses??[]).entries()){
  const base=h.style==='heath'?'#8a7887':h.style==='mountain'?'#62745f':p.deep;
  terrainPatch(ctx,x,y,rx,ry,base,a);
  terrainPatch(ctx,x-2,y+3,rx*.77,ry*.82,h.style==='heath'?'#a88d9d':h.style==='mountain'?'#8a957b':p.rough,a);
  if(h.style==='mountain')terrainPatch(ctx,x-3,y+5,rx*.42,ry*.55,'#adb19a',a);
  if(h.style==='heath'||h.style==='mountain'||h.style==='meadow')for(let i=0;i<23;i++){
   const theta=i*2.39996+j,r=Math.sqrt((i*31%97)/97),q=v(x+Math.cos(theta)*rx*r*.85,y+Math.sin(theta)*ry*r*.85);
   if(h.style==='heath')oval(ctx,q.x,q.y,1.8,1.3,i%3?'#bc9dac':'#776b86',.2);
   else if(h.style==='mountain')drawPoly(ctx,[v(q.x-2,q.y-1),v(q.x,q.y+2.5),v(q.x+2.7,q.y-1)],i%2?'#b5b6a2':'#748272');
   else line(ctx,[v(q.x-1,q.y-1),v(q.x,q.y+2),v(q.x+1,q.y-1)],'#d0d59b',.7);
  }
 }
}
function path(ctx,poly){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}
function drawPoly(ctx,poly,c,stroke=null,width=1){path(ctx,poly);ctx.fillStyle=c;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}}
function outline(ctx,poly,c,width){path(ctx,poly);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}
function line(ctx,points,c,width){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}
function oval(ctx,x,y,rx,ry,c,a=0){ctx.beginPath();ctx.ellipse(x,y,rx,ry,a,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function inset(poly,scale){const center=mul(poly.reduce((a,b)=>add(a,b),v(0,0)),1/poly.length);return poly.map(p=>lerp(center,p,scale))}
function terrainPatch(ctx,x,y,rx,ry,c,angle=0){drawPoly(ctx,ellipse(x,y,rx,ry,angle,48).map((p,i)=>lerp(v(x,y),p,1+.12*Math.sin(i*Math.PI/8)+.06*Math.cos(i*Math.PI/4))),c)}
function tree(ctx,t,p,index){
 const {x,y,size:r}=t;
 const crown=(cx,cy,rad,seed)=>Array.from({length:40},(_,i)=>{
  const a=i/40*Math.PI*2,k=1+.10*Math.cos(a*8+seed)+.035*Math.sin(a*3);
  return v(cx+Math.cos(a)*rad*k,cy+Math.sin(a)*rad*k)
 });
 drawPoly(ctx,crown(x+r*.27,y-r*.31,r*1.05,index),p.treeShadow);
 drawPoly(ctx,crown(x,y,r,index),index%4===0?p.treeLight:p.tree);
 drawPoly(ctx,crown(x-r*.16,y+r*.13,r*.68,index+.2),index%4===0?p.tree:p.treeLight);
}
function mow(ctx,poly,p,angle=-.45){
 drawPoly(ctx,poly,p.fairway);ctx.save();path(ctx,poly);ctx.clip();
 ctx.rotate(angle);ctx.fillStyle=p.light;ctx.globalAlpha=.46;
 for(let y=-600;y<900;y+=20)ctx.fillRect(-900,y,1800,8);
 ctx.restore();
}
function world(ctx,h){
 const p=palette(h),b=h.bounds;
 ctx.fillStyle=p.ground;ctx.fillRect(-1500,-1500,3000,4000);
 if(h.style){venueTerrain(ctx,h,p)}else if(h.biome==='Parkland'){
  // Woodland masses define the hole's silhouette, rather than scattering
  // isolated circular trees across an otherwise undifferentiated map.
  const masses=h.masses??[[-91,89,48,110,-.13],[-77,226,34,75,.18],[-43,320,43,72,.25],[88,263,38,85,-.17],[94,53,30,65,.10],[32,404,66,23,-.04]];
  masses.forEach(([x,y,rx,ry,a])=>terrainPatch(ctx,x,y,rx,ry,a===.25?p.rough:p.deep,a));
 }else if(h.id==='links'){
  // Connected windswept ridges, not a row of isolated mounds.
  const ridges=[
   [[-111,-45],[-75,-25],[-57,23],[-64,67],[-40,102],[-52,137],[-42,177],[-56,233],[-111,250]],
   [[30,-40],[53,-20],[43,28],[55,65],[37,102],[48,134],[39,174],[55,216],[75,250],[16,242],[19,205],[35,185],[30,137],[26,99],[35,62],[20,24]],
   [[-99,-28],[-81,-8],[-75,35],[-83,78],[-59,115],[-70,151],[-60,190],[-79,238],[-111,241]]
  ];
  ridges.forEach((pts,i)=>drawPoly(ctx,contour(pts),['#84974e','#83964f','#a8ac66'][i]));
  drawPoly(ctx,contour([[-72,-30],[-62,12],[-73,57],[-60,86],[-47,113],[-60,151],[-49,183],[-63,219],[-79,236],[-67,188],[-81,145],[-64,113],[-82,77],[-82,36],[-84,-14]]),'#b6b478');
  // Low fescue blankets and broken sand crests follow the ridge system.
  const patches=[[-89,22,15,25,-.3],[-63,87,12,21,.35],[-88,145,21,30,-.4],[-49,199,14,19,.2],[31,25,9,16,.3],[37,84,10,16,-.4],[43,198,12,17,.45]];
  for(const [x,y,rx,ry,a] of patches){
   terrainPatch(ctx,x,y,rx,ry,'#9aa45a',a);
   terrainPatch(ctx,x-2,y+3,rx*.72,ry*.8,'#bcb879',a);
   for(let j=0;j<13;j++){const angle=j*2.39996,r=Math.sqrt((j*31%101)/101),q=v(x+Math.cos(angle)*rx*r,y+Math.sin(angle)*ry*r);line(ctx,[v(q.x-1.2,q.y-1),v(q.x,q.y+2),v(q.x+.9,q.y-.8)],j%3?'#7d914f':'#d3c78d',.9)}
  }
  for(let i=0;i<110;i++){
   const x=-106+(i*37%205),y=-31+(i*59%263),q=v(x,y);
   if(h.fairways.some(f=>inside(q,f))||inside(q,h.green)||h.bunkers.some(f=>inside(q,f))||distance(q,h.tee)<17||h.scenery.some(f=>f.kind==='coast'&&inside(q,f.points)))continue;
   const r=1.4+(i%4)*.6;line(ctx,[v(x-r,y-r),v(x,y+r),v(x+r*.3,y-r*.3)],i%3?'#829451':'#c8c18a',.65);
  }
 }else if(h.biome==='Links'){
  // New coastal holes follow their individually authored dune contours.
  // Keep playable surfaces, coast and all stroke mechanics unchanged.
  for(const [x,y,rx,ry,a] of h.masses??[]){
   terrainPatch(ctx,x,y,rx,ry,'#81964f',a);
   terrainPatch(ctx,x-2,y+3,rx*.72,ry*.78,'#a5ab65',a);
   terrainPatch(ctx,x-1,y+4,rx*.46,ry*.52,'#c0bd83',a);
   for(let j=0;j<25;j++){
    const angle=j*2.39996,r=Math.sqrt((j*31%101)/101),q=v(x+Math.cos(angle)*rx*r,y+Math.sin(angle)*ry*r);
    if(h.fairways.some(f=>inside(q,f))||inside(q,h.green)||h.bunkers.some(f=>inside(q,f))||h.scenery.some(f=>f.kind==='coast'&&inside(q,f.points)))continue;
    line(ctx,[v(q.x-1.3,q.y-1),v(q.x,q.y+2.5),v(q.x+.8,q.y-.8)],j%3?'#7d914f':'#d3c78d',.9)
   }
  }
 }else{
  [[-76,77,42,71,.15],[92,138,32,76,-.3],[-66,354,44,58,.45],[106,450,43,66,-.2],[-26,545,39,28,.1]].forEach(([x,y,rx,ry,a],i)=>terrainPatch(ctx,x,y,rx,ry,i%2?p.deep:p.rough,a));
  for(const [x,y,rx,ry,a] of [[92,138,25,56,-.3],[106,450,32,49,-.2],[-66,354,24,38,.45],[-76,77,29,48,.15]]){
   terrainPatch(ctx,x,y,rx,ry,'#c89b6f',a);terrainPatch(ctx,x-3,y+5,rx*.7,ry*.78,'#e1bb8b',a);
   for(let j=0;j<7;j++){const ty=y-ry*.7+j*ry*.23,tx=x+Math.sin(j*2.3)*rx*.46;drawPoly(ctx,[v(tx-3,ty-2),v(tx-1,ty+3),v(tx+4,ty+1),v(tx+3,ty-3)],'#ae805b');drawPoly(ctx,[v(tx-3,ty-2),v(tx-1,ty+3),v(tx+4,ty+1),v(tx,ty)],'#e9c795')}
  }
 }
 for(const s of h.scenery){
  if(s.kind==='coast'){outline(ctx,s.points,p.waterEdge,7);drawPoly(ctx,s.points,p.water);ctx.save();path(ctx,s.points);ctx.clip();outline(ctx,s.points,'#82b8b7',3);ctx.restore()}
  if(s.kind==='path'){line(ctx,s.points,p.deep,6);line(ctx,s.points,p.path,3.8)}
  if(s.kind==='wash'){
   // Organic dry arroyo; its visual treatment does not alter playable lies.
   const top=s.points.map((q,i)=>[q.x,q.y+7+(i%3)*4]),bottom=[...s.points].reverse().map((q,i)=>[q.x,q.y-7-(i%4)*3]);
   drawPoly(ctx,contour([...top,...bottom]),'#b88b64');
   drawPoly(ctx,contour([...s.points.map((q,i)=>[q.x,q.y+2+(i%3)*3]),...[...s.points].reverse().map((q,i)=>[q.x,q.y-3-(i%2)*3])]),'#e0bd8a');
   for(let i=0;i<22;i++){const t=i/21*(s.points.length-1),j=Math.min(s.points.length-2,Math.floor(t)),q=lerp(s.points[j],s.points[j+1],t-j);oval(ctx,q.x,q.y+((i*7)%9)-4,1.5+(i%3),.8,'#c2986b',.25)}
  }
 }
 for(const fair of h.fairways){outline(ctx,fair,p.rough,17);outline(ctx,fair,p.fringe,7);mow(ctx,fair,p,h.id==='desert'?.3:-.48)}
 for(const poly of h.waters){outline(ctx,poly,p.waterEdge,5);drawPoly(ctx,poly,p.water);ctx.save();path(ctx,poly);ctx.clip();outline(ctx,poly,'#8dd1c6',2.2);ctx.restore()}
 outline(ctx,h.green,p.rough,12);outline(ctx,h.green,p.fringe,6);drawPoly(ctx,h.green,p.green);
 for(const poly of h.bunkers){outline(ctx,poly,p.sandEdge,h.biome==='Links'?5.5:3.6);drawPoly(ctx,poly,p.sand);ctx.save();path(ctx,poly);ctx.clip();ctx.translate(.5,-.9);outline(ctx,poly,'#fbe8bd',1.7);ctx.restore()}
 drawPoly(ctx,h.green,p.green);drawPoly(ctx,inset(h.green,.87),p.inside);
 for(const tee of h.tees){outline(ctx,tee,p.rough,5);mow(ctx,tee,p)}
 for(const [i,t] of h.trees.entries())tree(ctx,{...t,size:t.size*1.13},p,i);
 if(h.biome==='Parkland'&&!h.style){
  // Dense woodland only in the deep course-edge masses. All additions are
  // ornamental and kept away from every authored playable feature.
  const candidates=[];
  const groves=h.masses?.map(g=>g.slice(0,4))??[[-89,72,34,76],[-76,210,34,61],[-47,329,35,63],[86,265,38,76],[93,57,22,63],[31,398,48,19]];
  // Deterministic jittered foliage within irregular grove envelopes.
  // No straight tree rows or repeated perimeter pattern.
  let seed=4729;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(const [cx,cy,rx,ry] of groves)for(let i=0;i<70;i++){
   const a=rnd()*Math.PI*2,r=Math.sqrt(rnd()),x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r,point=v(x,y),size=4.0+2.8*rnd();
   if(x<b.minX-8||x>b.maxX+8||y<b.minY||y>b.maxY+8)continue;
   if(h.fairways.some(f=>inside(point,f))||h.waters.some(f=>inside(point,f))||inside(point,h.green)||h.bunkers.some(f=>inside(point,f))||distance(point,h.tee)<17)continue;
   if([...h.trees,...candidates].some(t=>distance(t,point)<(t.size+size)*.84))continue;
   candidates.push({x,y,size});
  }
  candidates.forEach((t,i)=>tree(ctx,t,p,i+1));
 }
 for(const s of h.scenery){
  if(s.kind==='rock'){const r=s.size,x=s.x,y=s.y;oval(ctx,x+r*.30,y-r*.40,r*1.2,r*.7,p.deep,-.4);drawPoly(ctx,[v(x-r,y-r*.25),v(x-r*.35,y+r*.75),v(x+r*.7,y+r*.43),v(x+r,y-r*.35),v(x+.1,y-r*.7)],'#ae7f58');drawPoly(ctx,[v(x-r*.35,y+r*.75),v(x+r*.7,y+r*.43),v(x+.15,y+.08),v(x-r,y-r*.25)],'#e9c18e')}
  if(s.kind==='scrub'){oval(ctx,s.x+.4,s.y-.5,s.size*1.15,s.size*.75,p.deep);tree(ctx,{x:s.x,y:s.y,size:s.size*.63},p,5)}
 }
 for(const x of [-3.1,3.1])oval(ctx,h.tee.x+x,h.tee.y-2,.75,.75,'#F5F2E9');
 // The real bounds are still visible and remain the model's rectangle.
 ctx.save();ctx.strokeStyle='rgba(245,242,233,.48)';ctx.setLineDash([2,5]);ctx.lineWidth=.45;ctx.strokeRect(b.minX,b.minY,b.maxX-b.minX,b.maxY-b.minY);ctx.restore();
}
function matrix(ctx,c,dpr=1){const {right:r,dir:d,zoom:z,center:p,w,height}=c;ctx.setTransform(r.x*z*dpr,-d.x*z*dpr,r.y*z*dpr,-d.y*z*dpr,(w/2-dot(p,r)*z)*dpr,(height/2+dot(p,d)*z)*dpr)}
function dotOn(ctx,p,r,fill,stroke=null){ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
// Same outline mark and white fabric as the read-only TIPLinks flag identity.
const SHIELD='M3 2.5 Q7.5 5.2 12 2.5 Q16.5 5.2 21 2.5 V13 C21 17.8 18.3 20.2 12 24 C5.7 20.2 3 17.8 3 13 Z';
function cup(ctx,h,c,green){
 const p=c.project(h.pin),r=green?Math.min(6,Math.max(3,c.zoom*.10)):3.7;dotOn(ctx,p,r,'#073E28','#F5F2E9');
 if(!green){
  line(ctx,[v(p.x+1,p.y+1),v(p.x+10,p.y+6)],'rgba(7,62,40,.28)',2);
  line(ctx,[v(p.x,p.y),v(p.x,p.y-27)],'#F5F2E9',2);
  drawPoly(ctx,[v(p.x,p.y-27),v(p.x+20,p.y-21),v(p.x,p.y-14)],'#fff');
  ctx.save();ctx.translate(p.x+1,p.y-26);ctx.scale(.38,.38);ctx.strokeStyle='#2f7545';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke(new Path2D(SHIELD));ctx.restore();
 }
}
function grid(ctx,h,c,dpr){
 ctx.save();matrix(ctx,c,dpr);path(ctx,h.green);ctx.clip();ctx.strokeStyle='rgba(231,245,203,.60)';ctx.lineWidth=.042;
 const minX=h.pin.x-36,minY=h.pin.y-36,maxX=h.pin.x+36,maxY=h.pin.y+36;
 for(let x=Math.floor(minX/2)*2;x<=maxX;x+=2)line(ctx,[v(x,minY),v(x,maxY)],'rgba(245,242,233,.23)',.04);
 for(let y=Math.floor(minY/2)*2;y<=maxY;y+=2)line(ctx,[v(minX,y),v(maxX,y)],'rgba(245,242,233,.23)',.04);
 const dir=unit(h.slope),side=v(-dir.y,dir.x);
 for(let x=Math.floor(minX/4)*4;x<=maxX;x+=4)for(let y=Math.floor(minY/4)*4;y<=maxY;y+=4){const a=v(x,y);if(distance(a,h.pin)<1.4)continue;const b=add(a,mul(dir,.65));line(ctx,[a,b],'rgba(245,242,233,.52)',.075);for(const s of [-1,1])line(ctx,[b,add(sub(b,mul(dir,.20)),mul(side,.13*s))],'rgba(245,242,233,.52)',.075)}
 ctx.restore();
}
export class Scene{
 constructor(canvas){this.canvas=canvas;this.background=document.createElement('canvas');this.key=''}
 render(h,s,plan,{overview=false,ball=s.ball,target=plan.target,trail=[],air=0,active=true,worldWidth=null,worldHeight=null,frameBall=null}={}){
  const cv=this.canvas,rect=cv.getBoundingClientRect(),w=Math.max(1,Math.round(worldWidth??rect.width)),ht=Math.max(1,Math.round(worldHeight??rect.height)),dpr=Math.min(2,devicePixelRatio||1);
  if(cv.width!==Math.round(rect.width*dpr)||cv.height!==Math.round(rect.height*dpr)){cv.width=Math.round(rect.width*dpr);cv.height=Math.round(rect.height*dpr);this.key=''}
  const fullTee=plan.lie==='tee'&&!overview;const cam=makeCamera(h,frameBall??s.ball,target,w,ht,{overview:overview||fullTee,putting:plan.putting&&!overview});
  const key=[h.id,cam.center.x,cam.center.y,cam.dir.x,cam.dir.y,cam.zoom,w,ht,plan.putting&&!overview,dpr].map(x=>typeof x==='number'?x.toFixed(4):x).join('|');
  if(key!==this.key){this.key=key;const bg=this.background;bg.width=Math.round(w*dpr);bg.height=Math.round(ht*dpr);const ctx=bg.getContext('2d');matrix(ctx,cam,dpr);world(ctx,h);if(plan.putting&&!overview)grid(ctx,h,cam,dpr)}
  const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=palette(h).ground;ctx.fillRect(0,0,rect.width,rect.height);ctx.drawImage(this.background,0,0,w,ht);
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,ht);ctx.clip();cup(ctx,h,cam,plan.putting&&!overview);
  if(active&&!overview){
   const a=cam.project(s.ball),b=cam.project(plan.target);
   ctx.setLineDash([3,6]);line(ctx,[a,b],'rgba(254,248,208,.74)',1.25);ctx.setLineDash([]);
   if(!plan.putting||plan.goalType==='lag'){dotOn(ctx,b,7,'rgba(235,206,111,.18)','#f8dc83');line(ctx,[v(b.x-10,b.y),v(b.x+10,b.y)],'#f4d982',1.1);line(ctx,[v(b.x,b.y-10),v(b.x,b.y+10)],'#f4d982',1.1)}
  }
  if(trail.length>1){const route=trail.map(p=>cam.project(p));line(ctx,route,'rgba(255,247,215,.84)',2.25)}
  if(!s.holed||trail.length){const p=cam.project(ball),a=Math.min(24,air);dotOn(ctx,v(p.x+2,p.y+3),4.4,'rgba(26,65,37,.4)');dotOn(ctx,v(p.x,p.y-a),5.0,'#fffdf0','#f2ebc0')}
  ctx.restore();return cam;
 }
}
export function thumbnail(canvas,h){
 const r=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);
 const c=makeCamera(h,h.tee,h.pin,r.width,r.height,{overview:true}),ctx=canvas.getContext('2d');matrix(ctx,c,dpr);world(ctx,h);ctx.setTransform(dpr,0,0,dpr,0,0);const p=c.project(h.pin);dotOn(ctx,p,2.2,'#F5F2E9','#073E28');
}
