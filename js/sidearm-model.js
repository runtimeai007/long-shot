// The Spark: a small energy pistol made from scrap. A steel frame, a glowing tube wound with
// copper wire, a wooden grip wrapped in cloth, and a battery that slides into the grip.
import * as THREE from 'three';
import { makeHand } from './hands.js';
import { paint } from './paint.js';

const HIP = new THREE.Vector3(0.17, -0.17, -0.44);
const EYE = new THREE.Vector3(0, -0.0735, -0.4);
const LEAN = -0.28;                                // how far the grip tilts back
const RIGHT_AT = new THREE.Vector3(0.023, -0.05, 0.068), LEFT_AT = new THREE.Vector3(-0.036, -0.062, 0.044);
const LEFT_ON_CELL = new THREE.Vector3(0, -0.128, 0.07);
// How each hand is turned to close around the grip: where its own x, y and z point. Then it leans with the grip.
const turnTo = (x, y, z) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), LEAN)
  .multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z))));
const RIGHT_TURN = turnTo([0, 0, 1], [-1, 0, 0], [0, -1, 0]), LEFT_TURN = turnTo([0, 0, -1], [1, 0, 0], [0, -1, 0]);
const FLAT = new THREE.Quaternion();
const POUCH = new THREE.Vector3(-0.2, -0.34, 0.12);
const ease = (t, from, to) => THREE.MathUtils.smoothstep(t, from, to);
const armTo = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(x, y, z).normalize());
const LEFT_ARM = armTo(-0.5, -0.5, 0.7), RIGHT_ARM = armTo(0.42, -0.62, 0.66);

export class SidearmModel {
  constructor(camera) {
    this.holder = new THREE.Group();
    this.gun = new THREE.Group();
    this.holder.add(this.gun);
    this.holder.visible = false;
    camera.add(this.holder);
    this.low = 1;                                  // 1 is put away, 0 is ready
    this.walk = this.back = this.flashTime = 0;

    this.metal = new THREE.MeshStandardMaterial({ map: paint('metal', '#33383e'), roughness: 0.5, metalness: 0.35 });
    this.cloth = new THREE.MeshStandardMaterial({ map: paint('cloth', '#8c7c5e'), roughness: 1 });
    this.glow = new THREE.MeshBasicMaterial();
    this.build();
    this.left = makeHand('left');
    this.right = makeHand('right');
    this.left.arm.position.set(-0.034, -0.012, 0.012);   // the wrist is behind the palm here
    this.right.arm.position.set(0.034, -0.012, 0.012);
    this.hands = [this.left, this.right];
    this.gun.add(...this.hands);
  }

  build() {
    const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.45 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb8683a, roughness: 0.35, metalness: 0.6 });
    const wood = new THREE.MeshStandardMaterial({ map: paint('wood', '#6e4325'), roughness: 0.65 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x101316, roughness: 0.8 });
    const add = (shape, look, x, y, z, rx = 0, parent = this.gun) => {
      const mesh = new THREE.Mesh(shape, look);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rx;
      parent.add(mesh);
      return mesh;
    };
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const pipe = (radius, long) => new THREE.CylinderGeometry(radius, radius, long, 16).rotateX(Math.PI / 2);

    add(box(0.03, 0.03, 0.17), this.metal, 0, 0.012, -0.02);             // frame
    add(box(0.024, 0.016, 0.075), this.metal, 0, 0.034, 0.028);          // back of the top
    for (let i = 0; i < 4; i++) add(box(0.032, 0.02, 0.006), dark, 0, 0.026, 0.024 + i * 0.012);   // cooling fins
    add(pipe(0.0085, 0.2), this.glow, 0, 0.034, -0.095);                 // glowing tube
    for (let i = 0; i < 7; i++) add(new THREE.TorusGeometry(0.0125, 0.0028, 8, 18), copper, 0, 0.034, -0.03 - i * 0.017);
    add(pipe(0.0145, 0.03), this.metal, 0, 0.034, -0.165);
    add(new THREE.TorusGeometry(0.0125, 0.004, 8, 20), steel, 0, 0.034, -0.198);
    for (const x of [-0.0125, 0.0125]) add(box(0.004, 0.006, 0.15), steel, x, 0.02, -0.12);   // rails that hold it
    add(box(0.022, 0.014, 0.06), this.metal, 0, 0.006, -0.13);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.034, 10).rotateZ(Math.PI / 2), steel, 0, 0.016, 0.035);
    // Sights: a notch at the back and a glowing dot at the front
    for (const x of [-0.0085, 0.0085]) add(box(0.007, 0.012, 0.006), dark, x, 0.047, 0.055);
    add(box(0.004, 0.02, 0.006), dark, 0, 0.055, -0.165).scale.y = 0.75;
    add(new THREE.SphereGeometry(0.0024, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.3, 0.25) }), 0, 0.0635, -0.1615);
    // Trigger and its guard
    add(new THREE.TorusGeometry(0.018, 0.0028, 8, 18, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI), steel, 0, -0.004, -0.012);
    add(box(0.004, 0.017, 0.005), steel, 0, -0.012, -0.008, 0.25);

    const grip = new THREE.Group();
    grip.position.set(0, -0.002, 0.042);
    grip.rotation.x = LEAN;
    this.gun.add(grip);
    add(box(0.027, 0.1, 0.042), wood, 0, -0.05, 0, 0, grip);
    add(box(0.03, 0.006, 0.046), this.metal, 0, -0.1, 0, 0, grip);
    this.wraps = new THREE.Group();
    for (let i = 0; i < 4; i++) add(box(0.031, 0.013, 0.046), this.cloth, 0, -0.03 - i * 0.017, 0, i % 2 ? 0.05 : -0.04, this.wraps);
    grip.add(this.wraps);
    // The battery: its glowing end shows under the grip
    this.cell = new THREE.Group();
    add(box(0.019, 0.07, 0.03), this.metal, 0, -0.062, 0, 0, this.cell);
    add(box(0.022, 0.012, 0.034), dark, 0, -0.106, 0, 0, this.cell);
    add(box(0.0235, 0.004, 0.026), this.glow, 0, -0.105, 0, 0, this.cell);
    grip.add(this.cell);

    this.flash = add(new THREE.IcosahedronGeometry(0.03, 0), new THREE.MeshBasicMaterial({ transparent: true }), 0, 0.034, -0.215);
    this.flash.visible = false;
  }

  // Puts the chosen looks on.
  fit({ metal, wrap, glow }) {
    this.metal.map = paint('metal', metal.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.cloth.map = paint('cloth', wrap.paint);
    this.glow.color.setRGB(...glow.glow);
    this.flash.material.color.setRGB(...glow.glow).multiplyScalar(2);
  }

  fire() { this.back = 1; this.flashTime = 0.05; }

  aimArm(hand, direction) { hand.arm.quaternion.copy(this.gun.quaternion.clone().multiply(hand.quaternion).invert().multiply(direction)); }

  update(dt, weapon, player) {
    this.holder.visible = this.low < 1;
    if (!this.holder.visible) return;
    const up = weapon.raise * weapon.raise * (3 - 2 * weapon.raise), away = this.low * this.low;
    this.holder.position.lerpVectors(HIP, EYE, up);
    const pace = player.onGround ? Math.hypot(player.speed.x, player.speed.z) : 0;
    this.walk += pace * dt * 1.7;
    const bob = Math.min(1, pace / 4) * (1 - up);
    this.holder.position.x += Math.sin(this.walk) * 0.008 * bob;
    this.holder.position.y -= Math.abs(Math.cos(this.walk)) * 0.01 * bob + away * 0.3;
    this.back *= Math.exp(-dt * 13);

    let open = 0, far = 0, tilt = 0, tap = 0;
    if (weapon.job?.kind === 'reload') {
      const t = weapon.job.time, s = weapon.job.steps;
      tilt = ease(t, s.magOut - 0.35, s.magOut) - ease(t, s.magTap, s.magTap + 0.32);
      open = ease(t, s.magOut - 0.02, s.magOut + 0.12) - ease(t, s.magIn - 0.12, s.magIn);
      far = ease(t, s.magOut + 0.08, s.magOut + 0.28) - ease(t, s.magIn - 0.4, s.magIn - 0.12);
      tap = ease(t, s.magIn, s.magTap - 0.03) - ease(t, s.magTap - 0.03, s.magTap + 0.04);
    }
    this.gun.position.set(tilt * -0.05, tilt * 0.07, this.back * 0.05 - tilt * 0.03);
    this.gun.rotation.set(this.back * 0.2 + tilt * 0.35 + away * 0.9, tilt * 0.35, tilt * -0.45);
    this.cell.position.set(0, -open * 0.05 * (1 - far) - tap * 0.004, 0);
    this.cell.visible = far < 0.55;

    const onCell = Math.max(tilt, far);
    this.left.position.lerpVectors(LEFT_AT, LEFT_ON_CELL, onCell).addScaledVector(POUCH, far);
    this.left.position.y -= open * (1 - far) * 0.05;
    this.left.quaternion.slerpQuaternions(LEFT_TURN, FLAT, onCell);
    this.right.position.copy(RIGHT_AT);
    this.right.quaternion.copy(RIGHT_TURN);
    this.aimArm(this.left, LEFT_ARM);
    this.aimArm(this.right, RIGHT_ARM);

    this.flashTime -= dt;
    this.flash.visible = this.flashTime > 0;
    if (this.flash.visible) { this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(0.7 + Math.random() * 0.8); }
  }

  // For the workbench: the gun alone, lying still
  rest() {
    this.gun.position.set(0, 0, 0);
    this.gun.rotation.set(0, 0, 0);
    this.cell.position.set(0, 0, 0);
    this.cell.visible = true;
    this.flash.visible = false;
  }
}
