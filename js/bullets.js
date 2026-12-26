// Bullets in flight: moves them, finds what they hit, and draws a fading trail.
import * as THREE from 'three';
import { stepBullet } from './ballistics.js';

const MAX_BULLETS = 6, MAX_POINTS = 520, MAX_TIME = 4;
const TRAIL_FADE = 0.7;

export class Bullets {
  constructor(scene, world, targets) {
    this.world = world;
    this.targets = targets;
    this.live = [];
    this.next = 0;
    this.ray = new THREE.Raycaster();
    this.onHit = this.onMiss = () => {};
    this.trails = Array.from({ length: MAX_BULLETS }, () => {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_POINTS * 3), 3));
      const line = new THREE.Line(shape, new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 2.2, 3), transparent: true, depthWrite: false }));
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      return { line, points: 0, fade: 0, flying: false };
    });
  }

  fire(from, dir, weapon, aimedAt) {
    const trail = this.trails[this.next];
    this.next = (this.next + 1) % MAX_BULLETS;
    this.live = this.live.filter((b) => b.trail !== trail);
    Object.assign(trail, { points: 0, fade: 1, flying: true });
    trail.line.visible = true;
    trail.line.geometry.setDrawRange(0, 0);
    this.live.push({
      pos: from.clone(), vel: dir.clone().multiplyScalar(weapon.muzzleSpeed), start: from.clone(),
      drag: weapon.drag, time: 0, steps: 0, trail, aimedAt, passed: null,
    });
  }

  step(dt, wind) {
    for (const bullet of this.live) {
      const before = bullet.pos.clone();
      stepBullet(bullet, wind, bullet.drag, dt);
      bullet.time += dt;
      // The whole path of this step is checked, so a fast bullet cannot skip through a plate.
      const hit = this.firstHit(before, bullet.pos);
      if (!hit) this.notePassing(bullet, before);
      if (hit) bullet.pos.copy(hit.point);
      if (++bullet.steps > 2) this.addPoint(bullet.trail, bullet.pos);
      if (hit || bullet.time > MAX_TIME) this.finish(bullet, hit);
    }
    this.live = this.live.filter((b) => !b.done);
  }

  // Everything between two points: targets, solid boxes, rocks and the ground.
  firstHit(a, b) {
    let best = null;
    const offer = (part, kind, target = null) => {
      if (part !== null && part >= 0 && part <= 1 && (!best || part < best.part)) best = { part, kind, target };
    };
    const plate = this.targets.hit(a, b);
    if (plate) offer(plate.part, 'steel', plate.target);
    offer(this.world.groundHit(a, b), 'ground');
    for (const box of this.world.solids) offer(crossBox(a, b, box), 'solid');
    const dir = new THREE.Vector3().subVectors(b, a), length = dir.length();
    if (length > 0) {
      this.ray.set(a, dir.divideScalar(length));
      this.ray.far = length;
      const rock = this.ray.intersectObjects(this.world.rocks, false)[0];
      if (rock) offer(rock.distance / length, 'ground');
    }
    if (best) best.point = a.clone().lerp(b, best.part);
    return best;
  }

  // Remembers how far off the bullet was when it went by the target Wren aimed at.
  notePassing(bullet, before) {
    const target = bullet.aimedAt;
    if (!target || bullet.passed) return;
    const x = target.center.x;
    if (before.x > x || bullet.pos.x < x) return;
    const part = (x - before.x) / (bullet.pos.x - before.x);
    bullet.passed = {
      up: before.y + (bullet.pos.y - before.y) * part - target.center.y,
      right: before.z + (bullet.pos.z - before.z) * part - target.center.z,
    };
  }

  finish(bullet, hit) {
    bullet.done = true;
    bullet.trail.flying = false;
    const report = { ...hit, distance: bullet.pos.distanceTo(bullet.start), aimedAt: bullet.aimedAt, passed: bullet.passed };
    if (hit?.kind === 'steel') { hit.target.takeHit(hit.point); this.onHit(report); }
    else this.onMiss(report);
  }

  addPoint(trail, at) {
    if (trail.points >= MAX_POINTS) return;
    const spots = trail.line.geometry.attributes.position;
    spots.setXYZ(trail.points++, at.x, at.y, at.z);
    spots.needsUpdate = true;
    trail.line.geometry.setDrawRange(0, trail.points);
  }

  fadeTrails(dt) {
    for (const trail of this.trails) {
      if (!trail.line.visible) continue;
      if (!trail.flying) trail.fade -= dt / TRAIL_FADE;
      trail.line.material.opacity = Math.max(0, trail.fade) * 0.55;
      if (trail.fade <= 0) trail.line.visible = false;
    }
  }
}

// Where a line from a to b enters a box (0 to 1), or null if it misses.
function crossBox(a, b, box) {
  let enter = 0, leave = 1;
  for (const axis of ['x', 'y', 'z']) {
    const move = b[axis] - a[axis];
    if (Math.abs(move) < 1e-9) {
      if (a[axis] < box.min[axis] || a[axis] > box.max[axis]) return null;
      continue;
    }
    const one = (box.min[axis] - a[axis]) / move, two = (box.max[axis] - a[axis]) / move;
    enter = Math.max(enter, Math.min(one, two));
    leave = Math.min(leave, Math.max(one, two));
    if (enter > leave) return null;
  }
  return enter;
}
