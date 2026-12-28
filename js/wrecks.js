// Broken robots: their pieces fly apart, fall, smoke and disappear after a while.
import * as THREE from 'three';

const LASTS = 9;                                     // seconds

export class Wrecks {
  // on: { smoke(point), crash(point) }
  constructor(scene, world, on) { Object.assign(this, { scene, world, on, list: [] }); }

  // meshes: the pieces, already in place. middle: where they fly away from
  add(middle, vel, meshes, force = 1) {
    const pieces = meshes.map((mesh) => {
      this.scene.add(mesh);
      const away = mesh.position.clone().sub(middle).normalize().multiplyScalar((2 + Math.random() * 4) * force);
      return { mesh, vel: away.add(vel).add(new THREE.Vector3(0, (1.5 + Math.random() * 2) * force, 0)), still: false,
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 2 + Math.random() * 6 };
    });
    this.list.push({ pieces, time: 0, smoke: 0, landed: false });
  }

  update(dt) {
    for (const wreck of this.list) this.fallApart(wreck, dt);
    this.list = this.list.filter((w) => w.time < LASTS);
  }

  fallApart(wreck, dt) {
    wreck.time += dt;
    wreck.smoke -= dt;
    for (const [i, piece] of wreck.pieces.entries()) {
      const { mesh, vel } = piece;
      if (!piece.still) {
        vel.y -= 9 * dt;
        mesh.position.addScaledVector(vel, dt);
        mesh.rotateOnWorldAxis(piece.axis, piece.spin * dt);
        const floor = this.world.groundAt(mesh.position.x, mesh.position.z) + 0.2;
        if (mesh.position.y < floor) {
          mesh.position.y = floor;
          if (!wreck.landed) { wreck.landed = true; this.on.crash(mesh.position); }
          if (Math.abs(vel.y) < 2) piece.still = true;
          vel.set(vel.x * 0.45, -vel.y * 0.3, vel.z * 0.45);
          piece.spin *= 0.4;
        }
      }
      if (i < 2 && wreck.smoke <= 0 && wreck.time < 5) this.on.smoke(mesh.position);
      const left = LASTS - wreck.time;
      if (left < 1) mesh.scale.setScalar(Math.max(0.001, left));
      if (left <= 0) this.scene.remove(mesh);
    }
    if (wreck.smoke <= 0) wreck.smoke = 0.12;
  }

  clear() {
    for (const wreck of this.list) for (const { mesh } of wreck.pieces) this.scene.remove(mesh);
    this.list = [];
  }
}
