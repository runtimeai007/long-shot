// Empty cases, brass from the rifles and red from the blaster: thrown out by the bolt or pump, bounce once or twice, then lie on the ground.
import * as THREE from 'three';

const COUNT = 10;

export class Casings {
  constructor(scene) {
    const shape = new THREE.CylinderGeometry(0.0055, 0.0065, 0.06, 10);
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.5 });
    const card = new THREE.CylinderGeometry(0.0092, 0.0092, 0.048, 12), red = new THREE.MeshStandardMaterial({ color: 0xa8281a, roughness: 0.55 });
    const lance = new THREE.CylinderGeometry(0.0085, 0.0105, 0.1, 12);
    this.looks = { shell: [shape, brass], lance: [lance, brass], scatter: [card, red] };
    this.next = 0;
    this.onLand = () => {};
    this.list = Array.from({ length: COUNT }, () => {
      const mesh = new THREE.Mesh(shape, brass);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), floor: 0, bounces: 0, moving: false };
    });
  }

  // round: as in data/weapons.js
  throw(from, vel, floor, round = 'shell') {
    const c = this.list[this.next];
    [c.mesh.geometry, c.mesh.material] = this.looks[round];
    c.round = round;
    this.next = (this.next + 1) % COUNT;
    c.mesh.position.copy(from);
    c.mesh.rotation.set(1.4, Math.random() * 6, 0);
    c.mesh.visible = true;
    c.vel.copy(vel);
    c.spin.set(9 + Math.random() * 9, 4, 12 + Math.random() * 8);
    Object.assign(c, { floor: floor + 0.007, bounces: 0, moving: true });
  }

  step(dt) {
    for (const c of this.list) {
      if (!c.moving) continue;
      c.vel.y -= 9.81 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
      if (c.mesh.position.y > c.floor) continue;
      c.mesh.position.y = c.floor;
      if (c.bounces === 0) this.onLand(c.round);
      c.vel.multiplyScalar(0.45);
      c.vel.y = Math.abs(c.vel.y);
      c.spin.multiplyScalar(0.5);
      if (++c.bounces > 3) { c.moving = false; c.mesh.rotation.set(Math.PI / 2, 0, c.mesh.rotation.z); }
    }
  }
}
