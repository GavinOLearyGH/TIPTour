import {HOLES as originals,v,contour,ellipse} from '../rhythm/course.mjs';
export * from '../rhythm/course.mjs';
const grove=(x,y,rx,ry,n,seed)=>Array.from({length:n},(_,i)=>{const r=Math.sqrt(((i*73+seed*11)%101)/101),a=i*2.39996+seed;return {x:x+Math.cos(a)*rx*r,y:y+Math.sin(a)*ry*r,size:3.5+((i*29+seed)%7)*.65}});
const brook={id:'parkland-2',name:'Brackenwood',hole:'Willow Brook',par:3,yards:164,biome:'Parkland',tee:v(-12,0),pin:v(10,162),
 green:contour([[-12,144],[9,140],[29,150],[32,169],[17,185],[-6,182],[-19,164]]),
 fairways:[contour([[-25,27],[-5,23],[9,48],[4,77],[13,111],[6,138],[-15,143],[-30,117],[-34,72]])],
 bunkers:[contour([[-24,142],[-15,133],[-6,139],[-9,150],[-19,155]]),contour([[25,174],[41,171],[45,181],[34,192],[23,185]])],
 waters:[contour([[24,64],[61,58],[80,89],[69,123],[42,134],[20,117],[17,89]])],
 tees:[ellipse(-12,0,8,9)],waypoints:[],wind:v(-5,2),slope:v(-.12,.07),bounds:{minX:-90,maxX:94,minY:-28,maxY:215},
 trees:[...grove(-57,79,19,71,35,4),...grove(62,164,19,34,20,7),...grove(-30,199,35,10,17,9)],
 scenery:[{kind:'path',points:[v(-77,-20),v(-71,65),v(-48,144),v(-35,202)]}],masses:[[-58,75,26,82,-.1],[67,169,25,39,.2],[-28,201,44,14,.1]],practice:{approach:v(-5,106),bunker:v(-17,144),putt:v(3,153)}};
const close={id:'parkland-3',name:'Brackenwood',hole:'The Homeward Sweep',par:5,yards:492,biome:'Parkland',tee:v(18,0),pin:v(-50,487),
 green:contour([[-73,468],[-55,464],[-34,473],[-28,491],[-49,508],[-71,503],[-82,485]]),
 fairways:[contour([[1,29],[36,28],[48,89],[50,145],[25,201],[-3,241],[-25,283],[-24,339],[-42,394],[-38,456],[-63,463],[-80,420],[-65,357],[-59,300],[-35,249],[-9,195],[6,148],[-8,90]])],
 bunkers:[contour([[33,172],[47,167],[56,183],[46,202],[35,194]]),contour([[-74,382],[-57,374],[-50,388],[-58,403],[-75,407]]),contour([[-27,466],[-12,473],[-15,489],[-27,496],[-35,481]])],
 waters:[contour([[-82,102],[-49,108],[-33,145],[-48,183],[-74,185],[-93,157]])],
 tees:[ellipse(18,0,9,11)],waypoints:[v(11,223),v(-48,385)],wind:v(3,-4),slope:v(.09,-.1),bounds:{minX:-140,maxX:105,minY:-35,maxY:542},
 trees:[...grove(73,76,18,90,29,8),...grove(53,289,35,78,42,6),...grove(-110,329,20,96,40,4),...grove(-50,526,49,12,22,9)],
 scenery:[{kind:'path',points:[v(92,-20),v(95,136),v(60,251),v(35,378),v(-5,521)]}],masses:[[75,83,26,100,.1],[50,290,44,88,-.25],[-111,326,28,104,-.1],[-48,527,61,17,.02]],practice:{approach:v(-49,398),bunker:v(-24,480),putt:v(-56,478)}};
export const HOLES=Object.freeze([...originals,brook,close]);
export const TOUR_HOLES=Object.freeze([originals[0],brook,close]);
export const holeById=id=>HOLES.find(h=>h.id===id);
