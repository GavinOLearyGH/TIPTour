// Original, individually authored TIPTour golf holes. Coordinates are yards.
// Four playable holes per regional venue; Redstone remains reserved for a later tour.
import {HOLES as previous,v,contour,ellipse,inside,lieAt,distance} from '../ropes/course.mjs';
export {v,contour,ellipse,inside,lieAt,distance};
const poly=contour, sand=(x,y,rx,ry,a=0)=>ellipse(x,y,rx,ry,a,36);
const grove=(x,y,rx,ry,n,seed)=>Array.from({length:n},(_,i)=>{const r=Math.sqrt(((i*73+seed*11)%101)/101),a=i*2.39996+seed;return {x:x+Math.cos(a)*rx*r,y:y+Math.sin(a)*ry*r,size:3.2+((i*29+seed)%7)*.65}});
const park=(name,def)=>({name,biome:'Parkland',waters:[],scenery:[],...def});
const links=def=>({name:'Atlantic Head',biome:'Links',trees:[],waters:[],scenery:[],...def});
const bracken=park('Brackenwood',{
 id:'parkland-4',hole:'The Mill Pond',par:4,yards:331,tee:v(28,0),pin:v(-32,325),
 green:poly([[-57,311],[-43,299],[-15,305],[-8,327],[-25,346],[-48,339]]),
 fairways:[poly([[14,26],[45,29],[51,86],[32,136],[5,167],[-13,219],[-8,270],[-23,297],[-49,292],[-47,241],[-35,185],[-12,129],[2,80]])],
 bunkers:[sand(34,136,10,14,-.5),sand(-56,281,11,15,.3),sand(-2,334,9,9)],
 waters:[poly([[-84,95],[-31,81],[-15,104],[-19,142],[-33,171],[-87,160],[-100,123]])],
 tees:[ellipse(28,0,8,9)],waypoints:[v(-12,204)],wind:v(-3,4),slope:v(.09,.07),
 bounds:{minX:-119,maxX:102,minY:-32,maxY:378},masses:[[-89,54,25,49,.07],[-92,255,24,82,-.1],[80,102,23,106,.1],[58,267,35,77,.2],[-29,364,48,11,.1]],
 trees:[...grove(-89,54,18,43,19,1),...grove(-91,255,18,76,32,2),...grove(80,102,17,95,35,3),...grove(58,267,30,70,29,4)],
 scenery:[{kind:'path',points:[v(68,-15),v(62,74),v(68,150),v(43,212),v(27,300),v(3,360)]}],
 practice:{approach:v(-20,248),bunker:v(-56,281),putt:v(-40,319)}
});
const headland=links({
 id:'links-2',hole:'The Headland',par:4,yards:384,tee:v(31,0),pin:v(-50,375),
 green:poly([[-72,359],[-56,350],[-35,356],[-27,375],[-40,393],[-63,391],[-78,375]]),
 fairways:[poly([[10,24],[43,26],[49,91],[35,142],[7,196],[-21,251],[-27,303],[-42,343],[-66,343],[-65,295],[-49,236],[-20,180],[-3,116],[-8,68]])],
 bunkers:[sand(25,157,8,12,-.2),sand(-40,217,8,12,.45),sand(-23,336,9,12),sand(-77,361,8,10)],
 tees:[ellipse(31,0,9,9)],waypoints:[v(-14,210)],wind:v(-8,5),slope:v(-.14,.11),
 bounds:{minX:-123,maxX:118,minY:-38,maxY:426},
 scenery:[{kind:'coast',points:poly([[78,-100],[140,-100],[174,450],[-1,476],[6,417],[15,372],[39,318],[49,247],[69,178],[64,101],[77,47]])}],
 masses:[[-84,40,27,64,.22],[-77,158,24,70,-.15],[-101,278,17,76,.12],[51,209,15,50,-.15],[5,327,18,49,.24],[-96,388,16,31,.15]],
 practice:{approach:v(-39,290),bunker:v(-23,336),putt:v(-58,368)}
});
const saddle=links({
 id:'links-3',hole:'The Dune Saddle',par:5,yards:510,tee:v(-43,0),pin:v(44,501),
 green:poly([[21,485],[30,474],[55,480],[70,494],[65,516],[43,526],[22,514]]),
 fairways:[poly([[-59,27],[-24,30],[-13,96],[-19,146],[-3,195],[21,235],[27,286],[13,316],[-15,306],[-38,255],[-51,210],[-50,155],[-65,97]]),poly([[9,337],[39,325],[62,354],[66,405],[51,465],[33,474],[15,453],[21,399],[-2,365]])],
 bunkers:[sand(-17,164,8,10),sand(34,270,10,13),sand(-3,320,9,13),sand(69,421,9,13),sand(17,481,8,10),sand(71,505,7,9)],
 tees:[ellipse(-43,0,9,10)],waypoints:[v(-9,221),v(43,407)],wind:v(7,-5),slope:v(.16,-.08),
 bounds:{minX:-127,maxX:132,minY:-40,maxY:554},
 masses:[[-98,85,21,92,.15],[-88,246,27,86,-.12],[-66,392,37,110,.22],[78,92,42,86,-.2],[100,275,28,105,.12],[99,471,20,74,-.15],[-9,535,42,14,.2]],
 practice:{approach:v(40,424),bunker:v(17,481),putt:v(40,493)}
});
const cove=links({
 id:'links-4',hole:'The Gull Cove',par:3,yards:148,tee:v(27,0),pin:v(-17,141),
 green:poly([[-38,126],[-20,116],[2,124],[8,141],[-3,160],[-24,163],[-41,148]]),
 fairways:[poly([[15,25],[35,28],[32,57],[21,80],[3,105],[-15,115],[-23,102],[-10,75],[4,50]])],
 bunkers:[sand(13,111,9,11,.3),sand(-44,135,7,12,-.2),sand(2,163,8,7)],
 tees:[ellipse(27,0,8,9)],waypoints:[],wind:v(-8,-5),slope:v(-.16,-.07),
 bounds:{minX:-96,maxX:99,minY:-36,maxY:199},
 scenery:[{kind:'coast',points:poly([[69,-90],[150,-90],[150,240],[49,238],[29,196],[31,161],[47,125],[43,100],[55,60],[62,29]])}],
 masses:[[-59,46,23,47,.1],[-64,107,20,37,-.12],[-64,170,17,30,.25],[43,34,12,23,.15]],
 practice:{approach:v(12,78),bunker:v(13,111),putt:v(-25,139)}
});
const fern=(def)=>park('Fernridge',def);
const fern1=fern({
 id:'fern-1',hole:'The Fern Avenue',par:4,yards:398,tee:v(0,0),pin:v(-13,398),
 green:poly([[-38,382],[-18,376],[5,383],[12,402],[-5,420],[-26,415],[-42,402]]),
 fairways:[poly([[-17,26],[17,28],[25,86],[16,134],[-1,182],[-23,235],[-19,293],[-7,339],[-13,370],[-38,374],[-51,335],[-48,281],[-48,222],[-28,166],[-14,111],[-25,70]])],
 bunkers:[sand(18,114,10,17,.3),sand(-48,229,8,12,.2),sand(-56,350,12,13),sand(15,382,10,16)],
 tees:[ellipse(0,0,9,10)],waypoints:[v(-25,218)],wind:v(3,-3),slope:v(.08,-.1),
 bounds:{minX:-111,maxX:107,minY:-35,maxY:450},
 masses:[[-78,86,28,103,.07],[61,114,34,103,-.1],[-92,277,17,81,.12],[55,271,29,72,.3],[48,388,24,58,.19],[-47,436,46,13,.1]],
 trees:[...grove(-78,86,22,90,28,13),...grove(61,114,28,95,34,11),...grove(-92,277,13,75,22,12),...grove(55,271,24,64,26,10)],
 scenery:[{kind:'path',points:[v(42,-17),v(45,72),v(41,148),v(49,218),v(23,311),v(30,423)]}],
 practice:{approach:v(-30,303),bunker:v(15,382),putt:v(-21,392)}
});
const fern2=fern({
 id:'fern-2',hole:'The Quarry Pool',par:3,yards:182,tee:v(-27,0),pin:v(20,176),
 green:poly([[-3,159],[15,151],[35,158],[42,178],[25,195],[1,191],[-7,179]]),
 fairways:[poly([[-43,26],[-14,26],[-8,56],[-19,87],[-15,116],[-7,140],[4,151],[-17,155],[-42,140],[-46,99],[-50,60]])],
 bunkers:[sand(-15,153,8,11),sand(43,185,8,13),sand(22,201,12,6)],
 waters:[poly([[0,51],[36,53],[62,75],[69,113],[44,143],[14,144],[-2,126],[4,100],[-5,77]])],
 tees:[ellipse(-27,0,8,9)],waypoints:[],wind:v(5,2),slope:v(.13,.11),
 bounds:{minX:-100,maxX:104,minY:-33,maxY:231},
 masses:[[-72,63,20,81,.1],[80,107,17,77,.1],[-51,183,25,43,.15],[17,221,44,9,0]],
 trees:[...grove(-72,63,16,70,25,16),...grove(80,107,13,65,19,17),...grove(-51,183,20,33,19,18)],
 practice:{approach:v(-24,107),bunker:v(-15,153),putt:v(11,172)}
});
const fern3=fern({
 id:'fern-3',hole:'The Two Streams',par:5,yards:518,tee:v(-34,0),pin:v(31,514),
 green:poly([[9,495],[28,490],[48,502],[54,520],[34,535],[13,530],[-1,512]]),
 fairways:[poly([[-50,25],[-17,29],[-7,77],[0,129],[19,174],[26,212],[5,240],[-23,220],[-44,168],[-54,113],[-61,63]]),poly([[4,267],[32,260],[46,296],[33,348],[6,384],[3,421],[22,468],[19,489],[-10,493],[-30,457],[-35,406],[-13,348],[-8,297]])],
 bunkers:[sand(1,140,10,14),sand(38,291,10,12),sand(-42,401,10,16),sand(4,484,9,10),sand(55,510,10,12)],
 waters:[poly([[-100,242],[-61,231],[-22,244],[12,245],[42,236],[81,231],[100,240],[80,257],[35,257],[4,257],[-27,260],[-63,248],[-100,255]]),poly([[52,356],[90,350],[106,380],[99,419],[63,435],[49,405]])],
 tees:[ellipse(-34,0,8,10)],waypoints:[v(0,215),v(-10,412)],wind:v(2,4),slope:v(-.09,.1),
 bounds:{minX:-129,maxX:131,minY:-40,maxY:566},
 masses:[[-91,85,26,102,.15],[74,93,32,94,-.2],[-96,326,28,74,.1],[98,290,23,47,.12],[-85,455,36,89,-.12],[88,496,27,59,.2]],
 trees:[...grove(-91,85,20,90,30,21),...grove(74,93,28,80,30,22),...grove(-96,326,22,64,22,23),...grove(-85,455,29,78,30,24)],
 scenery:[{kind:'path',points:[v(77,-14),v(62,96),v(64,191),v(75,233),v(81,261),v(65,335),v(79,445),v(65,545)]}],
 practice:{approach:v(-3,431),bunker:v(4,484),putt:v(24,506)}
});
const fern4=fern({
 id:'fern-4',hole:'The Turning Green',par:4,yards:348,tee:v(36,0),pin:v(-48,336),
 green:poly([[-72,323],[-53,313],[-32,320],[-25,337],[-43,354],[-66,350]]),
 fairways:[poly([[20,27],[50,30],[53,82],[35,119],[9,145],[-25,165],[-45,201],[-49,245],[-39,278],[-45,311],[-77,312],[-80,258],[-72,208],[-49,167],[-13,135],[10,104],[14,67]])],
 bunkers:[sand(46,111,12,13),sand(-11,175,11,14),sand(-81,305,10,14),sand(-27,326,7,10)],
 tees:[ellipse(36,0,8,9)],waypoints:[v(-57,200)],wind:v(-3,-4),slope:v(.17,-.12),
 bounds:{minX:-128,maxX:104,minY:-35,maxY:383},
 masses:[[-89,65,28,69,-.1],[83,89,16,91,.12],[-108,221,13,86,.2],[42,224,49,79,-.25],[14,333,31,45,.2]],
 trees:[...grove(-89,65,21,63,22,25),...grove(83,89,13,82,22,26),...grove(42,224,39,68,36,27),...grove(14,333,25,37,18,28)],
 practice:{approach:v(-61,248),bunker:v(-81,305),putt:v(-55,333)}
});
export const HOLES=Object.freeze([...previous,bracken,headland,saddle,cove,fern1,fern2,fern3,fern4]);
export const HOLE_LIBRARY=Object.freeze(Object.fromEntries(HOLES.map(h=>[h.id,h])));
export const LOCATIONS=Object.freeze([
 {id:'brackenwood',name:'Brackenwood Golf Club',biome:'Parkland',character:'Water, woodland and familiar club golf',holes:['parkland','parkland-2','parkland-3','parkland-4'],status:'career'},
 {id:'atlantic-head',name:'Atlantic Head',biome:'Links',character:'Coastal wind, dunes and sand',holes:['links','links-2','links-3','links-4'],status:'career'},
 {id:'fernridge',name:'Fernridge Golf Club',biome:'Woodland',character:'Narrow avenues, streams and guarded greens',holes:['fern-1','fern-2','fern-3','fern-4'],status:'career'},
 {id:'redstone',name:'Redstone',biome:'Desert',character:'Dry crossings and exposed fairways',holes:['desert'],status:'reserved'}
].map(x=>Object.freeze({...x,holes:Object.freeze(x.holes)})));
export const locationById=id=>LOCATIONS.find(l=>l.id===id);
