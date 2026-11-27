const button = document.querySelector('#sound');
const Audio = window.AudioContext || window.webkitAudioContext;
const music = document.createElement('audio');
music.loop = true;
music.preload = 'none';
music.src = new URL('../dark-walk.mp3',import.meta.url).href;
let ctx, master, muted = false;
try { muted = localStorage.getItem('lm-effects-muted') === 'true'; } catch {}
function update() {
  const playing = !!Audio && !muted && ctx?.state === 'running' && !music.paused;
  button.disabled = !Audio;
  button.classList.toggle('playing', playing);
  button.setAttribute('aria-pressed', String(playing));
  button.setAttribute('aria-label', playing ? 'Mute sound' : 'Enable sound');
  button.title = !Audio ? 'Sound unavailable' : playing ? 'Mute music and effects' : 'Enable music and effects';
  const label = button.querySelector('[data-sound-label]');
  if(label) label.textContent = playing ? 'Sound on' : 'Sound off';
}
function unlock() {
  if (!Audio || muted || document.hidden) return;
  if (!ctx) {
    ctx = new Audio({latencyHint:'interactive'});
    master = ctx.createGain();
    master.gain.value = .55;
    master.connect(ctx.destination);
    const scoreLevel=ctx.createGain();
    scoreLevel.gain.value=.12;
    ctx.createMediaElementSource(music).connect(scoreLevel).connect(master);
    ctx.addEventListener('statechange',update);
  }
  if (ctx.state !== 'running') ctx.resume().catch(()=>{});
  if (music.paused) music.play().then(update).catch(update);
}
function audible(){ return !muted && !document.hidden && ctx?.state === 'running'; }
button.addEventListener('click',()=>{
  muted = !muted && ctx?.state === 'running';
  try {localStorage.setItem('lm-effects-muted',String(muted));} catch {}
  if (muted) {music.pause();ctx?.suspend().catch(()=>{});} else unlock();
  update();
});
for (const event of ['pointerdown','pointerup','keydown','click']) {
  document.addEventListener(event,e=>{if(e.isTrusted && !button.contains(e.target)) unlock();},{passive:true});
}
update();
unlock();
music.addEventListener('playing',update);
music.addEventListener('pause',update);
music.addEventListener('error',update);

window.addEventListener('torch-ignite',()=>{
  if(!audible())return;
  const rate=ctx.sampleRate;
  const snap=ctx.createBuffer(1,Math.ceil(rate*.072),rate);
  const data=snap.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/rate;
    const latch=t>.021 ? .08*Math.exp(-(t-.021)*220) : 0;
    data[i]=(Math.random()*2-1)*(.16*Math.exp(-t*390)+latch)+.09*Math.sin(2*Math.PI*380*t)*Math.exp(-t*92);
  }
  const click=ctx.createBufferSource();
  click.buffer=snap;
  click.connect(master);
  click.onended=()=>click.disconnect();
  click.start();
});
  let flutterSample;
  let lastFlutter = -Infinity;
  window.addEventListener('wing-flutter', ({detail}) => {
    if (!audible() || ctx.currentTime - lastFlutter < .38) return;
    lastFlutter = ctx.currentTime;
    if (!flutterSample) {
      const rate = 16000;
      flutterSample = ctx.createBuffer(1, Math.round(.21 * rate), rate);
      const data = flutterSample.getChannelData(0);
      let air = 0, body = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        // A soft downstroke and a shorter return displace two small puffs of air.
        const down = Math.sin(Math.PI * Math.min(1, t / .126)) ** 2;
        const up = Math.sin(Math.PI * Math.max(0, (t - .126) / .084)) ** 2;
        air += (.10 + down * .21) * (Math.random() * 2 - 1 - air);
        body += .075 * (air - body);
        data[i] = (air - body) * (down * .085 + up * .045);
      }
    }
    const source = ctx.createBufferSource();
    source.buffer = flutterSample;
    const strength = Number.isFinite(detail?.strength) ? Math.max(0, Math.min(1, detail.strength)) : .5;
    source.playbackRate.value = .91 + strength * .14 + Math.random() * .035;
    const stereo = ctx.createStereoPanner?.();
    if (stereo) {
      stereo.pan.value = Number.isFinite(detail?.pan) ? Math.max(-1, Math.min(1, detail.pan)) * .65 : 0;
      source.connect(stereo).connect(master);
    } else {
      source.connect(master);
    }
    source.onended = () => { source.disconnect(); stereo?.disconnect(); };
    source.start();
  });

document.addEventListener('visibilitychange',()=>{if(document.hidden){music.pause();ctx?.suspend().catch(()=>{});}else unlock();});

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

// Short, synthesized foley for the three visible grapple cues.
const grappleClips = new Map();

function buildGrappleClip(cue) {
  const duration = { release: .29, latch: .22 }[cue];
  const rate = 24000;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration), rate);
  const samples = buffer.getChannelData(0);
  let air = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    air += .24 * (noise - air);
    if (cue === 'release') {
      const sweep = Math.sin(2 * Math.PI * (1350 * t - 1550 * t * t));
      samples[i] = (.23 * air + .033 * sweep) * Math.sin(Math.PI * t / duration) ** 2;
    } else {
      const steel = Math.sin(2 * Math.PI * 860 * t) + .38 * Math.sin(2 * Math.PI * 2140 * t);
      samples[i] = .14 * steel * Math.exp(-34 * t) + .15 * noise * Math.exp(-230 * t);
    }
    samples[i] *= Math.min(1, i / 12, (samples.length - 1 - i) / 48);
  }
  return buffer;
}

export function playGrappleSound(cue) {
  if (!audible()) return;

  if (!grappleClips.has(cue)) grappleClips.set(cue, buildGrappleClip(cue));
  const source = ctx.createBufferSource();
  source.buffer = grappleClips.get(cue);
  source.connect(master);
  source.onended = () => source.disconnect();
  source.start();
}
