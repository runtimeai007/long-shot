// Bullets in flight: moves them, finds what they hit, and draws a fading trail.
import * as THREE from 'three';
import { stepBullet } from './ballistics.js';

const MAX_BULLETS = 28, MAX_POINTS = 520, MAX_TIME = 4;
const TRAIL_FADE = 0.7;
const SMOKE = [1.6, 2.2, 3];
const BEAM_FADE = 0.45;

export class Bullets {
  constructor(scene, world, targets, robots) {
    this.world = world;
    this.targets = targets;
    this.robots = robots;
    this.live = [];
    this.next = 0;
    this.ray = new THREE.Raycaster();
    this.onHit = this.onRobotHit = this.onMiss = this.onDust = () => {};
    this.trails = Array.from({ length: MAX_BULLETS }, () => {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_POINTS * 3), 3));
      const line = new THREE.Line(shape, new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 2.2, 3), transparent: true, depthWrite: false }));
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      return { line, points: 0, fade: 0, flying: false };
    });
    // The rail cannon draws one thick straight line of light
    const bar = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.beams = Array.from({ length: 2 }, () => {
      const mesh = new THREE.Mesh(bar, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.visible = mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, color: new THREE.Color(), fade: 0 };
    });
  }

  // One pull of the trigger. Some guns send out many pellets, which together count as one shot.
  fire(from, dir, weapon, aimedAt) {
    const count = weapon.pellets || 1, shot = { left: count, hit: false };
    if (count === 1) { this.launch(from, dir, weapon, aimedAt, shot); return; }
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), up = side.clone().cross(dir), start = Math.random() * 6;
    for (let i = 0; i < count; i++) {
      // Spread evenly in a circle, but never in quite the same way
      const far = Math.sqrt((i + 0.3 + Math.random() * 0.4) / count) * weapon.pelletMils * 0.001, around = start + i * 2.4 + Math.random() * 0.5;
      this.launch(from, dir.clone().addScaledVector(side, Math.cos(around) * far).addScaledVector(up, Math.sin(around) * far).normalize(), weapon, aimedAt, shot);
    }
  }

  launch(from, dir, weapon, aimedAt, shot) {
    const trail = this.trails[this.next];
    this.next = (this.next + 1) % MAX_BULLETS;
    this.live = this.live.filter((b) => b.trail !== trail);
    Object.assign(trail, { points: 0, fade: 1, flying: true });
    trail.line.visible = true;
    trail.line.material.color.setRGB(...(weapon.glow || SMOKE));
    trail.line.geometry.setDrawRange(0, 0);
    let beam = null;
    if (weapon.through) {
      beam = this.beams.reduce((p, q) => (q.fade < p.fade ? q : p));
      beam.fade = 1; beam.color.setRGB(...weapon.glow);
      // It starts at the gun, a little below her eyes
      beam.mesh.position.copy(from).addScaledVector(dir, 2.2).add(new THREE.Vector3(-dir.z * 0.16, -0.2, dir.x * 0.16));
      beam.mesh.visible = false;
    }
    this.live.push({
      pos: from.clone(), vel: dir.clone().multiplyScalar(weapon.muzzleSpeed), start: from.clone(),
      ahead: new THREE.Vector3(dir.x, 0, dir.z).normalize(), drag: weapon.drag, power: weapon.power ?? 1, steady: weapon.steadyHits, arc: weapon.arc, fades: weapon.fades, life: weapon.life || MAX_TIME,
      time: 0, steps: 0, trail, aimedAt, shot, passed: null, beam, through: weapon.through ? new Set() : undefined,
    });
  }

  clear() {
    this.live = [];
    for (const trail of this.trails) { trail.flying = false; trail.fade = 0; trail.line.visible = false; }
    for (const beam of this.beams) { beam.fade = 0; beam.mesh.visible = false; }
  }

  step(dt, wind) {
    for (const bullet of this.live) {
      const before = bullet.pos.clone();
      stepBullet(bullet, wind, bullet.drag, dt);
      bullet.time += dt;
      // The whole path of this step is checked, so a fast bullet cannot skip through a plate.
      let hit = this.firstHit(before, bullet.pos, bullet.through);
      // The rail cannon goes on after every robot
      for (let at = before; bullet.through && hit?.kind === 'robot';) { at = hit.point; this.strike(bullet, hit); bullet.through.add(hit.target); hit = this.firstHit(at, bullet.pos, bullet.through); }
      if (!hit) this.notePassing(bullet, before);
      if (hit) bullet.pos.copy(hit.point);
      if (bullet.beam) { const { mesh } = bullet.beam; mesh.lookAt(bullet.pos); mesh.scale.z = mesh.position.distanceTo(bullet.pos); }
      else if (++bullet.steps > 2) this.addPoint(bullet.trail, bullet.pos);
      if (hit || bullet.time > bullet.life) this.finish(bullet, hit);
    }
    this.live = this.live.filter((b) => !b.done);
  }

  // Everything between two points: targets, robots, solid boxes, rocks and the ground.
  firstHit(a, b, through) {
    let best = null;
    const offer = (part, kind, target = null, area = '') => {
      if (part !== null && part >= 0 && part <= 1 && (!best || part < best.part)) best = { part, kind, target, area };
    };
    const plate = this.world.name === 'outpost' && this.targets.hit(a, b);
    if (plate) offer(plate.part, 'steel', plate.target);
    const robot = this.robots.hit(a, b, through);
    if (robot) offer(robot.part, 'robot', robot.target, robot.area);
    offer(this.world.groundHit(a, b), 'ground');
    for (const box of this.world.solids) if (!box.soft) offer(crossBox(a, b, box), 'solid');   // soft: a fence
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
    // How far along the shot's direction the target is, before and after this step
    const { x, z } = bullet.ahead, along = (p) => (p.x - target.center.x) * x + (p.z - target.center.z) * z;
    const one = along(before), two = along(bullet.pos);
    if (one > 0 || two < 0 || one === two) return;
    const off = before.clone().lerp(bullet.pos, one / (one - two)).sub(target.center);
    bullet.passed = { up: off.y, right: off.z * x - off.x * z };
  }

  // A robot, or anything else that can break, gets hit
  strike(bullet, hit) {
    const { shot, fades, start } = bullet, distance = hit.point.distanceTo(start);
    const report = { ...hit, distance, aimedAt: bullet.aimedAt, passed: bullet.passed, first: !shot.hit, arc: bullet.arc, from: start };
    shot.hit = true;
    const weaker = fades ? 1 - (1 - fades.least) * THREE.MathUtils.clamp((distance - fades.from) / (fades.to - fades.from), 0, 1) : 1;
    report.broke = hit.target.takeHit(hit.area, hit.point, bullet.power * weaker, bullet.steady);
    report.weak = weaker < 0.6;
    report.quick = bullet.steady;
    if (report.broke) bullet.broke = (bullet.broke || 0) + 1;
    report.count = bullet.broke;                     // how many this one bullet has broken
    this.onRobotHit(report);
  }

  finish(bullet, hit) {
    const { shot, start } = bullet, distance = bullet.pos.distanceTo(start);
    bullet.done = true;
    bullet.trail.flying = false;
    shot.left--;
    if (hit?.kind === 'robot') { this.strike(bullet, hit); return; }
    // first: the first pellet of a shot that hit something. Only that one makes a sound.
    const report = { ...hit, distance, aimedAt: bullet.aimedAt, passed: bullet.passed, first: !shot.hit, arc: bullet.arc, from: start, faded: !hit && !!bullet.through };
    if (hit?.kind === 'steel') { shot.hit = true; hit.target.takeHit(hit.point); this.onHit(report); }
    else if (shot.left === 0 && !shot.hit) this.onMiss(report);
    else if (hit) this.onDust(report);
  }

  addPoint(trail, at) {
    if (trail.points >= MAX_POINTS) return;
    const spots = trail.line.geometry.attributes.position;
    spots.setXYZ(trail.points++, at.x, at.y, at.z);
    spots.needsUpdate = true;
    trail.line.geometry.setDrawRange(0, trail.points);
  }

  fadeTrails(dt) {
    for (const beam of this.beams) {
      if (beam.fade <= 0) continue;
      const { mesh, color } = beam;
      beam.fade -= dt / BEAM_FADE;
      mesh.visible = beam.fade > 0;
      mesh.material.color.copy(color).multiplyScalar(Math.max(0, beam.fade) ** 2);
      mesh.scale.x = mesh.scale.y = 0.02 + 0.07 * (1 - beam.fade);      // it gets wider while it fades
    }
    for (const trail of this.trails) {
      if (!trail.line.visible) continue;
      if (!trail.flying) trail.fade -= dt / TRAIL_FADE;
      trail.line.material.opacity = Math.max(0, trail.fade) * 0.55;
      if (trail.fade <= 0) trail.line.visible = false;
    }
  }
}

// Where a line from a to b enters a box (0 to 1), or null if it misses.
export function crossBox(a, b, box) {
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
