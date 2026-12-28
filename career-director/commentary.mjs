export * from '../player-journey/commentary.mjs';
// Personal strokes (played AND simulated), goals, hole/round scores and
// explicitly personal clubhouse/challenge entries. Opponents' posts and
// general course/qualification information keep their field styling.
export const playerCommentary=e=>['play','score','moment'].includes(e.type)||e.source==='manual'||e.type==='field'&&(['clubhouse','position-change'].includes(e.kind)||e.kind==='stakes'&&e.text.startsWith('Your club challenge:'));
export const commentaryLabel=e=>e.source==='manual'?'YOU':e.type==='field'&&e.kind!=='clubhouse'&&!(e.kind==='stakes'&&playerCommentary(e))?'FIELD':'H'+e.hole;
