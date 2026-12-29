// The Arc launcher: a box full of coils with a fork at the front. The lightning waits between its prongs.
// It loads itself, so Wren's hands stay where they are.
import * as THREE from 'three';
import { GunModel, armTo, LEAN, sideGrip } from './gun-model.js';
import { Kit, makeLooks } from './gun-kit.js';
import { pose } from './motion.js';
import { paint } from './paint.js';

// The handles have the same shape as those of the Scatter blaster, so the hands fit in the same way.
const RIGHT_AT = pose([0.0254, -0.0652, 0.1049], sideGrip('right'), 1, 'scatterGrip'), FRONT = pose([-0.0037, -0.0479, -0.2166], [0, 0.6, 0.25], 1, 'scatterPump');
const COILS = 3;                                     // one for each shot that is ready

export class ArcModel extends GunModel {
  constructor(camera) {
    super(camera, {
      hip: [0.17, -0.17, -0.43], eye: [0, -0.098, -0.33], drop: 0.38, kick: [0.06, 0.1], calm: 7,
      left: FRONT, right: RIGHT_AT, leftArm: armTo(-0.5, -0.6, 0.62), rightArm: armTo(0.42, -0.62, 0.66),
      flash: [0, 0.028, -0.5, 0.09, [1, 1, 1]],
    });
    this.looks = makeLooks();
    this.coils = Array.from({ length: COILS }, () => new THREE.MeshBasicMaterial());
    this.coils.forEach((look, i) => { this.looks['coil' + i] = look; });
    this.color = new THREE.Color();
    this.build();
    // The same holds as on the Scatter blaster
    this.tips = { scatterGrip: { index: [-0.002, -0.038, 0.028], thumb: [-0.021, -0.036, 0.05] }, scatterPump: { thumb: [-0.034, -0.006, -0.255] } };
  }

  build() {
    const main = new Kit(this.looks), { gun } = this;
    // Body: a fat metal case with a wooden shoulder
    main.plate('metal', [[0.12, 0.05], [0.115, -0.02], [0.08, -0.03], [-0.12, -0.03], [-0.15, -0.012], [-0.15, 0.062], [-0.1, 0.078], [0.06, 0.078]], 0.062);
    main.plate('wood', [[0.115, 0.036], [0.112, -0.01], [0.16, -0.018], [0.22, -0.05], [0.275, -0.084], [0.288, -0.08], [0.283, 0.02], [0.2, 0.034]], 0.04);
    main.box('dark', 0.042, 0.106, 0.014, 0, -0.03, 0.293, -0.04).box('dark', 0.0645, 0.04, 0.15, 0, 0.028, -0.03);
    // Three coils that glow while a shot is ready
    for (let i = 0; i < COILS; i++) {
      const z = 0.02 - i * 0.05;
      main.pipe('coil' + i, 0.021, 0.03, 0, 0.03, z).box('coil' + i, 0.0665, 0.022, 0.018, 0, 0.028, z);
      for (const k of [-0.0195, 0.0195]) main.box('copper', 0.069, 0.046, 0.006, 0, 0.028, z + k);
    }
    // The rail over the front handle, and a ring of copper around the neck
    main.box('metal', 0.034, 0.03, 0.2, 0, 0.004, -0.23).pipe('metal', 0.02, 0.17, 0, 0.03, -0.23);
    for (let i = 0; i < 6; i++) main.ring('copper', 0.0225, 0.0042, 0, 0.03, -0.165 - i * 0.017);
    main.pipe('steel', 0.027, 0.022, 0, 0.03, -0.31, 0.024).pipe('dark', 0.018, 0.012, 0, 0.03, -0.324);
    // The fork
    for (const s of [-1, 1]) {
      main.box('metal', 0.012, 0.022, 0.07, s * 0.03, 0.03, -0.345, 0, s * -0.28).box('metal', 0.011, 0.018, 0.1, s * 0.0375, 0.03, -0.425, 0, s * 0.03);
      main.add('copper', new THREE.SphereGeometry(0.0095, 12, 8), s * 0.0345, 0.03, -0.482).box('copper', 0.014, 0.025, 0.012, s * 0.037, 0.03, -0.395);
    }
    // Sights: a square ring at the back and a bead at the front
    for (const s of [-1, 1]) main.box('dark', 0.004, 0.02, 0.008, s * 0.011, 0.09, 0.03);
    main.box('dark', 0.004, 0.036, 0.008, 0, 0.066, -0.305).add('bead', new THREE.SphereGeometry(0.0028, 10, 8), 0, 0.098, -0.305 + 0.006);
    // Cables and a small dial on the left
    main.add('cloth', new THREE.TorusGeometry(0.036, 0.0052, 8, 16, Math.PI).rotateY(Math.PI / 2), 0.024, 0.02, -0.145, 0.5).add('cloth', new THREE.TorusGeometry(0.03, 0.0052, 8, 16, Math.PI).rotateY(Math.PI / 2), -0.024, 0.024, -0.145, 0.5);
    main.add('steel', new THREE.CylinderGeometry(0.016, 0.016, 0.006, 18).rotateZ(Math.PI / 2), -0.033, 0.05, 0.075).add('bead', new THREE.CylinderGeometry(0.004, 0.004, 0.008, 10).rotateZ(Math.PI / 2), -0.034, 0.05, 0.075);
    main.add('steel', new THREE.TorusGeometry(0.021, 0.003, 8, 18, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI), 0, -0.029, 0.035).box('steel', 0.0045, 0.02, 0.005, 0, -0.038, 0.04, 0.25);
    const grip = new Kit(this.looks);
    grip.box('wood', 0.031, 0.092, 0.044, 0, -0.046, 0).box('metal', 0.034, 0.006, 0.048, 0, -0.092, 0);
    const handle = grip.build();
    handle.position.set(0, -0.024, 0.078);
    handle.rotation.x = LEAN;
    // The front handle, with cloth around it
    const front = new Kit(this.looks).plate('wood', [[0.058, 0.0], [0.05, -0.034], [-0.05, -0.034], [-0.062, -0.022], [-0.062, 0.0]], 0.05).build(), cloth = new Kit(this.looks);
    for (let i = 0; i < 4; i++) cloth.box('cloth', 0.0535, 0.037, 0.02, 0, -0.0175, 0.032 - i * 0.021, (i % 2 ? 0.09 : -0.07), 0, (i % 3 - 1) * 0.04);
    this.wraps = cloth.build();
    front.add(this.wraps);
    front.position.z = -0.215;
    // Small lightning between the prongs
    this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.011, 1), this.looks.glow);
    this.ball.position.set(0, 0.03, -0.47);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    this.thread = new THREE.LineSegments(shape, new THREE.LineBasicMaterial());
    this.thread.frustumCulled = false;
    gun.add(main.build(), handle, front, this.ball, this.thread);
  }

  fit({ metal, wood, wrap, glow }) {
    this.looks.metal.map = paint('metal', metal.paint);
    this.looks.wood.map = paint('wood', wood.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.looks.cloth.map = paint('cloth', wrap.paint);
    this.color.setRGB(...glow.glow);
    this.looks.glow.color.copy(this.color);
    this.thread.material.color.copy(this.color);
    this.flash.material.color.copy(this.color).multiplyScalar(2);
    this.light(COILS);
  }
  // ready: how many shots are loaded, with the part of the next one
  light(ready) { this.coils.forEach((look, i) => look.color.copy(this.color).multiplyScalar(ready >= i + 1 ? 0.8 : 0.03 + 0.22 * Math.max(0, ready - i))); }

  moves() { return {}; }
  shape(weapon) {
    this.settle();
    const ready = weapon.ammo + (weapon.gain || 0) / weapon.data.charge, on = weapon.ammo > 0;
    this.light(ready);
    this.ball.visible = this.thread.visible = on;
    if (!on) return;
    this.ball.scale.setScalar(0.7 + Math.random() * 0.6);
    const spots = this.thread.geometry.attributes.position, jump = (n) => (Math.random() - 0.5) * n;
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1;
      let at = [s * 0.0345, 0.03, -0.482];
      for (let i = 1; i <= 4; i++) {
        const t = i / 4, to = i === 4 ? [0, 0.03, -0.47] : [s * 0.0345 * (1 - t), 0.03 + jump(0.012), -0.482 + 0.012 * t + jump(0.01)], n = k * 8 + (i - 1) * 2;
        spots.setXYZ(n, ...at); spots.setXYZ(n + 1, ...to);
        at = to;
      }
    }
    spots.needsUpdate = true;
  }
  rest() { super.rest(); this.light(COILS); this.ball.visible = true; this.thread.visible = false; }
}
