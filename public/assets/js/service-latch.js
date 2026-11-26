let ctx,master;
function audible(){
  try{if(localStorage.getItem('lm-effects-muted')==='true')return false;}catch{}
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio || document.hidden)return false;
  if(!ctx){ctx=new Audio();master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination);}
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  return true;
}
// One short latch for each enabled interactive control.
document.addEventListener('click',event=>{
  const target=event.target.closest('a[href],button,summary,[role="button"]');
  if(!target || target.matches(':disabled,[aria-disabled="true"]') || !audible()) return;
  const tone=ctx.createOscillator(), envelope=ctx.createGain(), now=ctx.currentTime;
  tone.type='triangle';
  tone.frequency.setValueAtTime(760,now);
  tone.frequency.exponentialRampToValueAtTime(155,now+.085);
  envelope.gain.setValueAtTime(.0001,now);
  envelope.gain.exponentialRampToValueAtTime(.074,now+.005);
  envelope.gain.exponentialRampToValueAtTime(.0001,now+.105);
  tone.connect(envelope).connect(master);
  tone.onended=()=>{tone.disconnect();envelope.disconnect();};
  tone.start(now);tone.stop(now+.11);
});
