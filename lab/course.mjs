// Original fictional yardage-book layouts. Coordinates are yards, +y toward the green.
const ellipse=(x,y,rx,ry)=>({x,y,rx,ry});
export const HOLES=Object.freeze([
 {id:'hollow',name:'Bracken Hollow',par:4,length:302,tee:{x:-8,y:0},pin:{x:13,y:302},green:ellipse(5,297,19,22),
  fairway:[[-22,14],[12,14],[22,75],[15,132],[4,185],[20,238],[25,274],[-14,285],[-34,236],[-39,170],[-25,102]],
  bunkers:[ellipse(28,177,11,20),ellipse(25,278,12,11),ellipse(-20,305,8,13)],water:[],route:[[0,85],[-14,171],[0,240],[5,297]],wind:{x:1.6,y:-.8},description:'A gentle dogleg with a guarded approach.'},
 {id:'brook',name:'Willow Brook',par:3,length:153,tee:{x:2,y:0},pin:{x:13,y:153},green:ellipse(3,148,20,19),
  fairway:[[-22,16],[18,18],[20,67],[-7,103],[-23,135],[-32,100],[-27,55]],
  bunkers:[ellipse(-23,154,9,13),ellipse(18,167,11,9)],water:[ellipse(24,108,18,25)],route:[[-10,70],[-6,122],[3,148]],wind:{x:-2.1,y:.7},description:'Water short-right; the middle of the green is a safe target.'},
 {id:'meadow',name:'High Meadow',par:5,length:430,tee:{x:0,y:0},pin:{x:9,y:430},green:ellipse(3,426,21,24),
  fairway:[[-20,16],[22,16],[34,91],[28,155],[5,211],[-5,268],[17,337],[25,404],[-21,418],[-32,344],[-53,268],[-37,207],[-12,151],[-29,80]],
  bunkers:[ellipse(36,156,10,18),ellipse(-41,269,11,18),ellipse(23,403,12,12),ellipse(-20,438,9,12)],water:[ellipse(27,310,17,30)],
  route:[[4,90],[10,153],[-23,252],[-9,350],[3,426]],wind:{x:1.1,y:1.4},description:'A winding three-shot hole with a dangerous right-side landing area.'}
].map(h=>Object.freeze(h)));
export const PAR=HOLES.reduce((n,h)=>n+h.par,0);
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const insideEllipse=(p,e)=>((p.x-e.x)/e.rx)**2+((p.y-e.y)/e.ry)**2<=1;
export function insidePolygon(p,poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [xi,yi]=poly[i],[xj,yj]=poly[j];
    if((yi>p.y)!==(yj>p.y)&&p.x<(xj-xi)*(p.y-yi)/(yj-yi)+xi)inside=!inside;
  }
  return inside;
}
export function lieAt(h,p){
  if(p.x<-71||p.x>71||p.y<-18||p.y>h.length+39)return 'out';
  if(h.water.some(e=>insideEllipse(p,e)))return 'water';
  if(h.bunkers.some(e=>insideEllipse(p,e)))return 'bunker';
  if(insideEllipse(p,h.green))return 'green';
  if(distance(p,h.tee)<3)return 'tee';
  return insidePolygon(p,h.fairway)?'fairway':'rough';
}
export function safeTarget(h,ball,reach=185){
  if(distance(ball,h.pin)<reach*.94)return {x:h.green.x,y:h.green.y};
  const candidates=h.route.map(([x,y])=>({x,y})).filter(p=>p.y>ball.y+25&&distance(ball,p)<reach*.97);
  if(candidates.length)return candidates.at(-1);
  const next=h.route.find(([,y])=>y>ball.y+20);
  if(next){const [x,y]=next,d=Math.hypot(x-ball.x,y-ball.y),f=Math.min(1,reach*.85/d);return{x:ball.x+(x-ball.x)*f,y:ball.y+(y-ball.y)*f}}
  return {x:h.green.x,y:h.green.y};
}
