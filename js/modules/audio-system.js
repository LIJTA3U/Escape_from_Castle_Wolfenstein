// Web Audio facade. Keeps synthesis and browser audio lifecycle out of the gameplay module.
export function createAudioSystem(isEnabled=()=>true){
 let context=null;
 function ensure(){
  if(!context){const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)context=new Audio();}
  if(context&&context.state==='suspended')context.resume();
  return context;
 }
 function tone(freq=220,duration=.08,type='square',volume=.035){
  if(!isEnabled())return;const ctx=ensure();if(!ctx)return;
  const osc=ctx.createOscillator(),gain=ctx.createGain();
  const allowed=['sine','square','sawtooth','triangle'];osc.type=allowed.includes(type)?type:'square';
  osc.frequency.value=freq;gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);
  osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);
 }
 function sweep(from,to,duration,type='sawtooth',volume=.025,delay=0){
  if(!isEnabled())return;const ctx=ensure();if(!ctx)return;
  const now=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain();
  const allowed=['sine','square','sawtooth','triangle'];osc.type=allowed.includes(type)?type:'sawtooth';
  osc.frequency.setValueAtTime(Math.max(1,from),now);osc.frequency.exponentialRampToValueAtTime(Math.max(1,to),now+duration);
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain).connect(ctx.destination);osc.start(now);osc.stop(now+duration+.01);
 }
 return {ensure,tone,sweep};
}
