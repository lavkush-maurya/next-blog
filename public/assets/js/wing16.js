import { createBatModel, lightBatStudio } from './bat-model.js';

const stage = document.getElementById('wing-stage');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const sequence = stage.closest('.wing-sequence');
const hero = stage.closest('.hero');
const fullStage = matchMedia('(min-width: 801px) and (min-height: 610px)');
const stops = ['work','about','services','experience','faq','workbench','contact']
  .map(id => ({id, heading: document.querySelector('#'+id+' h2')}))
  .filter(stop => stop.heading);
const carrier = document.createElement('div');
carrier.className = 'wing-flight';
carrier.setAttribute('aria-hidden','true');
document.body.append(carrier);

let artwork = null;
let progress = 0;
let spread = 0;
let bank = 0;
let flightPower = 0;
let flightLift = 0;
let airspeed = 0;
let airborne = false;
let wake = () => {};
let measureFrame = 0;
let measuredY = NaN;
let layoutDirty = true;
let route = [];
let heldLanding = null;
let heldScrollY = 0;
// Keep variation stable across ResizeObserver updates: layout must not reroll flights.
const routeVariation = stops.map(() => (Math.random() - .5) * .12);
let stageBox;
let resizeSurface = () => {};
const flightPosition = {x:0,y:0,size:0};
// Extents relative to the canvas center, in units of its on-screen width.
// The SVG fallback fits inside this envelope, including its bank angle.
const silhouette = {left:-.5,right:.5,top:-.36,bottom:.36};
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a,b,t) => a+(b-a)*t;
function ramp(start, end, value) {
  const t = clamp((value-start)/(end-start));
  return t*t*(3-2*t);
}

// Pick the bend positions once per visit, then reuse them on every reflow.
const tracks = [
    [[.82,.36],[.28,.23],[.70,.42]],
    [[.84,.31],[.18,.45],[.72,.25]],
    [[.21,.27],[.83,.38],[.31,.47]],
    [[.76,.22],[.17,.35],[.74,.47]],
    [[.20,.46],[.77,.24],[.32,.34]],
    [[.84,.31],[.23,.46],[.71,.23]]
  ].map(track=>track.map(([x,y])=>[
    x+(Math.random()-.5)*.066,
    y+(Math.random()-.5)*.052
  ]));

const contact = document.getElementById('contact');
const projection = document.createElementNS('http://www.w3.org/2000/svg','svg');
projection.classList.add('contact-projection');
projection.setAttribute('aria-hidden','true');
projection.setAttribute('focusable','false');
projection.innerHTML = `
  <defs>
    <linearGradient id="signal-shaft">
      <stop stop-color="#ebf8ff" stop-opacity=".85"/>
      <stop offset=".09" stop-color="#cadde5" stop-opacity=".20"/>
      <stop offset=".55" stop-color="#c5dfe9" stop-opacity=".30"/>
      <stop offset="1" stop-color="#f2fcff" stop-opacity=".62"/>
    </linearGradient>
    <radialGradient id="signal-pool">
      <stop stop-color="#fffdfa"/><stop offset=".46" stop-color="#f2f8f8"/>
      <stop offset=".65" stop-color="#dfebec" stop-opacity=".97"/>
      <stop offset=".79" stop-color="#bed6dc" stop-opacity=".62"/>
      <stop offset="1" stop-color="#9fc4cf" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="signal-spill">
      <stop stop-color="#d8edf0" stop-opacity=".65"/>
      <stop offset=".43" stop-color="#abbec5" stop-opacity=".42"/>
      <stop offset="1" stop-color="#7d9ea7" stop-opacity="0"/>
    </radialGradient>
    <filter id="signal-soft" x="-.2" y="-.6" width="1.4" height="2.2">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
    <filter id="signal-cloud" x="-.18" y="-.3" width="1.36" height="1.6">
      <feTurbulence baseFrequency=".018 .032" numOctaves="3" seed="11" result="cloud"/>
      <feDisplacementMap in="SourceGraphic" in2="cloud" scale="14" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="1.3"/>
    </filter>
  </defs>
  <g class="projector-shaft">
    <path d="M0 -2 L407 -65 Q421 0 407 65 L0 2Z" fill="url(#signal-shaft)" opacity=".43" filter="url(#signal-soft)"/>
    <path d="M0 -1 L402 -48 Q420 0 402 48 L0 1Z" fill="url(#signal-shaft)" opacity=".72" filter="url(#signal-soft)"/>
    <path d="M0 0 L402 -36 L410 -19Z M0 0 L412 6 L402 32Z" fill="url(#signal-shaft)" opacity=".22" filter="url(#signal-cloud)"/>
  </g>
  <g class="projector-source">
    <ellipse rx="23" ry="15" fill="url(#signal-spill)"/>
    <path d="M-23 14h18l3 4h-25z M-16 6v9h4V6z" fill="#74838b"/>
    <path d="M-23 -9q-4 10 0 18l21 3V-12z" fill="#26353e" stroke="#97a8ad" stroke-width="1.4"/>
    <ellipse rx="6.5" ry="13" fill="#596c74" stroke="#c0ced0"/>
    <ellipse rx="4.7" ry="10.5" fill="#f4ffff"/>
    <circle cx="-13" cy="5" r="2" fill="#b7c4c5"/>
  </g>
  <g class="projector-pool">
    <ellipse rx="152" ry="105" fill="url(#signal-spill)" filter="url(#signal-cloud)"/>
    <ellipse rx="102" ry="69" fill="url(#signal-pool)" filter="url(#signal-cloud)"/>
    <image class="projected-still" x="-59" y="-23" width="118" height="46" href="assets/wing16.svg"/>
  </g>`;
contact.prepend(projection);
const shaft=projection.querySelector('.projector-shaft');
const lens=projection.querySelector('.projector-source');
const pool=projection.querySelector('.projector-pool');
let signalSite;
let signalAmount=-1;
let torchLit=false;
let lastScrollTime=-Infinity;
let lastFlutter=-Infinity;
function paintSignal(amount) {
  if(!signalSite || amount===signalAmount)return;
  signalAmount=amount;
  const {width,height,x,y,size}=signalSite;
  const aim=ramp(.04,.96,amount);
  const sx=width*.095,sy=width<620 ? Math.min(175,y+width*.28) : Math.min(height*.91,y+Math.min(width*.39,height*.61));
  const tx=mix(-size*.65,x,aim);
  const ty=mix(y+size*.18,y,aim)-Math.sin(Math.PI*aim)*size*.22;
  const dx=tx-sx,dy=ty-sy;
  const angle=Math.atan2(dy,dx)*180/Math.PI;
  const scale=size/132;
  projection.style.opacity=String(ramp(.02,.32,amount));
  if (amount===0)return;
  shaft.setAttribute('transform',`translate(${sx} ${sy}) rotate(${angle}) scale(${Math.hypot(dx,dy)/410} ${scale})`);
  lens.setAttribute('transform',`translate(${sx} ${sy}) rotate(${angle}) scale(${scale})`);
  pool.setAttribute('transform',`translate(${tx} ${ty}) rotate(-8) scale(${scale})`);
}

function measureRoute(launch, y) {
  const width = document.documentElement.clientWidth;
  const height = innerHeight;
  const maxScroll = Math.max(0,document.documentElement.scrollHeight-height);
  const rect = stage.getBoundingClientRect();
  const pinned = fullStage.matches && sequence.classList.contains('enhanced');
  // Before takeoff the stage sticks. Its departure is at the end of the pin,
  // with the exact dimensions and screen coordinates used for the hero art.
  const heroY = rect.top+rect.height/2 + (pinned ? Math.max(y,launch) : y);
  stageBox = {width:rect.width,height:rect.height};
  const origin = {x:rect.left+rect.width/2, docY:heroY, size:rect.width, start:launch, end:launch, id:'hero'};
  carrier.style.width = rect.width+'px';
  carrier.style.height = Math.max(rect.width,rect.height)+'px';
  const landing = stops.map(({id,heading}) => {
    const range = document.createRange();
    const marker = id==='contact' ? heading.parentElement.querySelector('.kicker') : heading;
    range.selectNodeContents(marker);
    const bounds = range.getBoundingClientRect();
    const small = width<620;
    let size = Math.max(53,Math.min(small?87:182,width*.18,bounds.height*2));
    let x = Math.min(width-size*.55-9,bounds.right+size*.19);
    let docY = y+bounds.top+bounds.height*.22;
    if (id==='work') {
      const gap = small ? 7 : 16;
      const sidePadding = small ? 14 : 30;
      const available = width-sidePadding-gap-bounds.right;
      size = Math.max(32,Math.min(available, small?76:132));
      x = bounds.right+gap+size/2;
      docY = y+bounds.top+bounds.height*.54;
      if(available<32){
        x=width-sidePadding-size/2;
        docY=y+bounds.top-size*.32-5;
      }
    }
    if (id==='contact') {
      const footer=contact.getBoundingClientRect();
      const inset=small ? Math.min(110,footer.width*.25) : Math.min(185,footer.width*.18);
      size=inset;
      x=footer.left+footer.width*(small?.70:.805);
      const targetY=small ? 92 : Math.max(95,Math.min(footer.height*.29,167));
      docY=y+footer.top+targetY;
      signalSite={width:footer.width,height:footer.height,x:x-footer.left,y:targetY,size,top:y+footer.top};
      projection.setAttribute('viewBox',`0 0 ${footer.width} ${footer.height}`);
      signalAmount=-1;
    }
    const start = Math.min(maxScroll,Math.max(launch,docY-height*.60));
    const end = Math.min(maxScroll,Math.max(start,docY-height*.32));
    return {id,x,docY,size,start,end};
  });
  // On short pages a second heading may already be visible while the first
  // one settles. Keep an actual flight interval between neighboring stops.
  for(let i=0;i<landing.length-1;i++){
    const current=landing[i],next=landing[i+1];
    current.end=Math.min(current.end,current.start+(next.start-current.start)*.48);
  }
  route=[origin,...landing];
  // Lay out a different series of turns for each crossing. The points use
  // viewport coordinates so opening the gallery changes travel distance,
  // while taking the same route backwards retraces every turn.
  for(let i=1;i<route.length;i++){
    const from=route[i-1], to=route[i];
    to.curve=[
      [from.x,from.docY-from.end],
      ...tracks[(i-1) % tracks.length].map(([x,y])=>[clamp(x+routeVariation[i-1])*width,y*height]),
      [to.x,to.docY-to.start]
    ];
  }
  layoutDirty = false;
}

// Catmull–Rom keeps position and heading continuous through each turn.
function curveSample(points,t) {
  const n=points.length-1, k=Math.min(n-1,Math.floor(t*n)), u=t*n-k;
  const a=points[Math.max(0,k-1)],b=points[k],c=points[k+1],d=points[Math.min(n,k+2)];
  return b.map((v,axis)=>{
    const v0=(c[axis]-a[axis])*.44,v1=(d[axis]-v)*.44;
    return v+u*(v0+u*(3*(c[axis]-v)-2*v0-v1+u*(2*(v-c[axis])+v0+v1)));
  });
}

function containFlight() {
  const view=window.visualViewport;
  const left=view?.offsetLeft || 0, top=view?.offsetTop || 0;
  const width=view?.width || document.documentElement.clientWidth;
  const height=view?.height || innerHeight;
  const inset=8;
  const {x,y,size}=flightPosition;
  const fittedSize=Math.min(size,(width-2*inset)/(silhouette.right-silhouette.left),
    (height-2*inset)/(silhouette.bottom-silhouette.top));
  const centerX=Math.max(left+inset-silhouette.left*fittedSize,
    Math.min(left+width-inset-silhouette.right*fittedSize,x));
  const centerY=Math.max(top+inset-silhouette.top*fittedSize,
    Math.min(top+height-inset-silhouette.bottom*fittedSize,y));
  const flightHeight=Math.max(stageBox.width,stageBox.height);
  carrier.style.transform='translate3d('+(centerX-stageBox.width/2)+'px,'+(centerY-flightHeight/2)+'px,0) scale('+(fittedSize/stageBox.width)+')';
}

function placeWing(y,launch) {
  const fly = !reduceMotion.matches && y>launch+.25 && artwork;
  if (!fly) {
    carrier.style.removeProperty('visibility');
    carrier.removeAttribute('data-lit');
    carrier.style.removeProperty('--wing-brightness');
    if (airborne) {
      airborne=false;stage.append(artwork);carrier.classList.remove('active');
      stage.classList.remove('departed');delete carrier.dataset.stop;resizeSurface();
    }
    bank=0;flightPower=0;flightLift=0;airspeed=0;return;
  }
  if (!airborne) {
    airborne=true;carrier.append(artwork);carrier.classList.add('active');stage.classList.add('departed');resizeSurface();
  }
  let index=1;
  while(index<route.length-1 && y>route[index].end)index++;
  const heldIndex = heldLanding ? route.findIndex(stop => stop.id === heldLanding) : -1;
  if (heldIndex > 0) index = heldIndex;
  const from=route[index-1], to=route[index];
  const landed = heldIndex > 0 || y>=to.start;
  const t=clamp((y-from.end)/Math.max(1,to.start-from.end));
  const eased=ramp(0,1,t);
  const [cx,cy]=curveSample(to.curve,eased);
  const ahead=curveSample(to.curve,clamp(eased+.004));
  const behind=curveSample(to.curve,clamp(eased-.004));
  const envelope=ramp(0,.12,t)*(1-ramp(.84,1,t));
  const stride=Math.max(1,document.documentElement.clientWidth*.008);
  bank=landed?0:Math.tanh((ahead[0]-behind[0])/stride)*envelope;
  flightLift=landed?0:envelope;
  const glide=ramp(.36,.44,t)*(1-ramp(.60,.73,t));
  flightPower=flightLift*(1-glide*.97);
  airspeed=1.65+.66*Math.abs(bank)+index*.055;
  const cruiseSize=Math.min(192,document.documentElement.clientWidth*.22);
  const departingSize=mix(from.size,cruiseSize,ramp(0,.38,t));
  const size=landed?to.size:mix(departingSize,to.size,ramp(.72,1,t));
  flightPosition.x=landed?to.x:cx;
  flightPosition.y=landed?to.docY-y:cy;
  flightPosition.size=size;
  // Keep the final landing attached to the footer, not the viewport edge.
  carrier.style.visibility=landed && to.id==='contact' && to.docY-y+size*.5<0 ? 'hidden' : '';
  carrier.dataset.stop=landed?to.id:'flight';
  carrier.toggleAttribute('data-lit',to.id==='contact' && t>.83);
  if(to.id==='contact')carrier.style.setProperty('--wing-brightness',String(1-.965*ramp(.83,1,t)));
  else carrier.style.removeProperty('--wing-brightness');
  containFlight();
  // When WebGL is unavailable, the same scroll path carries a silver SVG.
  carrier.style.setProperty('--flight-bank',(-bank*18)+'deg');
}

function measureScroll(redraw=true) {
  if(measureFrame)cancelAnimationFrame(measureFrame);
  measureFrame=0;
  const y=scrollY;
  if (heldLanding && Math.abs(y-heldScrollY)>80) heldLanding=null;
  if(Number.isFinite(measuredY) && y!==measuredY)lastScrollTime=performance.now();
  measuredY=y;
  const rect=sequence.getBoundingClientRect();
  const pinned=fullStage.matches && sequence.classList.contains('enhanced');
  // Release a compact hero before its upper wingtip can scroll out of view.
  const compactTravel=Math.min(Math.max(130,stage.offsetHeight*.9),stage.getBoundingClientRect().top-rect.top-8);
  const travel=pinned?rect.height-hero.offsetHeight:Math.max(1,compactTravel);
  const launch=rect.top+y+travel;
  progress=reduceMotion.matches?0:clamp(-rect.top/Math.max(1,travel));
  spread=ramp(.06,.43,progress)*(1-ramp(.65,.94,progress));
  stage.classList.toggle('exploded',spread>=.5);
  if(layoutDirty)measureRoute(launch,y);
  const contactStop=route[route.length-1];
  const lightStart=Math.min(contactStop.start-1,Math.max(route[route.length-2].end,signalSite.top-innerHeight*.99));
  const amount=reduceMotion.matches ? 1 : ramp(lightStart,contactStop.start,y);
  const beamVisible = amount > .06 && (!reduceMotion.matches || y > lightStart);
  if (beamVisible && !torchLit) window.dispatchEvent(new Event('torch-ignite'));
  if (beamVisible || amount < .015 || y < lightStart) torchLit=beamVisible;
  paintSignal(amount);
  placeWing(y,launch);
  if(redraw!==false)wake();
}
function queueMeasure() {
  if(!measureFrame)measureFrame=requestAnimationFrame(measureScroll);
}
function invalidateRoute() {layoutDirty=true;queueMeasure();}
// Accordion/tab changes are layout changes, not an instruction to take off.
// Capture before the target's click handler changes the document height.
document.addEventListener('click', event => {
  const control = event.target.closest?.('#faq summary, .file-list button');
  if (!control) return;
  const section = control.closest('.section');
  if (section?.id === carrier.dataset.stop) { heldLanding = section.id; heldScrollY = scrollY; }
}, true);
function releaseLanding() {
  if (!heldLanding) return;
  heldLanding = null;
  queueMeasure();
}
window.addEventListener('wheel', releaseLanding, {passive:true});
window.addEventListener('touchmove', releaseLanding, {passive:true});
document.addEventListener('keydown', event => {
  if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key) &&
      !event.target.closest?.('input,textarea,select,button,summary,[contenteditable]')) releaseLanding();
});
document.addEventListener('pointerdown', event => {
  if (event.target.closest?.('[role="scrollbar"],a[href]')) releaseLanding();
});
document.addEventListener('scroll',measureScroll,{passive:true});
window.addEventListener('resize',invalidateRoute,{passive:true});
window.visualViewport?.addEventListener('scroll',queueMeasure,{passive:true});
window.addEventListener('pageshow',invalidateRoute);
reduceMotion.addEventListener('change',invalidateRoute);
const routeObserver=new ResizeObserver(invalidateRoute);
routeObserver.observe(sequence);
// Only in-flow landing sections affect the route; booking opens in a modal.
for(const {id} of stops)routeObserver.observe(document.getElementById(id));
document.fonts.ready.then(invalidateRoute);
measureScroll();

async function mountWing() {
  const T = await import('./three.module.min.js');
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });

  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-6, 6, 4, -4, .1, 90);
  camera.position.set(0, 0, 18);

  lightBatStudio(T, renderer, scene);
  const { root: rig, parts, hub } = createBatModel(T);
  scene.add(rig);

  const trailMaterial = new T.LineBasicMaterial({color:0xe2bb73,transparent:true,opacity:0,depthWrite:false});
  const beadMaterial = new T.MeshBasicMaterial({color:0xffcf83});
  const beadGeometry = new T.SphereGeometry(.045,8,6);
  for (const wing of parts) {
    const path = new T.BufferGeometry();
    path.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));
    wing.trace = new T.Line(path,trailMaterial);
    wing.trace.frustumCulled = false;
    wing.bead = new T.Mesh(beadGeometry,beadMaterial);
    rig.add(wing.trace,wing.bead);
  }

  let inView = true, frame = 0, elapsed = 0, prior = 0, blend = 0;
  let pointerX = 0, pointerY = 0, aimX = 0, aimY = 0;
  let beatTime=0,flapActivity=0;
  const armOffset=new T.Vector3(), hingeRotation=new T.Quaternion();
  const visibleBounds=new T.Box3(), partBounds=new T.Box3(), meshes=[];
  rig.traverse(node=>{
    if(!node.geometry)return;
    node.geometry.computeBoundingBox();
    meshes.push(node);
  });
  function fitPose(){
    // The camera faces world -Z. Transforming each local geometry box into
    // world space bounds its entire XY silhouette, including bevels and pins.
    rig.updateMatrixWorld(true);
    visibleBounds.makeEmpty();
    for(const node of meshes){
      if(node.visible)visibleBounds.union(partBounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld));
    }
    const min=visibleBounds.min,max=visibleBounds.max;
    const zoom=Math.min(1,camera.right*.955/Math.max(-min.x,max.x),
      camera.top*.955/Math.max(-min.y,max.y));
    if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
    const factor=zoom/(2*camera.right);
    silhouette.left=min.x*factor;silhouette.right=max.x*factor;
    silhouette.top=-max.y*factor;silhouette.bottom=-min.y*factor;
    if(airborne)containFlight();
  }
  // A short power stroke and a slower folding recovery travel outwards from
  // the shoulder. The wrist and tip lag behind the root instead of moving
  // as three parallel plates.
  function stroke(phase) {
    const t=(phase%1+1)%1;
    return t<.32 ? mix(-1,.86,ramp(0,.32,t)) : mix(.86,-1,ramp(.32,.91,t));
  }
  const fine = matchMedia('(pointer:fine)');
  function resize() {
    const {width,height:stageHeight} = stage.getBoundingClientRect();
    // After takeoff the transparent surface gains vertical room for a full
    // roll. Keeping the same horizontal lens makes the handoff seamless.
    const height=airborne ? Math.max(stageHeight,width) : stageHeight;
    if (!width || !height) return;
    // Keep device pixels sharp at browser zoom, within a four-megapixel
    // drawing buffer on unusually large or dense displays.
    const zoom = window.visualViewport?.scale || 1;
    const dpr = Math.max(1.25, (window.devicePixelRatio || 1) * zoom);
    const budgetRatio = Math.sqrt(4194304 / (width * height));
    const ratio = Math.min(dpr, budgetRatio);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    const aspect = width / height;
    const widthHalf = Math.max(5.43, (width/stageHeight)*2.65);
    camera.left = -widthHalf; camera.right = widthHalf;
    camera.top = widthHalf / aspect; camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const deviceWidth = Math.ceil(Math.ceil(width) * ratio);
    const deviceHeight = Math.ceil(Math.ceil(height) * ratio);
    renderer.setSize(deviceWidth / ratio,deviceHeight / ratio,false);
    wake();
  }
  resizeSurface=resize;
  function draw(now) {
    frame = 0;
    // A fling or anchor jump can change scrollY inside an animation frame,
    // before the browser delivers its scroll event. Reparent before drawing.
    if(scrollY!==measuredY)measureScroll(false);
    if ((!inView && !airborne) || document.hidden) { prior = 0; return; }
    const dt = prior ? Math.min((now-prior) / 1000, .064) : 1/60;
    prior = now; elapsed += dt;
    const still = reduceMotion.matches, ease = still ? 1 : 1-Math.exp(-dt*7.5);
    // Ease the last stroke into a glide when scrolling stops. Once settled,
    // the scene draws again on input, layout changes or a new flight leg.
    const sinceScroll=now-lastScrollTime;
    const activity=1-ramp(90,350,sinceScroll);
    flapActivity+=(activity-flapActivity)*(1-Math.exp(-dt*18));
    const strokePower=flightPower*flapActivity;
    const prevBeat=beatTime;
    beatTime=(beatTime+dt*airspeed*flapActivity)%1;
    if(!still && airborne && strokePower>.19 && prevBeat<.15 && beatTime>=.15 &&
      now-lastScrollTime<240 && now-lastFlutter>280){
      const pan=Math.max(-1,Math.min(1,flightPosition.x/innerWidth*2-1));
      window.dispatchEvent(new CustomEvent('wing-flutter',{detail:{strength:strokePower,pan}}));
      lastFlutter=now;
    }
    const target = spread;
    blend += (target-blend)*ease;
    pointerX += (aimX-pointerX)*ease; pointerY += (aimY-pointerY)*ease;
    const intro = still ? 1 : Math.min(elapsed / 1.45,1);
    const sweep = !still ? Math.sin(Math.PI * ramp(.62,.98,progress)) : 0;
    // In the cutaway, rotate the emblem toward profile to reveal its depth.
    // The return sweep resolves back into the same readable front silhouette.
    rig.rotation.set(-.08 + pointerY*.11 + blend*.32 - sweep*.19 - flightLift*.41 - Math.abs(bank)*.23,
      -.16 + pointerX*.20 + blend*.72 - sweep*.52 + bank*.66, -.075 + blend*.18 - sweep*.11 - bank*.76);
    rig.scale.setScalar(1-.25*blend);
    rig.position.y=stroke(beatTime-.09)*strokePower*.09;
    hub.position.z = .16 + blend*1.24;
    trailMaterial.opacity = ramp(.14,.58,blend)*.74;
    let parentJoint, parentX, parentY;
    for (const {joint,side,i,px,py,trace,bead,hingeAxis} of parts) {
      const entrance = clamp((intro-i*.08)/(1-i*.08));
      const fold = (1-entrance)**3;
      const stagger = ramp(i*.08,.81+i*.08,blend);
      joint.position.set(side*(px+stagger*(.64+.56*i)-fold*.32*i),
        py+stagger*(i-.68)*.49, stagger*(.54-i*.76));
      joint.rotation.set(stagger*(.09-i*.17),side*(fold*(1.19+i*.13)+stagger*(.46+.14*i)),
        side*(fold*.13+stagger*(i-.92)*.19));
      if(flightLift>.001){
        const swing=stroke(beatTime-i*.095)*strokePower;
        const angle=side*(swing*[.76,.39,.48][i]+flightLift*.04);
        joint.quaternion.multiply(hingeRotation.setFromAxisAngle(hingeAxis,angle));
        if(i>0){
          armOffset.set(side*(px-parentX),py-parentY,0).applyQuaternion(parentJoint.quaternion);
          joint.position.copy(parentJoint.position).add(armOffset);
          joint.quaternion.premultiply(parentJoint.quaternion);
        }
      }
      parentJoint=joint;parentX=px;parentY=py;
      trace.visible = bead.visible = blend>.14;
      if (trace.visible) {
        const positions = trace.geometry.attributes.position;
        const bendX = side*(.55+i*.16), bendY = -.10+i*.15;
        positions.setXYZ(0,side*.15,-.17,hub.position.z);
        positions.setXYZ(1,bendX,bendY,joint.position.z);
        positions.setXYZ(2,joint.position.x,joint.position.y,joint.position.z);
        positions.needsUpdate = true;trace.geometry.computeBoundingBox();
        const t = (progress*5.3 + blend*.6 + i*.31)%1;
        bead.position.set(bendX+(joint.position.x-bendX)*t,bendY+(joint.position.y-bendY)*t,joint.position.z);
      }
    }
    fitPose();
    renderer.render(scene,camera);
    if ((!still && flightPower>.035 && (activity>.01 || flapActivity>.008)) || intro<1 || Math.abs(target-blend)+Math.abs(aimX-pointerX)+Math.abs(aimY-pointerY)>.001) {
      if(!frame)frame=requestAnimationFrame(draw);
    } else prior=0;
  }
  wake = () => {if(!frame && (inView || airborne) && !document.hidden)frame=requestAnimationFrame(draw);};
  hero.addEventListener('pointermove', e => {
    if (reduceMotion.matches || !fine.matches || e.pointerType!=='mouse') return;
    const r = hero.getBoundingClientRect();
    aimX = (e.clientX-r.left)/r.width*2-1; aimY = (e.clientY-r.top)/r.height*2-1; wake();
  }, {passive:true});
  hero.addEventListener('pointerleave',()=>{aimX=0;aimY=0;wake();});
  function watchDensity() {
    const density = matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)');
    density.addEventListener('change',() => { resize(); watchDensity(); },{once:true});
  }
  watchDensity();
  window.visualViewport?.addEventListener('resize',resize,{passive:true});
  addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',()=>{prior=0;wake();});
  reduceMotion.addEventListener('change',()=>{aimX=0;aimY=0;wake();});
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;prior=0;wake();}).observe(stage);
  new ResizeObserver(resize).observe(stage);
  renderer.domElement.addEventListener('webglcontextlost',()=>{
    inView=false;renderer.domElement.style.display='none';stage.classList.remove('ready');
    useFallback();
  });
  resize();
  artwork = renderer.domElement;
  stage.append(artwork);
  stage.classList.add('ready');
  sequence.classList.add('enhanced');
  invalidateRoute();
  wake();
}
function useFallback() {
  if(artwork)artwork.remove();
  const image=new Image();
  image.src=new URL('../wing16.svg',import.meta.url).href;
  image.alt='';image.className='wing-flight-fallback';
  artwork=image;airborne=false;wake=()=>{};resizeSurface=()=>{};
  Object.assign(silhouette,{left:-.5,right:.5,top:-.36,bottom:.36});
  carrier.classList.remove('active');
  stage.classList.remove('ready','departed');stage.append(image);
  sequence.classList.remove('enhanced');invalidateRoute();
}
mountWing().catch(useFallback);
