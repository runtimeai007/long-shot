// The rail cannon in Wren's hands: two long steel rails, four rings that light up one by one, and a battery at the shoulder.
// It looks like the one that Juno drops into the camp, only slimmer, so Wren can see past it.
import * as THREE from 'three';
import { GunModel, armTo, LEAN, sideGrip } from './gun-model.js';
import { Kit, makeLooks } from './gun-kit.js';
import { pose } from './motion.js';
import { paint } from './paint.js';

// The handles have the same shape as those of the Scatter blaster, so the hands fit in the same way.
const RIGHT_AT = pose([0.0254, -0.0652, 0.1049], sideGrip('right'), 1, 'scatterGrip'), FRONT = pose([-0.0037, -0.0479, -0.2166], [0, 0.6, 0.25], 1, 'scatterPump');
const RINGS = [-0.05, -0.36, -0.52, -0.68], HIGH = 0.034;      // where the rings are, and how high the rails lie
const SCOPE = 0.148;

export class RailModel extends GunModel {
  constructor(camera) {
    super(camera, {
      hip: [0.19, -0.2, -0.43], eye: [0, -SCOPE, -0.3], drop: 0.5, kick: [0.15, 0.17], calm: 5,
      left: FRONT, right: RIGHT_AT, leftArm: armTo(-0.5, -0.6, 0.62), rightArm: armTo(0.42, -0.62, 0.66),
      flash: [0, HIGH, -0.98, 0.06, [1, 1, 1]],
    });
    this.looks = makeLooks();
    this.looks.orange = new THREE.MeshStandardMaterial({ color: 0xb9461a, roughness: 0.6 });
    this.looks.glass = new THREE.MeshStandardMaterial({ color: 0x1b3a5c, roughness: 0.08, metalness: 0.9 });
    this.rings = RINGS.map((_, i) => (this.looks['ring' + i] = new THREE.MeshBasicMaterial()));
    this.color = new THREE.Color();
    this.build();
    // The same holds as on the Scatter blaster
    this.tips = { scatterGrip: { index: [-0.002, -0.038, 0.028], thumb: [-0.021, -0.036, 0.05] }, scatterPump: { thumb: [-0.034, -0.006, -0.255] } };
  }

  build() {
    const main = new Kit(this.looks), { gun } = this;
    // Two rails side by side, with a gap where the shot runs. The ends are cut at an angle.
    for (const s of [-1, 1]) {
      main.add('metal', new Kit(this.looks).plate('metal', [[0.1, 0.014], [0.1, 0.056], [-0.8, 0.056], [-0.9, 0.04], [-0.9, 0.022], [-0.84, 0.01]], 0.019).build().children[0].geometry, s * 0.0165, 0, 0);
      main.box('copper', 0.003, 0.018, 0.8, s * 0.0062, HIGH, -0.44);
    }
    main.box('dark', 0.03, 0.02, 0.86, 0, HIGH - 0.012, -0.36);
    for (const z of [-0.2, -0.44, -0.6, -0.76]) main.box('steel', 0.058, 0.012, 0.02, 0, 0.06, z);
    // The rings: light between two steel plates
    RINGS.forEach((z, i) => {
      const wheel = (look, r, thick, dz) => main.add(look, new THREE.CylinderGeometry(r, r, thick, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), 0, HIGH, z + dz);
      wheel('steel', 0.06, 0.008, -0.021); wheel('ring' + i, 0.054, 0.034, 0); wheel('steel', 0.06, 0.008, 0.021);
    });
    // Body over the handles, and the battery behind them
    main.plate('metal', [[0.13, 0.066], [0.13, -0.022], [0.08, -0.03], [-0.02, -0.03], [-0.02, 0.066]], 0.056);
    main.box('metal', 0.098, 0.108, 0.16, 0, 0.018, 0.215).box('orange', 0.07, 0.006, 0.12, 0, 0.074, 0.215);
    for (const s of [-1, 1]) main.box('orange', 0.006, 0.066, 0.1, s * 0.05, 0.02, 0.215);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) main.box('steel', 0.012, 0.012, 0.166, x * 0.046, 0.018 + y * 0.051, 0.215);
    main.pipe('dark', 0.046, 0.03, 0, 0.018, 0.31);
    main.box('wood', 0.04, 0.05, 0.05, 0, -0.058, 0.25).box('dark', 0.044, 0.116, 0.014, 0, -0.01, 0.332, -0.04);
    for (const s of [-1, 1]) main.add('cloth', new THREE.TorusGeometry(0.055, 0.006, 8, 16, Math.PI).rotateY(Math.PI / 2), s * 0.034, 0.05, 0.105, 0.2);      // cables from the battery
    // The rail over the front handle
    main.box('metal', 0.034, 0.018, 0.2, 0, 0.004, -0.22);
    // Scope, high enough to look over the rings
    main.pipe('metal', 0.0155, 0.2, 0, SCOPE, 0.02).pipe('metal', 0.0155, 0.05, 0, SCOPE, -0.1, 0.027).pipe('metal', 0.027, 0.06, 0, SCOPE, -0.155).pipe('glass', 0.024, 0.002, 0, SCOPE, -0.186);
    main.pipe('metal', 0.023, 0.06, 0, SCOPE, 0.145, 0.0155).pipe('glass', 0.019, 0.002, 0, SCOPE, 0.176);
    main.box('metal', 0.026, 0.026, 0.03, 0, SCOPE, 0.01).add('copper', new THREE.CylinderGeometry(0.011, 0.011, 0.018, 14), 0, SCOPE + 0.022, 0.01);
    for (const z of [-0.008, 0.085]) main.box('steel', 0.02, 0.085, 0.014, 0, SCOPE - 0.05, z).pipe('steel', 0.0195, 0.018, 0, SCOPE, z);
    // Trigger and guard
    main.add('steel', new THREE.TorusGeometry(0.021, 0.003, 8, 18, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI), 0, -0.029, 0.035).box('steel', 0.0045, 0.02, 0.005, 0, -0.038, 0.04, 0.25);
    const handle = new Kit(this.looks).box('wood', 0.031, 0.092, 0.044, 0, -0.046, 0).box('metal', 0.034, 0.006, 0.048, 0, -0.092, 0).build();
    handle.position.set(0, -0.024, 0.078);
    handle.rotation.x = LEAN;
    // The front handle, with cloth around it
    const front = new Kit(this.looks).plate('wood', [[0.058, 0.0], [0.05, -0.034], [-0.05, -0.034], [-0.062, -0.022], [-0.062, 0.0]], 0.05).build(), cloth = new Kit(this.looks);
    for (let i = 0; i < 4; i++) cloth.box('cloth', 0.0535, 0.037, 0.02, 0, -0.0175, 0.032 - i * 0.021, (i % 2 ? 0.09 : -0.07), 0, (i % 3 - 1) * 0.04);
    this.wraps = cloth.build();
    front.add(this.wraps);
    front.position.z = -0.215;
    gun.add(main.build(), handle, front);
  }

  fit({ metal, wood, wrap, glow }) {
    this.looks.metal.map = paint('metal', metal.paint);
    this.looks.wood.map = paint('wood', wood.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.looks.cloth.map = paint('cloth', wrap.paint);
    this.color.setRGB(...glow.glow);
    this.flash.material.color.copy(this.color).multiplyScalar(1.5);
    this.light(0.5);
  }
  // full: how far it is charged. The rings light up from the back to the front.
  light(full) { this.rings.forEach((look, i) => look.color.copy(this.color).multiplyScalar(0.07 + 0.83 * Math.max(0, Math.min(1, full * RINGS.length - i)))); }

  moves() { return {}; }
  shape(weapon) {
    this.settle();
    const { charge } = weapon;
    this.light(charge);
    if (!charge) return;                             // it shakes in her hands while it fills
    const shake = () => (Math.random() - 0.5) * 0.0026 * charge;
    this.gun.position.set(shake(), shake(), charge * 0.012);
  }
  rest() { super.rest(); this.light(0.5); }
}
