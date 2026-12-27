// Original procedural, perspective-based golfing environment. All playable outlines,
// targets and flight samples come from the preserved Brackenwood geometry.
// The terrain texture and lighting are presentation only; no new obstacles.
import {lieAt,targetFromPlan} from '../impact/shots.mjs';
import {flightSample} from '../impact/map.mjs';
import {makeCamera,perspective} from './camera.mjs';
import {puttLine} from './putting.mjs';
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const cache=new WeakMap();
function horizon(ctx,w,ht,top,kind,h){
 if(top<=0)return;
 const sky=ctx.createLinearGradient(0,0,0,top);sky.addColorStop(0,'#7fa5b1');sky.addColorStop(.64,'#c5d7d3');sky.addColorStop(1,'#e8ddba');ctx.fillStyle=sky;ctx.fillRect(0,0,w,top+2);
 // Decorative distant backdrop only; never part of the playable geometry.
 const id=[...h.id].reduce((a,c)=>a+c.charCodeAt(0),0);
 for(let j=0;j<3;j++){
  ctx.beginPath();ctx.moveTo(0,top+1);
  const ridge=top*(.56+j*.12);
  for(let i=0;i<=28;i++){const x=i*w/28,y=ridge-Math.sin(i*.29+id+j)*top*(.15-j*.025)-Math.sin(i*.71+id*.1)*top*.045;ctx.lineTo(x,y)}
  ctx.lineTo(w,top+2);ctx.closePath();ctx.fillStyle=['#899f95','#718d77','#526e51'][j];ctx.fill();
 }
 // Original parkland silhouette; distant tree shapes do not imply collisions.
 const count=kind==='tee'?29:22;
 for(let i=0;i<count;i++){const x=(i+.4)*w/count+(seeded(id+i)*2-1)*w/count*.33,y=top+1,r=Math.max(2,top*(.09+seeded(id+i*7)*.13)),t=top*(.18+seeded(i+id*2)*.16);
  ctx.fillStyle='#465f42';ctx.fillRect(x-.7,y-t,1.4,t);const g=ctx.createRadialGradient(x-r*.35,y-t-r*.25,0,x,y-t,r*1.35);g.addColorStop(0,'#6c8757');g.addColorStop(1,'#365640');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y-t,r,r*.94,0,0,Math.PI*2);ctx.fill();
 }
}
function drawGround(ctx,layer,crop,stage,w,ht,rr){
 // One homography for the cached geometry. Scanlines are sampled from the same
 // ground coordinates as the flag, lie, aim line and actual ball trajectory.
 const rows=Math.max(1,Math.min(180,Math.ceil(stage.ground)));
 for(let i=0;i<rows;i++){
  const a=i/rows,b=(i+1)/rows,ta=stage.inverse(a),tb=stage.inverse(b),factor=stage.widthFactor((ta+tb)/2),sw=crop.width/factor,sx=crop.x-(sw-crop.width)/2;
  ctx.drawImage(layer,sx*rr,(crop.y+ta*crop.height)*rr,sw*rr,Math.max(.12,(tb-ta)*crop.height*rr),0,stage.top+a*stage.ground,w,(b-a)*stage.ground+.25);
 }
}
function seeded(n){const v=Math.sin(n*127.1+311.7)*43758.5453123;return v-Math.floor(v)}
function makeTurf(ctx){
 const t=document.createElement('canvas');t.width=t.height=128;const g=t.getContext('2d');
 for(let i=0;i<4700;i++){const x=seeded(i*3)*128,y=seeded(i*3+1)*128;g.fillStyle=i%3===0?'rgba(242,236,167,.029)':'rgba(15,25,10,.038)';g.fillRect(x,y,1+seeded(i*3+2)*2,.7+seeded(i+41)*1.7)}
 return ctx.createPattern(t,'repeat');
}
function terrain(ctx,h,frame,w,ht,ball,putt){
 const {project:P,scale}=frame;
 const line=(points,close=true)=>{ctx.beginPath();for(let i=0;i<points.length;i++){const p=P(points[i]);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}if(close)ctx.closePath()};
 const poly=h.fairway.map(([x,y])=>({x,y}));
 const oval=(e,extra=0)=>Array.from({length:76},(_,i)=>{let a=i*Math.PI*2/76;return {x:e.x+Math.cos(a)*(e.rx+extra),y:e.y+Math.sin(a)*(e.ry+extra)}});
 const fill=(pts,color,stroke,width=1)=>{line(pts);ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}};
 const ovalFill=(e,c,s,wid=1,extra=0)=>fill(oval(e,extra),c,s,wid);
 const texture=makeTurf(ctx);
 const base=ctx.createLinearGradient(0,0,w,ht);base.addColorStop(0,'#6e874d');base.addColorStop(.43,'#496e3a');base.addColorStop(1,'#34592f');ctx.fillStyle=base;ctx.fillRect(0,0,w,ht);
 // Broad, softly shaded rough contours; decorative texture, not collision geometry.
 for(let i=0;i<80;i++){let x=seeded(i+40)*w,y=seeded(i+52)*ht,r=Math.min(w,ht)*(.035+seeded(i+86)*.12);let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%2?'#c1c67d3b':'#23412675');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(0,0,w,ht)}
 ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);
 // Apron shadow, exact fairway boundary, and directional mown stripes.
 line(poly);ctx.strokeStyle='#789c4f';ctx.lineJoin='round';ctx.lineWidth=clip(scale*2.5,1.5,9);ctx.stroke();ctx.strokeStyle='#b3bd753a';ctx.lineWidth=clip(scale*1.2,1,4);ctx.stroke();
 const fair=ctx.createLinearGradient(0,0,w,ht);fair.addColorStop(0,'#a3bd68');fair.addColorStop(.55,'#80a655');fair.addColorStop(1,'#5e8f42');fill(poly,fair,'#96b16a3b');
 ctx.save();line(poly);ctx.clip();for(let y=-70;y<h.length+80;y+=16){const a=[{x:-180,y:y-10},{x:180,y:y+10},{x:180,y:y+18},{x:-180,y:y-2}];fill(a,'#edf1ae20')}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore();
 // Water and sand edges follow the authoritative ellipses. Shading gives the
 // overhead broadcast view depth without inventing elevations or hazards.
 for(const e of h.water){ovalFill(e,'#789053',null,1,1.7);ovalFill(e,'#3c5c39',null,1,.6);const g=ctx.createLinearGradient(0,0,w,ht);g.addColorStop(0,'#8baaa2');g.addColorStop(.38,'#5b8687');g.addColorStop(.8,'#396a72');g.addColorStop(1,'#284d56');ovalFill(e,g,'#77978b',.7);ctx.save();line(oval(e));ctx.clip();ctx.lineWidth=.65;for(let y=0,i=0;y<ht;y+=5+seeded(i+7)*6,i++){ctx.strokeStyle=i%3?'#d4e3c121':'#e1ebd845';const x=seeded(i+38)*w,len=w*(.05+seeded(i+62)*.26);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len*.5,y+seeded(i)*3-1.5,x+len,y-1);ctx.stroke()}ctx.restore()}
 for(const e of h.bunkers){ovalFill(e,'#3f6034',null,1,1.5);ovalFill(e,'#9e9564',null,1,.6);const b=P({x:e.x,y:e.y}),edge=P({x:e.x,y:e.y+e.ry}),size=Math.max(8,Math.hypot(b.x-edge.x,b.y-edge.y)),g=ctx.createLinearGradient(b.x,b.y-size,b.x,b.y+size);g.addColorStop(0,'#806c49');g.addColorStop(.22,'#b79d70');g.addColorStop(.52,'#e3cfa0');g.addColorStop(1,'#e9dcb5');ovalFill(e,g,'#d3bf8e',.6);ctx.save();line(oval(e));ctx.clip();ctx.strokeStyle='#80663b1c';ctx.lineWidth=.55;for(let y=3;y<ht;y+=7){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y+12);ctx.stroke()}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore()}
 ovalFill(h.green,'#719950',null,1,3.6);ovalFill(h.green,'#92b267',null,1,1.7);const gr=ctx.createLinearGradient(0,0,w,ht);gr.addColorStop(0,'#cad991');gr.addColorStop(.45,'#a9c579');gr.addColorStop(1,'#8aaf61');ovalFill(h.green,gr,'#bdd58b',1);
 ctx.save();line(oval(h.green));ctx.clip();for(let x=h.green.x-h.green.rx-5;x<h.green.x+h.green.rx+5;x+=5){fill([{x,y:h.green.y-h.green.ry-5},{x:x+2.5,y:h.green.y-h.green.ry-5},{x:x+2.5,y:h.green.y+h.green.ry+5},{x,y:h.green.y+h.green.ry+5}],'#e3edb01b')}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore();
 if(!putt){ovalFill({x:h.tee.x,y:h.tee.y,rx:7,ry:7.5},'#739b51',null);ovalFill({x:h.tee.x,y:h.tee.y,rx:5.8,ry:6},'#9cbc6e','#a7bd7c',.5)}
 // Fine slope grid on the green when putting; leave the actual cup clear.
 if(putt){const n=Math.hypot(h.slope.x,h.slope.y)||1,c=P({x:ball.x+h.slope.x/n,y:ball.y+h.slope.y/n}),b=P(ball),d=Math.hypot(c.x-b.x,c.y-b.y)||1,dx=(c.x-b.x)/d,dy=(c.y-b.y)/d,flag=P(h.pin);ctx.save();line(oval(h.green));ctx.clip();ctx.strokeStyle='#eff3d84c';ctx.lineWidth=.75;for(let x=12;x<w;x+=45){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,ht);ctx.stroke()}for(let y=15;y<ht;y+=45){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}ctx.strokeStyle='#f1f5dfc3';for(let x=34;x<w;x+=45)for(let y=34;y<ht;y+=45){if(Math.hypot(x-flag.x,y-flag.y)<18)continue;ctx.beginPath();ctx.moveTo(x-dx*5,y-dy*5);ctx.lineTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx-dy*3,y+dy+dx*3);ctx.moveTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx+dy*3,y+dy-dx*3);ctx.stroke()}ctx.restore()}
}
function dot(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.3;ctx.stroke()}}
function golfBall(ctx,x,y,r){
 const g=ctx.createRadialGradient(x-r*.35,y-r*.45,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.62,'#faf9ec');g.addColorStop(1,'#a6b3a1');dot(ctx,x,y,r,g,'#fffdf0');
}
function shadow(ctx,x,y,height=0){
 ctx.save();ctx.fillStyle='rgba(13,28,18,'+(height>0?.24:.48)+')';ctx.beginPath();ctx.ellipse(x+2,y+3,5+height*.07,2.6+height*.035,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
export function drawScene(canvas,h,ball,plan,profile,flight=null,aim=0){
 const w=canvas.clientWidth,ht=canvas.clientHeight;if(!w||!ht)return;
 const ratio=Math.min(2,devicePixelRatio||1),putt=lieAt(h,ball)==='green',target=putt?h.pin:targetFromPlan(ball,profile,lieAt(h,ball),plan),result=flight?.result,kind=perspective(h,ball,plan.club);
 const key=[w,ht,ratio,h.id,ball.x,ball.y,target.x,target.y,result?.landing.x,result?.landing.y].join('|');let saved=cache.get(canvas);
 if(!saved||saved.key!==key){canvas.width=Math.round(w*ratio);canvas.height=Math.round(ht*ratio);const camera=makeCamera(h,ball,target,w,ht,kind,result),r=camera.raster,layer=document.createElement('canvas');const rr=Math.min(ratio,Math.sqrt(3000000/(r.width*r.height)));layer.width=Math.ceil(r.width*rr);layer.height=Math.ceil(r.height*rr);const g=layer.getContext('2d');g.scale(rr,rr);terrain(g,h,r,r.width,r.height,ball,putt);saved={key,layer,camera,rr};cache.set(canvas,saved)}
 const ctx=canvas.getContext('2d'),t=flight?.t??0,frame=saved.camera.frame(t),crop=saved.camera.crop(frame),P=frame.project,B=P(ball),T=P(putt?puttLine(h,ball,aim):target),F=P(h.pin);
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,ht);ctx.fillStyle='#4c6938';ctx.fillRect(0,0,w,ht);
 ctx.imageSmoothingQuality='medium';horizon(ctx,w,ht,saved.camera.stage.top,kind,h);drawGround(ctx,saved.layer,crop,saved.camera.stage,w,ht,saved.rr);
 const edge=ctx.createRadialGradient(w*.5,ht*.45,Math.min(w,ht)*.22,w*.5,ht*.45,Math.hypot(w,ht)*.65);edge.addColorStop(0,'#0000');edge.addColorStop(1,'#101b1760');ctx.fillStyle=edge;ctx.fillRect(0,0,w,ht);
 canvas.dataset.cameraScale=frame.scale.toFixed(4);canvas.dataset.cameraProgress=t.toFixed(4);canvas.dataset.perspective=kind;canvas.dataset.projection='perspective';canvas.dataset.aim=aim;
 if(F.x>8&&F.x<w-8&&F.y>8&&F.y<ht-8){
  const cupR=putt?clip(frame.scale*.13,4.5,10):clip(frame.scale*.16,2.5,5),flagH=putt?0:clip(frame.scale*7,14,38);
  ctx.fillStyle='#14271c70';ctx.beginPath();ctx.ellipse(F.x+1,F.y+2,cupR+1,cupR*.5,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(F.x,F.y,cupR,cupR*.55,0,0,Math.PI*2);ctx.fillStyle='#1b2b1a';ctx.fill();ctx.strokeStyle='#e5e8c8';ctx.lineWidth=1;ctx.stroke();
  if(!putt){ctx.strokeStyle='#273f2d65';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(F.x,F.y);ctx.lineTo(F.x+flagH*.56,F.y+flagH*.22);ctx.stroke();ctx.strokeStyle='#faf5e5';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(F.x,F.y);ctx.lineTo(F.x,F.y-flagH);ctx.stroke();const fg=ctx.createLinearGradient(F.x,F.y-flagH,F.x+flagH*.63,F.y-flagH*.55);fg.addColorStop(0,'#ffe7a6');fg.addColorStop(1,'#c9a157');ctx.fillStyle=fg;ctx.beginPath();ctx.moveTo(F.x,F.y-flagH);ctx.quadraticCurveTo(F.x+flagH*.36,F.y-flagH*.83,F.x+flagH*.65,F.y-flagH*.78);ctx.lineTo(F.x,F.y-flagH*.56);ctx.fill()}
 }
 else if(!putt){ctx.fillStyle='#203523dc';ctx.fillRect(w/2-43,6,86,20);ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#f1e6c1';ctx.fillText('FLAG '+(F.y<0?'↑':F.y>ht?'↓':F.x<w/2?'←':'→'),w/2,20)}
 if(!flight){
  // Show the initial direction, not a pre-solved curved putt. The pull
  // surface owns the only visible golf ball while preparing a shot.
  ctx.strokeStyle='#fff2b6ba';ctx.lineWidth=putt?1.7:1.3;ctx.setLineDash(putt?[5,6]:[4,8]);ctx.beginPath();ctx.moveTo(B.x,B.y);ctx.lineTo(T.x,T.y);ctx.stroke();ctx.setLineDash([]);
  const radius=putt?4.3:7.5;dot(ctx,T.x,T.y,radius,'#e7cc7a18','#f6dc90');
  ctx.strokeStyle='#f9edbd9c';ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(B.x,B.y,5,2.8,0,0,Math.PI*2);ctx.stroke();
  canvas.dataset.ballX=B.x.toFixed(2);canvas.dataset.ballY=B.y.toFixed(2);return
 }
 const f=result,s=flightSample(f,t),q=P(s.point),height=frame.height(s.point,s.z);
 canvas.dataset.ballX=q.x.toFixed(2);canvas.dataset.ballY=(q.y-height).toFixed(2);
 // Trail samples the actual flight/ground path. Fade older portions, not
 // invented curves, and keep the moving ball distinct from the tracer.
 const n=48,from=Math.max(0,t-(putt?.48:.68));
 ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=1;i<=n;i++){
   const a=flightSample(f,from+(t-from)*(i-1)/n),b=flightSample(f,from+(t-from)*i/n),A=P(a.point),B=P(b.point);
   const opacity=.10+.74*i/n;ctx.strokeStyle='rgba(255,246,215,'+opacity+')';ctx.lineWidth=putt?1.5:2.3;
   ctx.beginPath();ctx.moveTo(A.x,A.y-frame.height(a.point,a.z));ctx.lineTo(B.x,B.y-frame.height(b.point,b.z));ctx.stroke();
 }
 if(t>=1&&f.holed){ctx.beginPath();ctx.ellipse(F.x,F.y,10,5.5,0,0,Math.PI*2);ctx.fillStyle='#e9cf7c30';ctx.fill();ctx.strokeStyle='#fff0ad';ctx.stroke();}
 else{shadow(ctx,q.x,q.y,height);golfBall(ctx,q.x,q.y-height,putt?clip(frame.scale*.085,3.5,7):4.3)}
 if(t>=1&&f.penalty)for(let i=0;i<3;i++)dot(ctx,q.x,q.y,9+i*5,'#0000','#f2d8ae');
}
