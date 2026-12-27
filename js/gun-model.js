// What every gun in Wren's hands shares: where it is held, walking, swinging, recoil and the two hands.
// Each gun adds its own shape, and moves(name, steps), which lists the poses for reloading.
import * as THREE from 'three';
import { makeHand } from './hands.js';
import { pose, Spring } from './motion.js';

const DOWN = new THREE.Vector3(0, -1, 0);
// Which way an arm runs from the hand: down, back and out to its own side
export const armTo = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// How a hand turns when its palm lies on the side of something, with the fingers around the front of it.
// lean: how far that thing leans back. around: how much of the palm is behind it. lift: the wrist is lower than the fingers
export const LEAN = -0.28;
export function sideGrip(side, lean = LEAN, around = 0.3, lift = 0.15) {
  const s = side === 'left' ? 1 : -1, axes = [[0, 0, -s], [s, 0, 0], [0, -1, 0]].map((n) => new THREE.Vector3(...n));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(...axes)))
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * lift, s * -around, 'ZYX')));
}

export class GunModel {
  // hip, eye: where the gun is held. drop: how far it goes down when it is put away.
  // left, right: the poses of the hands at rest. kick: how far a shot pushes it back and turns it up.
  constructor(camera, { hip, eye, drop, left, right, leftArm, rightArm, kick, calm, flash, flashDim = 0 }) {
    Object.assign(this, { hip: new THREE.Vector3(...hip), eye: new THREE.Vector3(...eye), drop, kick, calm, flashDim, leftHome: left, rightHome: right, leftArm, rightArm });
    this.holder = new THREE.Group();
    this.gun = new THREE.Group();
    this.holder.add(this.gun);
    this.holder.visible = false;
    camera.add(this.holder);
    this.low = 1;                                    // 1 is put away, 0 is ready
    this.walk = this.back = this.flashTime = 0;
    this.spring = new Spring();
    this.paths = new WeakMap();                          // the poses of each move, worked out once
    this.jolts = {};                                 // step: how it pushes the gun (see Spring in js/motion.js)
    this.left = makeHand('left');
    this.right = makeHand('right');
    this.hands = [this.left, this.right];
    this.gun.add(...this.hands);
    const [x, y, z, size, color] = flash;
    this.flash = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true }));
    this.flash.position.set(x, y, z);
    this.flash.visible = false;
    this.gun.add(this.flash);
  }

  fire() {
    this.back = 1;
    this.flashTime = 0.05;
    this.spring.push([0, 0, 0, 0, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.6 * this.kick[1] * 8]);
  }
  // Something clicked, slid or got slapped: the gun jumps a little.
  step(name) { if (this.jolts[name]) this.spring.push(this.jolts[name]); }

  // The poses for the move that is going on now
  path(job) {
    if (!this.paths.has(job.steps)) this.paths.set(job.steps, this.moves(job.move, job.steps, job.total));
    return this.paths.get(job.steps);
  }

  // Something held in a hand: "hold" is how the hand grabs it at its home on the gun.
  static carry(hand, thing, hold, home) {
    const inverse = hold.turn.clone().invert(), turn = hand.quaternion.clone().multiply(inverse);
    thing.position.fromArray(home.at).sub(new THREE.Vector3().fromArray(hold.at)).applyQuaternion(turn).add(hand.position);
    thing.quaternion.copy(turn).multiply(home.turn);
  }

  setHand(hand, { at, turn, grip, hold }) { hand.position.fromArray(at); hand.quaternion.copy(turn); hand.hold(hold); hand.close(grip); }

  // Turns an arm to come from the shoulder. The elbow follows the hand, but moves less.
  aimArm(hand, direction, home) {
    const moved = new THREE.Vector3().fromArray(home.at).sub(hand.position.clone().applyQuaternion(this.gun.quaternion)).sub(this.gun.position);
    const along = direction.clone().multiplyScalar(0.42).addScaledVector(moved, 0.45).normalize();
    const turned = this.gun.quaternion.clone().multiply(hand.quaternion).invert();
    hand.arm.quaternion.setFromUnitVectors(hand.armLine, along.applyQuaternion(turned)).multiply(hand.armHome);
  }

  update(dt, weapon, player) {
    this.holder.visible = !weapon.scoped && this.low < 1;
    const swing = player.turn - this.lastTurn || 0, tip = player.tilt - this.lastTilt || 0;
    this.lastTurn = player.turn;
    this.lastTilt = player.tilt;
    if (this.low >= 1) { this.spring.still(); this.back = 0; return; }

    const up = weapon.raise * weapon.raise * (3 - 2 * weapon.raise), away = this.low * this.low, { holder, gun, spring } = this;
    holder.position.lerpVectors(this.hip, this.eye, up);
    const pace = player.onGround ? Math.hypot(player.speed.x, player.speed.z) : 0;
    this.walk += pace * dt * 1.7;
    const bob = Math.min(1, pace / 4) * (1 - up);
    holder.position.x += Math.sin(this.walk) * 0.008 * bob;
    holder.position.y -= Math.abs(Math.cos(this.walk)) * 0.01 * bob + away * this.drop;
    this.back *= Math.exp(-dt * this.calm);

    this.shape(weapon, up);                          // the gun's own part: its pose, hands and moving pieces

    // A heavy gun stays behind a little when Wren turns, and shakes when something hits it.
    if (Math.abs(swing) < 0.5) spring.push([swing * 0.7, tip * -0.7, 0, tip * -3, swing * -3.4, swing * 2]);
    spring.update(dt);
    const loose = 1 - up * 0.85, [x, y, z, rx, ry, rz] = spring.at.map((n) => n * loose);
    gun.position.x += x; gun.position.y += y; gun.position.z += z + this.back * this.kick[0];
    gun.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx + this.back * this.kick[1] + away * -0.75, ry, rz)));

    this.aimArm(this.left, this.leftArm, this.leftHome);
    this.aimArm(this.right, this.rightArm, this.rightHome);
    this.flashTime -= dt;
    this.flash.visible = this.flashTime > 0;
    if (this.flash.visible) { this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar((0.7 + Math.random() * 0.8) * (1 - up * this.flashDim)); }
  }

  // The gun and hands at rest. shape() starts from here.
  settle() {
    this.gun.position.set(0, 0, 0);
    this.gun.quaternion.identity();
    this.setHand(this.left, this.leftHome);
    this.setHand(this.right, this.rightHome);
  }
  // For the workbench: the gun alone, lying still
  rest() { this.settle(); this.flash.visible = false; }

  // An old magazine falls out by itself. "time" is seconds since it was let go.
  fall(thing, home, time, along = [0, -1, 0]) {
    thing.visible = time > 0 && time < 0.55;
    if (!thing.visible) return;
    const down = DOWN.clone().applyQuaternion(this.gun.quaternion.clone().invert()), slide = Math.min(time, 0.09) * 1.1;
    thing.position.fromArray(home.at).addScaledVector(new THREE.Vector3(...along), slide).addScaledVector(down, 4.6 * Math.max(0, time - 0.05) ** 2);
    thing.quaternion.copy(home.turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.max(0, time - 0.09) * 2.6));
  }

  // Where an empty case starts, and how fast it leaves: out to the right, up and a little back.
  casingPath() {
    this.holder.updateWorldMatrix(true, true);
    const turn = this.holder.getWorldQuaternion(new THREE.Quaternion());
    return {
      from: this.port.getWorldPosition(new THREE.Vector3()),
      vel: new THREE.Vector3(1.5 + Math.random() * 0.5, 1.5 + Math.random() * 0.4, 0.3).applyQuaternion(turn),
    };
  }
}
export { pose };
