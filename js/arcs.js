// Lightning that jumps from one point to another: jagged lines that are drawn again and again while they last.
import * as THREE from 'three';

const COUNT = 14, POINTS = 15, LASTS = 0.42, AGAIN = 0.045;   // seconds that one lasts, and until it changes its shape

export class Arcs {
  constructor(scene) {
    this.look = new THREE.LineBasicMaterial({ color: new THREE.Color(3, 6.5, 15), transparent: true, depthWrite: false });
    this.next = 0;
    this.pool = Array.from({ length: COUNT }, () => {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3 * 3 * 2), 3));
      const line = new THREE.LineSegments(shape, this.look.clone());
      line.frustumCulled = line.visible = false;
      scene.add(line);
      return { line, from: new THREE.Vector3(), to: new THREE.Vector3(), time: 0, wait: 0, long: LASTS };
    });
  }

  add(from, to, long = LASTS) {
    const arc = this.pool[this.next];
    this.next = (this.next + 1) % COUNT;
    arc.from.copy(from); arc.to.copy(to);
    Object.assign(arc, { time: long, long, wait: 0 });
    arc.line.visible = true;
  }

  // Three threads close together, each with its own corners
  jump({ line, from, to }) {
    const spots = line.geometry.attributes.position, wild = Math.min(1.1, from.distanceTo(to) * 0.13), at = new THREE.Vector3(), one = new THREE.Vector3(), any = () => (Math.random() - 0.5) * 2;
    let n = 0;
    for (let k = 0; k < 3; k++) {
      one.copy(from);
      for (let i = 1; i <= POINTS; i++) {
        const t = i / POINTS, loose = wild * Math.sin(t * Math.PI) * (k ? 1 : 0.6);
        at.lerpVectors(from, to, t).add({ x: any() * loose, y: any() * loose, z: any() * loose });
        spots.setXYZ(n++, one.x, one.y, one.z); spots.setXYZ(n++, at.x, at.y, at.z);
        one.copy(at);
      }
    }
    spots.needsUpdate = true;
  }

  update(dt) {
    for (const arc of this.pool) {
      if (!arc.line.visible) continue;
      arc.time -= dt;
      if (arc.time <= 0) { arc.line.visible = false; continue; }
      arc.line.material.opacity = Math.min(1, arc.time / arc.long * 1.6);
      if ((arc.wait -= dt) <= 0) { arc.wait = AGAIN; this.jump(arc); }
    }
  }
  clear() { for (const arc of this.pool) arc.line.visible = false; }
}
