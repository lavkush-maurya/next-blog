import { createBatModel, lightBatStudio } from './bat-model.js';

// Shared, locally hosted Three.js: the hero and navigation use the same module.
let threeModule;
const loadThree = () => threeModule ||= import('./three.module.min.js');
const destinations = [
  { name: 'Selected work.', detail: 'Websites and products, out in the world.', pitch: -.14, roll: -.04, fold: .08 },
  { name: 'The journal.', detail: 'Notes from the other side of the build.', pitch: -.09, roll: .03, fold: .12 },
  { name: 'Code to keep.', detail: 'Small discoveries. Ready to use.', pitch: -.03, roll: -.03, fold: .16 },
  { name: 'Behind the build.', detail: 'A little more about the person behind it.', pitch: .03, roll: .04, fold: .10 },
  { name: 'Send a signal.', detail: 'Every good project starts with a conversation.', pitch: .08, roll: -.02, fold: .04 },
  { name: 'The story so far.', detail: 'Experience, skills, and the work between.', pitch: .13, roll: .04, fold: .14 },
];
const restingPose = { x: -.08, y: -.16, z: -.04, fold: 0, glow: 0 };


class NavBat extends HTMLElement {
  connectedCallback() {
    this.life = (this.life || 0) + 1;
    this.abort = new AbortController();
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.menu = this.dataset.variant === 'menu';
    this.dialog = this.closest('dialog');
    this.anchor = this.closest('a');
    this.visible = !this.menu;
    this.target = { ...restingPose };
    this.pose = {...this.target};
    this.morphProgress = 0;
    this.morphTarget = 0;
    const on = (target,event,handler) => target?.addEventListener(event,handler,{signal:this.abort.signal});
    this.on = on;
    on(document,'visibilitychange',() => document.hidden ? this.stop() : this.activate());
    on(window,'pagehide',() => this.stop());
    on(window,'pageshow',() => this.activate());
    on(this.motion,'change',() => this.wake());
    this.visibility = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if(this.visible) this.activate(); else this.stop();
    });
    this.visibility.observe(this);
    this.size = new ResizeObserver(() => this.resize());
    this.size.observe(this);
    if(this.menu) this.connectMenu(on);
    else this.connectBrand(on);
    this.activate();
  }

  connectBrand(on) {
    const reveal = () => { this.morphTarget = 1; this.setPose({...restingPose},'name'); };
    on(this.anchor,'pointerenter',reveal);
    on(this.anchor,'focus',reveal);
    on(this.anchor,'pointerdown',reveal);
    on(this.anchor,'pointerleave',() => {
      if(document.activeElement!==this.anchor) this.rest();
    });
    on(this.anchor,'blur',() => {if(!this.anchor.matches(':hover'))this.rest();});
  }

  connectMenu(on) {
    this.links = [...this.dialog.querySelectorAll('nav a')];
    this.captionTitle = this.dialog.querySelector('[data-bat-title]');
    this.description = this.dialog.querySelector('[data-bat-description]');
    const choose = index => {
      const destination=destinations[index];
      this.captionTitle.textContent=destination.name;
      this.description.textContent=destination.detail;
      this.setPose({x:destination.pitch,y:.20,z:destination.roll,fold:destination.fold,glow:1},this.links[index].textContent.trim().toLowerCase());
    };
    this.links.forEach((link,index) => {
      on(link,'pointerenter',()=>choose(index));
      on(link,'focus',()=>choose(index));
      on(link,'pointerdown',()=>choose(index));
    });
    const resetIfOutside = () => {
      const selected=this.links.findIndex(link=>link.matches(':hover')||link===document.activeElement);
      if(selected>=0)choose(selected); else this.rest();
    };
    on(this.dialog.querySelector('nav'),'pointerleave',resetIfOutside);
    on(this.dialog,'focusout',()=>queueMicrotask(resetIfOutside));
    this.openObserver=new MutationObserver(() => {
      if(this.dialog.open){this.rest();this.activate();}else this.stop();
    });
    this.openObserver.observe(this.dialog,{attributes:true,attributeFilter:['open']});
  }

  rest() {
    if(!this.menu)this.morphTarget = 0;
    if(this.captionTitle){this.captionTitle.textContent='Choose a destination.';this.description.textContent='Follow your curiosity. I’ll lead the way.';}
    this.setPose({...restingPose},'rest');
  }
  setPose(pose,name) {this.target=pose;this.dataset.pose=name;this.wake();}
  canRender() {return this.isConnected&&!document.hidden&&this.visible&&(!this.menu||this.dialog?.open)&&!this.failed;}

  async activate() {
    if(!this.canRender())return;
    if(this.renderer){this.resize();return;}
    if(this.loading)return;
    this.loading=true;
    const life=this.life;
    try {
      const T=await loadThree();
      const brandModule=this.menu?null:await import('./brand-morph.js');
      const font=this.menu?null:getComputedStyle(this.anchor.querySelector('strong')).fontFamily;
      if(font)await document.fonts.load(`700 100px ${font}`);
      if(life!==this.life||!this.canRender())return;
      this.T=T;
      this.renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      this.renderer.setClearColor(0x000000,0);
      this.renderer.toneMapping=T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure=1.08;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
      this.renderer.domElement.setAttribute('aria-hidden','true');
      this.append(this.renderer.domElement);
      this.scene=new T.Scene();
      this.camera=new T.OrthographicCamera(-5.3,5.3,3,-3,.1,50);
      this.camera.position.z=18;
      this.bat=createBatModel(T,{withEyes:true});this.scene.add(this.bat.root);
      if(!this.menu){
        this.bat.root.rotation.set(restingPose.x,restingPose.y,restingPose.z);
        this.brandMorph=brandModule.createBrandMorph(T,this.bat,font);
        this.scene.add(this.brandMorph.group);
      }
      this.environmentTarget=lightBatStudio(T,this.renderer,this.scene);
      this.armOffset=new T.Vector3();
      this.hingeRotation=new T.Quaternion();
      this.on(this.renderer.domElement,'webglcontextlost',event=>{
        event.preventDefault();this.failed=true;this.removeAttribute('data-ready');this.stop();
      });
      this.resize();
    } catch {
      this.failed=true;this.removeAttribute('data-ready');this.dispose();
    } finally {if(life===this.life)this.loading=false;}
  }

  resize() {
    if(!this.renderer||!this.canRender())return;
    const width=this.clientWidth,height=this.clientHeight;
    if(!width||!height)return;
    const aspect=width/height;
    // Same orthographic lens as the hero: no perspective distortion of the tips.
    const halfWidth=this.menu?Math.max(5.3,2.25*aspect):3*aspect;
    this.camera.left=-halfWidth;this.camera.right=halfWidth;
    this.camera.top=halfWidth/aspect;this.camera.bottom=-this.camera.top;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width,height,false);
    this.wake();
  }

  wake() {
    if(!this.canRender()||!this.renderer||this.running)return;
    this.running=true;this.previous=0;
    this.renderer.setAnimationLoop(now=>this.draw(now));
  }
  stop() {this.renderer?.setAnimationLoop(null);this.running=false;this.previous=0;}
  draw(now) {
    if(!this.canRender()){this.stop();return;}
    const dt=this.previous?Math.min((now-this.previous)/1000,.05):1/60;
    this.previous=now;
    const factor=this.motion.matches?1:1-Math.exp(-dt*9);
    let difference=0;
    for(const key of Object.keys(this.pose)){
      this.pose[key]+=(this.target[key]-this.pose[key])*factor;
      difference+=Math.abs(this.target[key]-this.pose[key]);
    }
    const {x,y,z,fold,glow}=this.pose;
    // Reduced-motion users get a still sculpture; only the eye colour changes.
    this.bat.root.rotation.set(this.motion.matches?restingPose.x:x,this.motion.matches?restingPose.y:y,this.motion.matches?restingPose.z:z);
    let parentJoint,parentX,parentY;
    for(const {joint,side,i,px,py,hingeAxis} of this.bat.parts){
      joint.position.set(side*px,py,0);
      const angle=this.motion.matches?0:side*fold*[.8,.4,.5][i];
      joint.quaternion.setFromAxisAngle(hingeAxis,angle);
      if(i>0){
        this.armOffset.set(side*(px-parentX),py-parentY,0).applyQuaternion(parentJoint.quaternion);
        joint.position.copy(parentJoint.position).add(this.armOffset);
        joint.quaternion.premultiply(parentJoint.quaternion);
      }
      parentJoint=joint;parentX=px;parentY=py;
    }
    this.bat.eyes.color.setRGB(.8+glow*.2,.93-glow*.03,1-glow*.25);
    if(this.brandMorph){
      // Linear travel time plus smooth spatial easing makes reversal continuous.
      const step=this.motion.matches?1:dt/.85;
      this.morphProgress+=Math.sign(this.morphTarget-this.morphProgress)*Math.min(step,Math.abs(this.morphTarget-this.morphProgress));
      this.brandMorph.update(this.morphProgress,this.camera.right);
      difference+=Math.abs(this.morphTarget-this.morphProgress);
    }
    this.renderer.render(this.scene,this.camera);
    this.setAttribute('data-ready','');
    if(difference<.0005)this.stop();
  }

  dispose() {
    this.stop();
    const geometries=new Set(),materials=new Set();
    this.scene?.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.material)for(const material of [node.material].flat())materials.add(material);});
    geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());
    this.brandMorph?.dispose();this.brandMorph=null;
    this.environmentTarget?.dispose();this.environmentTarget=null;
    if(this.renderer){this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
    this.renderer=null;
  }
  disconnectedCallback() {
    this.life++;this.loading=false;this.abort.abort();this.visibility.disconnect();this.size.disconnect();this.openObserver?.disconnect();
    this.dispose();this.removeAttribute('data-ready');
  }
}
if(!customElements.get('nav-bat'))customElements.define('nav-bat',NavBat);
