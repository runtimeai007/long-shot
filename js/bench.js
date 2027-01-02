// The workbench in 3D: a gun on a stand under a lamp, which can be turned around.
import * as THREE from 'three';
import { paint } from './paint.js';

const TABLE = -0.24;
// Where to look for each slot: [along the gun, height, distance]
const VIEWS = {
  surveyor: { all: [-0.04, 0, 1.75], scope: [0.06, 0.05, 0.95], reticle: [0.12, 0.06, 0.85], wrap: [-0.13, 0, 0.85], wood: [0.18, -0.03, 1.2], metal: [-0.12, 0, 1.5] },
  carbine: { all: [-0.1, -0.01, 1.2], glow: [-0.2, 0.03, 0.75], wrap: [-0.12, -0.01, 0.95], wood: [0.02, -0.02, 1.05], metal: [-0.1, 0, 1] },
  longbow: { all: [-0.2, 0, 2.15], wrap: [-0.16, 0, 0.95], wood: [0.12, -0.03, 1.3], metal: [-0.25, 0, 1.75] },
  scatter: { all: [-0.09, -0.01, 1.2], glow: [-0.2, 0.02, 0.85], wrap: [-0.2, -0.01, 0.8], wood: [0.02, -0.02, 1.05], metal: [-0.1, 0, 1] },
  arc: { all: [-0.1, 0.01, 1.2], glow: [-0.3, 0.03, 0.8], wrap: [-0.2, -0.01, 0.8], wood: [0.05, -0.01, 1.05], metal: [-0.05, 0.01, 1] },
  rail: { all: [-0.16, 0.02, 1.75], glow: [-0.3, 0.03, 0.95], wrap: [-0.2, -0.01, 0.8], wood: [0.02, -0.02, 1.1], metal: [-0.25, 0.02, 1.35] },
  spark: { all: [-0.06, -0.02, 0.62], glow: [-0.08, 0.01, 0.5], wrap: [0.02, -0.04, 0.46], metal: [-0.05, 0, 0.5] },
};
const START_TURN = 0.42, START_TIP = 0.16;

export class Bench {
  constructor(environment) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0c0d);
    this.scene.environment = environment;
    this.scene.environmentIntensity = 0.5;
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.02, 20);
    this.scene.add(this.camera);
    this.turn = START_TURN;
    this.tip = START_TIP;
    this.look = new THREE.Vector3();
    this.goal = this.look.clone();
    this.pivot = new THREE.Group();                // turns with the right stick
    this.mount = new THREE.Group();                // the stand and the gun on it
    this.scene.add(this.pivot);
    this.pivot.add(this.mount);
    this.furnish();
  }

  furnish() {
    const add = (shape, look, x, y, z) => {
      const mesh = new THREE.Mesh(shape, look);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);
      return mesh;
    };
    const planks = paint('wood', '#4a3020').clone(), steel = paint('metal', '#2b2f33').clone();
    planks.repeat.set(1.6, 1);
    steel.repeat.set(2, 2);
    const wood = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.8 });
    const wall = new THREE.MeshStandardMaterial({ map: steel, roughness: 0.75, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.5, metalness: 0.5 });
    for (let i = -3; i < 5; i++) add(new THREE.BoxGeometry(4, 0.05, 0.296), wood, i % 2 ? 0.4 : -0.3, TABLE - 0.025, 0.5 - i * 0.3);
    add(new THREE.PlaneGeometry(5, 2.4), wall, 0, 0.7, -0.95);
    this.mount.add(add(new THREE.CylinderGeometry(0.011, 0.016, -TABLE - 0.03, 16), dark, 0, TABLE / 2 - 0.015, -0.05),
      add(new THREE.CylinderGeometry(0.085, 0.095, 0.012, 28), dark, 0, TABLE + 0.006, -0.05));
    // Things lying around: a tin, an oil bottle, a rag and a few shells
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 24), wall, 0.78, TABLE + 0.05, -0.34);
    add(new THREE.CylinderGeometry(0.028, 0.032, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x9c3d22, roughness: 0.4 }), 0.62, TABLE + 0.06, -0.5);
    add(new THREE.ConeGeometry(0.02, 0.07, 16), dark, 0.62, TABLE + 0.155, -0.5);
    add(new THREE.BoxGeometry(0.3, 0.008, 0.2), new THREE.MeshStandardMaterial({ map: paint('cloth', '#7a3a26'), roughness: 1 }), 0.5, TABLE + 0.004, 0.22).rotation.y = 0.4;
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.6 });
    for (const [x, z, turn] of [[0.38, 0.12, 0.3], [0.45, 0.19, 1.2], [0.36, 0.25, 2.1]]) {
      const shell = add(new THREE.CylinderGeometry(0.009, 0.01, 0.075, 14), brass, x, TABLE + 0.018, z);
      shell.rotation.set(0, turn, Math.PI / 2);
    }

    const lamp = new THREE.SpotLight(0xffd9a8, 26, 6, 0.72, 0.6, 1.6);
    lamp.position.set(-0.35, 1.35, 0.75);
    lamp.target.position.set(0.05, -0.05, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.camera.near = 0.4;
    lamp.shadow.camera.far = 3;
    lamp.shadow.bias = -0.0004;
    lamp.shadow.normalBias = 0.004;
    const back = new THREE.PointLight(0x6fb4ff, 1.6, 4);
    back.position.set(0.9, 0.5, -0.6);
    this.scene.add(lamp, lamp.target, back, new THREE.HemisphereLight(0x8fa3b8, 0x2a1d14, 0.7));
  }

  // Borrows a gun from Wren's hands. It must be given back with close().
  open(id, model) {
    this.close();
    this.id = id;
    this.model = model;
    for (const hand of model.hands) hand.visible = false;
    model.rest();
    model.gun.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = !part.material.isMeshBasicMaterial; });
    this.mount.add(model.gun);
    this.turn = START_TURN;
    this.tip = START_TIP;
    this.focus('all');
    this.look.copy(this.goal);
  }
  close() {
    const { model } = this;
    if (!model) return;
    for (const hand of model.hands) hand.visible = true;
    model.gun.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = false; });
    model.holder.add(model.gun);
    this.model = null;
  }

  focus(slot) { this.goal.set(...(VIEWS[this.id][slot] || VIEWS[this.id].all)); }
  rotate(turn, tip) {
    this.turn += turn;
    this.tip = THREE.MathUtils.clamp(this.tip + tip, -0.25, 1.2);
  }

  update(dt, aspect) {
    this.look.lerp(this.goal, 1 - Math.exp(-dt * 6));
    const [along, height, far] = this.look.toArray();
    // It turns around the point being looked at. The gun's right side faces the player at first.
    this.pivot.rotation.set(0, this.turn - Math.PI / 2, 0);
    this.mount.position.z = -along;
    this.camera.position.set(0, height + Math.sin(this.tip) * far, Math.cos(this.tip) * far);
    this.camera.lookAt(0, height, 0);
    this.camera.aspect = aspect;
    // The left third of the screen is covered by the menu, and the note is at the bottom.
    this.camera.setViewOffset(aspect, 1, -aspect * 0.18, 0.1, aspect, 1);
    this.camera.updateProjectionMatrix();
  }
}
