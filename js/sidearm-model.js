// The Spark: a small energy pistol made from scrap. A steel frame, a glowing tube wound with
// copper wire, a wooden grip wrapped in cloth, and a battery that slides into the grip.
import * as THREE from 'three';
import { GunModel, armTo, LEAN, sideGrip } from './gun-model.js';
import { Path, pose, shift } from './motion.js';
import { paint } from './paint.js';

const RIGHT_AT = pose([0.0239, -0.0453, 0.0745], sideGrip('right'), 1, 'sparkGrip'), LEFT_AT = pose([-0.0373, -0.061, 0.0594], sideGrip('left', LEAN, 0.45, 0.3), 1, 'sparkSupport');
const ON_CELL = pose([0.0003, -0.1162, 0.0738], [LEAN, 0.5, 0.1], 1, 'sparkCell'), CELL_HOME = pose([0, -0.002, 0.042], [LEAN, 0, 0]);
const POUCH = pose([-0.2, -0.45, 0.2], [0.2, 0.3, 0.4]);
const OUT = [0, -Math.cos(LEAN), -Math.sin(LEAN)];     // the way the battery slides out of the grip
const REST = pose([0, 0, 0]);

export class SidearmModel extends GunModel {
  constructor(camera) {
    super(camera, {
      hip: [0.17, -0.17, -0.44], eye: [0, -0.0735, -0.4], drop: 0.3, kick: [0.05, 0.2], calm: 13,
      left: LEFT_AT, right: RIGHT_AT, leftArm: armTo(-0.5, -0.5, 0.7), rightArm: armTo(0.42, -0.62, 0.66),
      flash: [0, 0.034, -0.215, 0.03, [1, 1, 1]],
    });
    this.jolts = { magOut: [0.1, 0.35, 0, 1.6, 0, 2.6], magIn: [0, 0.6, 0, 2.6, 0, -1.2], magTap: [0, 0.45, 0, 2, 0, 0.8] };
    this.metal = new THREE.MeshStandardMaterial({ map: paint('metal', '#33383e'), roughness: 0.5, metalness: 0.35 });
    this.cloth = new THREE.MeshStandardMaterial({ map: paint('cloth', '#8c7c5e'), roughness: 1 });
    this.glow = new THREE.MeshBasicMaterial();
    this.build();
    // For tools/fit-hands.mjs. grabs: more things a hand holds. tips: where the thumb and the trigger finger go
    this.grabs = [['left', ON_CELL]];
    this.tips = {
      sparkGrip: { index: [-0.002, -0.013, -0.017], thumb: [-0.022, -0.012, 0.022] }, sparkSupport: { over: 'sparkGrip', thumb: [-0.022, -0.012, -0.012] },
      sparkCell: { thumb: [-0.026, -0.1, 0.045], most: [0.5, 0.7, 0.5] },
    };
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
    this.cell.position.fromArray(CELL_HOME.at);
    this.cell.quaternion.copy(CELL_HOME.turn);
    this.old = this.cell.clone();                                        // the empty one, falling out
    this.old.visible = false;
    this.gun.add(this.cell, this.old);
  }

  // Puts the chosen looks on.
  fit({ metal, wrap, glow }) {
    this.metal.map = paint('metal', metal.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.cloth.map = paint('cloth', wrap.paint);
    this.glow.color.setRGB(...glow.glow);
    this.flash.material.color.setRGB(...glow.glow).multiplyScalar(2);
  }

  // The thumb lets the empty battery fall, while the left hand is already on its way to a full one.
  moves(name, { magOut: out, pouch, magIn, magTap: tap }, total) {
    const below = (far, grip = 1, x = 0) => shift(ON_CELL, [x, OUT[1] * far, OUT[2] * far], [0, 0, 0], grip);
    const tilted = pose([-0.075, 0.125, -0.045], [0.35, 0.35, -0.45]);
    return {
      left: new Path([
        [0.02, LEFT_AT], [out - 0.24, shift(LEFT_AT, [-0.03, -0.012, 0.012], [0, 0, 0], 0.4)], [out - 0.06, shift(ON_CELL, [-0.09, -0.06, 0.03], [0, 0.2, 0.4], 0.2)],
        [pouch - 0.05, POUCH], [pouch + 0.04, POUCH], [magIn - 0.17, below(0.115, 1, -0.012)], [magIn - 0.09, below(0.066)], [magIn, ON_CELL],
        [magIn + 0.07, below(0.045, 0.2)], [tap, below(0.008, 0.25)], [tap + 0.05, below(0.02, 0.25)],
        [tap + 0.17, shift(LEFT_AT, [-0.03, -0.035, 0.01], [0, 0, 0], 0.4)], [total - 0.03, LEFT_AT],
      ]),
      gun: new Path([
        [0.02, REST], [out - 0.04, tilted], [out + 0.08, shift(tilted, [0.004, 0.01, 0], [0.05, 0, 0.12])], [pouch, shift(tilted, [0.008, -0.02, 0.012], [-0.08, -0.05, 0.12])],
        [magIn - 0.1, shift(tilted, [-0.004, 0.012, 0], [0.08, 0, -0.06])], [tap, tilted], [tap + 0.05, tilted], [total - 0.02, REST],
      ]),
      held: [pouch, magIn], out,
    };
  }

  shape(weapon) {
    const { job } = weapon, path = job?.kind === 'reload' ? this.path(job) : null, t = job?.time, { cell } = this;
    this.settle();
    cell.position.fromArray(CELL_HOME.at);
    cell.quaternion.copy(CELL_HOME.turn);
    cell.visible = true;
    this.old.visible = false;
    if (!path) return;
    path.gun.place(t, this.gun);
    this.left.close(path.left.place(t, this.left));
    if (t > path.held[0] && t < path.held[1]) GunModel.carry(this.left, cell, ON_CELL, CELL_HOME);
    cell.visible = t < path.out || t > path.held[0];
    this.fall(this.old, CELL_HOME, t - path.out, OUT);
  }

  rest() {
    super.rest();
    this.cell.position.fromArray(CELL_HOME.at);
    this.cell.quaternion.copy(CELL_HOME.turn);
    this.cell.visible = true;
    this.old.visible = false;
  }
}
