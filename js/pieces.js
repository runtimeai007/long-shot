// Pictures and pieces that buildings share: metal panels, glowing paint, light on the ground and copies of a model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from './builder.js';
import { makeRandom } from './noise.js';

export function draw(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size, makeRandom(5));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Wall panels with seams, bolts, dust and streaks
export function panels(base, seam, dirt) {
  return draw(512, (ctx, s, random) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    const cuts = [[0, 0, 256, 128], [256, 0, 256, 256], [0, 128, 128, 128], [128, 128, 128, 128], [0, 256, 256, 256], [256, 256, 128, 128], [384, 256, 128, 128], [256, 384, 256, 128]];
    for (const [x, y, w, h] of cuts) {
      ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '40,50,65'},${random() * 0.1})`;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = seam; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w, h);
      ctx.fillStyle = seam;
      for (const [bx, by] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) { ctx.beginPath(); ctx.arc(x + bx, y + by, 2.4, 0, 7); ctx.fill(); }
    }
    for (let i = 0; i < 70; i++) {
      const x = random() * s, y = random() * s, long = 20 + random() * 120;
      const fade = ctx.createLinearGradient(0, y, 0, y + long);
      fade.addColorStop(0, dirt + (0.05 + random() * 0.16) + ')'); fade.addColorStop(1, dirt + '0)');
      ctx.fillStyle = fade; ctx.fillRect(x, y, 2 + random() * 7, long);
    }
  });
}

function lightPool() {
  const map = draw(128, (ctx, s) => {
    const fade = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.35, 'rgba(150,150,150,1)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 0, s, s);
  });
  return map;
}

export const glow = (r, g, b) => Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) }), { glows: true });

// The paint every building uses
export function buildingLooks() {
  const white = new THREE.MeshStandardMaterial({ map: panels('#dfe3e6', '#8d99a5', 'rgba(110,80,65,'), color: 0xb9bfc4, roughness: 0.7, metalness: 0.03 });
  const smoothWhite = new THREE.MeshStandardMaterial({ map: white.map, color: 0xb9bfc4, roughness: 0.55, metalness: 0.03 });
  const dark = new THREE.MeshStandardMaterial({ map: panels('#4b545e', '#262d35', 'rgba(150,105,80,'), roughness: 0.82, metalness: 0.12 });
  const orangePaint = new THREE.MeshStandardMaterial({ color: 0xc8622a, roughness: 0.6 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x6f624b, roughness: 1 });
  dark.tile = 3;
  white.crisp = dark.crisp = true;
  return { white, smoothWhite, dark, orangePaint, canvas, blue: glow(0.45, 1.7, 4.4), warm: glow(3.4, 1.9, 0.8), orange: glow(5, 1.3, 0.22), blink: glow(6, 0.5, 0.25) };
}

// Light on the ground around lamps. pools: [x, y, z, size]
export function lightPools(scene, pools, color = [0.1, 0.32, 0.75]) {
  const spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: lightPool(), color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), pools.length);
  const place = new THREE.Matrix4();
  pools.forEach(([x, y, z, size], i) => spots.setMatrixAt(i, place.makeScale(size, 1, size).setPosition(x, y, z)));
  scene.add(spots);
  return spots;
}

// A long orange case for a gun. Returns the lid, which opens by turning around x.
export function longCase(scene, b, { dark, orangePaint, blue }, x, y, z) {
  b.box(dark, x, y - 0.1, z, 2.5, 0.2, 1.1);
  b.box(orangePaint, x, y + 0.1, z, 2.4, 0.55, 1);
  for (const s of [-1, 1]) b.box(dark, x + s * 0.8, y + 0.08, z, 0.14, 0.6, 1.06);
  b.box(blue, x, y + 0.645, z, 2.1, 0.02, 0.74);
  b.solidBox(x, y, z, 2.4, 0.9, 1);
  const lid = new THREE.Group(), l = new Builder();
  l.box(orangePaint, 0, 0, -0.5, 2.4, 0.2, 1);
  for (const s of [-1, 1]) l.box(dark, s * 0.8, -0.02, -0.5, 0.14, 0.26, 1.06);
  l.finish(lid);
  lid.position.set(x, y + 0.66, z + 0.5);
  scene.add(lid);
  return lid;
}

// Joins the colors of a model into one shape with painted corners, for each moving part. That is much quicker to draw.
// Glowing parts stay apart. Returns the model.
export function melt(model, look, keep = /glow|light/) {
  const owners = new Map();
  model.traverse((part) => {
    if (!part.isMesh || keep.test(part.material.name)) return;
    const owner = part.parent.isGroup && part.name.startsWith(part.parent.name + '_') ? part.parent : part;
    if (!owners.has(owner)) owners.set(owner, []);
    owners.get(owner).push(part);
  });
  for (const [owner, parts] of owners) {
    const shapes = parts.map((part) => {
      const shape = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone(), { r, g, b } = part.material.color;
      for (const name of Object.keys(shape.attributes)) if (!['position', 'normal'].includes(name)) shape.deleteAttribute(name);
      if (owner !== part) { part.updateMatrix(); shape.applyMatrix4(part.matrix); }
      return shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count * 3).map((_, i) => [r, g, b][i % 3]), 3));
    });
    const joined = mergeGeometries(shapes);
    if (owner.isMesh) { owner.geometry = joined; owner.material = look; } else { for (const part of parts) part.removeFromParent(); owner.add(new THREE.Mesh(joined, look)); }
  }
  return model;
}

// Many copies of a model, each drawn together with its twins. spots: [x, y, z, size, turn]
// melted: a material for the whole model, which then keeps only its colors (see melt)
export function copies(scene, file, spots, look = () => {}, melted = null) {
  new GLTFLoader().load(encodeURI(file), ({ scene: model }) => {
    if (melted) melt(model, melted);
    model.updateMatrixWorld(true);
    model.traverse((part) => {
      if (!part.isMesh) return;
      look(part.material);
      const many = new THREE.InstancedMesh(part.geometry, part.material, spots.length);
      spots.forEach(([x, y, z, size, turn], i) => {
        const at = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(size, size, size));
        many.setMatrixAt(i, at.multiply(part.matrixWorld));
      });
      many.castShadow = many.receiveShadow = true;
      many.computeBoundingSphere();
      scene.add(many);
    });
  }, undefined, () => { /* the game works without it */ });
}
export const CRATE_FILE = 'assets/Scifi Crate by Nick Slough - l6YIg14bt6.glb', CRANE_FILE = 'assets/Crane by J-Toastie - gCcpjaxFdv.glb';
export const crateLook = (m) => { m.roughness = 0.6; m.metalness = 0.2; };

// One melted model, once it has arrived. A model that is missing leaves its place empty.
export const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.12 });
export function fetchModel(file, done) {
  new GLTFLoader().load(file, ({ scene: model }) => { melt(model, paint, /glow|light|coil|lens|lamp|screen/); model.updateMatrixWorld(true); done(model); }, undefined, () => { /* the game works without it */ });
}
// A part of a model with everything on it as one shape, without its lights. leave: names of parts to skip
export function oneShape(part, leave = []) {
  const shapes = [], back = part.matrixWorld.clone().invert();
  const collect = (o) => { if (leave.includes(o.name)) return; if (o.isMesh && o.material === paint) shapes.push(o.geometry.clone().applyMatrix4(back.clone().multiply(o.matrixWorld))); o.children.forEach(collect); };
  collect(part);
  return mergeGeometries(shapes);
}
// Many of one shape. spots: [x, y, z, [size x, y, z], turn]
export function rows(home, shape, spots, look = paint) {
  const many = new THREE.InstancedMesh(shape, look, spots.length);
  spots.forEach(([x, y, z, size, turn = 0], i) => many.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(...size))));
  many.receiveShadow = true;                          // indoors nothing throws a shadow of the sun
  many.computeBoundingSphere();
  home.add(many);
  return many;
}
