import {distance,lieAt} from './course.mjs';
import {targetFromPlan,sweetSpot,CLUBS} from './engine.mjs';
// A purpose-built schematic yardage book, not a photographic course or copied layout.
export function drawMap(canvas,h,ball,plan,profile,flight=null){
  const w=canvas.clientWidth||340,ht=canvas.clientHeight||330,ratio=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(ht*ratio);
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  const d=distance(ball,h.pin),lie=lieAt(h,ball),target=targetFromPlan(ball,profile,lie,plan);
  // Keep the active landing area visible. Close-in views zoom for putts.
  const viewH=lie==='green'?Math.max(38,d+23):Math.min(245,Math.max(92,d+58,distance(ball,target)+45));
  const scale=Math.min((ht-20)/viewH,(w-18)/(lie==='green'?45:100));
  const yCenter=lie==='green'?(ball.y+h.pin.y)/2:Math.min(h.length+12-viewH*.35,ball.y+viewH*.38);
  const xCenter=lie==='green'?(ball.x+h.pin.x)/2:(ball.x+Math.max(-35,Math.min(35,target.x)))*.2;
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
  oval({x:h.tee.x,y:h.tee.y,rx:8,ry:5},'#88a66a','#a2bb85');
  // The aim ring is the nominal landing point, not a guarantee of precision.
  const bx=px(ball.x),by=py(ball.y),tx=px(target.x),ty=py(target.y);
  ctx.save();ctx.strokeStyle='#f5db8a';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);
  const club=CLUBS.find(c=>c.id===plan.club),radius=Math.max(6,Math.min(23,distance(ball,target)*(1-sweetSpot(profile,club))*.11*scale));
  ctx.fillStyle='#f5db8a25';ctx.strokeStyle='#f5db8a';ctx.beginPath();ctx.arc(tx,ty,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(tx-5,ty);ctx.lineTo(tx+5,ty);ctx.moveTo(tx,ty-5);ctx.lineTo(tx,ty+5);ctx.stroke();ctx.restore();
  // Flag, ball, and flight trail sit over the map to remain readable at any zoom.
  const fx=px(h.pin.x),fy=py(h.pin.y);
  if(fy>22&&fy<ht-12){ctx.fillStyle='#192920';ctx.beginPath();ctx.arc(fx,fy,3.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fffbea';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx,fy-22);ctx.stroke();ctx.fillStyle='#f6b844';ctx.beginPath();ctx.moveTo(fx,fy-22);ctx.lineTo(fx+15,fy-17);ctx.lineTo(fx,fy-12);ctx.fill()}
  else if(fy<=22){ctx.fillStyle='#fcf4d4';ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillText('▲ FLAG',Math.max(30,Math.min(w-30,fx)),17)}
  if(flight){const t=Math.min(1,flight.t),f=flight.result;
    const x=px(f.from.x+(f.landing.x-f.from.x)*t),y=py(f.from.y+(f.landing.y-f.from.y)*t);
    ctx.strokeStyle='#ffffff99';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y-10*Math.sin(Math.PI*t),4.5,0,Math.PI*2);ctx.fill();
  }else{ctx.fillStyle='#101d15a0';ctx.beginPath();ctx.arc(bx+1,by+2,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bx,by,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff9df';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(bx,by,8,0,Math.PI*2);ctx.stroke()}
  ctx.fillStyle='#101d17c8';ctx.fillRect(8,ht-27,83,19);ctx.fillStyle='#e7e9db';ctx.font='600 10px system-ui';ctx.textAlign='left';ctx.fillText(lie==='green'?'GREEN VIEW':'SHOT VIEW',14,ht-14);
  return {world,px,py};
}
