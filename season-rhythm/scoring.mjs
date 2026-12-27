import {isSeason,seasonSchedule} from './world.mjs';
import {standings} from '../career/model.mjs';
const POINTS=[100,75,60,48,38,30,24,18],CREDITS=[75,52,40,30,25,20,16,12];
export function tables(e){
 const major=isSeason(e.worldVersion)&&e.prestige==='championship';
 return {points:POINTS.map(x=>major?Math.round(x*1.25):x),credits:CREDITS.map(x=>major?Math.round(x*1.30):x)};
}
export function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export const outrightWins=(c,season=c.season)=>c.results.filter(r=>r.season===season&&r.place===1&&!r.tied).length;
export const qualifies=(c,s=c.season)=>{const schedule=c.schedules.find(x=>x.season===s),p=standings(c,s).find(r=>r.id==='player');return schedule.tier==='local'&&(p.rank<=3||(isSeason(schedule.worldVersion)?outrightWins(c,s):p.wins)>=2)};
export function seasonStakes(c,event){
 const rows=standings(c),p=rows.find(r=>r.id==='player'),third=rows[2],leader=rows[0],finale=c.event===seasonSchedule(c).length-1;
 const titleGap=leader?.points-p.points||0,qualificationGap=third?third.points-p.points:null;
 return {challenge:c.opportunities.some(o=>o.kind==='challenge'&&o.status==='accepted'&&o.season===c.season&&o.event===c.event),finale,
 season:{rank:p.rank,points:p.points,leaderPoints:leader.points,titleGap,qualificationGap,tier:c.tier,outright:outrightWins(c),previous:rows.map(({id,points})=>({id,points})),newRules:isSeason(event.worldVersion),maxPoints:tables(event).points[0]}};
}
