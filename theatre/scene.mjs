// Original, procedural oblique course illustration. All playable outlines,
// targets and flight samples come from the preserved Brackenwood geometry.
// The terrain texture and lighting are presentation only; no new obstacles.
import {lieAt,targetFromPlan} from '../impact/shots.mjs';
import {flightSample} from '../impact/map.mjs';
import {makeCamera,perspective} from './camera.mjs';
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const cache=new WeakMap();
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
 const base=ctx.createLinearGradient(0,0,w,ht);base.addColorStop(0,'#77804c');base.addColorStop(.43,'#4c6938');base.addColorStop(1,'#2d4b2b');ctx.fillStyle=base;ctx.fillRect(0,0,w,ht);
 // Broad, softly shaded rough contours; decorative texture, not collision geometry.
 for(let i=0;i<36;i++){let x=seeded(i+40)*w,y=seeded(i+52)*ht,r=Math.min(w,ht)*(.07+seeded(i+86)*.16);let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%2?'#bac07835':'#203b2370');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(0,0,w,ht)}
 ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);
 // Apron shadow, exact fairway boundary, and directional mown stripes.
 line(poly);ctx.strokeStyle='#acc17b70';ctx.lineJoin='round';ctx.lineWidth=clip(scale*2.1,1.5,8);ctx.stroke();
 const fair=ctx.createLinearGradient(0,0,w,ht);fair.addColorStop(0,'#acc678');fair.addColorStop(.55,'#83a75d');fair.addColorStop(1,'#628b48');fill(poly,fair,'#96b16a3b');
 ctx.save();line(poly);ctx.clip();for(let y=-15;y<h.length+35;y+=19){const a=[{x:-160,y},{x:160,y},{x:160,y:y+9.5},{x:-160,y:y+9.5}];fill(a,'#edecb72c')}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore();
 // Water and sand edges follow the authoritative ellipses. Shading gives the
 // overhead broadcast view depth without inventing elevations or hazards.
 for(const e of h.water){ovalFill(e,'#9aa26a',null,1,1.5);ovalFill(e,'#294c46',null,1,.55);const g=ctx.createLinearGradient(0,0,w,ht);g.addColorStop(0,'#81a39a');g.addColorStop(.38,'#4d787a');g.addColorStop(.8,'#315c64');g.addColorStop(1,'#284c54');ovalFill(e,g,'#7caca5',1);ctx.save();line(oval(e));ctx.clip();ctx.lineWidth=.65;for(let y=0,i=0;y<ht;y+=5+seeded(i+7)*6,i++){ctx.strokeStyle=i%3?'#d4e3c11a':'#e1ebd835';ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(w*.29,y-4-seeded(i)*6,w*.68,y+3+seeded(i+5)*5,w,y-1);ctx.stroke()}ctx.restore()}
 for(const e of h.bunkers){ovalFill(e,'#49612f',null,1,1.0);ovalFill(e,'#8e7955',null,1,.3);const b=P({x:e.x,y:e.y}),edge=P({x:e.x,y:e.y+e.ry}),size=Math.max(8,Math.hypot(b.x-edge.x,b.y-edge.y)),g=ctx.createLinearGradient(b.x,b.y-size,b.x,b.y+size);g.addColorStop(0,'#a58a5d');g.addColorStop(.31,'#cfb482');g.addColorStop(.66,'#ebd4a2');g.addColorStop(1,'#f0e0b4');ovalFill(e,g,'#d8bc88',1);ctx.save();line(oval(e));ctx.clip();ctx.strokeStyle='#80663b1c';ctx.lineWidth=.55;for(let y=3;y<ht;y+=7){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y+12);ctx.stroke()}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore()}
 ovalFill(h.green,'#668846',null,1,4.0);ovalFill(h.green,'#9ab666',null,1,2.1);const gr=ctx.createLinearGradient(0,0,w,ht);gr.addColorStop(0,'#d1de9a');gr.addColorStop(.45,'#b4ce82');gr.addColorStop(1,'#80a85b');ovalFill(h.green,gr,'#bdd58b',1);
 ctx.save();line(oval(h.green));ctx.clip();for(let x=h.green.x-h.green.rx-5;x<h.green.x+h.green.rx+5;x+=5){fill([{x,y:h.green.y-h.green.ry-5},{x:x+2.5,y:h.green.y-h.green.ry-5},{x:x+2.5,y:h.green.y+h.green.ry+5},{x,y:h.green.y+h.green.ry+5}],'#e3edb01b')}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore();
 if(!putt)ovalFill({x:h.tee.x,y:h.tee.y,rx:5.5,ry:6},'#8eac61','#a7bd7c');
 // Fine slope grid on the green when putting; leave the actual cup clear.
 if(putt){const n=Math.hypot(h.slope.x,h.slope.y)||1,c=P({x:ball.x+h.slope.x/n,y:ball.y+h.slope.y/n}),b=P(ball),d=Math.hypot(c.x-b.x,c.y-b.y)||1,dx=(c.x-b.x)/d,dy=(c.y-b.y)/d,flag=P(h.pin);ctx.save();line(oval(h.green));ctx.clip();ctx.strokeStyle='#ecf2cf2f';ctx.lineWidth=.75;for(let x=12;x<w;x+=45){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,ht);ctx.stroke()}for(let y=15;y<ht;y+=45){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}ctx.strokeStyle='#f1f5dfa5';for(let x=34;x<w;x+=45)for(let y=34;y<ht;y+=45){if(Math.hypot(x-flag.x,y-flag.y)<18)continue;ctx.beginPath();ctx.moveTo(x-dx*5,y-dy*5);ctx.lineTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx-dy*3,y+dy+dx*3);ctx.moveTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx+dy*3,y+dy-dx*3);ctx.stroke()}ctx.restore()}
}
function dot(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.3;ctx.stroke()}}
function golfBall(ctx,x,y,r){
 const g=ctx.createRadialGradient(x-r*.35,y-r*.45,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.62,'#faf9ec');g.addColorStop(1,'#a6b3a1');dot(ctx,x,y,r,g,'#fffdf0');
}
function shadow(ctx,x,y,height=0){
 ctx.save();ctx.fillStyle='rgba(13,28,18,'+(height>0?.24:.48)+')';ctx.beginPath();ctx.ellipse(x+2,y+3,5+height*.07,2.6+height*.035,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
export function drawScene(canvas,h,ball,plan,profile,flight=null){
 const w=canvas.clientWidth,ht=canvas.clientHeight;if(!w||!ht)return;
 const ratio=Math.min(2,devicePixelRatio||1),putt=lieAt(h,ball)==='green',target=targetFromPlan(ball,profile,lieAt(h,ball),plan),result=flight?.result,kind=perspective(h,ball,plan.club);
 const key=[w,ht,ratio,h.id,ball.x,ball.y,target.x,target.y,result?.landing.x,result?.landing.y].join('|');let saved=cache.get(canvas);
 if(!saved||saved.key!==key){canvas.width=Math.round(w*ratio);canvas.height=Math.round(ht*ratio);const camera=makeCamera(h,ball,target,w,ht,kind,result),r=camera.raster,layer=document.createElement('canvas');layer.width=Math.ceil(r.width*ratio);layer.height=Math.ceil(r.height*ratio);const g=layer.getContext('2d');g.scale(ratio,ratio);terrain(g,h,r,r.width,r.height,ball,putt);saved={key,layer,camera};cache.set(canvas,saved)}
 const ctx=canvas.getContext('2d'),t=flight?.t??0,frame=saved.camera.frame(t),crop=saved.camera.crop(frame),P=frame.project,B=P(ball),T=P(target),F=P(h.pin);
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,ht);ctx.fillStyle='#4c6938';ctx.fillRect(0,0,w,ht);
 ctx.imageSmoothingQuality='high';ctx.drawImage(saved.layer,crop.x*ratio,crop.y*ratio,crop.width*ratio,crop.height*ratio,0,0,w,ht);
 const edge=ctx.createRadialGradient(w*.5,ht*.45,Math.min(w,ht)*.22,w*.5,ht*.45,Math.hypot(w,ht)*.65);edge.addColorStop(0,'#0000');edge.addColorStop(1,'#101b1760');ctx.fillStyle=edge;ctx.fillRect(0,0,w,ht);
 canvas.dataset.cameraScale=frame.scale.toFixed(4);canvas.dataset.cameraProgress=t.toFixed(4);canvas.dataset.perspective=kind;
 if(F.x>9&&F.x<w-9&&F.y>8&&F.y<ht-8){
  shadow(ctx,F.x,F.y);dot(ctx,F.x,F.y,putt?5.7:3.6,'#17251a','#f2ead0');
  if(!putt){ctx.strokeStyle='#253e2b60';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(F.x,F.y);ctx.lineTo(F.x+15,F.y+11);ctx.stroke();ctx.strokeStyle='#faf5e5';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(F.x,F.y);ctx.lineTo(F.x,F.y-29);ctx.stroke();const fg=ctx.createLinearGradient(F.x,F.y-30,F.x+19,F.y-10);fg.addColorStop(0,'#ffe6a2');fg.addColorStop(1,'#d6ac59');ctx.fillStyle=fg;ctx.beginPath();ctx.moveTo(F.x,F.y-29);ctx.lineTo(F.x+19,F.y-24);ctx.lineTo(F.x,F.y-17);ctx.fill()}
 }
 else if(!putt){ctx.fillStyle='#203523dc';ctx.fillRect(w/2-43,6,86,20);ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#f1e6c1';ctx.fillText('FLAG '+(F.y<0?'↑':F.y>ht?'↓':F.x<w/2?'←':'→'),w/2,20)}
 if(!flight){
  ctx.strokeStyle='#fff2b6b0';ctx.lineWidth=1.3;ctx.setLineDash([4,7]);ctx.beginPath();ctx.moveTo(B.x,B.y);ctx.lineTo(T.x,T.y);ctx.stroke();ctx.setLineDash([]);
  const radius=putt?6:9;dot(ctx,T.x,T.y,radius,'#e7cc7a22','#f6dc90');ctx.strokeStyle='#fae4a8';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(T.x-radius-3,T.y);ctx.lineTo(T.x-radius+3,T.y);ctx.moveTo(T.x+radius-3,T.y);ctx.lineTo(T.x+radius+3,T.y);ctx.stroke();shadow(ctx,B.x,B.y);golfBall(ctx,B.x,B.y,5.3);
  canvas.dataset.ballX=B.x.toFixed(2);canvas.dataset.ballY=B.y.toFixed(2);return
 }
 const f=result,s=flightSample(f,t),q=P(s.point),height=s.z*frame.heightScale;
 canvas.dataset.ballX=q.x.toFixed(2);canvas.dataset.ballY=(q.y-height).toFixed(2);
 // Trail samples the actual flight/ground path. Fade older portions, not
 // invented curves, and keep the moving ball distinct from the tracer.
 const n=48,from=Math.max(0,t-(putt?.48:.68));
 ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=1;i<=n;i++){
   const a=flightSample(f,from+(t-from)*(i-1)/n),b=flightSample(f,from+(t-from)*i/n),A=P(a.point),B=P(b.point);
   const opacity=.10+.74*i/n;ctx.strokeStyle='rgba(255,246,215,'+opacity+')';ctx.lineWidth=putt?1.5:2.3;
   ctx.beginPath();ctx.moveTo(A.x,A.y-a.z*frame.heightScale);ctx.lineTo(B.x,B.y-b.z*frame.heightScale);ctx.stroke();
 }
 if(t>=1&&f.holed){dot(ctx,F.x,F.y,11,'#e9cf7c30','#fff0ad');dot(ctx,F.x,F.y,4.3,'#15241a');}
 else{shadow(ctx,q.x,q.y,height);golfBall(ctx,q.x,q.y-height,putt?5.6:5.1)}
 if(t>=1&&f.penalty)for(let i=0;i<3;i++)dot(ctx,q.x,q.y,9+i*5,'#0000','#f2d8ae');
}
