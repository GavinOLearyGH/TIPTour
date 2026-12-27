// Original, procedural oblique course illustration. All playable outlines,
// targets and flight samples come from the preserved Brackenwood geometry.
// The terrain texture and lighting are presentation only; no new obstacles.
import {distance,lieAt,targetFromPlan,flightDurations} from '../impact/shots.mjs';
import {flightSample} from '../impact/map.mjs';
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const cache=new WeakMap();
export function cameraFrame(h,ball,target,end,w,ht,putt){
 const angle=Math.atan2(target.y-ball.y,target.x-ball.x),fx=Math.cos(angle),fy=Math.sin(angle),rx=fy,ry=-fx;
 const local=q=>({u:(q.x-ball.x)*rx+(q.y-ball.y)*ry,v:(q.x-ball.x)*fx+(q.y-ball.y)*fy});
 const points=[ball,target,end].filter(Boolean);if(putt||distance(ball,h.pin)<=distance(ball,target)*1.2+12)points.push(h.pin);
 const pos=points.map(local),u0=Math.min(...pos.map(q=>q.u)),u1=Math.max(...pos.map(q=>q.u)),v0=Math.min(...pos.map(q=>q.v)),v1=Math.max(...pos.map(q=>q.v));
 const margin=putt?Math.max(1.5,distance(ball,h.pin)*.30):Math.max(10,distance(ball,target)*.09);
 const width=Math.max(putt?6:38,u1-u0+margin*2),length=Math.max(putt?7:28,v1-v0+margin*2);
 // A modest oblique camera foreshortens along the line of play. Fit endpoints,
 // rather than cropping the ball or destination to make the scene dramatic.
 const aspect=putt?.82:.68,scale=Math.min((w-24)/width,(ht-24)/(length*aspect)),cx=(u0+u1)/2,cv=(v0+v1)/2;
 const project=q=>{const a=local(q);return {x:w/2+(a.u-cx)*scale,y:ht/2-(a.v-cv)*scale*aspect}};
 return {project,scale,aspect,local,angle};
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
 const base=ctx.createLinearGradient(0,0,w,ht);base.addColorStop(0,'#516a35');base.addColorStop(.48,'#3d612e');base.addColorStop(1,'#314d25');ctx.fillStyle=base;ctx.fillRect(0,0,w,ht);
 // Broad, softly shaded rough contours; decorative texture, not collision geometry.
 for(let i=0;i<14;i++){let x=seeded(i+40)*w,y=seeded(i+52)*ht,r=45+seeded(i+86)*85;let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%2?'#b7a86b18':'#18331c55');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(0,0,w,ht)}
 ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);
 // Apron shadow, exact fairway boundary, and directional mown stripes.
 line(poly);ctx.strokeStyle='#9bad6655';ctx.lineJoin='round';ctx.lineWidth=clip(scale*3.5,2,10);ctx.stroke();
 const fair=ctx.createLinearGradient(0,0,w,ht);fair.addColorStop(0,'#92ac55');fair.addColorStop(.55,'#739c43');fair.addColorStop(1,'#6d9145');fill(poly,fair,'#96b16a3b');
 ctx.save();line(poly);ctx.clip();for(let y=-15;y<h.length+35;y+=19){const a=[{x:-160,y},{x:160,y},{x:160,y:y+9.5},{x:-160,y:y+9.5}];fill(a,'#e1e6b529')}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore();
 // Water and sand edges follow the authoritative ellipses. Shading gives the
 // overhead broadcast view depth without inventing elevations or hazards.
 for(const e of h.water){ovalFill(e,'#b1b375',null,1,2.6);ovalFill(e,'#1a4144',null,1,.7);const g=ctx.createLinearGradient(0,0,w,ht);g.addColorStop(0,'#658b88');g.addColorStop(.5,'#326574');g.addColorStop(1,'#224d56');ovalFill(e,g,'#7caca5',1);ctx.save();line(oval(e));ctx.clip();ctx.strokeStyle='#d4e3c12c';ctx.lineWidth=1;for(let y=0;y<ht;y+=7){ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(w*.25,y-2,w*.68,y+3,w,y);ctx.stroke()}ctx.restore()}
 for(const e of h.bunkers){ovalFill(e,'#354b29',null,1,1.6);ovalFill(e,'#716241');const g=ctx.createLinearGradient(0,0,0,ht);g.addColorStop(0,'#c8b17d');g.addColorStop(.5,'#e6c995');g.addColorStop(1,'#ead7a5');ovalFill(e,g,'#d8bc88',1);ctx.save();line(oval(e));ctx.clip();ctx.strokeStyle='#80663b25';for(let y=3;y<ht;y+=6){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y+12);ctx.stroke()}ctx.restore()}
 ovalFill(h.green,'#9bb35e',null,1,3.2);const gr=ctx.createLinearGradient(0,0,w,ht);gr.addColorStop(0,'#b0ca7b');gr.addColorStop(.55,'#a0bd67');gr.addColorStop(1,'#84ab55');ovalFill(h.green,gr,'#bdd58b',1);
 ctx.save();line(oval(h.green));ctx.clip();for(let x=h.green.x-h.green.rx-5;x<h.green.x+h.green.rx+5;x+=5){fill([{x,y:h.green.y-h.green.ry-5},{x:x+2.5,y:h.green.y-h.green.ry-5},{x:x+2.5,y:h.green.y+h.green.ry+5},{x,y:h.green.y+h.green.ry+5}],'#e3edb01b')}ctx.fillStyle=texture;ctx.fillRect(0,0,w,ht);ctx.restore();
 if(!putt)ovalFill({x:h.tee.x,y:h.tee.y,rx:5.5,ry:6},'#8eac61','#a7bd7c');
 // Fine slope grid on the green when putting; leave the actual cup clear.
 if(putt){const n=Math.hypot(h.slope.x,h.slope.y)||1,c=P({x:ball.x+h.slope.x/n,y:ball.y+h.slope.y/n}),b=P(ball),d=Math.hypot(c.x-b.x,c.y-b.y)||1,dx=(c.x-b.x)/d,dy=(c.y-b.y)/d,flag=P(h.pin);ctx.save();line(oval(h.green));ctx.clip();ctx.strokeStyle='#ecf2cf3c';ctx.lineWidth=.75;for(let x=12;x<w;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,ht);ctx.stroke()}for(let y=15;y<ht;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}ctx.strokeStyle='#f1f5df98';for(let x=27;x<w;x+=32)for(let y=27;y<ht;y+=32){if(Math.hypot(x-flag.x,y-flag.y)<18)continue;ctx.beginPath();ctx.moveTo(x-dx*5,y-dy*5);ctx.lineTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx-dy*3,y+dy+dx*3);ctx.moveTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx+dy*3,y+dy-dx*3);ctx.stroke()}ctx.restore()}
 // Light edge vignette, not a card of floating icons.
 const edge=ctx.createRadialGradient(w*.5,ht*.45,Math.min(w,ht)*.2,w*.5,ht*.45,Math.hypot(w,ht)*.6);edge.addColorStop(0,'#0000');edge.addColorStop(1,'#101b1770');ctx.fillStyle=edge;ctx.fillRect(0,0,w,ht);
}
function dot(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.3;ctx.stroke()}}
export function drawScene(canvas,h,ball,plan,profile,flight=null){
 const w=canvas.clientWidth,ht=canvas.clientHeight;if(!w||!ht)return;
 const ratio=Math.min(2,devicePixelRatio||1),putt=lieAt(h,ball)==='green',target=targetFromPlan(ball,profile,lieAt(h,ball),plan),result=flight?.result,fit=result?.landing;
 const key=[w,ht,ratio,h.id,ball.x,ball.y,target.x,target.y,fit?.x,fit?.y].join('|');let saved=cache.get(canvas);
 if(!saved||saved.key!==key){canvas.width=Math.round(w*ratio);canvas.height=Math.round(ht*ratio);const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;const g=layer.getContext('2d');g.scale(ratio,ratio);const frame=cameraFrame(h,ball,target,fit,w,ht,putt);terrain(g,h,frame,w,ht,ball,putt);saved={key,layer,frame};cache.set(canvas,saved)}
 const ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(saved.layer,0,0);ctx.setTransform(ratio,0,0,ratio,0,0);const P=saved.frame.project,B=P(ball),T=P(target),F=P(h.pin);
 if(F.x>5&&F.x<w-5&&F.y>7&&F.y<ht-7){dot(ctx,F.x,F.y,putt?5:3.8,'#24301b','#e6edc5');if(!putt){ctx.strokeStyle='#f6f4e9';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(F.x,F.y);ctx.lineTo(F.x,F.y-30);ctx.stroke();ctx.fillStyle='#efca72';ctx.beginPath();ctx.moveTo(F.x,F.y-30);ctx.lineTo(F.x+19,F.y-24);ctx.lineTo(F.x,F.y-18);ctx.fill()}}
 else if(!putt){ctx.fillStyle='#1e3025c9';ctx.fillRect(w/2-45,6,90,21);ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#f1e6c1';ctx.fillText('FLAG '+(F.y<0?'↑':F.x<w/2?'←':'→'),w/2,20)}
 if(!flight){ctx.strokeStyle='#fdf1babe';ctx.lineWidth=1.6;ctx.setLineDash([5,6]);ctx.beginPath();ctx.moveTo(B.x,B.y);ctx.lineTo(T.x,T.y);ctx.stroke();ctx.setLineDash([]);dot(ctx,T.x,T.y,putt?6:10,'#d5b9782a','#f5db8a');dot(ctx,B.x+1,B.y+3,7,'#18281e85');dot(ctx,B.x,B.y,5.3,'#fff','#dfdfd2');return}
 const f=result,t=flight.t,s=flightSample(f,t),q=P(s.point),d=flightDurations(f),path=f.groundPath||[f.carryPoint,f.landing];
 const zScale=clip(ht/260,.6,1.6),height=s.z*zScale;
 ctx.strokeStyle='#fdf8e9a0';ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(B.x,B.y);
 if(f.club!=='putter'){
  const u=s.phase==='flight'?Math.min(1,t/d.air):1;
  for(let i=1;i<=32;i++){const v=u*i/32,a=P(mix(f.from,f.carryPoint,v));ctx.lineTo(a.x,a.y-Math.sin(Math.PI*v)*Math.min(37,6+f.carryDistance*.17)*zScale)}
 }
 if(s.phase!=='flight'){for(let i=0;i<=s.groundIndex;i++){const a=P(path[i]);ctx.lineTo(a.x,a.y)}}ctx.lineTo(q.x,q.y-height);ctx.stroke();
 if(t>=1&&f.holed){dot(ctx,F.x,F.y,9,'#d9bb6c35','#ffe3a0');dot(ctx,F.x,F.y,4,'#19251b')}else{ctx.save();ctx.fillStyle='#13281d75';ctx.beginPath();ctx.ellipse(q.x+2,q.y+2,6,3,0,0,Math.PI*2);ctx.fill();ctx.restore();dot(ctx,q.x,q.y-height,5,'#fff','#eee6c8')}
 if(t>=1&&f.penalty)for(let i=0;i<3;i++)dot(ctx,q.x,q.y,9+i*5,'#0000','#f2d8ae');
}
