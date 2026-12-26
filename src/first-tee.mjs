// The First Tee is presentation only. It never adds commands, changes funds,
// alters simulation inputs, or stores a second progression state.
export const MENTOR=Object.freeze({name:'Eoin Mercer',role:'Club professional',club:'Brackenwood Golf Park'});
export const BACKGROUNDS=Object.freeze({
  balanced:'You have put time into every part of your game. A dependable all-round start.',
  talent:'You have a natural swing and the ambition to go further. Your savings are limited.',
  grinder:'You have spent countless hours at the range. Power is your strength; touch needs work.',
  veteran:'Years of weekend golf have taught you how to get around a green. Now it is time to compete.'
});
const DAYS=Object.freeze([
  Object.freeze({title:'Find your balance',copy:'Your time is limited each day. Decide how much to invest in practice, earn through work, or spend on recovery.',activities:Object.freeze(['range','job','rest'])}),
  Object.freeze({title:'Prepare for the course',copy:'Spending time on the course builds competitive experience. Short-game work can help you turn missed greens into better scores.',activities:Object.freeze(['nine','short','rest'])}),
  Object.freeze({title:'Arrive ready to compete',copy:'One last chance to sharpen your game. Remember that fatigue and energy affect your performance on the first tee.',activities:Object.freeze(['rest','short','range'])})
]);
export function firstTeeStage(c){
  if(!c||c.season!==1||c.eventIndex!==0)return null;
  if(c.phase==='prepare')return 'preparation';
  if(c.phase==='result'&&c.results.length===1)return 'debut';
  return null;
}
export function firstTeeAdvice(c){
  if(firstTeeStage(c)!=='preparation')return null;
  const day=c.game.day;
  const d=DAYS[day-1];
  if(!d)return null;
  const g=c.game;
  const note=g.time===0?'You have used your available hours. Continue when you are ready.':
    g.energy<=45||g.fatigue>=35?'You are carrying fatigue or low energy. Consider recovery before spending more energy.':
    g.money<80?'Your funds are getting low. Consider a shift or an affordable activity.':null;
  return {...d,day,note};
}
export function debutReflection(c){
  if(firstTeeStage(c)!=='debut')return null;
  const result=c.results[0],row=result.leaderboard.find(r=>r.id==='player');
  if(!row)return null;
  return {place:row.place,tied:row.tied,prize:row.prize,points:row.points,
    message:row.place===1?'A win on your debut is a remarkable start. Keep building on it.':
      row.place<=3?'A podium on your debut is a terrific start. Take that confidence into the next event.':
      'You have your first competitive result and a starting point for your career. Learn from the round and build toward the next event.'};
}
