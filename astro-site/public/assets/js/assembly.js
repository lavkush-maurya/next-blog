const host = document.querySelector('#device');
const control = document.querySelector('#assemble');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let closed = false;
let refresh = () => {};
control.addEventListener('click', () => {
  closed = !closed;
  host.classList.toggle('closed', closed);
  control.setAttribute('aria-pressed', String(closed));
  control.innerHTML = closed ? 'Separate <span>↑</span>' : 'Assemble <span>↓</span>';
  refresh();
});

async function build() {
  const T = await import('./three.module.min.js');
  const renderer = new T.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-3,3,3,-3,.1,50);
  camera.position.set(4.3,4.3,7);
  camera.lookAt(0,0,0);
  const model = new T.Group();
  scene.add(model);
  scene.add(new T.HemisphereLight(0xfff3dc,0x748a9b,2));
  const light = new T.DirectionalLight(0xffebce,3);
  light.position.set(-3,6,4);
  scene.add(light);

  const brass = new T.MeshStandardMaterial({color:0xc6a371, metalness:.55, roughness:.32});
  const graphite = new T.MeshStandardMaterial({color:0x2c414e, metalness:.4, roughness:.4});
  const screw = new T.CylinderGeometry(.055,.055,.035,14);
  const layers = [];
  function plateSurface(index) {
    const canvas = document.createElement('canvas');
    canvas.width=1024; canvas.height=720;
    const g=canvas.getContext('2d');
    g.fillStyle=['#283f49','#203341','#243541'][index];
    g.fillRect(0,0,1024,720);
    g.strokeStyle='#b29668'; g.lineWidth=2;
    g.strokeRect(22,22,980,676);
    // Etched signal routes bend around the central module.
    for(let lane=0;lane<24;lane++){
      const y=150+lane*15, x=90+(lane%12)*13;
      for(const side of [0,1]){
        g.save(); if(side){g.translate(1024,0);g.scale(-1,1);}
        g.beginPath();g.moveTo(44,y);g.lineTo(x,y);g.lineTo(x+44,y-44);g.lineTo(323,y-44);g.stroke();
        g.beginPath();g.arc(44,y,3,0,Math.PI*2);g.stroke();g.restore();
      }
    }
    g.fillStyle='#c7ae89';g.font='24px monospace';
    g.fillText(['01 / INTERFACE','02 / API','03 / DATA'][index],76,90);
    g.fillText(['REACT','NODE.JS','MONGODB'][index],76,645);
    for(let x=420;x<940;x+=12){g.fillRect(x,610,2,x%4===0?26:14);}
    g.fillStyle='#101f29';g.fillRect(307,152,410,384);
    g.strokeRect(315,160,394,368);
    g.textAlign='center';g.fillStyle='#f3dfbc';g.font='italic 152px Georgia';
    g.fillText(['Lm','ƒ','≋'][index],512,393);
    g.font='17px monospace';g.fillText('LAVKUSH MAURYA',512,468);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace; texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return new T.MeshStandardMaterial({map:texture,roughness:.51,metalness:.16});
  }
  for(let index=0;index<3;index++){
    const group=new T.Group();
    const board=new T.Mesh(new T.BoxGeometry(3.65,.12,2.56),graphite);
    group.add(board);
    const rim=new T.Mesh(new T.BoxGeometry(3.66,.022,2.57),brass);
    rim.position.y=.035;group.add(rim);
    const face=new T.Mesh(new T.PlaneGeometry(3.65,2.56),plateSurface(index));
    face.rotation.x=-Math.PI/2;face.position.y=.061;group.add(face);
    for(const x of [-1.65,1.65])for(const z of [-1.12,1.12]){
      const fastener=new T.Mesh(screw,brass);
      fastener.position.set(x,.08,z);group.add(fastener);
    }
    // Gold edge contacts expose the connections between adjacent boards.
    const pins=new T.InstancedMesh(new T.BoxGeometry(.052,.06,.065),brass,32);
    for(let i=0;i<32;i++) pins.setMatrixAt(i,new T.Matrix4().makeTranslation(-1.28+i*.082,-.003,1.284));
    group.add(pins); model.add(group);layers.push(group);
  }
  let spread=1, tilt=0, targetTilt=0, frame=0, visible=true;
  function render(){
    frame=0;
    if(!visible || document.hidden)return;
    const goal=closed?.2:1, speed=reduced.matches?1:.13;
    spread+=(goal-spread)*speed;tilt+=(targetTilt-tilt)*speed;
    layers.forEach((layer,i)=>{layer.position.y=(1-i)*spread*.86;});
    model.rotation.y=tilt;
    renderer.render(scene,camera);
    if(Math.abs(goal-spread)+Math.abs(targetTilt-tilt)>.001) refresh();
  }
  refresh=()=>{if(!frame)frame=requestAnimationFrame(render);};
  host.addEventListener('pointermove',e=>{
    if(reduced.matches||e.pointerType!=='mouse')return;
    const box=host.getBoundingClientRect();
    targetTilt=((e.clientX-box.left)/box.width-.5)*.48;refresh();
  });
  host.addEventListener('pointerleave',()=>{targetTilt=0;refresh();});
  function resize(){
    const {width,height}=host.getBoundingClientRect();
    const aspect=width/height, half=Math.max(2.08,2.43/aspect);
    camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();renderer.setSize(width,height,false);refresh();
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();}).observe(host);
  document.addEventListener('visibilitychange',refresh);
  renderer.domElement.setAttribute('aria-hidden','true');
  resize();render();
  host.append(renderer.domElement);
  const fallback=host.querySelector('.plates');fallback.hidden=true;fallback.style.display='none';
  renderer.domElement.addEventListener('webglcontextlost',()=>{renderer.domElement.hidden=true;fallback.style.display='grid';fallback.hidden=false;});
}
build().catch(()=>{/* The assembly control also operates the CSS illustration. */});
