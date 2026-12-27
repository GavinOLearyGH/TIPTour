// Original TIPTour overhead course data. All positions and dimensions are in yards.
// One geometry source for rendering, lie resolution, camera and the shot model.
export const v=(x,y)=>({x,y});
export const add=(a,b)=>v(a.x+b.x,a.y+b.y);
export const sub=(a,b)=>v(a.x-b.x,a.y-b.y);
export const mul=(a,k)=>v(a.x*k,a.y*k);
export const dot=(a,b)=>a.x*b.x+a.y*b.y;
export const length=a=>Math.hypot(a.x,a.y);
export const distance=(a,b)=>length(sub(a,b));
export const unit=a=>length(a)>1e-8?mul(a,1/length(a)):v(0,1);
export const lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
export const rotate=(a,r)=>v(a.x*Math.cos(r)-a.y*Math.sin(r),a.x*Math.sin(r)+a.y*Math.cos(r));
const p=points=>points.map(([x,y])=>v(x,y));
// Catmull-Rom sampled polygons: visible edges and surface queries are identical.
export function contour(points,samples=9){
 const a=p(points),out=[];
 for(let i=0;i<a.length;i++){
  const q=a[(i+a.length-1)%a.length],r=a[i],s=a[(i+1)%a.length],t=a[(i+2)%a.length];
  for(let j=0;j<samples;j++){const u=j/samples,u2=u*u,u3=u2*u;const f=k=>.5*((2*r[k])+(-q[k]+s[k])*u+(2*q[k]-5*r[k]+4*s[k]-t[k])*u2+(-q[k]+3*r[k]-3*s[k]+t[k])*u3);out.push(v(f('x'),f('y')))}
 }return out;
}
export function ellipse(x,y,rx,ry,angle=0,n=48){
 return Array.from({length:n},(_,i)=>add(v(x,y),rotate(v(rx*Math.cos(i*2*Math.PI/n),ry*Math.sin(i*2*Math.PI/n)),angle)));
}
export function inside(point,polygon){
 let hit=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[i],b=polygon[j];if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
 }return hit;
}
const grove=(x,y,rx,ry,n,seed)=>Array.from({length:n},(_,i)=>{
 const r=Math.sqrt(((i*73+seed*11)%101)/101),a=(i*2.39996+seed),size=3.5+((i*29+seed)%7)*.65;
 return {x:x+Math.cos(a)*rx*r,y:y+Math.sin(a)*ry*r,size};
});
const bunker=(x,y,rx,ry,a=0)=>ellipse(x,y,rx,ry,a,36);
const PARK={
 id:'parkland',name:'Brackenwood',hole:'The Oak Bend',par:4,yards:367,biome:'Parkland',
 tee:v(-27,0),pin:v(45,360),green:contour([[23,342],[43,338],[64,349],[66,365],[53,382],[30,376],[18,359]]),
 fairways:[contour([[-44,30],[-13,35],[-7,86],[1,135],[29,177],[43,217],[51,268],[48,318],[35,333],[16,319],[12,275],[7,232],[-16,196],[-37,156],[-51,102],[-50,55]])],
 bunkers:[bunker(42,209,11,17,-.35),bunker(15,348,10,13,.3),bunker(67,372,11,8,-.5)],
 waters:[contour([[27,119],[66,117],[87,145],[84,180],[60,188],[33,182],[25,156]])],
 tees:[ellipse(-27,0,8,10,-.1)],waypoints:[v(13,218)],wind:v(4,2),slope:v(.12,.07),
 bounds:{minX:-113,maxX:114,minY:-35,maxY:414},
 trees:[...grove(-76,110,22,95,25,2),...grove(79,246,22,58,18,4),...grove(-33,290,24,51,21,7),...grove(88,48,16,41,14,5),...grove(36,401,42,13,15,8)],
 scenery:[{kind:'path',points:p([[-92,-20],[-86,69],[-71,175],[-53,241],[-58,326],[-39,398]])}],
 practice:{approach:v(18,235),bunker:v(15,348),putt:v(39,350)}
};
const LINKS={
 id:'links',name:'Atlantic Head',hole:'The Salt Wind',par:3,yards:172,biome:'Links',
 tee:v(-12,0),pin:v(9,170),green:contour([[-11,151],[12,150],[31,164],[28,181],[11,191],[-9,186],[-21,166]]),
 fairways:[contour([[-20,37],[5,45],[15,72],[11,109],[18,136],[10,150],[-9,145],[-23,116],[-33,78],[-30,52]])],
 bunkers:[bunker(-20,151,7,9,.2),bunker(31,160,6,10,-.45),bunker(-10,190,9,5,.2),bunker(14,113,7,10,.7)],
 waters:[],tees:[ellipse(-12,0,9,9)],waypoints:[],wind:v(-9,3),slope:v(-.18,.1),
 bounds:{minX:-110,maxX:101,minY:-38,maxY:230},
 trees:[],scenery:[{kind:'coast',points:contour([[62,-100],[87,-90],[130,0],[125,250],[77,270],[55,198],[62,148],[48,107],[61,65]])},
 ...Array.from({length:15},(_,i)=>({kind:'dune',x:(i%2? -1:1)*(39+(i*13)%22),y:5+i*13,rx:12+(i%4)*3,ry:11+(i%3)*4}))],
 practice:{approach:v(-4,107),bunker:v(-20,151),putt:v(1,159)}
};
const DESERT={
 id:'desert',name:'Redstone',hole:'The Dry Crossing',par:5,yards:533,biome:'Desert',
 tee:v(-42,0),pin:v(48,520),green:contour([[27,503],[47,495],[66,505],[74,523],[63,540],[42,545],[23,532],[17,515]]),
 fairways:[contour([[-57,27],[-28,31],[-18,72],[-12,126],[2,164],[5,215],[-8,240],[-32,232],[-38,197],[-45,153],[-61,102],[-65,56]]),
 contour([[-12,280],[12,272],[31,295],[39,344],[55,388],[67,440],[56,483],[43,498],[25,485],[24,449],[15,411],[7,372],[-9,332],[-18,299]])],
 bunkers:[bunker(4,208,10,14,-.2),bunker(57,403,10,19,.2),bunker(18,500,12,10,-.4),bunker(72,537,11,8,.5)],
 waters:[],tees:[ellipse(-42,0,8,10)],waypoints:[v(-20,232),v(32,421)],wind:v(5,-2),slope:v(.13,-.12),
 bounds:{minX:-118,maxX:134,minY:-40,maxY:572},
 trees:[],scenery:[{kind:'wash',points:p([[-120,228],[-60,250],[-14,258],[32,252],[82,266],[138,239]])},
 ...Array.from({length:45},(_,i)=>({kind:'rock',x:(i%2?-1:1)*(65+i%6*9),y:-15+(i*73)%570,size:2+i%5})),
 ...Array.from({length:22},(_,i)=>({kind:'scrub',x:(i%2?-1:1)*(78+i%4*7),y:15+(i*83)%520,size:2+i%3}))],
 practice:{approach:v(35,397),bunker:v(18,500),putt:v(40,507)}
};
export const HOLES=Object.freeze([PARK,LINKS,DESERT]);
export const holeById=id=>HOLES.find(h=>h.id===id);
export const SURFACES={tee:'Tee',fairway:'Fairway',rough:'Rough',green:'Green',bunker:'Bunker',water:'Water',waste:'Waste area',out:'Out of bounds'};
export function lieAt(h,ball){
 const b=h.bounds;if(ball.x<b.minX||ball.x>b.maxX||ball.y<b.minY||ball.y>b.maxY)return 'out';
 if(h.waters.some(poly=>inside(ball,poly))||h.scenery.some(s=>s.kind==='coast'&&inside(ball,s.points)))return 'water';
 if(h.green&&inside(ball,h.green))return 'green';
 if(h.bunkers.some(poly=>inside(ball,poly)))return 'bunker';
 if(h.tees.some(poly=>inside(ball,poly)))return 'tee';
 if(h.fairways.some(poly=>inside(ball,poly)))return 'fairway';
 return h.id==='desert'?'waste':'rough';
}
export function shotTarget(h,ball){
 const d=distance(ball,h.pin);
 if(d<235)return h.pin;
 // Use only still-ahead landing areas; no snapping or artificial stroke outcomes.
 return h.waypoints.find(w=>w.y>ball.y+65&&distance(ball,w)<265)??h.pin;
}
