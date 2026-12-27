// The Pulse carbine: a fast energy rifle made from old parts. The glowing tube on top turns red
// as it gets hot, and flaps beside it open to let the steam out.
import * as THREE from 'three';
import { GunModel, armTo, LEAN, sideGrip } from './gun-model.js';
import { Kit, makeLooks } from './gun-kit.js';
import { ease, Path, pose, shift } from './motion.js';
import { paint } from './paint.js';

const RIGHT_AT = pose([0.0239, -0.0612, 0.0908], sideGrip('right'), 1, 'carbineGrip'), LEFT_AT = pose([-0.0043, -0.0412, -0.2512], [0, 0.6, 0.25], 1, 'carbineFront');
const PACK_HOME = pose([0, -0.03, -0.047]), ON_PACK = pose([-0.0297, -0.107, -0.0482], sideGrip('left', 0.25, 0.25, 0.15), 1, 'carbinePack');
const LOW_POUCH = pose([-0.22, -0.47, 0.16], [0.1, 0.3, 0.5]);
const ON_HANDLE = pose([-0.075, 0.006, -0.044], sideGrip('left', 0, 0, 0.3), 1, 'carbineHandle');
const PULL = 0.07;                                 // how far the handle on the side moves
const REST = pose([0, 0, 0]);
const HOT = new THREE.Color(7, 1.1, 0.12), FLAPS = [-1, 1];

export class CarbineModel extends GunModel {
  constructor(camera) {
    super(camera, {
      hip: [0.155, -0.165, -0.43], eye: [0, -0.0815, -0.27], drop: 0.36, kick: [0.024, 0.02], calm: 22,
      left: LEFT_AT, right: RIGHT_AT, leftArm: armTo(-0.5, -0.6, 0.62), rightArm: armTo(0.42, -0.62, 0.66),
      flash: [0, 0.012, -0.535, 0.036, [1, 1, 1]], flashDim: 0.8,   // much smaller while aiming, so it never hides the target
    });
    this.jolts = {
      magOut: [0.05, 0.3, 0, 1.3, 0, 2.2], magIn: [0, 0.7, -0.1, 2.4, 0, -1.4], magTap: [0, 0.5, 0, 1.7, 0, 0.6],
      chargeBack: [0, 0, 0.7, 1.2, 0.5, 0.6], chargeFront: [0, 0, -0.75, -1.2, 0, -0.5], ventOpen: [0, 0.2, 0, 1, 0, 1.2], ventShut: [0, -0.3, 0, -1, 0, -1.2],
    };
    this.looks = makeLooks();
    this.looks.tube = new THREE.MeshBasicMaterial();     // shows the heat
    this.cold = new THREE.Color();
    this.build();
    // For tools/fit-hands.mjs. grabs: more things a hand holds. tips: where the thumb and the trigger finger go
    this.grabs = [['left', ON_PACK], ['left', ON_HANDLE]];
    this.tips = {
      carbineGrip: { index: [-0.002, -0.034, 0.016], thumb: [-0.021, -0.032, 0.035] }, carbineFront: { thumb: [-0.032, 0.0, -0.29] },
      carbinePack: { thumb: [-0.012, -0.07, -0.01] }, carbineHandle: { thumb: [-0.052, 0.018, -0.07], press: false },
    };
  }

  build() {
    const main = new Kit(this.looks), { gun } = this;
    // Body and barrel
    main.plate('metal', [[0.1, 0.034], [0.1, -0.012], [0.082, -0.026], [-0.012, -0.026], [-0.018, -0.046], [-0.076, -0.046], [-0.082, -0.026], [-0.155, -0.022], [-0.155, 0.02], [-0.13, 0.044], [0.07, 0.044]], 0.04);
    main.pipe('metal', 0.0105, 0.2, 0, 0.012, -0.42).pipe('dark', 0.016, 0.045, 0, 0.012, -0.505).pipe('steel', 0.0175, 0.008, 0, 0.012, -0.484).ring('steel', 0.0135, 0.0035, 0, 0.012, -0.528);
    for (const z of [-0.497, -0.507, -0.517]) main.ring('steel', 0.016, 0.0018, 0, 0.012, z);
    // The glowing tube on top, held by cooling rings
    main.pipe('tube', 0.0095, 0.2, 0, 0.036, -0.25);
    for (let i = 0; i < 8; i++) main.ring('steel', 0.0145, 0.0026, 0, 0.036, -0.17 - i * 0.0225);
    main.pipe('copper', 0.0155, 0.026, 0, 0.036, -0.353).pipe('metal', 0.017, 0.012, 0, 0.036, -0.156).add('copper', new THREE.CylinderGeometry(0.0042, 0.0042, 0.036, 10), 0, 0.02, -0.353);
    main.box('metal', 0.008, 0.008, 0.2, 0, 0.022, -0.25);
    // Top: a rail and a sight to look through
    main.box('dark', 0.02, 0.008, 0.13, 0, 0.0475, -0.03);
    for (let i = 0; i < 7; i++) main.box('metal', 0.022, 0.004, 0.009, 0, 0.0525, 0.024 - i * 0.018);
    main.box('metal', 0.034, 0.012, 0.062, 0, 0.0585, -0.03).box('metal', 0.0045, 0.036, 0.022, -0.0195, 0.081, -0.042).box('metal', 0.0045, 0.036, 0.022, 0.0195, 0.081, -0.042);
    main.box('metal', 0.0435, 0.0045, 0.022, 0, 0.1, -0.042).box('steel', 0.036, 0.003, 0.004, 0, 0.0655, -0.054);
    main.add('steel', new THREE.CylinderGeometry(0.006, 0.006, 0.01, 12).rotateZ(Math.PI / 2), 0.021, 0.0585, -0.014);
    main.add('bead', new THREE.CircleGeometry(0.00085, 12), 0, 0.0815, -0.052).add('bead', new THREE.RingGeometry(0.0062, 0.0067, 28), 0, 0.0815, -0.052);
    // Side: screws, a plate and the slot for the handle
    for (const [z, y] of [[0.085, 0.018], [0.03, -0.012], [-0.095, 0.0], [-0.14, 0.004]]) main.add('steel', new THREE.CylinderGeometry(0.0042, 0.0042, 0.043, 10).rotateZ(Math.PI / 2), 0, y, z);
    main.box('dark', 0.002, 0.007, PULL + 0.02, -0.0205, 0.028, -0.055).box('steel', 0.0025, 0.022, 0.05, 0.0205, 0.012, -0.03).box('dark', 0.003, 0.014, 0.036, 0.0212, 0.012, -0.03);
    // Trigger and guard
    main.add('steel', new THREE.TorusGeometry(0.02, 0.0028, 8, 18, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI), 0, -0.026, 0.022).box('steel', 0.004, 0.019, 0.005, 0, -0.034, 0.027, 0.25);
    // Wood: front, shoulder and grip
    main.plate('wood', [[-0.152, 0.018], [-0.152, -0.025], [-0.2, -0.031], [-0.33, -0.022], [-0.345, 0.0], [-0.34, 0.018]], 0.044);
    for (const z of [-0.19, -0.3]) main.box('metal', 0.0465, 0.006, 0.02, 0, 0.0185, z);
    main.plate('wood', [[0.098, 0.03], [0.098, -0.008], [0.135, -0.012], [0.2, -0.045], [0.285, -0.082], [0.297, -0.078], [0.292, 0.02], [0.2, 0.026]], 0.034);
    main.box('dark', 0.036, 0.108, 0.014, 0, -0.028, 0.302, -0.05).box('steel', 0.036, 0.044, 0.012, 0, 0.01, 0.104);
    const grip = new Kit(this.looks);
    grip.box('wood', 0.029, 0.09, 0.042, 0, -0.045, 0).box('metal', 0.032, 0.006, 0.046, 0, -0.09, 0);
    const handle = grip.build();
    handle.position.set(0, -0.022, 0.064);
    handle.rotation.x = LEAN;
    // Cloth around the wood
    const cloth = new Kit(this.looks);
    for (let i = 0; i < 4; i++) cloth.box('cloth', 0.0475, 0.05, 0.022, 0, -0.005 - (i % 2) * 0.001, -0.214 - i * 0.0205, (i % 2 ? 0.1 : -0.08), 0, (i % 3 - 1) * 0.04);
    for (let i = 0; i < 3; i++) cloth.box('cloth', 0.0375, 0.071 + i * 0.007, 0.02, 0, -0.008 - i * 0.0055, 0.17 + i * 0.019, (i % 2 ? 0.08 : -0.06));
    this.wraps = cloth.build();

    this.flaps = FLAPS.map((side) => {                 // they open outward to let the heat out
      const flap = new Kit(this.looks).box('metal', 0.0025, 0.026, 0.15, 0, 0.012, 0).box('dark', 0.003, 0.004, 0.13, 0, 0.012, 0).build();
      flap.position.set(side * 0.0195, 0.022, -0.245);
      return flap;
    });
    this.handle = new Kit(this.looks).box('steel', 0.022, 0.0075, 0.011, -0.029, 0.028, 0).add('dark', new THREE.SphereGeometry(0.0072, 10, 8), -0.041, 0.028, 0).build();
    this.handle.position.z = -0.088;
    // The power pack, curved like an old magazine, with a window that glows
    this.pack = new Kit(this.looks)
      .plate('metal', [[0.024, 0.02], [0.023, -0.03], [0.014, -0.078], [0.0, -0.118], [-0.046, -0.103], [-0.034, -0.068], [-0.027, -0.03], [-0.026, 0.02]], 0.026)
      .plate('dark', [[0.004, -0.114], [0.001, -0.126], [-0.052, -0.11], [-0.048, -0.099]], 0.031)
      .plate('glow', [[0.0, -0.022], [-0.004, -0.06], [-0.014, -0.088], [-0.021, -0.085], [-0.012, -0.058], [-0.008, -0.022]], 0.0285, 0, 0.001).build();
    this.old = this.pack.clone();
    this.port = new THREE.Object3D();                  // steam comes out here
    this.port.position.set(0, 0.05, -0.25);
    gun.add(main.build(), handle, this.wraps, ...this.flaps, this.handle, this.pack, this.old, this.port);
    this.stow();
  }

  // Moving parts at home
  stow() {
    this.pack.position.fromArray(PACK_HOME.at);
    this.pack.quaternion.copy(PACK_HOME.turn);
    this.pack.visible = true;
    this.old.visible = false;
    this.handle.position.z = -0.088;
    this.flaps.forEach((flap) => { flap.rotation.z = 0; });
  }

  fit({ metal, wood, wrap, glow }) {
    this.looks.metal.map = paint('metal', metal.paint);
    this.looks.wood.map = paint('wood', wood.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.looks.cloth.map = paint('cloth', wrap.paint);
    this.cold.setRGB(...glow.glow);
    this.looks.glow.color.copy(this.cold);
    this.looks.tube.color.copy(this.cold);
    this.flash.material.color.copy(this.cold).multiplyScalar(2);
  }

  moves(name, s, total) {
    if (name === 'vent') {
      const lean = pose([-0.035, 0.03, -0.03], [0.2, 0.2, -0.32]);
      return {
        left: new Path([[0, LEFT_AT], [total, LEFT_AT]]),
        gun: new Path([[0, REST], [s.ventOpen, lean], [(s.ventOpen + s.ventShut) / 2, shift(lean, [0, -0.012, 0], [-0.05, 0, 0.05])], [s.ventShut, lean], [total, REST]]),
        flaps: (t) => ease(t, s.ventOpen - 0.1, s.ventOpen) - ease(t, s.ventShut - 0.1, s.ventShut),
      };
    }
    const { magOut: out, pouch, magIn, magTap: tap, chargeBack: back, chargeFront: front } = s;
    const tilted = pose([-0.07, 0.085, -0.06], [0.3, 0.12, -0.6]);
    const left = [
      [0.02, LEFT_AT], [out - 0.24, shift(LEFT_AT, [-0.02, -0.035, 0.03], [0, 0, 0.1], 0.3)], [out, shift(ON_PACK, [-0.09, -0.05, -0.02], [0, 0.1, 0.3], 0.2)],
      [pouch - 0.05, LOW_POUCH], [pouch + 0.05, LOW_POUCH],
      [magIn - 0.27, shift(ON_PACK, [-0.03, -0.14, 0.02], [0.3, 0, 0.12])], [magIn - 0.13, shift(ON_PACK, [0, -0.06, -0.01], [0.14, 0, 0])], [magIn, ON_PACK],
      [magIn + 0.09, shift(ON_PACK, [0, -0.045, 0.004], [0, 0, 0], 0.15)], [tap, shift(ON_PACK, [0, -0.012, 0], [0, 0, 0], 0.2)], [tap + 0.06, shift(ON_PACK, [-0.004, -0.03, 0], [0, 0, 0], 0.25)],
    ];
    const gun = [[0.02, REST], [out - 0.04, tilted], [out + 0.1, shift(tilted, [0.004, 0.012, 0], [0.05, 0, 0.1])], [pouch, shift(tilted, [0.006, -0.022, 0.01], [-0.07, 0, 0.12])],
      [magIn - 0.1, shift(tilted, [0, 0.01, 0], [0.05, 0, -0.03])], [tap, tilted], [tap + 0.08, tilted]];
    if (back) {
      const flat = pose([-0.05, 0.05, -0.05], [0.14, 0.05, 0.22]), pulled = shift(ON_HANDLE, [0, 0, PULL]);
      left.push([back - 0.3, shift(ON_HANDLE, [-0.05, -0.05, -0.03], [0, 0, 0], 0.2)], [back - 0.14, ON_HANDLE], [back, pulled],
        [back + 0.05, shift(pulled, [-0.02, 0, 0.012], [0, 0, 0], 0.2)], [front + 0.16, shift(LEFT_AT, [-0.045, -0.02, 0.02], [0, 0, 0.1], 0.3)]);
      gun.push([back - 0.14, flat], [front, flat]);
    } else left.push([tap + 0.24, shift(LEFT_AT, [-0.02, -0.04, 0.03], [0, 0, 0.1], 0.3)]);
    left.push([total - 0.04, LEFT_AT]);
    gun.push([total - 0.02, REST]);
    return {
      left: new Path(left), gun: new Path(gun), held: [pouch, magIn], out,
      handle: (t) => (back ? ease(t, back - 0.13, back) - ease(t, front - 0.05, front) : 0),
    };
  }

  shape(weapon) {
    const { job } = weapon, path = job?.move ? this.path(job) : null, t = job?.time, { pack } = this;
    this.settle();
    this.stow();
    this.looks.tube.color.copy(this.cold).lerp(HOT, Math.min(1, weapon.heat * 1.15) ** 2);
    if (!path) return;
    path.gun.place(t, this.gun);
    this.left.close(path.left.place(t, this.left));
    if (path.flaps) { this.flaps.forEach((flap, i) => { flap.rotation.z = -FLAPS[i] * path.flaps(t) * 0.95; }); return; }
    if (t > path.held[0] && t < path.held[1]) GunModel.carry(this.left, pack, ON_PACK, PACK_HOME);
    pack.visible = t < path.out || t > path.held[0];
    this.fall(this.old, PACK_HOME, t - path.out);
    this.handle.position.z += path.handle(t) * PULL;
  }

  rest() { super.rest(); this.stow(); this.looks.tube.color.copy(this.cold); }
}
