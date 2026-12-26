// Original, non-musical, short procedural sound effects. No external assets,
// tracking, music or downloads. Sound/haptics only after explicit opt-in.
let ctx=null,sound=false,haptic=false;
export function configure({audio=false,vibrate=false}={}){
 sound=audio;haptic=vibrate;
 if(sound){
  try{const Audio=window.AudioContext||window.webkitAudioContext;if(Audio){ctx??=new Audio();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}}catch{}
 }
}
function noise(duration,volume,frequency,type='bandpass'){
 if(!sound||!ctx||ctx.state!=='running')return;
 const length=Math.max(1,Math.floor(ctx.sampleRate*duration)),buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,2.3);
 const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
 src.buffer=buffer;filter.type=type;filter.frequency.value=frequency;filter.Q.value=.8;gain.gain.value=volume;src.connect(filter).connect(gain).connect(ctx.destination);src.start();
}
function knock(freq,duration,volume){
 if(!sound||!ctx||ctx.state!=='running')return;
 const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;o.type='sine';o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq*.55,now+duration);
 g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.0001,now+duration);o.connect(g).connect(ctx.destination);o.start(now);o.stop(now+duration);
}
export function effect(name,club='iron'){
 try{
  if(name==='impact'){
   noise(club==='putter'?.035:.105,club==='putter'?.18:.23,club==='putter'?1550:3500);knock(club==='putter'?420:190,.05,.09);
   if(haptic&&typeof navigator.vibrate==='function')navigator.vibrate(club==='putter'?8:18);
  }else if(name==='bounce'){noise(.055,.11,900);knock(115,.065,.07)}
  else if(name==='cup'){noise(.16,.13,1350);knock(680,.11,.09);knock(340,.16,.045);if(haptic&&typeof navigator.vibrate==='function')navigator.vibrate([14,30,12])}
  else if(name==='water'){noise(.24,.15,650,'lowpass')}
 }catch{}
}
