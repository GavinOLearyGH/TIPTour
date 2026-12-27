// Original top-down course renderer. No external game artwork. Terrain paths
// are the exact polygons used by the model. Canvas is presentation-only.
import {v,add,sub,mul,dot,length,unit,distance,lerp,inside} from './course.mjs';
const PALETTES={
 parkland:{ground:'#254e36',rough:'#386142',fairway:'#658e50',stripe:'#84a960',green:'#9abf72',fringe:'#799d55',sand:'#d6be88',sandEdge:'#795e39',water:'#356e77',tree:'#244c30',light:'#648b49'},
 links:{ground:'#827c4b',rough:'#999354',fairway:'#829b54',stripe:'#a0ae67',green:'#9fb966',fringe:'#839e57',sand:'#e1cb9a',sandEdge:'#795a3f',water:'#376e7f',tree:'#526a3a',light:'#a4a36a'},
 desert:{ground:'#b48154',rough:'#bf9368',fairway:'#628c4b',stripe:'#85a861',green:'#a0bd78',fringe:'#779956',sand:'#edcca0',sandEdge:'#9c6944',water:'#457b81',tree:'#536a3b',light:'#d0ad7d'}
};
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function path(ctx,poly){ctx.beginPath();for(let i=0;i<poly.length;i++){let p=poly[i];i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}ctx.closePath()}
function fill(ctx,poly,color){path(ctx,poly);ctx.fillStyle=color;ctx.fill()}
function stroke(ctx,poly,color,width){path(ctx,poly);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function oval(ctx,x,y,rx,ry,color,angle=0){ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function polyBounds(poly){return {x:Math.min(...poly.map(a=>a.x)),y:Math.min(...poly.map(a=>a.y)),r:Math.max(...poly.map(a=>a.x)),t:Math.max(...poly.map(a=>a.y))}}
function texture(ctx,h,poly,color,count,width=.5){
 const r=rng(Math.floor(poly[0].x*333+poly[0].y*79+count)),b=polyBounds(poly);
 ctx.save();path(ctx,poly);ctx.clip();
 for(let i=0;i<count;i++){const x=b.x+r()*(b.r-b.x),y=b.y+r()*(b.t-b.y);ctx.fillStyle=color;ctx.globalAlpha=.15+r()*.28;ctx.fillRect(x,y,width*(.5+r()),width*(.6+r()*1.5))}
 ctx.restore();
}
function grass(ctx,h,poly,base,stripe,green=false){
 stroke(ctx,poly,green?'#547b42':'rgba(27,49,25,.35)',green?2.4:1.6);fill(ctx,poly,base);
 const b=polyBounds(poly);ctx.save();path(ctx,poly);ctx.clip();
 ctx.translate(0,0);ctx.rotate(-.34);
 const lo=Math.min(b.x,b.y)-400,hi=Math.max(b.r,b.t)+400;
 ctx.globalAlpha=green?.18:.27;ctx.fillStyle=stripe;for(let y=Math.floor(lo/(green?5:13))*(green?5:13);y<hi;y+=green?10:26)ctx.fillRect(lo,y,hi-lo,green?5:13);
 ctx.restore();texture(ctx,h,poly,'#fff2ac',green?420:1050,green?.065:.52);texture(ctx,h,poly,'#1a432c',green?420:1100,green?.055:.65);
}
function sand(ctx,h,poly,p){
 // Dark lip and a light bevel make hazards readable without cartoon outlines.
 stroke(ctx,poly,p.sandEdge,2.0);fill(ctx,poly,p.sand);ctx.save();path(ctx,poly);ctx.clip();
 ctx.translate(-1.8,1.1);stroke(ctx,poly,'rgba(255,244,211,.58)',3.2);ctx.restore();
 texture(ctx,h,poly,'#825e42',250,.35);
}
function water(ctx,poly,p){
 stroke(ctx,poly,'#53766b',2);fill(ctx,poly,p.water);
 const b=polyBounds(poly),r=rng(771);ctx.save();path(ctx,poly);ctx.clip();ctx.strokeStyle='rgba(199,235,233,.24)';ctx.lineWidth=.27;
 for(let i=0;i<95;i++){let x=b.x+r()*(b.r-b.x),y=b.y+r()*(b.t-b.y);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2+r()*12,y);ctx.stroke()}
 ctx.restore();
}
function linePath(ctx,points){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y))}
function drawTree(ctx,t,p){
 const {x,y,size:r}=t;oval(ctx,x+r*.72,y-r*.72,r*1.2,r*.8,'rgba(14,32,21,.43)',-.65);
 oval(ctx,x,y,r*.92,r*.86,p.tree);
 const g=ctx.createRadialGradient(x-r*.36,y+r*.42,r*.05,x,y,r*1.04);g.addColorStop(0,p.light);g.addColorStop(.49,'#477344');g.addColorStop(1,'#25472c');
 oval(ctx,x,y,r,r*.96,g);oval(ctx,x-r*.42,y+r*.13,r*.55,r*.56,'rgba(109,151,77,.36)');oval(ctx,x+r*.36,y-r*.3,r*.55,r*.57,'rgba(23,64,33,.23)');
}
function drawTerrain(ctx,h,camera){
 const p=PALETTES[h.id],r=rng(h.id==='parkland'?13:h.id==='links'?37:81),b=h.bounds;
 ctx.fillStyle=p.ground;ctx.fillRect(-800,-800,1600,2000);
 // Quiet mottled ground, not a flat vector field.
 for(let i=0;i<1850;i++){let x=b.minX-60+r()*(b.maxX-b.minX+120),y=b.minY-75+r()*(b.maxY-b.minY+150),sz=1+r()*4;
  ctx.globalAlpha=.08+r()*.06;oval(ctx,x,y,sz*1.5,sz,r()<.5?p.light:'#162f24',r()*3.14)}
 ctx.globalAlpha=1;
 for(const s of h.scenery){
  if(s.kind==='coast'){water(ctx,s.points,p);stroke(ctx,s.points,'rgba(230,220,176,.35)',5)}
  if(s.kind==='path'){linePath(ctx,s.points);ctx.strokeStyle='#807c64';ctx.lineWidth=3.6;ctx.lineCap='round';ctx.stroke();ctx.strokeStyle='#ab9e7e';ctx.lineWidth=2;ctx.stroke()}
  if(s.kind==='wash'){linePath(ctx,s.points);ctx.strokeStyle='#a36f4b';ctx.lineWidth=17;ctx.lineJoin='round';ctx.stroke();ctx.strokeStyle='#d3ac80';ctx.lineWidth=10;ctx.stroke();ctx.strokeStyle='rgba(115,76,45,.28)';ctx.lineWidth=1;ctx.stroke()}
  if(s.kind==='dune'){
   oval(ctx,s.x+2,s.y-1,s.rx,s.ry,'rgba(68,73,36,.23)',.44);
   const g=ctx.createRadialGradient(s.x-3,s.y+4,1,s.x,s.y,Math.max(s.rx,s.ry));g.addColorStop(0,'#b3ad73');g.addColorStop(1,'rgba(158,151,88,.06)');
   oval(ctx,s.x,s.y,s.rx,s.ry,g,.44);
   for(let j=0;j<7;j++){const x=s.x+(r()-.5)*s.rx*1.1,y=s.y+(r()-.5)*s.ry;ctx.strokeStyle='rgba(86,101,53,.45)';ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.8,y+1.7);ctx.stroke()}
  }
  if(s.kind==='rock'){
   oval(ctx,s.x+s.size*.4,s.y-s.size*.5,s.size*1.2,s.size*.6,'rgba(94,59,37,.30)',.4);
   const poly=[v(s.x-s.size,s.y-s.size*.4),v(s.x-s.size*.35,s.y+s.size*.8),v(s.x+s.size*.64,s.y+s.size*.5),v(s.x+s.size,s.y-s.size*.4),v(s.x+.2,s.y-s.size*.8)];fill(ctx,poly,'#986c50');ctx.strokeStyle='#d3a681';ctx.lineWidth=.5;ctx.stroke();
  }
  if(s.kind==='scrub'){oval(ctx,s.x,s.y,s.size*1.15,s.size*.8,'#6d7547');oval(ctx,s.x-.5,s.y+.6,s.size*.55,s.size*.55,'#9c9d60')}
 }
 for(const poly of h.fairways){stroke(ctx,poly,p.rough,7);grass(ctx,h,poly,p.fairway,p.stripe)}
 for(const poly of h.waters)water(ctx,poly,p);
 for(const poly of h.bunkers)sand(ctx,h,poly,p);
 stroke(ctx,h.green,p.fringe,4.7);grass(ctx,h,h.green,p.green,'#d8e8a6',true);
 for(const poly of h.tees){stroke(ctx,poly,p.fringe,2);grass(ctx,h,poly,p.fairway,p.stripe,true)}
 for(const t of h.trees)drawTree(ctx,t,p);
 ctx.save();ctx.strokeStyle='rgba(242,229,185,.42)';ctx.lineWidth=.45;ctx.setLineDash([2.5,5]);ctx.strokeRect(b.minX,b.minY,b.maxX-b.minX,b.maxY-b.minY);ctx.restore();
 // Tee markers remain small in world coordinates.
 for(const x of [-3.2,3.2])oval(ctx,h.tee.x+x,h.tee.y-2,.56,.56,'#f1eee1');
}
export function makeCamera(h,ball,target,w,height,{overview=false,putting=false,flight=null}={}){
 const pad=overview?10:putting?2:Math.max(8,distance(ball,target)*.085);
 const dir=overview?v(0,1):unit(sub(target,ball)),right=v(dir.y,-dir.x);
 const center=overview?v((h.bounds.minX+h.bounds.maxX)/2,(h.tee.y+h.pin.y)/2):lerp(ball,target,.50);
 const d=overview?h.pin.y-h.tee.y+52:Math.max(putting?7:35,distance(ball,target)+pad*2);
 const span=overview?Math.max(h.bounds.maxX-h.bounds.minX,d*w/height):Math.max(putting?6:30,d*w/height);
 const zoom=Math.min(w/span,height/d);
 // Fixed camera during a stroke unless its actual endpoint leaves the visible area.
 return {center,dir,right,zoom,w,height,project(p){const q=sub(p,center);return v(w/2+dot(q,right)*zoom,height/2-dot(q,dir)*zoom)}};
}
function setWorld(ctx,c){const {right:r,dir:d,zoom:z,center:p,w,height}=c;ctx.setTransform(r.x*z,-d.x*z,r.y*z,-d.y*z,w/2-dot(p,r)*z,height/2+dot(p,d)*z)}
function pixelDot(ctx,p,r,fillColor,strokeColor){
 ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=fillColor;ctx.fill();if(strokeColor){ctx.strokeStyle=strokeColor;ctx.lineWidth=1;ctx.stroke()}
}
function groundOverlay(ctx,h,cam){
 const p=cam.project(h.pin),r=cam.zoom;
 // On green view, scale cup physically until readability requires a minimum.
 pixelDot(ctx,p,Math.max(2.7,Math.min(5,r*.095)),'#132920','#e7eba9');
 if(r<6){ctx.strokeStyle='#162e24';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x+1,p.y);ctx.lineTo(p.x+7,p.y+4);ctx.stroke();ctx.strokeStyle='#f8f0cf';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y-21);ctx.stroke();ctx.fillStyle='#e4b851';ctx.beginPath();ctx.moveTo(p.x,p.y-21);ctx.lineTo(p.x+14,p.y-16);ctx.lineTo(p.x,p.y-12);ctx.closePath();ctx.fill()}
}
function drawGrid(ctx,h,c,dpr){
 // Green-only grid with small break ticks; no arrows over the cup.
 const minX=h.pin.x-34,maxX=h.pin.x+34,minY=h.pin.y-34,maxY=h.pin.y+34;
 ctx.save();setWorld(ctx,c);const m=ctx.getTransform();ctx.setTransform(m.a*dpr,m.b*dpr,m.c*dpr,m.d*dpr,m.e*dpr,m.f*dpr);path(ctx,h.green);ctx.clip();ctx.lineWidth=.045;ctx.strokeStyle='rgba(235,247,213,.50)';
 for(let x=Math.floor(minX/2)*2;x<=maxX;x+=2){ctx.beginPath();ctx.moveTo(x,minY);ctx.lineTo(x,maxY);ctx.stroke()}
 for(let y=Math.floor(minY/2)*2;y<=maxY;y+=2){ctx.beginPath();ctx.moveTo(minX,y);ctx.lineTo(maxX,y);ctx.stroke()}
 const dir=unit(h.slope);ctx.strokeStyle='rgba(245,250,221,.60)';ctx.lineWidth=.09;
 for(let x=Math.floor(minX/4)*4;x<=maxX;x+=4)for(let y=Math.floor(minY/4)*4;y<=maxY;y+=4){if(distance(v(x,y),h.pin)<1)continue;const a=v(x,y),b=add(a,mul(dir,.65)),side=v(-dir.y,dir.x);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);for(const s of [-1,1]){ctx.moveTo(b.x,b.y);let t=add(sub(b,mul(dir,.21)),mul(side,.14*s));ctx.lineTo(t.x,t.y)}ctx.stroke()}
 ctx.restore();
}
export class Scene{
 constructor(canvas){this.canvas=canvas;this.background=document.createElement('canvas');this.key=''}
 render(h,state,spec,{overview=false,ball=state.ball,target=spec.target,trail=[],air=0,active=true,zoomTarget=null,worldWidth=null,worldHeight=null,impactPoint=null}={}){
  const cv=this.canvas,rect=cv.getBoundingClientRect(),w=Math.max(1,Math.round(worldWidth??rect.width)),height=Math.max(1,Math.round(worldHeight??rect.height)),dpr=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(rect.width*dpr)||cv.height!==Math.round(rect.height*dpr)){cv.width=Math.round(rect.width*dpr);cv.height=Math.round(rect.height*dpr);this.key=''}
  const cam=makeCamera(h,zoomTarget??state.ball,target,w,height,{overview,putting:!overview&&spec.putting}),grid=spec.putting&&!overview;
  let key=[h.id,cam.center.x,cam.center.y,cam.dir.x,cam.dir.y,cam.zoom,w,height,grid,dpr].map(x=>typeof x==='number'?x.toFixed(4):x).join('|');
  if(key!==this.key){this.key=key;let bg=this.background;bg.width=Math.round(w*dpr);bg.height=Math.round(height*dpr);let b=bg.getContext('2d');b.save();setWorld(b,cam);let m=b.getTransform();b.setTransform(m.a*dpr,m.b*dpr,m.c*dpr,m.d*dpr,m.e*dpr,m.f*dpr);drawTerrain(b,h,cam);b.restore();if(grid){b.save();drawGrid(b,h,cam,dpr);b.restore()}}
  const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=PALETTES[h.id].ground;ctx.fillRect(0,0,rect.width,rect.height);ctx.drawImage(this.background,0,0,w,height);
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,height);ctx.clip();
  groundOverlay(ctx,h,cam);
  if(active&&!overview){const p=cam.project(state.ball),q=cam.project(spec.target);ctx.strokeStyle='rgba(252,241,196,.67)';ctx.lineWidth=1.3;ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(p.x,p.y);const aim=cam.project(add(state.ball,mul(spec.aim,distance(state.ball,spec.target))));ctx.lineTo(aim.x,aim.y);ctx.stroke();ctx.setLineDash([]);
    if(!spec.putting){ctx.strokeStyle='#f4d78a';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(q.x,q.y,8,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(q.x-11,q.y);ctx.lineTo(q.x+11,q.y);ctx.moveTo(q.x,q.y-11);ctx.lineTo(q.x,q.y+11);ctx.stroke()}
  }
  if(trail.length>1){ctx.strokeStyle='rgba(255,241,192,.74)';ctx.lineWidth=1.7;ctx.beginPath();trail.forEach((p,i)=>{const q=cam.project(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});ctx.stroke()}
  if(impactPoint){const p=cam.project(impactPoint);ctx.strokeStyle='rgba(255,239,190,.8)';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(p.x,p.y,9,0,2*Math.PI);ctx.stroke()}
  if(!state.holed||trail.length){const p=cam.project(ball);pixelDot(ctx,v(p.x+2,p.y+3),5,'rgba(13,34,25,.45)');const a=air?Math.min(22,air):0;const pos=v(p.x,p.y-a);pixelDot(ctx,pos,Math.max(3.8,Math.min(6.5,4.3+air*.035)),'#fbfbed','#d3d8c5');pixelDot(ctx,v(pos.x-1.25,pos.y-1.25),1.25,'#ffffff')}
  ctx.restore();
  return cam;
 }
}
export function thumbnail(canvas,h){
 const dpr=Math.min(2,devicePixelRatio||1),rect=canvas.getBoundingClientRect();canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
 const cam=makeCamera(h,h.tee,h.pin,rect.width,rect.height,{overview:true}),ctx=canvas.getContext('2d');setWorld(ctx,cam);let m=ctx.getTransform();ctx.setTransform(m.a*dpr,m.b*dpr,m.c*dpr,m.d*dpr,m.e*dpr,m.f*dpr);drawTerrain(ctx,h,cam);
 ctx.setTransform(dpr,0,0,dpr,0,0);const p=cam.project(h.pin);pixelDot(ctx,p,2.3,'#f8dd8a','#233f2c');
}
