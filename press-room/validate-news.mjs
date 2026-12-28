import {NEWS_VERSION,roundAngle} from './news.mjs';
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const interviewAngles=['first-win','debut','first-under-par','win','shared-first','first-podium','record','podium'];
export function validatePress(c){
 const p=c.pressRoom,n=c.results.length;
 if(!p||p.version!==NEWS_VERSION||!int(p.fromResult,0,n)||!int(p.fromSeason,0,c.seasons.length)||!int(p.fromOpportunities,0,c.opportunities.length)||!Array.isArray(p.articles))throw Error('Invalid press record');
 const ids=new Set();let after=p.fromResult,season=0,lastInterview=-Infinity,resultCount=0;
 for(const a of p.articles){
  if(!a||!int(a.after,after,n)||!int(a.season,Math.max(1,season),c.season)||ids.has(a.id))throw Error('Invalid article chronology');
  if(a.type==='result'){
   const r=c.results[a.after-1];
   if(a.after<=p.fromResult||!r||r.id!==a.ref||r.season!==a.season||a.id!=='result-'+r.id||a.angle!==roundAngle(r,c.results.slice(0,a.after-1)))throw Error('Invalid result article');
   const eligible=interviewAngles.includes(a.angle)&&a.after-lastInterview>=4;
   if(eligible?!['pending','declined','steady','confident','work'].includes(a.interview):a.interview!==null)throw Error('Invalid interview');
   if(eligible)lastInterview=a.after;
   if(a.interview==='pending'&&(c.phase!=='result'||c.result?.id!==a.ref||a!==p.articles.at(-1)))throw Error('Expired interview');
   resultCount++;
  }else{
   if(a.interview!==null)throw Error('Unexpected interview');
   if(a.type==='invitation'){
    const o=c.opportunities.slice(p.fromOpportunities).find(x=>x.id===a.ref);
    if(!o||o.kind!=='invite'||o.status!=='completed'||o.season!==a.season||a.id!=='invitation-'+o.id||a.angle!=='invitation'||a.after!==c.results.filter(r=>r.season<o.season||r.season===o.season&&r.index<o.event).length)throw Error('Invalid invitation article');
   }else if(a.type==='season'){
    const s=c.seasons.find(x=>x.season===a.ref);
    if(!s||s.season<=p.fromSeason||a.season!==s.season||a.id!=='season-'+s.season||a.angle!==(s.rank===1?'title':'season')||a.after!==c.results.filter(r=>r.season<=s.season).length)throw Error('Invalid season article');
   }else if(a.type==='promotion'){
    const i=c.schedules.findIndex(x=>x.season===a.ref);
    if(i<1||c.schedules[i].tier===c.schedules[i-1].tier||a.season!==a.ref||a.season<=p.fromSeason||a.id!=='promotion-'+a.season||a.angle!=='promotion'||a.after!==c.results.filter(r=>r.season<a.season).length)throw Error('Invalid promotion article');
   }else throw Error('Unknown article type');
  }
  ids.add(a.id);after=a.after;season=a.season;
 }
 if(resultCount!==n-p.fromResult)throw Error('Missing result articles');
}
