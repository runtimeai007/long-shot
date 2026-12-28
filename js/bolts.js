// Slow, glowing energy bolts fired by robots. They can be dodged, and walls stop them.
import * as THREE from 'three';
import { crossBox } from './bullets.js';

const COUNT = 24, LIFE = 5;
const FORWARD = new THREE.Vector3(0, 0, 1);

export class Bolts {
  constructor(scene, world) {
    this.world = world;
    this.on = { wren() {}, friend() {}, wall() {}, near() {} };
    const shape = new THREE.CapsuleGeometry(0.09, 1.1, 4, 8).rotateX(Math.PI / 2);
    const look = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 1.7, 0.3) });
    this.pool = Array.from({ length: COUNT }, () => {
      const mesh = new THREE.Mesh(shape, look);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, vel: new THREE.Vector3(), from: new THREE.Vector3(), time: 0, data: null, near: false };
    });
  }

  get flying() { return this.pool.filter((b) => b.mesh.visible).length; }

  fire(from, dir, data) {
    const bolt = this.pool.find((b) => !b.mesh.visible);
    if (!bolt) return;
    bolt.mesh.position.copy(from);
    bolt.mesh.quaternion.setFromUnitVectors(FORWARD, dir);
    bolt.mesh.scale.setScalar(data.boltSize || 1);
    bolt.mesh.visible = true;
    bolt.vel.copy(dir).multiplyScalar(data.boltSpeed);
    bolt.from.copy(from);
    Object.assign(bolt, { time: 0, data, near: false });
  }

  update(dt, player) {
    const next = new THREE.Vector3();
    for (const bolt of this.pool) {
      if (!bolt.mesh.visible) continue;
      const at = bolt.mesh.position;
      next.copy(at).addScaledVector(bolt.vel, dt);
      bolt.time += dt;
      const hit = this.firstHit(at, next, player);
      if (hit) {
        bolt.mesh.visible = false;
        at.lerp(next, hit.part);
        if (hit.kind === 'wren') this.on.wren(bolt.data.boltDamage, bolt.from);
        else if (hit.friend) this.on.friend(bolt.data.objectDamage, at, hit.friend);
        else this.on.wall(at);
        continue;
      }
      at.copy(next);
      const gap = Math.hypot(at.x - player.pos.x, at.y - player.pos.y - 1, at.z - player.pos.z);
      if (gap < 2.5 && !bolt.near) { bolt.near = true; this.on.near(at); }
      if (bolt.time > LIFE) bolt.mesh.visible = false;
    }
  }

  firstHit(a, b, player) {
    let best = null;
    const offer = (part, kind, friend) => { if (part !== null && (!best || part < best.part)) best = { part, kind, friend }; };
    offer(this.world.groundHit(a, b), 'wall');
    for (const box of this.world.solids) if (!box.soft) offer(crossBox(a, b, box), 'wall', box.friend);   // the beacon, or a hauler
    const { x, y, z } = player.pos, r = player.wide || 0.38;   // wider in the buggy
    offer(crossBox(a, b, { min: { x: x - r, y, z: z - r }, max: { x: x + r, y: y + player.height, z: z + r } }), 'wren');
    return best;
  }

  clear() { for (const bolt of this.pool) bolt.mesh.visible = false; }
}
