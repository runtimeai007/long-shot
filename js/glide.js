// A smooth camera move from wherever it is now to where it should be, so the player never jumps to another spot.
import { Quaternion, Vector3 } from 'three';

export class Glide {
  constructor(camera) { Object.assign(this, { camera, from: new Vector3(), turn: new Quaternion(), fov: 70, time: 0, total: 0 }); }
  get on() { return this.time < this.total; }
  start(seconds) {
    this.from.copy(this.camera.position); this.turn.copy(this.camera.quaternion); this.fov = this.camera.fov;
    this.time = 0; this.total = seconds;
  }
  stop() { this.total = 0; }
  // Call after the camera was put where it belongs. Returns the view width to use.
  apply(dt, fov) {
    if (!this.on) return fov;
    this.time += dt;
    const t = Math.min(1, this.time / this.total), mix = t * t * t * (t * (t * 6 - 15) + 10), { camera } = this;
    camera.position.lerpVectors(this.from, camera.position.clone(), mix);
    camera.quaternion.copy(this.turn.clone().slerp(camera.quaternion, mix));
    camera.updateMatrixWorld();
    return this.fov + (fov - this.fov) * mix;
  }
}
