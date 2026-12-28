// Gets a model ready for the game. Every moving part becomes one shape with painted corners, plus one for
// its lamps, so it is quick to draw. The parts keep their names and places, so they can still turn.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const files = new Map();
// Loads a model once. Gives { scene, clips, look, lamps }: look and lamps are its two materials.
export function loadParts(file) {
  if (!files.has(file)) files.set(file, new GLTFLoader().loadAsync(file).then(({ scene, animations }) => ({ ...joinParts(scene), clips: animations })));
  return files.get(file);
}

const paintOf = (material) => (Math.max(...material.emissive.toArray()) > 0 ? material.emissive.clone().multiplyScalar(material.emissiveIntensity) : material.color);

export function joinParts(scene) {
  const groups = new Map(), lamps = new THREE.MeshBasicMaterial({ vertexColors: true });
  let map = null;
  // A part of several colors arrives as a group with one mesh for each color, named body_1, body_2 and so on.
  scene.traverse((part) => {
    if (!part.isMesh) return;
    map ||= part.material.map;
    const owner = part.parent.isGroup && part.name.startsWith(part.parent.name + '_') ? part.parent : part;
    if (!groups.has(owner)) groups.set(owner, []);
    groups.get(owner).push(part);
  });
  const look = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.7, metalness: 0.12 });
  for (const [owner, parts] of groups) {
    const body = [], glow = [];
    for (const { geometry, material } of parts) {
      const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone(), count = shape.attributes.position.count, { r, g, b } = paintOf(material), colors = new Float32Array(count * 3);
      if (!shape.attributes.uv) shape.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      for (const name of Object.keys(shape.attributes)) if (!['position', 'normal', 'uv'].includes(name)) shape.deleteAttribute(name);
      for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
      shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      shape.userData = { paint: material.name };
      (Math.max(...material.emissive.toArray()) > 0 ? glow : body).push(shape);
    }
    const meshes = [[body, look], [glow, lamps]].filter(([list]) => list.length).map(([list, material]) => {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      // Which corners have which paint, so a copy can get other colors
      let at = 0;
      mesh.geometry.userData.paints = list.map((shape) => { const from = at; at += shape.attributes.position.count; return { name: shape.userData.paint, from, to: at }; });
      return mesh;
    });
    if (owner.isMesh) { owner.geometry = meshes[0].geometry; owner.material = meshes[0].material; } else { for (const part of parts) part.removeFromParent(); owner.add(...meshes); }
  }
  return { scene, look, lamps };
}

// The same shape in other colors. paints: { name of the material: [red, green, blue] }
export function repaint(scene, paints) {
  scene.traverse((part) => {
    const list = part.isMesh && part.geometry.userData.paints?.filter(({ name }) => paints[name]);
    if (!list?.length) return;
    part.geometry = part.geometry.clone();
    const { color } = part.geometry.attributes;
    for (const { name, from, to } of list) for (let i = from; i < to; i++) color.setXYZ(i, ...paints[name]);
  });
  return scene;
}
