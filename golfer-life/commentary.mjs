// Five published broadcast entries, excluding the separate pending
// opportunity headline for the two legacy directors that duplicate it.
export const COMMENTARY_LIMIT=5;
export function commentaryEntries(tour,waiting=tour.phase==='opportunity'){
 const entries=['2.0.0','3.0.0'].includes(tour.director?.version)&&waiting?tour.events.slice(0,-1):tour.events;
 return entries.slice(-COMMENTARY_LIMIT);
}
