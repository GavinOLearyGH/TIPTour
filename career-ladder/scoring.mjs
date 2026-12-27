import * as prior from '../season-rhythm/scoring.mjs';
import {isLadder,engineEvent,seasonSchedule} from './world.mjs';
import {standings} from '../career/model.mjs';
export {award,outrightWins} from '../season-rhythm/scoring.mjs';
export const tables=e=>prior.tables(engineEvent(e));
export function qualifies(c,season=c.season){
 const s=c.schedules.find(x=>x.season===season);
 if(!isLadder(s.worldVersion))return prior.qualifies(c,season);
 if(s.tier!=='regional')return false;
 const p=standings(c,season).find(r=>r.id==='player');
 return p.rank<=2||(p.rank<=4&&prior.outrightWins(c,season)>=2);
}
export function seasonStakes(c,e){
 if(!isLadder(e.worldVersion))return prior.seasonStakes(c,e);
 const rows=standings(c),p=rows.find(r=>r.id==='player'),leader=rows[0],second=rows[1];
 return {challenge:c.opportunities.some(o=>o.kind==='challenge'&&o.status==='accepted'&&o.season===c.season&&o.event===c.event),finale:c.event===seasonSchedule(c).length-1,season:{rank:p.rank,points:p.points,leaderPoints:leader.points,titleGap:leader.points-p.points,qualificationGap:second?second.points-p.points:null,tier:c.tier,outright:prior.outrightWins(c),previous:rows.map(({id,points})=>({id,points})),newRules:true,maxPoints:tables(e).points[0]}};
}
