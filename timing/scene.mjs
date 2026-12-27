// Original TIPTour illustrated world. Large, organic colour fields and
// hand-authored silhouettes rather than photographic textures. All playable
// surfaces are the unchanged V0.5A polygons, in yards.
import {v,add,sub,mul,dot,distance,lerp,unit,inside,ellipse,contour} from '../playground/course.mjs';
import {makeCamera} from '../playground/scene.mjs';
export {makeCamera};
const P={
 parkland:{ground:'#497f43',deep:'#27643e',rough:'#639549',fringe:'#78aa50',fairway:'#87b94e',light:'#98c75b',green:'#a0cd58',inside:'#aad463',sand:'#ffdda0',sandEdge:'#3e7948',water:'#2e7883',waterEdge:'#3c8465',path:'#eed0a0',tree:'#255b3b',treeLight:'#518f49'},
 links:{ground:'#85964b',deep:'#586f3d',rough:'#a7a75c',fringe:'#86ad51',fairway:'#9abd58',light:'#aaca66',green:'#a7ce62',inside:'#b5d773',sand:'#ffdfa6',sandEdge:'#638346',water:'#287282',waterEdge:'#527e5a',path:'#e9cf9b',tree:'#3e7040',treeLight:'#749348'},
 desert:{ground:'#c69164',deep:'#a96e4b',rough:'#d8a675',fringe:'#6a9a48',fairway:'#86b754',light:'#98c560',green:'#a6cb62',inside:'#b5d672',sand:'#ffdfae',sandEdge:'#aa7148',water:'#52868a',waterEdge:'#806b4a',path:'#efc99b',tree:'#557c44',treeLight:'#91a75d'}
};
function path(ctx,poly){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}
function drawPoly(ctx,poly,c,stroke=null,width=1){path(ctx,poly);ctx.fillStyle=c;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}}
function outline(ctx,poly,c,width){path(ctx,poly);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}
function line(ctx,points,c,width){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}
function oval(ctx,x,y,rx,ry,c,a=0){ctx.beginPath();ctx.ellipse(x,y,rx,ry,a,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function inset(poly,scale){const center=mul(poly.reduce((a,b)=>add(a,b),v(0,0)),1/poly.length);return poly.map(p=>lerp(center,p,scale))}
function terrainPatch(ctx,x,y,rx,ry,c,angle=0){drawPoly(ctx,ellipse(x,y,rx,ry,angle,16),c)}
function tree(ctx,t,p,index){
 const {x,y,size:r}=t;oval(ctx,x+r*.45,y-r*.48,r*1.11,r*.73,p.deep,-.7);
 // Crown silhouettes with two simple overlapping shapes and a tiny trunk.
 oval(ctx,x,y,r*.90,r*.84,p.tree);oval(ctx,x-r*.25,y+r*.26,r*.72,r*.63,p.treeLight);
 oval(ctx,x+r*.27,y-r*.30,r*.57,r*.51,p.tree);
 if(index%4===0)oval(ctx,x-r*.14,y+r*.20,r*.20,r*.22,p.rough);
}
function world(ctx,h){
 const p=P[h.id],b=h.bounds;
 ctx.fillStyle=p.ground;ctx.fillRect(-1500,-1500,3000,4000);
 // Broad landscape colour patches are restrained and permanent. They serve
 // as surroundings, not as invisible hazards or collisions.
 if(h.id==='parkland'){
  const patches=[[-92,64,27,62,-.1],[-72,220,19,73,.3],[91,286,40,68,-.13],[5,395,43,28,0],[98,30,31,42,.45],[-87,350,30,47,-.3]];
  patches.forEach(([x,y,rx,ry,a],i)=>terrainPatch(ctx,x,y,rx,ry,i%2?p.rough:p.deep,a));
 }else if(h.id==='links'){
  for(const s of h.scenery.filter(x=>x.kind==='dune')){
   const points=contour([[s.x-s.rx*.92,s.y-s.ry*.4],[s.x-s.rx*.55,s.y-s.ry*.96],[s.x+s.rx*.48,s.y-s.ry*.68],[s.x+s.rx*.96,s.y+s.ry*.06],[s.x+s.rx*.45,s.y+s.ry*.78],[s.x-s.rx*.26,s.y+s.ry*.96],[s.x-s.rx*.77,s.y+s.ry*.38]],5);
   outline(ctx,points,p.deep,1.5);drawPoly(ctx,points,p.rough);drawPoly(ctx,inset(points,.68),'#b6b86c');
  }
 }else{
  [[-76,77,42,71,.15],[92,138,32,76,-.3],[-66,354,44,58,.45],[106,450,43,66,-.2],[-26,545,39,28,.1]].forEach(([x,y,rx,ry,a],i)=>terrainPatch(ctx,x,y,rx,ry,i%2?p.deep:p.rough,a));
 }
 for(const s of h.scenery){
  if(s.kind==='coast'){outline(ctx,s.points,p.waterEdge,5);drawPoly(ctx,s.points,p.water);for(let i=0;i<10;i++){const y=-12+i*25,x=65+(i%3)*11;if(inside(v(x,y),s.points))line(ctx,[v(x,y),v(x+9,y+1),v(x+19,y)],'#4f9696',.7)}}
  if(s.kind==='path'){line(ctx,s.points,'#799853',5.7);line(ctx,s.points,p.path,3.5)}
  if(s.kind==='wash'){line(ctx,s.points,p.deep,19);line(ctx,s.points,p.path,11);line(ctx,s.points,'#d2a671',3)}
 }
 for(const fair of h.fairways){outline(ctx,fair,p.rough,8);outline(ctx,fair,p.fringe,3.5);drawPoly(ctx,fair,p.fairway);drawPoly(ctx,inset(fair,.83),p.light)}
 for(const poly of h.waters){outline(ctx,poly,p.waterEdge,4.2);drawPoly(ctx,poly,p.water);ctx.save();path(ctx,poly);ctx.clip();
  for(let i=0;i<6;i++){const y=poly[0].y+8+i*10,x=poly[0].x+7;line(ctx,[v(x,y),v(x+8,y+.6),v(x+16,y),v(x+22,y+.6)],'#4b9997',.65)}ctx.restore()}
 // Distinct green collar, one broad interior colour band, clean sand shapes.
 outline(ctx,h.green,p.fringe,7);outline(ctx,h.green,p.fairway,3.5);drawPoly(ctx,h.green,p.green);
 drawPoly(ctx,inset(h.green,.82),p.inside);
 // Sand must be drawn above nearby collars, but green has surface priority.
 for(const poly of h.bunkers){outline(ctx,poly,p.sandEdge,2.7);drawPoly(ctx,poly,p.sand)}
 drawPoly(ctx,h.green,p.green);drawPoly(ctx,inset(h.green,.82),p.inside);
 for(const tee of h.tees){outline(ctx,tee,p.rough,3);drawPoly(ctx,tee,p.fairway);drawPoly(ctx,inset(tee,.82),p.light)}
 for(const [i,t] of h.trees.entries())tree(ctx,t,p,i);
 for(const s of h.scenery){
  if(s.kind==='rock'){const r=s.size,x=s.x,y=s.y;oval(ctx,x+r*.35,y-r*.4,r*1.1,r*.7,p.deep,-.5);drawPoly(ctx,[v(x-r,y-r*.25),v(x-r*.35,y+r*.75),v(x+r*.7,y+r*.43),v(x+r,y-r*.35),v(x+.1,y-r*.7)],'#b27e55');drawPoly(ctx,[v(x-r*.35,y+r*.75),v(x+r*.7,y+r*.43),v(x+.15,y+.08),v(x-r,y-r*.25)],'#e2b383')}
  if(s.kind==='scrub'){oval(ctx,s.x+.5,s.y-.6,s.size*1.2,s.size*.8,p.deep);oval(ctx,s.x,s.y,s.size,s.size*.7,p.tree);oval(ctx,s.x-.4,s.y+.3,s.size*.56,s.size*.46,p.treeLight)}
 }
 for(const x of [-3.1,3.1]){oval(ctx,h.tee.x+x,h.tee.y-2,.75,.75,'#e8dfb6');oval(ctx,h.tee.x+x+.3,h.tee.y-2.25,.35,.35,'#b2a776')}
 // The existing out-of-bounds rectangle is the same for artwork and physics.
 ctx.save();ctx.strokeStyle='rgba(241,225,170,.48)';ctx.setLineDash([2,5]);ctx.lineWidth=.42;ctx.strokeRect(b.minX,b.minY,b.maxX-b.minX,b.maxY-b.minY);ctx.restore();
}
function matrix(ctx,c,dpr=1){const {right:r,dir:d,zoom:z,center:p,w,height}=c;ctx.setTransform(r.x*z*dpr,-d.x*z*dpr,r.y*z*dpr,-d.y*z*dpr,(w/2-dot(p,r)*z)*dpr,(height/2+dot(p,d)*z)*dpr)}
function dotOn(ctx,p,r,fill,stroke=null){ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function cup(ctx,h,c,green){
 const p=c.project(h.pin),r=green?Math.min(6,Math.max(3,c.zoom*.10)):3.7;dotOn(ctx,p,r,'#204535','#f9f5ce');
 if(!green){line(ctx,[v(p.x+2,p.y+1),v(p.x+9,p.y+6)],'rgba(27,64,40,.40)',2);line(ctx,[v(p.x,p.y),v(p.x,p.y-23)],'#f9f5de',2);drawPoly(ctx,[v(p.x,p.y-23),v(p.x+15,p.y-18),v(p.x,p.y-13)],'#e9bb54')}
}
function grid(ctx,h,c,dpr){
 ctx.save();matrix(ctx,c,dpr);path(ctx,h.green);ctx.clip();ctx.strokeStyle='rgba(231,245,203,.60)';ctx.lineWidth=.042;
 const minX=h.pin.x-36,minY=h.pin.y-36,maxX=h.pin.x+36,maxY=h.pin.y+36;
 for(let x=Math.floor(minX/2)*2;x<=maxX;x+=2)line(ctx,[v(x,minY),v(x,maxY)],'rgba(231,245,203,.36)',.04);
 for(let y=Math.floor(minY/2)*2;y<=maxY;y+=2)line(ctx,[v(minX,y),v(maxX,y)],'rgba(231,245,203,.36)',.04);
 const dir=unit(h.slope),side=v(-dir.y,dir.x);
 for(let x=Math.floor(minX/4)*4;x<=maxX;x+=4)for(let y=Math.floor(minY/4)*4;y<=maxY;y+=4){const a=v(x,y);if(distance(a,h.pin)<1.4)continue;const b=add(a,mul(dir,.65));line(ctx,[a,b],'rgba(247,250,218,.62)',.075);for(const s of [-1,1])line(ctx,[b,add(sub(b,mul(dir,.20)),mul(side,.13*s))],'rgba(247,250,218,.62)',.075)}
 ctx.restore();
}
export class Scene{
 constructor(canvas){this.canvas=canvas;this.background=document.createElement('canvas');this.key=''}
 render(h,s,plan,{overview=false,ball=s.ball,target=plan.target,trail=[],air=0,active=true,worldWidth=null,worldHeight=null,frameBall=null}={}){
  const cv=this.canvas,rect=cv.getBoundingClientRect(),w=Math.max(1,Math.round(worldWidth??rect.width)),ht=Math.max(1,Math.round(worldHeight??rect.height)),dpr=Math.min(2,devicePixelRatio||1);
  if(cv.width!==Math.round(rect.width*dpr)||cv.height!==Math.round(rect.height*dpr)){cv.width=Math.round(rect.width*dpr);cv.height=Math.round(rect.height*dpr);this.key=''}
  const cam=makeCamera(h,frameBall??s.ball,target,w,ht,{overview,putting:plan.putting&&!overview});
  const key=[h.id,cam.center.x,cam.center.y,cam.dir.x,cam.dir.y,cam.zoom,w,ht,plan.putting&&!overview,dpr].map(x=>typeof x==='number'?x.toFixed(4):x).join('|');
  if(key!==this.key){this.key=key;const bg=this.background;bg.width=Math.round(w*dpr);bg.height=Math.round(ht*dpr);const ctx=bg.getContext('2d');matrix(ctx,cam,dpr);world(ctx,h);if(plan.putting&&!overview)grid(ctx,h,cam,dpr)}
  const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=P[h.id].ground;ctx.fillRect(0,0,rect.width,rect.height);ctx.drawImage(this.background,0,0,w,ht);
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
 const c=makeCamera(h,h.tee,h.pin,r.width,r.height,{overview:true}),ctx=canvas.getContext('2d');matrix(ctx,c,dpr);world(ctx,h);ctx.setTransform(dpr,0,0,dpr,0,0);const p=c.project(h.pin);dotOn(ctx,p,2.2,'#f7d686','#255b3b');
}
