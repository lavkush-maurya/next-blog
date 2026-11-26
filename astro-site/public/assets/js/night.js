import { mountGrappleScrollbar } from './grapple-scrollbar.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = document.querySelector('#index');
let lenis;
let frame;
function configureScroll(){
  cancelAnimationFrame(frame);
  lenis?.destroy();
  lenis = !motion.matches && window.Lenis ? new Lenis({duration:1.05,smoothWheel:true,syncTouch:false}) : null;
  if(!lenis)return;
  if(dialog.open)lenis.stop();
  function render(time){ lenis.raf(time); frame=requestAnimationFrame(render); }
  frame=requestAnimationFrame(render);
}
configureScroll();
motion.addEventListener('change',configureScroll);
mountGrappleScrollbar(top => {
  if (lenis) lenis.scrollTo(top, { immediate: true });
  else window.scrollTo({ top, behavior: 'instant' });
}, motion);
document.querySelector('#index-open').addEventListener('click',()=>{dialog.showModal();lenis?.stop();});
document.querySelector('#index-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>lenis?.start());
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if(!link || event.defaultPrevented || event.metaKey || event.ctrlKey)return;
  const target=document.querySelector(link.hash);
  if(!target)return;
  if(dialog.open){dialog.close();lenis?.start();}
  if(lenis){
    event.preventDefault(); history.pushState(null,'',link.hash);
    target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
    lenis.scrollTo(target);
  }
});
const reveal = new IntersectionObserver(entries=>{
  for(const {isIntersecting,target} of entries){
    if(isIntersecting){target.classList.add('enter');reveal.unobserve(target);}
  }
},{threshold:.18});
const cards = [...document.querySelectorAll('#project-gallery .feature')];
const more = document.querySelector('#load-projects');
const count = document.querySelector('#project-count');
const progress = document.querySelector('#project-progress');
const batchSize = 3;
let visibleCount = Math.min(batchSize, cards.length);
cards.forEach((card, index) => {
  card.hidden = index >= visibleCount;
  if (!card.hidden) reveal.observe(card);
});
function updateCount() {
  count.textContent = visibleCount + ' of ' + cards.length + ' projects';
  progress.max = cards.length;
  progress.value = visibleCount;
  more.hidden = visibleCount === cards.length;
}
updateCount();
document.querySelector('#gallery-footer').hidden = false;
more.addEventListener('click', () => {
  const next = cards.slice(visibleCount, visibleCount + batchSize);
  next.forEach((card, index) => {
    card.style.setProperty('--card-delay', (index * 75) + 'ms');
    card.hidden = false;
    card.classList.add('appended');
  });
  visibleCount += next.length;
  updateCount();
  next[0]?.focus({preventScroll:true});
  lenis?.resize();
});

const fileList=document.querySelector('.file-list');
function selectFile(selected){
  for(const button of fileList.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button===selected));
    document.getElementById(button.getAttribute('aria-controls')).hidden=button!==selected;
  }
  lenis?.resize();
}
selectFile(fileList.querySelector('button'));
fileList.hidden=false;
fileList.addEventListener('click',event=>{
  const selected=event.target.closest('button');
  if(selected)selectFile(selected);
});

const cowlToggle = document.querySelector('.cowl-toggle');
const portrait = cowlToggle.closest('.portrait');
const cowl = portrait.querySelector('.cowl-portrait');
const originalPortrait = portrait.querySelector('img');
portrait.insertAdjacentHTML('beforeend', `
  <svg class="portrait-filters" width="0" height="0" aria-hidden="true">
    <defs>
      <filter id="cowl-dissolve" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".014" numOctaves="3" seed="17" result="grain"/>
        <feDisplacementMap in="SourceGraphic" in2="grain" xChannelSelector="R" yChannelSelector="G" scale="0"/>
      </filter>
    </defs>
  </svg>
`);
const displacement = portrait.querySelector('feDisplacementMap');
let dissolveFrame = 0;

function enableCowl() {
  cowlToggle.hidden = false;
  cowlToggle.addEventListener('click', () => {
    if (dissolveFrame) return;
    const revealed = portrait.classList.toggle('is-masked');
    cowlToggle.setAttribute('aria-pressed', String(revealed));
    if (motion.matches) return;

    const outgoing = revealed ? originalPortrait : cowl;
    const travel = portrait.clientWidth * 1.8;
    const startedAt = performance.now();
    outgoing.classList.add('cowl-dissolving');
    function dissolve(now) {
      const progress = Math.min(1, (now - startedAt) / 780);
      if (progress < 1 && !motion.matches) {
        displacement.setAttribute('scale', String(travel * progress ** 1.25));
        outgoing.style.opacity = String(1 - progress ** 1.8);
        dissolveFrame = requestAnimationFrame(dissolve);
        return;
      }
      outgoing.classList.remove('cowl-dissolving');
      outgoing.style.removeProperty('opacity');
      displacement.setAttribute('scale', '0');
      dissolveFrame = 0;
    }
    dissolveFrame = requestAnimationFrame(dissolve);
  });
}
if (cowl.complete && cowl.naturalWidth) enableCowl();
else cowl.addEventListener('load', enableCowl, { once: true });
