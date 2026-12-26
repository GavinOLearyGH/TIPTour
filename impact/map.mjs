import {distance,lieAt} from './shots.mjs';
import {targetFromPlan,sweetSpot,CLUBS,flightDurations,flightPhase} from './shots.mjs';
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export function flightSample(shot,t){
 t=Math.max(0,Math.min(1,t));const phase=flightPhase(shot,t),d=flightDurations(shot),carry=shot.carryPoint,ground=shot.groundPath||[carry,shot.landing];
 if(shot.club!=='putter'&&phase==='flight'){const u=t/d.air;return {point:mix(shot.from,carry,u),z:Math.sin(Math.PI*u)*Math.min(37,6+shot.carryDistance*.17),phase,groundIndex:0}}
 if(shot.club!=='putter'&&phase==='bounce'){const u=(t-d.air)/d.bounce,frac=ground.length>1?Math.min(.25,u*.25):0;const i=frac*(ground.length-1),j=Math.floor(i);return {point:mix(ground[j],ground[Math.min(j+1,ground.length-1)],i-j),z:shot.rollDistance>0?Math.sin(Math.PI*u)*Math.min(10,shot.rollDistance*1.4):0,phase,groundIndex:j}}
 const u=shot.club==='putter'?t:Math.max(0,(t-d.air-d.bounce)/(1-d.air-d.bounce)),ease=1-Math.pow(1-u,2),frac=shot.club==='putter'?ease:.25+.75*ease;const i=Math.min(ground.length-1,frac*(ground.length-1)),j=Math.floor(i);return {point:mix(ground[j],ground[Math.min(j+1,ground.length-1)],i-j),z:0,phase,groundIndex:j};
}
// A purpose-built schematic yardage book, not a photographic course or copied layout.
export function drawMap(canvas,h,ball,plan,profile,flight=null){
  const w=canvas.clientWidth||340,ht=canvas.clientHeight||330,ratio=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(ht*ratio);
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  const d=distance(ball,h.pin),lie=lieAt(h,ball),target=targetFromPlan(ball,profile,lie,plan);
  // Keep the active landing area visible. Close-in views zoom for putts.
  const fit=flight?.result?.landing||target;
  const xs=[ball.x,target.x,fit.x],ys=[ball.y,target.y,fit.y];if(lie==='green'){xs.push(h.pin.x);ys.push(h.pin.y)}
  const viewH=Math.max(lie==='green'?12:80,Math.max(...ys)-Math.min(...ys)+(lie==='green'?10:42));
  const viewW=Math.max(lie==='green'?12:112,Math.max(...xs)-Math.min(...xs)+(lie==='green'?10:28));
  const scale=Math.min((ht-18)/viewH,(w-18)/viewW);
  const yCenter=(Math.max(...ys)+Math.min(...ys))/2,xCenter=(Math.max(...xs)+Math.min(...xs))/2;
  const px=x=>w/2+(x-xCenter)*scale,py=y=>ht/2-(y-yCenter)*scale;
  const world=(x,y)=>({x:(x-w/2)/scale+xCenter,y:(ht/2-y)/scale+yCenter});
  const grad=ctx.createLinearGradient(0,0,w,ht);grad.addColorStop(0,'#263d2d');grad.addColorStop(.55,'#395542');grad.addColorStop(1,'#1e3729');ctx.fillStyle=grad;ctx.fillRect(0,0,w,ht);
  function path(poly){ctx.beginPath();poly.forEach(([x,y],i)=>i?ctx.lineTo(px(x),py(y)):ctx.moveTo(px(x),py(y)));ctx.closePath()}
  function oval(e,color,stroke,width=1){ctx.beginPath();ctx.ellipse(px(e.x),py(e.y),e.rx*scale,e.ry*scale,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
  // Quiet contours and rough textures establish a scale without distracting labels.
  ctx.lineWidth=1;ctx.strokeStyle='#81927622';
  for(let i=-4;i<15;i++){ctx.beginPath();ctx.moveTo(-10,i*47);ctx.bezierCurveTo(w*.28,i*47+18,w*.67,i*47-18,w+10,i*47+6);ctx.stroke()}
  for(let y=5;y<h.length+30;y+=32)for(const x of [-64,62]){const jitter=Math.sin(y*1.7+x)*5;oval({x:x+jitter,y,rx:4.2,ry:5.6},'#213f2d','#42634a')};
  path(h.fairway);ctx.fillStyle='#65865a';ctx.fill();ctx.strokeStyle='#7c9866';ctx.lineWidth=1.5;ctx.stroke();
  ctx.save();path(h.fairway);ctx.clip();for(let y=-10;y<h.length+40;y+=26){ctx.fillStyle='#d4db8c12';ctx.fillRect(0,py(y+11),w,13*scale)}ctx.restore();
  for(const e of h.water){oval({...e,rx:e.rx+2,ry:e.ry+2},'#b4b58a');oval(e,'#326b7a','#78a6a6',1);ctx.save();ctx.beginPath();ctx.ellipse(px(e.x),py(e.y),e.rx*scale,e.ry*scale,0,0,Math.PI*2);ctx.clip();for(let z=-e.ry;z<e.ry;z+=5){ctx.beginPath();ctx.moveTo(px(e.x-e.rx),py(e.y+z));ctx.lineTo(px(e.x+e.rx),py(e.y+z+1));ctx.strokeStyle='#acd1d12d';ctx.stroke()}ctx.restore()}
  for(const e of h.bunkers){oval({...e,rx:e.rx+1.5,ry:e.ry+1.5},'#3b573d');oval(e,'#cdbb8a','#f1d9a0',1)}
  oval({...h.green,rx:h.green.rx+3,ry:h.green.ry+3},'#84a66b');oval(h.green,'#9dbd73','#adc78a',1);
  ctx.save();ctx.beginPath();ctx.ellipse(px(h.green.x),py(h.green.y),h.green.rx*scale,h.green.ry*scale,0,0,Math.PI*2);ctx.clip();ctx.strokeStyle='#57784535';ctx.lineWidth=1;for(let x=h.green.x-h.green.rx;x<h.green.x+h.green.rx;x+=5){ctx.beginPath();ctx.moveTo(px(x),py(h.green.y-h.green.ry));ctx.lineTo(px(x),py(h.green.y+h.green.ry));ctx.stroke()}ctx.restore();
  if(lie==='green'){
    const n=Math.hypot(h.slope.x,h.slope.y)||1,dx=h.slope.x/n,dy=-h.slope.y/n;
    ctx.save();ctx.strokeStyle='#e8eedf80';ctx.lineWidth=1.1;ctx.beginPath();ctx.ellipse(px(h.green.x),py(h.green.y),h.green.rx*scale,h.green.ry*scale,0,0,Math.PI*2);ctx.clip();
    for(let x=20;x<w;x+=36)for(let y=19;y<ht;y+=34){
      ctx.beginPath();ctx.moveTo(x-dx*6,y-dy*6);ctx.lineTo(x+dx*6,y+dy*6);ctx.lineTo(x+dx*1-dy*3,y+dy*1+dx*3);ctx.moveTo(x+dx*6,y+dy*6);ctx.lineTo(x+dx*1+dy*3,y+dy*1-dx*3);ctx.stroke();
    }ctx.restore();
  }
  oval({x:h.tee.x,y:h.tee.y,rx:8,ry:5},'#88a66a','#a2bb85');
  // The aim ring is the nominal landing point, not a guarantee of precision.
  const bx=px(ball.x),by=py(ball.y),tx=px(target.x),ty=py(target.y);
  if(!flight){ctx.save();ctx.strokeStyle='#f5db8a';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);
  const club=CLUBS.find(c=>c.id===plan.club),radius=Math.max(6,Math.min(23,distance(ball,target)*(1-sweetSpot(profile,club))*.11*scale));
  ctx.fillStyle='#f5db8a25';ctx.strokeStyle='#f5db8a';ctx.beginPath();ctx.arc(tx,ty,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(tx-5,ty);ctx.lineTo(tx+5,ty);ctx.moveTo(tx,ty-5);ctx.lineTo(tx,ty+5);ctx.stroke();ctx.restore();}
  // Flag, ball, and flight trail sit over the map to remain readable at any zoom.
  const fx=px(h.pin.x),fy=py(h.pin.y);
  if(lie==='green'&&fy>5&&fy<ht-5){ctx.fillStyle='#18231a';ctx.beginPath();ctx.arc(fx,fy,Math.max(4,Math.min(8,.14*scale)),0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f7e7b9';ctx.lineWidth=1.2;ctx.stroke()}
  else if(fy>22&&fy<ht-12){ctx.fillStyle='#192920';ctx.beginPath();ctx.arc(fx,fy,3.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fffbea';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx,fy-22);ctx.stroke();ctx.fillStyle='#f6b844';ctx.beginPath();ctx.moveTo(fx,fy-22);ctx.lineTo(fx+15,fy-17);ctx.lineTo(fx,fy-12);ctx.fill()}
  else if(fy<=22){ctx.fillStyle='#fcf4d4';ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillText('▲ FLAG',Math.max(30,Math.min(w-30,fx)),17)}
  if(flight){
    const t=Math.min(1,flight.t),f=flight.result,sample=flightSample(f,t),q=sample.point,ground=f.groundPath||[f.carryPoint,f.landing];
    const x=px(q.x),y=py(q.y),z=sample.z;
    // Flight trail and shadow show carry, bounce and actual simulated roll.
    ctx.strokeStyle='#ffffffae';ctx.lineWidth=1.9;ctx.beginPath();ctx.moveTo(bx,by);
    if(f.club!=='putter'&&sample.phase!=='flight'){ctx.lineTo(px(f.carryPoint.x),py(f.carryPoint.y))}
    if(sample.phase!=='flight')for(let k=0;k<=sample.groundIndex;k++)ctx.lineTo(px(ground[k].x),py(ground[k].y));
    ctx.lineTo(x,y);ctx.stroke();
    if(sample.phase==='flight'){
      ctx.fillStyle='#14251b72';ctx.beginPath();ctx.ellipse(x+1,y+2,5,3,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#fff3cb';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(bx,by);const u=t/flightDurations(f).air;
      for(let j=1;j<=18;j++){const v=u*j/18,p=mix(f.from,f.carryPoint,v);ctx.lineTo(px(p.x),py(p.y)-Math.sin(Math.PI*v)*Math.min(37,6+f.carryDistance*.17))}ctx.stroke();
    }
    if(t>=1&&f.holed){ctx.strokeStyle='#f6d88c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px(h.pin.x),py(h.pin.y),10,0,Math.PI*2);ctx.stroke()}
    else{ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y-z,4.8,0,Math.PI*2);ctx.fill()}
    if(t>=1&&f.penalty){ctx.strokeStyle='#f1d1a0';ctx.lineWidth=2;for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(x,y,8+j*6,0,Math.PI*2);ctx.stroke()}}
  }else{ctx.fillStyle='#101d15a0';ctx.beginPath();ctx.arc(bx+1,by+2,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bx,by,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff9df';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(bx,by,8,0,Math.PI*2);ctx.stroke()}
  ctx.fillStyle='#101d17c8';ctx.fillRect(8,ht-27,83,19);ctx.fillStyle='#e7e9db';ctx.font='600 10px system-ui';ctx.textAlign='left';ctx.fillText(flight?(flightPhase(flight.result,flight.t)==='settled'?'BALL AT REST':flightPhase(flight.result,flight.t).toUpperCase()):lie==='green'?'GREEN VIEW':'SHOT VIEW',14,ht-14);
  return {world,px,py};
}
