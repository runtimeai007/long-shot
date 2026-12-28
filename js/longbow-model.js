// The Longbow: a very long, heavy rifle that Juno built. It is made of simple shapes, in meters.
// Wren holds it like the Surveyor, so both share their moves.
import * as THREE from 'three';
import { Kit, makeLooks } from './gun-kit.js';
import { paint } from './paint.js';
import { BOLT_AXIS, RifleModel, SCALE, SHIFT } from './rifle-model.js';

export class LongbowModel extends RifleModel {
  constructor(camera) {
    super(camera, { hip: [0.17, -0.2, -0.4], drop: 0.5, kick: [0.13, 0.15], calm: 6, flash: [0, 0.01, -1.06, 0.085, [9, 4.6, 1.6]] });
    for (const jolt of Object.values(this.jolts)) for (let i = 0; i < 6; i++) jolt[i] *= 1.3;
  }

  build() {
    const looks = this.looks = makeLooks(), k = new Kit(looks);
    Object.assign(this, { metal: looks.metal, wood: looks.wood, cloth: looks.cloth, brass: new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.5 }) });
    looks.glass = new THREE.MeshStandardMaterial({ color: 0x1b3a5c, roughness: 0.08, metalness: 0.9 });
    looks.orange = new THREE.MeshStandardMaterial({ color: 0xc8551c, roughness: 0.6 });

    // Barrel: thick at the back, with grooves, a wooden guard below and a big brake at the end
    k.pipe('metal', 0.019, 0.34, 0, 0.011, -0.14, 0.0165);
    k.pipe('metal', 0.0145, 0.62, 0, 0.011, -0.61, 0.0115);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box('dark', 0.0035, 0.004, 0.42, Math.sin(a) * 0.0135, 0.011 + Math.cos(a) * 0.0135, -0.58, 0, 0, -a); }
    k.pipe('steel', 0.019, 0.02, 0, 0.011, -0.33);
    for (const [z, r] of [[-0.93, 0.02], [-0.965, 0.026], [-1, 0.026], [-1.035, 0.022]]) k.box('metal', r * 2, r * 1.5, 0.02, 0, 0.011, z);
    k.pipe('dark', 0.011, 0.13, 0, 0.011, -0.98);
    k.box('metal', 0.034, 0.006, 0.11, 0, 0.031, -0.985); k.box('metal', 0.034, 0.006, 0.11, 0, -0.009, -0.985);

    // Body: the metal box around the bolt, with an opening on the right
    k.box('metal', 0.034, 0.034, 0.19, 0, 0.012, 0.115);
    k.box('dark', 0.004, 0.016, 0.075, 0.0165, 0.018, 0.1);
    k.pipe('steel', 0.0095, 0.07, 0.009, 0.018, 0.1);
    k.box('metal', 0.03, 0.02, 0.1, 0, 0.004, 0.24);
    k.box('steel', 0.036, 0.004, 0.09, 0, -0.045, 0.112);      // around the magazine

    // Wood: one long piece, just like the Surveyor where the hands are
    k.plate('wood', [[-0.42, 0.004], [-0.4, -0.03], [-0.37, -0.047], [-0.06, -0.05], [0.0, -0.043], [0.2, -0.046], [0.232, -0.05], [0.24, -0.122], [0.29, -0.132], [0.318, -0.118], [0.322, -0.082], [0.36, -0.068], [0.42, -0.075], [0.45, -0.1], [0.58, -0.128],
      [0.58, 0.004], [0.4, 0.008], [0.35, -0.014], [0.3, -0.01], [0.2, 0.002], [0, 0.004]], 0.046, 0, 0.006);
    k.box('dark', 0.052, 0.128, 0.022, 0, -0.061, 0.592);       // rubber against the shoulder
    k.box('cloth', 0.054, 0.05, 0.13, 0, 0.004, 0.475); for (const z of [0.425, 0.475, 0.525]) k.box('dark', 0.056, 0.052, 0.008, 0, 0.004, z);   // a soft pad for the cheek
    k.box('orange', 0.0475, 0.012, 0.09, 0, -0.012, -0.36); k.box('orange', 0.0475, 0.012, 0.03, 0, -0.012, -0.28);
    // Trigger
    k.ring('metal', 0.021, 0.0028, 0, -0.066, 0.196, 0, Math.PI / 2); k.box('steel', 0.006, 0.024, 0.006, 0, -0.06, 0.19, 0.25);
    // Two legs, folded forward
    k.box('metal', 0.05, 0.018, 0.03, 0, -0.055, -0.375);
    for (const s of [-1, 1]) { k.box('metal', 0.009, 0.009, 0.3, s * 0.024, -0.052, -0.54, 0.04, s * -0.03); k.pipe('dark', 0.0085, 0.024, s * 0.029, -0.046, -0.7); k.box('copper', 0.011, 0.011, 0.03, s * 0.0235, -0.056, -0.45, 0.04); }

    // Scope: a big one, on two rings
    const y = 0.074;
    k.pipe('metal', 0.0165, 0.24, 0, y, 0.12);
    k.pipe('metal', 0.0165, 0.07, 0, y, -0.035, 0.033); k.pipe('metal', 0.033, 0.1, 0, y, -0.12); k.pipe('steel', 0.0345, 0.012, 0, y, -0.165);
    k.pipe('metal', 0.0245, 0.075, 0, y, 0.275, 0.0165); k.pipe('dark', 0.0255, 0.03, 0, y, 0.32);
    k.pipe('glass', 0.03, 0.002, 0, y, -0.171); k.pipe('glass', 0.021, 0.002, 0, y, 0.336);
    k.box('metal', 0.026, 0.012, 0.3, 0, 0.036, 0.09);
    for (const z of [0.02, 0.2]) { k.pipe('steel', 0.021, 0.022, 0, y, z); k.box('steel', 0.03, 0.034, 0.02, 0, 0.05, z); }
    k.add('copper', new THREE.CylinderGeometry(0.013, 0.013, 0.02, 16), 0, y + 0.024, 0.11); k.add('copper', new THREE.CylinderGeometry(0.013, 0.013, 0.02, 16).rotateZ(Math.PI / 2), 0.025, y, 0.11);
    k.box('metal', 0.028, 0.028, 0.034, 0, y, 0.11);
    this.gun.add(k.build());

    // The bolt moves in the same units as the one of the Surveyor.
    const b = new Kit(looks), mover = new THREE.Group(), inner = new THREE.Group();
    b.pipe('steel', 0.0105, 0.15, 0, 0, 0.03); b.pipe('metal', 0.014, 0.035, 0, 0, 0.115);
    b.add('steel', new THREE.CylinderGeometry(0.0042, 0.0055, 0.045, 10), 0.021, -0.0165, 0.055, 0, 0, -0.92 + Math.PI);
    b.add('orange', new THREE.SphereGeometry(0.0125, 14, 10), 0.041, -0.0312, 0.0546);
    inner.add(b.build());
    inner.scale.setScalar(1 / SCALE);
    this.knob.position.set(0.315, -0.24, 0.42);
    this.bolt.add(inner, this.knob);
    this.bolt.position.copy(BOLT_AXIS);
    mover.scale.setScalar(SCALE);
    mover.position.z = SHIFT;
    mover.add(this.bolt);

    this.magazine = this.makeMagazine();
    this.gun.add(mover, this.magazine, this.wraps);
    const wraps = new Kit(looks);
    for (let i = 0; i < 5; i++) wraps.box('cloth', 0.0495, 0.054, 0.026, 0, -0.023, -0.1 - i * 0.026, 0.12 * (i % 2 ? 1 : -1), 0, (i % 3 - 1) * 0.05);
    this.wraps.add(wraps.build());
    this.loaded = true;
  }

  fit({ wrap, wood, metal }) {
    this.wood.map = paint('wood', wood.paint);
    this.metal.map = paint('metal', metal.paint);
    this.wraps.visible = !!wrap.paint;
    this.cloth.map = paint('cloth', wrap.paint || '#2b2f33');
  }
}
