// Puts many simple shapes together into a few big ones, one per material.
// The graphics card draws a few big shapes much faster than hundreds of small ones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const up = new THREE.Vector3(0, 1, 0);

export class Builder {
  constructor() {
    this.shapes = new Map();
    this.solids = [];
  }

  // Adds a shape. Textures are laid on by real size, so panels look the same on every building.
  add(material, shape, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const flat = shape.index ? shape.toNonIndexed() : shape.clone();
    const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin, new THREE.Vector3(sx, sy, sz)));
    if (material.crisp) flat.computeVertexNormals();
    const at = flat.attributes.position, n = flat.attributes.normal, uv = new Float32Array(at.count * 2);
    const size = material.tile || 4;
    for (let i = 0; i < at.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const [u, v] = ay > ax && ay > az ? [at.getX(i), at.getZ(i)] : ax > az ? [at.getZ(i), at.getY(i)] : [at.getX(i), at.getY(i)];
      uv[i * 2] = u / size; uv[i * 2 + 1] = v / size;
    }
    flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name);
    if (!this.shapes.has(material)) this.shapes.set(material, []);
    this.shapes.get(material).push(flat);
  }

  // A box whose bottom sits at height y
  box(material, x, y, z, w, h, d, options) { this.add(material, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, options); }

  // A pipe or cable between two points
  pipe(material, from, to, thick, sides = 8) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), along = b.clone().sub(a);
    const shape = new THREE.CylinderGeometry(thick, thick, along.length(), sides);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, along.normalize()));
    this.add(material, shape, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }

  // Things Wren and bullets cannot pass through
  solidBox(x, y, z, w, h, d) {
    this.solids.push({ min: { x: x - w / 2, y, z: z - d / 2 }, max: { x: x + w / 2, y: y + h, z: z + d / 2 } });
  }
  // Round things are three overlapping boxes, which is close enough and quick to check.
  solidRound(x, y, z, r, h) {
    for (const [a, b] of [[0.97, 0.42], [0.74, 0.74], [0.42, 0.97]]) this.solidBox(x, y, z, r * 2 * a, h, r * 2 * b);
  }

  finish(scene) {
    return [...this.shapes].map(([material, list]) => {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = !material.glows;
      scene.add(mesh);
      return mesh;
    });
  }
}
