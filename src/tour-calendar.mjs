// Fictional, Tour-owned season. None of these events represents a real tour or club.
export const PREP_DAYS=3;
export const CALENDAR=Object.freeze([
  {id:'bracken',name:'Brackenwood Open',venue:'Brackenwood Golf Park',type:'balanced',character:'A varied parkland test',focus:'All-round preparation'},
  {id:'ashgrove',name:'Ashgrove Trophy',venue:'Ashgrove Country Links',type:'precision',character:'Tight fairways and demanding approaches',focus:'Swing · accuracy'},
  {id:'seabrook',name:'Seabrook Links Classic',venue:'Seabrook Dunes',type:'links',character:'Exposed holes and uneven lies',focus:'Stretch · stability'},
  {id:'ironwood',name:'Ironwood Championship',venue:'Ironwood Ridge',type:'long',character:'Long approaches and demanding par 5s',focus:'Strength · power'},
  {id:'willowmere',name:'Willowmere Invitational',venue:'Willowmere Greens',type:'short',character:'Small greens and testing surrounds',focus:'Skill · touch'},
  {id:'northhaven',name:'Northhaven Open',venue:'Northhaven Links',type:'links',character:'Firm, exposed coastal terrain',focus:'Stretch · stability'},
  {id:'copperhill',name:'Copperhill Classic',venue:'Copperhill Heath',type:'precision',character:'Control off the tee and precise approaches',focus:'Swing · accuracy'},
  {id:'silvercrest',name:'Silvercrest Season Final',venue:'Silvercrest Golf Estate',type:'balanced',character:'A complete test to close the season',focus:'All-round preparation'}
].map(Object.freeze));
export const RIVALS=Object.freeze([
  ['r01','Rory Kavanagh',[61,65,65,58]],['r02','Niall Merrick',[53,68,64,54]],
  ['r03','Theo Arlen',[55,50,59,70]],['r04','Evan Calder',[69,55,59,57]],
  ['r05','Liam Fenwick',[58,57,61,60]],['r06','Sean Vale',[51,62,52,58]],
  ['r07','Callum Birch',[55,49,55,64]],['r08','Finn Lark',[60,54,56,52]],
  ['r09','Arlo Keane',[48,57,53,53]],['r10','Owen Sable',[52,49,48,57]],
  ['r11','Jude Harrow',[47,49,51,52]]
].map(([id,name,stats])=>Object.freeze({id,name,stats:Object.freeze(stats)})));
export const POINTS=Object.freeze([100,75,60,48,40,34,28,22,18,14,10,8]);
export const PRIZES=Object.freeze([300,220,165,130,105,90,75,65,55,45,35,30]);
