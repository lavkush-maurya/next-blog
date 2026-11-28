// A reversible vertex journey: samples of the silver bat become letterforms.
// The final texture only sharpens the already-formed letters at navbar size.
export function createBrandMorph(T, bat, fontFamily) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 192;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.font = `700 100px ${fontFamily}`;
  context.textAlign = 'left'; context.textBaseline = 'middle';
  context.fillStyle = '#edf2f3';
  // Share the left-aligned lettering between the texture and particle targets.
  context.fillText('LAVKUSH MAURYA', 0, 100, 960);
  const pixels = context.getImageData(0, 0, 1024, 192).data;
  const letters = [];
  for (let y = 0; y < 192; y += 2) for (let x = 0; x < 1024; x += 2) {
    if (pixels[(y * 1024 + x) * 4 + 3] > 160) letters.push([x / 1024 - .5, .5 - y / 192]);
  }
  if (!letters.length) throw new Error('Brand letter sampling failed');
  bat.root.updateMatrixWorld(true);
  const triangles = []; let area = 0;
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  bat.root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position, index = mesh.geometry.index;
    for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
      const vertex = (target, n) => target.fromBufferAttribute(positions, index ? index.getX(n) : n).applyMatrix4(mesh.matrixWorld);
      vertex(a, i); vertex(b, i + 1); vertex(c, i + 2);
      const weight = new T.Triangle(a, b, c).getArea();
      if (weight < .00001) continue;
      area += weight; triangles.push({ a: a.clone(), b: b.clone(), c: c.clone(), area });
    }
  });
  let seed = 147;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const count = 2600, source = new Float32Array(count * 3), target = new Float32Array(count * 2);
  const bend = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const pick = random() * area;
    let low = 0, high = triangles.length - 1;
    while (low < high) { const mid = (low + high) >> 1; if (triangles[mid].area < pick) low = mid + 1; else high = mid; }
    const triangle = triangles[low], u = Math.sqrt(random()), v = random();
    a.copy(triangle.a).multiplyScalar(1 - u).addScaledVector(triangle.b, u * (1 - v)).addScaledVector(triangle.c, u * v);
    source.set(a.toArray(), i * 3);
    target.set(letters[Math.floor(random() * letters.length)], i * 2);
    bend.set([(random() - .5) * 1.5, (random() - .5) * 1.6, random() * 2], i * 3);
  }
  const group = new T.Group();
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const material = new T.PointsMaterial({ color: 0xdce8ee, size: 1.35, sizeAttenuation: false, transparent: true, depthWrite: false, opacity: 0 });
  const points = new T.Points(geometry, material); points.frustumCulled = false;
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  const textMaterial = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0, toneMapped: false });
  const text = new T.Mesh(new T.PlaneGeometry(1, 1), textMaterial);
  group.add(points, text);
  const metals = new Map();
  bat.root.traverse(mesh => { for (const mat of [mesh.material ?? []].flat()) { mat.transparent = true; metals.set(mat, mat.opacity); } });
  const smooth = (a, b, value) => { const t = Math.max(0, Math.min(1, (value - a) / (b - a))); return t * t * (3 - 2 * t); };
  return {
    group,
    update(progress, halfWidth) {
      const travel = smooth(.08, .88, progress), arc = Math.sin(Math.PI * travel);
      const width = halfWidth * 2 - .8, height = width * 192 / 1024;
      const offset = -halfWidth + 5.3;
      bat.root.position.x = offset;
      bat.root.visible = progress < .28;
      metals.forEach((opacity, mat) => { mat.opacity = opacity * (1 - smooth(0, .28, progress)); });
      points.visible = progress > 0 && progress < 1;
      material.opacity = smooth(0, .12, progress) * (1 - smooth(.83, 1, progress));
      for (let i = 0; i < count; i++) {
        const n = i * 3, t = i * 2;
        position.setXYZ(i,
          (source[n] + offset) * (1 - travel) + target[t] * width * travel + bend[n] * arc,
          source[n + 1] * (1 - travel) + target[t + 1] * height * travel + bend[n + 1] * arc,
          source[n + 2] * (1 - travel) + bend[n + 2] * arc);
      }
      position.needsUpdate = true;
      text.scale.set(width, height, 1);
      textMaterial.opacity = smooth(.83, 1, progress);
      text.visible = progress > .83;
    },
    dispose() { texture.dispose(); },
  };
}
