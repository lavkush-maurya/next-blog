import { playGrappleSound } from './effects.js';

export function mountGrappleScrollbar(scrollTo, motion) {
  if (document.querySelector('.grapple-controls')) return;
  if (!window.PointerEvent || !window.ResizeObserver) return;
  const root = document.documentElement;
  const scroller = document.scrollingElement;
  const desktop = matchMedia('(min-width: 1025px) and (hover: hover) and (pointer: fine)');
  const controls = document.createElement('div');
  controls.className = 'grapple-controls';
  controls.innerHTML = `
    <img class="grapple-climber" width="144" height="182" alt="" decoding="async">
    <div class="grapple-track" role="scrollbar" tabindex="0" aria-label="Page scroll" aria-controls="top"
      aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <svg class="grapple-wire" width="10" height="100%" aria-hidden="true">
        <path class="grapple-rope" fill="none"/>
        <g transform="translate(-3 12)">
          <circle r="7" fill="#28343d" stroke="#a2b4be"/>
          <g class="grapple-wheel" stroke="#b9cbd1" stroke-width="1.2">
            <path d="M0 -5V5M-4.33 -2.5l8.66 5M-4.33 2.5l8.66 -5"/>
            <path d="M-5.6 0a5.6 5.6 0 0 1 5.6-5.6" stroke="#ffd277" stroke-width="2.4" fill="none"/>
          </g>
          <circle r="2" fill="#ecc479" stroke="#35434b"/>
        </g>
      </svg>
      <div class="grapple-thumb" aria-hidden="true">
        <svg viewBox="0 0 10 24" width="10" height="24">
          <path fill="#162129" stroke="#d6e5ee" stroke-width=".8"
            d="M5 2C2 3 .6 6 .6 10l2-2.4L4 8v9l-1 2 2 2 2-2-1-2V8l1.4-.4L9.4 10C9.4 6 8 3 5 2Z"/>
          <path d="M5 3v14" stroke="#849eae" stroke-width=".65"/>
          <circle cx="5" cy="19" r=".8" fill="#f6d08a"/>
        </svg>
      </div>
      <i class="grapple-spark" aria-hidden="true"></i>
      <span class="grapple-scroll-embers" aria-hidden="true"><i class="grapple-spark"></i></span>
    </div>`;
  document.body.append(controls);
  const track = controls.querySelector('.grapple-track');
  const thumb = controls.querySelector('.grapple-thumb');
  const climber = controls.querySelector('.grapple-climber');
  const wire = controls.querySelector('.grapple-rope');
  const wheel = controls.querySelector('.grapple-wheel');
  const pulleyExit = 21;
  const clamp = value => Math.max(0, Math.min(1, value));
  const maxScroll = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight);

  let frame = 0;
  let lastIntroFrame;
  let elapsed = 0;
  let launched = false;
  let intro = desktop.matches && !motion.matches && window.scrollY < 1;
  let pointer;
  let dragOffset = 0;

  function paint(now) {
    frame = 0;
    if (!desktop.matches) {
      root.classList.remove('grapple-enabled');
      track.tabIndex = -1;
      return;
    }
    if (!climber.hasAttribute('src')) climber.src = '/assets/grapple-climber.webp';
    const height = track.clientHeight;
    const max = maxScroll();
    const progress = max ? clamp(window.scrollY / max) : 0;
    root.classList.toggle('grapple-enabled', max > 0);
    track.tabIndex = max ? 0 : -1;
    const percent = String(Math.round(progress * 100));
    track.setAttribute('aria-valuenow', percent);
    const travel = Math.max(0, height - pulleyExit - thumb.offsetHeight);
    const climb = progress ** 1.5 * Math.max(0, height - climber.offsetHeight - pulleyExit);
    const gun = Math.max(0, height - climber.offsetHeight - climb + 3);
    const thumbY = pulleyExit + travel * progress;
    const handX = 10 - 16 - climber.offsetWidth * 0.084;
    const handY = gun + climber.offsetHeight * 0.06;
    const ropePath = `M${handX} ${handY} L-11 12 A8 8 0 0 1 5 12 V${thumbY + 21}`;
    wire.setAttribute('d', ropePath);
    let angle = (thumbY - pulleyExit) * 180 / (Math.PI * 8);
    let entrance = 1;
    let hookTransform = `translateY(${thumbY}px)`;
    if (intro && progress > 0) intro = false;
    if (intro && !climber.complete) {
      controls.style.opacity = '0';
      return;
    }
    controls.style.opacity = '1';
    if (intro) {
      elapsed += Math.min(40, Math.max(0, now - (lastIntroFrame ?? now)));
      lastIntroFrame = now;
      entrance = clamp(elapsed / 230);
      const shot = clamp((elapsed - 280) / 640);
      if (shot > 0 && !launched) {
        launched = true;
        playGrappleSound('release');
      }
      const wrap = clamp((elapsed - 920) / 190);
      const length = wire.getTotalLength();
      const rise = Math.hypot(handX + 11, handY - 12);
      const paidOut = rise * (1 - (1 - shot) ** 1.35) + (length - rise) * wrap;
      const head = wire.getPointAtLength(paidOut);
      const tail = wire.getPointAtLength(Math.max(0, paidOut - 1));
      const tilt = paidOut > 1 ? Math.atan2(head.x - tail.x, tail.y - head.y) * 180 / Math.PI : 0;
      wire.style.strokeDasharray = `${paidOut} ${length + 1}`;
      hookTransform = `translate(${head.x - 5}px, ${head.y - 3}px) rotate(${tilt}deg)`;
      thumb.style.opacity = shot > 0 ? '1' : '0';
      thumb.classList.add('grapple-in-flight');
      angle = (Math.max(rise, paidOut) - length) * 180 / (Math.PI * 8);
      if (wrap === 1) {
        intro = false;
        controls.classList.add('grapple-latched');
        playGrappleSound('latch');
      }
      schedule();
    } else {
      wire.style.strokeDasharray = '';
      thumb.style.opacity = '1';
      thumb.classList.remove('grapple-in-flight');
      
    }
    thumb.style.transform = hookTransform;
    climber.style.transform = `translateY(${-climb}px)`;
    climber.style.opacity = entrance;
    wheel.setAttribute('transform', `rotate(${angle})`);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function seek(event) {
    const bounds = track.getBoundingClientRect();
    const travel = Math.max(1, bounds.height - pulleyExit - thumb.offsetHeight);
    scrollTo(clamp((event.clientY - bounds.top - pulleyExit - dragOffset) / travel) * maxScroll());
    schedule();
  }
  track.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== undefined) return;
    intro = false;
    pointer = event.pointerId;
    dragOffset = thumb.contains(event.target)
      ? event.clientY - thumb.getBoundingClientRect().top
      : thumb.offsetHeight / 2;
    track.focus({ preventScroll: true });
    track.setPointerCapture(pointer);
    event.preventDefault();
    seek(event);
  });
  track.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) seek(event);
  });
  track.addEventListener('lostpointercapture', () => { pointer = undefined; });
  track.addEventListener('keydown', event => {
    const y = window.scrollY;
    const targets = {
      ArrowUp: y - 40, ArrowDown: y + 40,
      PageUp: y - scroller.clientHeight, PageDown: y + scroller.clientHeight,
      Home: 0, End: maxScroll()
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    intro = false;
    scrollTo(Math.max(0, Math.min(maxScroll(), targets[event.key])));
    schedule();
  });
  let sparkTimeout;
  window.addEventListener('scroll', () => {
    schedule();
    if (!desktop.matches || motion.matches) return;
    controls.classList.add('grapple-scrolling');
    clearTimeout(sparkTimeout);
    sparkTimeout = setTimeout(() => controls.classList.remove('grapple-scrolling'), 160);
  }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  climber.addEventListener('load', schedule);
  climber.addEventListener('error', schedule);
  new ResizeObserver(schedule).observe(document.body);
  desktop.addEventListener('change', () => { intro = false; schedule(); });
  motion.addEventListener('change', () => { intro = false; schedule(); });
  paint(performance.now());
}
