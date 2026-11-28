// One source for the hero and navigation: identical machined silver plates and light.
export const wingSections = [
    { pivot: [.29,.14], crest: [.80,.02,.38], loop: [[.21,.27],[.52,.40],[.79,.67],[1.13,1.22],[1.58,-.91],[1.29,-.68],[1.09,-.60],[.90,-.62],[.68,-.76],[.45,-1.03],[.07,-1.69],[.25,-.53]] },
    { pivot: [1.375,.1575], crest: [2.14,.46,.30], loop: [[1.17,1.21],[1.63,1.04],[2.12,.99],[2.57,1.02],[2.86,1.09],[3.02,-.36],[2.80,-.19],[2.56,-.12],[2.32,-.14],[2.08,-.23],[1.84,-.44],[1.62,-.89]] },
    { pivot: [2.96,.375], crest: [3.53,.78,.22], loop: [[2.90,1.10],[3.58,1.26],[4.17,1.48],[4.91,1.86],[4.55,1.35],[4.31,.91],[4.15,.40],[3.97,.51],[3.81,.53],[3.61,.45],[3.43,.30],[3.23,.05],[3.06,-.33]] }
  ];
export const hubShape = [[-.41,.88],[-.16,.54],[.16,.54],[.41,.88],[.385,.18],[.50,-.13],[.30,-.60],[0,-1.68],[-.30,-.60],[-.50,-.13],[-.385,.18]];

export function lightBatStudio(T, renderer, scene) {
  // Model long studio strip lights in a dark room. High dynamic range values
  // keep the milled edges bright as each plate turns through the strip.
  const ew = 384, eh = 192;
  const pixels = new Float32Array(ew * eh * 4);
  function softbox(x, y, cx, cy, width, height) {
    let dx = Math.abs(x - cx);
    dx = Math.min(dx, 1 - dx) / width;
    const dy = Math.abs(y - cy) / height;
    return Math.exp(-Math.pow(dx, 6) - Math.pow(dy, 6));
  }
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) {
    const u = x / ew, v = y / eh;
    const key = 3.9 * softbox(u, v, .74, .66, .22, .061);
    const rim = 3.6 * softbox(u, v, .47, .38, .029, .33);
    const fill = 1.3 * softbox(u, v, .86, .39, .09, .17);
    const ceiling = 1.8 * softbox(u, v, .2, .76, .19, .095);
    const base = .055 + .18 * v;
    const k = (y * ew + x) * 4;
    pixels[k] = base + key + .77 * rim + .85 * fill + ceiling;
    pixels[k + 1] = base + key + .88 * rim + fill + ceiling;
    pixels[k + 2] = base * 1.12 + key + rim + 1.15 * fill + ceiling;
    pixels[k + 3] = 1;
  }
  const env = new T.DataTexture(pixels, ew, eh, T.RGBAFormat, T.FloatType);
  env.mapping = T.EquirectangularReflectionMapping; env.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer);
  const envTarget = pmrem.fromEquirectangular(env);
  scene.environment = envTarget.texture; pmrem.dispose(); env.dispose();
  const key = new T.DirectionalLight(0xddeaff, 2.8);
  key.position.set(-3, 5, 5); scene.add(key);
  const rim = new T.DirectionalLight(0xffffff, 1.8);
  rim.position.set(4, -2, 3); scene.add(rim);
  return envTarget;
}

export function createBatModel(T, { withEyes = false } = {}) {
  const metal = (color, roughness, metalness = .95) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
  const silver = metal(0xdfe5e8, .22);
  const graphite = metal(0x48545c, .33);
  const inset = metal(0x1f272e, .28, .78);
  const facetMaterials = [0xc8d2dc, 0x9ba7b0, 0xe5e8eb, 0xa0a9af].map(c => metal(c, .24));

  const rig = new T.Group();
  const parts = [];
  // Each cross section ends on a membrane cusp; adjacent sections share a
  // hinge line, so opening the wing preserves the original bat silhouette.
  function makePlate(loop, crest, parent) {
    const shape = new T.Shape(loop.map(p => new T.Vector2(...p)));
    const shell = new T.ExtrudeGeometry(shape, { depth: .10, bevelEnabled: true, bevelSize: .023, bevelThickness: .031, bevelSegments: 2 });
    parent.add(new T.Mesh(shell, [graphite, silver]));
    const coords = [];
    const facets = new T.BufferGeometry();
    loop.forEach(([x,y], i) => {
      const [nx,ny] = loop[(i + 1) % loop.length];
      coords.push(x,y,.137, ...crest, nx,ny,.137);
      facets.addGroup(i * 3, 3, i % 4);
    });
    facets.setAttribute('position', new T.Float32BufferAttribute(coords,3));
    facets.computeVertexNormals();
    parent.add(new T.Mesh(facets, facetMaterials));
  }
  // Mill shallow parallel grooves into the broad upper facet. The groove beds
  // follow the actual facet plane even when the wing sections fold separately.
  function etchPlate(section, parent) {
    const [a,b] = section.loop.slice(0,2);
    const A = new T.Vector3(...a,.137);
    const B = new T.Vector3(...b,.137);
    const C = new T.Vector3(...section.crest);
    const points = [];
    for (let i=0;i<7;i++) {
      const t=.20+i*.074;
      const start=A.clone().lerp(C,t);
      const end=B.clone().lerp(C,t);
      const left=start.clone().lerp(end,.13);
      const right=start.clone().lerp(end,.75);
      left.z+=.002;right.z+=.002;
      points.push(left,right);
    }
    const cuts = new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({color:0x26313a,transparent:true,opacity:.45}));
    parent.add(cuts);
  }
  const hub = new T.Group(); makePlate(hubShape,[0,-.07,.56],hub);
  hub.position.z=.16; rig.add(hub);
  const socketGeometry = new T.CylinderGeometry(.054,.054,.026,16);
  const boltGeometry = new T.CylinderGeometry(.031,.031,.029,6);
  for (const side of [-1,1]) {
    for (let i = 0; i < wingSections.length; i++) {
      const section = wingSections[i], [px, py] = section.pivot;
      const joint = new T.Group(), panel = new T.Group();
      joint.position.set(side * px, py, 0);
      joint.add(panel); rig.add(joint);
      panel.scale.x = side; panel.position.set(-side * px, -py, 0);
      makePlate(section.loop, section.crest, panel);
      etchPlate(section,panel);
      // Recessed hex heads sit at the folded spine of each machined panel.
      const [cx,cy,cz] = section.crest;
      const socket = new T.Mesh(socketGeometry,inset);
      socket.rotation.x = Math.PI / 2; socket.position.set(cx,cy,cz+.001);
      const bolt = new T.Mesh(boltGeometry,silver);
      bolt.rotation.x = Math.PI / 2; bolt.position.set(cx,cy,cz+.012);
      panel.add(socket,bolt);
      // Coaxial hinge pins sit between the matched edges of each adjacent
      // plate. Folding around the pin keeps the two ends of the seam joined.
      const hingeAxis = i===1 ? new T.Vector3(-side*.45,2.115,0) :
        i===2 ? new T.Vector3(-side*.16,1.44,0) : new T.Vector3(0,1,0);
      const pinLength=hingeAxis.length();
      hingeAxis.normalize();
      if(i>0){
        const pin=new T.Mesh(new T.CylinderGeometry(.037,.037,pinLength,8),graphite);
        joint.add(pin);
        pin.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),hingeAxis);
      }
      parts.push({ joint, side, i, px, py, hingeAxis });
    }
  }


  // Keep the hero's narrow central spine; the navigation only adds inset eyes.
  let eyes = null;
  if (withEyes) {
    eyes = new T.MeshBasicMaterial({ color: 0xe7f7ff, toneMapped: false, side: T.DoubleSide });
    const socket = new T.MeshBasicMaterial({ color: 0x14212a, side: T.DoubleSide });
    const crest = [0,-.07,.56];
    function surfaceZ(x,y) {
      for (let i=0;i<hubShape.length;i++) {
        const [ax,ay]=hubShape[i], [bx,by]=hubShape[(i+1)%hubShape.length];
        const [cx,cy,cz]=crest;
        const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
        if(Math.abs(d)<.00001)continue;
        const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d;
        const v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d;
        if(u>=-.001&&v>=-.001&&u+v<=1.001)return (u+v)*.137+(1-u-v)*cz;
      }
      return .56;
    }
    for(const side of [-1,1]) {
      for(const [outline,material,lift] of [
        [[[.07,.20],[.33,.34],[.30,.16],[.12,.12]],socket,.006],
        [[[.105,.207],[.295,.297],[.268,.181],[.133,.153]],eyes,.014],
      ]) {
        const points=outline.map(([x,y])=>[side*x,y,surfaceZ(side*x,y)+lift]);
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute([...points[0],...points[1],...points[2],...points[0],...points[2],...points[3]],3));
        geometry.computeVertexNormals();
        hub.add(new T.Mesh(geometry,material));
      }
    }
  }
  return { root: rig, parts, hub, eyes };
}
