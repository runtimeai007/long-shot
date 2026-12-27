// Builds guns from simple shapes, in meters. Minus z is forward. Shapes that look the same are
// joined into one, so a gun with many small parts is still quick to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './paint.js';

// The materials of one gun. Metal, cloth, wood and glow can be changed at the workbench.
export const makeLooks = () => ({
  metal: new THREE.MeshStandardMaterial({ map: paint('metal', '#33383e'), roughness: 0.5, metalness: 0.35 }),
  wood: new THREE.MeshStandardMaterial({ map: paint('wood', '#6e4325'), roughness: 0.65 }),
  cloth: new THREE.MeshStandardMaterial({ map: paint('cloth', '#8c7c5e'), roughness: 1 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.45 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xb8683a, roughness: 0.35, metalness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x101316, roughness: 0.8 }),
  glow: new THREE.MeshBasicMaterial(),
  bead: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.3, 0.25) }),
});

export class Kit {
  constructor(looks) { this.looks = looks; this.parts = {}; }

  add(look, shape, x, y, z, rx = 0, ry = 0, rz = 0) {
    const flat = shape.index ? shape.toNonIndexed() : shape;
    flat.clearGroups();
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    (this.parts[look] ||= []).push(flat);
    return this;
  }
  box(look, w, h, d, x, y, z, rx, ry, rz) { return this.add(look, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  // A round bar along the gun. ahead: its radius at the front end
  pipe(look, radius, long, x, y, z, ahead = radius, open = false) { return this.add(look, new THREE.CylinderGeometry(ahead, radius, long, 18, 1, open).rotateX(-Math.PI / 2), x, y, z); }
  ring(look, radius, thick, x, y, z, rx, ry) { return this.add(look, new THREE.TorusGeometry(radius, thick, 8, 20), x, y, z, rx, ry); }
  // A plate seen from the side: points are [z, y], and wide is how thick it is.
  plate(look, points, wide, x = 0, edge = 0.0035) {
    const shape = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y))),
      { depth: wide - edge * 2, bevelThickness: edge, bevelSize: edge, bevelSegments: 2, curveSegments: 8 });
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.6, uv.getY(i) * 6);
    return this.add(look, shape.translate(0, 0, -(wide - edge * 2) / 2).rotateY(-Math.PI / 2), x, 0, 0);
  }

  // One group with one mesh for each look
  build() {
    const group = new THREE.Group();
    for (const [look, shapes] of Object.entries(this.parts)) group.add(new THREE.Mesh(mergeGeometries(shapes), this.looks[look]));
    return group;
  }
}
