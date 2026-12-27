// The Scatter blaster: a short pump gun that throws eight burning pellets. Shells go in one by one.
import * as THREE from 'three';
import { GunModel, armTo, LEAN, sideGrip } from './gun-model.js';
import { Kit, makeLooks } from './gun-kit.js';
import { ease, Path, pose, shift } from './motion.js';
import { paint } from './paint.js';

const RIGHT_AT = pose([0.0254, -0.0652, 0.1049], sideGrip('right'), 1, 'scatterGrip'), ON_PUMP = pose([-0.0037, -0.0479, -0.2166], [0, 0.6, 0.25], 1, 'scatterPump');
const BELT = pose([-0.2, -0.43, 0.14], [0.2, 0.3, 0.45]);
// Loading: the shell under its slot, pinched between the thumb and two fingers that come from the left
const SHELL_AT = new THREE.Vector3(0, -0.056, 0.036), SHELL_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.35), SHELL_IN_HAND = new THREE.Vector3(0.078, 0.027, -0.014);
const PINCH = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.6).multiply(sideGrip('left', 0.1, -0.6, 0.1));
const AT_PORT = pose(SHELL_AT.clone().sub(SHELL_IN_HAND.clone().applyQuaternion(PINCH)), PINCH, 1, 'shell'), PUSHED = shift(AT_PORT, [0, 0.022, -0.045], [0.12, 0, 0]);
const TILTED = pose([-0.055, 0.095, -0.05], [0.36, 0.1, -0.7]);
const REST = pose([0, 0, 0]);
const PULL = 0.078;                                // how far the pump moves

export class ScatterModel extends GunModel {
  constructor(camera) {
    super(camera, {
      hip: [0.16, -0.17, -0.43], eye: [0, -0.0665, -0.3], drop: 0.38, kick: [0.085, 0.13], calm: 10,
      left: ON_PUMP, right: RIGHT_AT, leftArm: armTo(-0.5, -0.6, 0.62), rightArm: armTo(0.42, -0.62, 0.66),
      flash: [0, 0.026, -0.52, 0.075, [1, 1, 1]],
    });
    this.jolts = {
      pumpBack: [0, 0, 1, 1.9, 0, 0.5], pumpFront: [0, 0.1, -1.05, -1.7, 0, -0.4], shellIn: [0, 0.32, -0.25, 1.1, 0, -0.5],
    };
    this.looks = makeLooks();
    this.looks.shell = new THREE.MeshStandardMaterial({ color: 0xa8281a, roughness: 0.55 });
    this.looks.brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.5 });
    this.build();
    // For tools/fit-hands.mjs. grabs: more things a hand holds. tips: where the thumb and the trigger finger go
    this.grabs = [['left', AT_PORT, () => { this.shell.visible = true; }]];
    this.tips = {
      scatterGrip: { index: [-0.002, -0.038, 0.028], thumb: [-0.021, -0.036, 0.05] }, scatterPump: { thumb: [-0.034, -0.006, -0.255] },
      shell: { held: () => this.shell, alone: true, press: false, thumbInHand: [0.076, 0.041, -0.018] },
    };
  }

  addShell(kit, x, y, z, rx = 0) {
    const part = (look, radius, long, along) => kit.add(look, new THREE.CylinderGeometry(radius, radius, long, 14).translate(0, along, 0), x, y, z, rx);
    part('shell', 0.0092, 0.04, 0.008);
    part('brass', 0.0098, 0.015, -0.019);
    part('dark', 0.0075, 0.002, 0.029);
    return kit;
  }

  build() {
    const main = new Kit(this.looks), { gun } = this;
    // Body
    main.plate('metal', [[0.105, 0.036], [0.1, -0.02], [0.08, -0.03], [-0.055, -0.03], [-0.068, -0.016], [-0.068, 0.046], [0.05, 0.05], [0.085, 0.046]], 0.044);
    main.box('dark', 0.0465, 0.02, 0.058, 0, 0.026, 0.005);              // where empty shells come out
    main.box('dark', 0.022, 0.003, 0.07, 0, -0.0315, 0.01);              // where new shells go in
    for (const [z, y] of [[0.082, 0.02], [0.05, -0.014], [-0.045, -0.014]]) main.add('steel', new THREE.CylinderGeometry(0.0046, 0.0046, 0.047, 10).rotateZ(Math.PI / 2), 0, y, z);
    // Fat barrel over a tube that holds the shells
    main.pipe('metal', 0.0165, 0.4, 0, 0.026, -0.26).pipe('metal', 0.0125, 0.32, 0, -0.012, -0.22).pipe('steel', 0.0145, 0.014, 0, -0.012, -0.384);
    main.pipe('copper', 0.0175, 0.05, 0, 0.026, -0.465, 0.0245).pipe('dark', 0.0168, 0.046, 0, 0.026, -0.4665, 0.0232).ring('steel', 0.0235, 0.0028, 0, 0.026, -0.49);
    main.pipe('glow', 0.0125, 0.004, 0, 0.026, -0.488);
    for (const z of [-0.1, -0.345]) main.box('metal', 0.018, 0.05, 0.014, 0, 0.008, z);
    // A glowing coil around the back of the barrel
    main.pipe('glow', 0.0185, 0.062, 0, 0.026, -0.1);
    for (let i = 0; i < 5; i++) main.ring('copper', 0.0195, 0.0036, 0, 0.026, -0.076 - i * 0.012);
    // Sights: a notch at the back and a glowing bead at the front
    for (const x of [-0.008, 0.008]) main.box('dark', 0.007, 0.013, 0.007, x, 0.0555, 0.045);
    main.box('dark', 0.004, 0.02, 0.008, 0, 0.055, -0.44).add('bead', new THREE.SphereGeometry(0.0026, 10, 8), 0, 0.0665, -0.437);
    // Trigger and guard
    main.add('steel', new THREE.TorusGeometry(0.021, 0.003, 8, 18, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI), 0, -0.029, 0.035).box('steel', 0.0045, 0.02, 0.005, 0, -0.038, 0.04, 0.25);
    // Wood for the shoulder, and a grip
    main.plate('wood', [[0.103, 0.034], [0.1, -0.01], [0.15, -0.018], [0.215, -0.05], [0.292, -0.09], [0.305, -0.086], [0.3, 0.016], [0.2, 0.026]], 0.038);
    main.box('dark', 0.04, 0.112, 0.014, 0, -0.034, 0.31, -0.04);
    const grip = new Kit(this.looks);
    grip.box('wood', 0.031, 0.092, 0.044, 0, -0.046, 0).box('metal', 0.034, 0.006, 0.048, 0, -0.092, 0);
    const handle = grip.build();
    handle.position.set(0, -0.024, 0.078);
    handle.rotation.x = LEAN;
    // Spare shells on the left side
    main.box('dark', 0.004, 0.026, 0.1, -0.0235, 0.012, 0.012);
    for (let i = 0; i < 4; i++) this.addShell(main, -0.034, 0.01, 0.046 - i * 0.0225);

    this.pump = new Kit(this.looks).plate('wood', [[0.058, 0.0], [0.05, -0.034], [-0.05, -0.034], [-0.062, -0.022], [-0.062, 0.0]], 0.05).box('metal', 0.012, 0.006, 0.13, -0.019, 0.003, 0.05).box('metal', 0.012, 0.006, 0.13, 0.019, 0.003, 0.05).build();
    const cloth = new Kit(this.looks);
    for (let i = 0; i < 4; i++) cloth.box('cloth', 0.0535, 0.037, 0.02, 0, -0.0175, 0.032 - i * 0.021, (i % 2 ? 0.09 : -0.07), 0, (i % 3 - 1) * 0.04);
    this.wraps = cloth.build();
    this.pump.add(this.wraps);
    this.pump.position.z = -0.215;
    this.shell = this.addShell(new Kit(this.looks), 0, 0, 0).build();   // the one in Wren's hand
    this.shell.position.copy(SHELL_IN_HAND);
    this.shell.quaternion.copy(PINCH).invert().multiply(SHELL_TURN);
    this.left.add(this.shell);
    this.port = new THREE.Object3D();
    this.port.position.set(0.03, 0.028, 0.005);
    gun.add(main.build(), handle, this.pump, this.port);
  }

  fit({ metal, wood, wrap, glow }) {
    this.looks.metal.map = paint('metal', metal.paint);
    this.looks.wood.map = paint('wood', wood.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.looks.cloth.map = paint('cloth', wrap.paint);
    this.looks.glow.color.setRGB(...glow.glow);
    this.flash.material.color.setRGB(...glow.glow).multiplyScalar(2);
  }

  // Loading is split into moves: tip the gun, one shell after another, then back to the pump.
  moves(name, s, total) {
    const still = [[0, ON_PUMP], [total, ON_PUMP]], sunk = shift(TILTED, [0.004, -0.014, 0.006], [-0.05, 0, 0.05]);
    const working = pose([-0.012, 0.022, -0.02], [0.05, 0.03, -0.1]);
    const pump = s.pumpBack ? (t) => ease(t, s.pumpBack - 0.13, s.pumpBack) - ease(t, s.pumpFront - 0.13, s.pumpFront) : () => 0;
    if (name === 'pump') return { pump, left: new Path(still), gun: new Path([[0.05, REST], [s.pumpBack, working], [s.pumpFront, working], [total, REST]]) };
    if (name === 'open') return { pump, left: new Path([[0, ON_PUMP], [0.13, shift(ON_PUMP, [-0.02, -0.04, 0.03], [0, 0, 0.1], 0.3)], [total, BELT]]), gun: new Path([[0, REST], [total - 0.04, TILTED], [total, TILTED]]), shell: [total, total] };
    if (name === 'load') return {
      pump, shell: [0, s.shellIn],
      left: new Path([[0, BELT], [s.shellIn - 0.11, AT_PORT], [s.shellIn, PUSHED], [s.shellIn + 0.03, shift(PUSHED, [0, -0.004, 0], [0, 0, 0], 0.3)], [total, BELT]]),
      gun: new Path([[0, TILTED], [s.shellIn - 0.15, sunk], [s.shellIn, TILTED], [total, TILTED]]),
    };
    const back = name === 'close' ? total - 0.03 : s.pumpBack - 0.17;
    const gun = [[0, TILTED], [name === 'close' ? total : s.pumpBack - 0.1, name === 'close' ? REST : working]];
    if (name === 'closeEmpty') gun.push([s.pumpFront, working], [total, REST]);
    return { pump, left: new Path([[0, BELT], [back - 0.14, shift(ON_PUMP, [-0.025, -0.045, 0.03], [0, 0, 0.1], 0.3)], [back, ON_PUMP], [total, ON_PUMP]]), gun: new Path(gun) };
  }

  shape(weapon) {
    const { job } = weapon, path = job?.move ? this.path(job) : null, t = job?.time;
    this.settle();
    this.pump.position.z = -0.215;
    this.shell.visible = false;
    if (!path) return;
    path.gun.place(t, this.gun);
    const slide = path.pump(t) * PULL;
    this.left.close(path.left.place(t, this.left));
    this.left.position.z += slide;
    this.pump.position.z += slide;
    this.shell.visible = !!path.shell && t >= path.shell[0] && t < path.shell[1];
  }

  rest() { super.rest(); this.pump.position.z = -0.215; this.shell.visible = false; }
}
