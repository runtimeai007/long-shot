// The rifle seen in Wren's hands. Uses the model by Zsky (see CREDITS.md), repainted to look
// like an old field relic: wood grain, scratched dark metal and cloth wraps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GunModel, armTo, sideGrip } from './gun-model.js';
import { ease, Path, pose, shift } from './motion.js';
import { makeScope } from './scopes.js';
import { paint } from './paint.js';

const FILE = 'assets/Sniper Rifle by Zsky - ZkwSIy3JOV.glb';
export const SHIFT = 0.12;
export const SCALE = 0.13;                                // makes the model about 1.2 meters long

// Lays a texture along the length of the gun, because the model's own layout is for plain colors.
function layAlong(shape) {
  const at = shape.attributes.position, uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) {
    uv[i * 2] = at.getZ(i) * 0.35;
    uv[i * 2 + 1] = (at.getY(i) + at.getX(i)) * 0.9;
  }
  shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// The model is one solid piece of metal. This pulls out the loose pieces that pick() says yes to,
// so the bolt can move on its own. pick() gets the center of each piece.
function pullOut(shape, pick) {
  const at = shape.attributes.position, order = shape.index.array;
  const parent = new Map();
  const find = (k) => { while (parent.get(k) !== k) k = parent.get(k); return k; };
  const keys = Array.from({ length: at.count }, (_, i) => {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((n) => n.toFixed(4)).join();
    parent.set(key, key);
    return key;
  });
  for (let i = 0; i < order.length; i += 3) {
    const a = find(keys[order[i]]);
    parent.set(find(keys[order[i + 1]]), a);
    parent.set(find(keys[order[i + 2]]), a);
  }
  const boxes = new Map(), spot = new THREE.Vector3();
  keys.forEach((key, i) => {
    const root = find(key);
    if (!boxes.has(root)) boxes.set(root, new THREE.Box3());
    boxes.get(root).expandByPoint(spot.fromBufferAttribute(at, i));
  });
  const wanted = new Set([...boxes].filter(([, box]) => pick(box.getCenter(new THREE.Vector3()))).map(([root]) => root));
  const stay = [], leave = [];
  for (let i = 0; i < order.length; i += 3) (wanted.has(find(keys[order[i]])) ? leave : stay).push(...order.slice(i, i + 3));
  const pulled = shape.clone();
  pulled.setIndex(leave);
  shape.setIndex(stay);
  return pulled;
}

// Places on the gun, in meters
export const BOLT_AXIS = new THREE.Vector3(-0.005, 0.08, 0);          // in the model's own units
const BOLT_TRAVEL = 0.72, BOLT_LIFT = 1.05;
const FRONT_GRIP = pose([-0.0032, -0.0575, -0.1212], [0, 0.6, 0.25], 1, 'rifleFront');                  // left hand, holding the wood
const REAR_GRIP = pose([0.0329, -0.0799, 0.2789], sideGrip('right', -0.15, 0.05, 0.25), 1, 'rifleGrip');                 // right hand, by the trigger
const MAG_HOLD = pose([-0.0028, -0.1025, 0.1144], [0, 0.5, 0.2], 1, 'rifleMag');                     // left hand, holding the magazine
const MAG_HOME = pose([0, 0, 0.112]);
const POUCH = pose([-0.24, -0.46, 0.27], [0.1, 0.3, 0.55]);    // at Wren's belt, out of sight
const REST = pose([0, 0, 0]);
// The right hand on the knob of the bolt: how it turns (up: 0 to 1), and where the knob is in the hand
const KNOB_IN_HAND = new THREE.Vector3(-0.052, 0.024, -0.03), LEVEL = sideGrip('right', 0, 0, 0.35), ALONG = new THREE.Vector3(0, 0, 1);
const onKnob = (knob, up) => { const turn = new THREE.Quaternion().setFromAxisAngle(ALONG, 0.55 - up * 0.5).multiply(LEVEL); return pose(knob.clone().sub(KNOB_IN_HAND.clone().applyQuaternion(turn)), turn, 1, 'bolt'); };

export class RifleModel extends GunModel {
  // other: numbers that are different for a gun with the same moves
  constructor(camera, other = {}) {
    super(camera, {
      hip: [0.16, -0.185, -0.46], eye: [0, -0.105, -0.3], drop: 0.42, kick: [0.09, 0.09], calm: 9,
      left: FRONT_GRIP, right: REAR_GRIP, leftArm: armTo(-0.5, -0.62, 0.6), rightArm: armTo(0.5, -0.75, 0.5),
      flash: [0, 0, -0.68, 0.05, [8, 4.5, 1.8]], ...other,
    });
    this.jolts = {
      boltUp: [0, 0, 0, 0, 0, 1.5], boltBack: [0, 0, 0.75, 1.5, 0, 0.3], boltForward: [0, 0, -0.75, -1.1, 0, 0], boltDown: [0, -0.22, 0, 0, 0, -1.8],
      magOut: [0, -0.3, 0.1, -0.9, 0, 0.5], magIn: [0.05, 0.55, -0.15, 1.9, 0, -0.8], magTap: [0, 0.6, 0, 1.6, 0, 0.5],
    };

    this.scopes = {};
    this.wraps = new THREE.Group();
    this.bolt = new THREE.Group();
    this.knob = new THREE.Object3D();                // follows the bolt handle, for the right hand
    this.build();

    // For tools/fit-hands.mjs. grabs: more things a hand holds. tips: where the thumb and the trigger finger go
    this.grabs = [['left', MAG_HOLD], ['right', () => { this.holder.updateWorldMatrix(true, true); return onKnob(this.gun.worldToLocal(this.knob.getWorldPosition(new THREE.Vector3())), 0); }]];
    this.tips = {
      rifleFront: { thumb: [-0.03, -0.014, -0.16] }, rifleGrip: { index: [-0.002, -0.055, 0.186], thumb: [0.024, -0.035, 0.225] },
      rifleMag: { thumb: [-0.024, -0.062, 0.085] }, bolt: { press: false, thumb: [0.036, -0.004, 0.19] },
    };
    this.port = new THREE.Object3D();                // where empty cases fly out
    this.port.position.set(0.02, 0.018, 0.105);
    this.gun.add(this.port);
  }

  // The shape of this gun. The Longbow has its own.
  build() {
    this.metal = new THREE.MeshStandardMaterial({ map: paint('metal', '#33383e'), roughness: 0.5, metalness: 0.35 });
    this.brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.5 });
    this.wood = new THREE.MeshStandardMaterial({ map: paint('wood', '#6e4325'), roughness: 0.65 });
    this.cloth = new THREE.MeshStandardMaterial({ map: paint('cloth', '#8c7c5e'), roughness: 1 });
    this.scopes = { field: new THREE.Group(), quick: makeScope('quick', this.metal), long: makeScope('long', this.metal) };
    const looks = {
      Green_Sniper_02: this.wood,
      Black_Sniper02: this.metal,
      Silver_Sniper02: new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.35, metalness: 0.4 }),
    };
    this.magazine = this.makeMagazine();
    this.gun.add(this.magazine, this.wraps, ...Object.values(this.scopes));
    this.addWraps();
    this.sock = this.makeSock();
    this.gun.add(this.sock);

    new GLTFLoader().load(encodeURI(FILE), ({ scene }) => {
      const parts = [];
      scene.traverse((part) => { if (part.isMesh) parts.push(part); });
      for (const part of parts) {
        layAlong(part.geometry);
        const isMetal = part.material.name === 'Black_Sniper02';
        part.material = looks[part.material.name] || this.metal;
        if (!isMetal) continue;
        // The bolt handle, its knob and the back end of the bolt
        const bolt = pullOut(part.geometry, (c) => c.z > 0.3 && c.z < 0.85 && c.y > -0.2 && c.y < 0.2);
        pullOut(part.geometry, (c) => c.z > -0.2 && c.z < 0.1 && c.y < -0.4);   // replaced by our own magazine
        const scope = new THREE.Mesh(pullOut(part.geometry, (c) => c.y > 0.25), this.metal);   // so it can be swapped
        scope.scale.setScalar(SCALE);
        scope.position.z = SHIFT;
        this.scopes.field.add(scope);
        const mesh = new THREE.Mesh(bolt, new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.45 }));
        mesh.position.copy(BOLT_AXIS).negate();
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12).rotateX(Math.PI / 2), mesh.material);
        rod.position.z = 0.02;                       // the shaft that shows when the bolt is open
        this.knob.position.set(0.315, -0.24, 0.42);
        this.bolt.add(mesh, rod, this.knob);
        this.bolt.position.copy(BOLT_AXIS);
        scene.add(this.bolt);
      }
      scene.scale.setScalar(SCALE);
      scene.position.set(0, 0, SHIFT);
      this.gun.add(scene);
      this.loaded = true;
    }, undefined, () => {                            // a missing file should not stop the game
      const plain = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 1.1), looks.Green_Sniper_02);
      plain.position.z = -0.2;
      this.gun.add(plain);
    });
  }

  // A steel box with a few brass rounds showing at the top.
  makeMagazine() {
    const group = new THREE.Group();
    const add = (shape, look, x, y, z, rx = 0) => {
      const mesh = new THREE.Mesh(shape, look);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rx;
      group.add(mesh);
      return mesh;
    };
    add(new THREE.BoxGeometry(0.023, 0.078, 0.074), this.metal, 0, -0.05, 0);
    add(new THREE.BoxGeometry(0.027, 0.007, 0.08), this.metal, 0, -0.09, 0);
    for (const y of [-0.035, -0.05, -0.065]) add(new THREE.BoxGeometry(0.025, 0.004, 0.06), this.metal, 0, y, 0);
    this.rounds = new THREE.Group();
    for (const [x, y] of [[0.004, -0.007], [-0.004, -0.012]]) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.006, 0.05, 10), this.brass);
      shell.rotation.x = -Math.PI / 2;
      shell.position.set(x, y, 0.009);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0048, 0.019, 10), this.metal);
      tip.rotation.x = -Math.PI / 2;
      tip.position.set(x, y, -0.025);
      this.rounds.add(shell, tip);
    }
    group.add(this.rounds);
    group.position.fromArray(MAG_HOME.at);
    return group;
  }

  // Juno's sock, which keeps the rifle quiet in Mission 3. It hangs down a little at the end.
  makeSock() {
    const sock = new THREE.Group(), look = (color) => new THREE.MeshStandardMaterial({ map: paint('cloth', color), roughness: 1 }), red = look('#b03a26'), white = look('#d9cdb2');
    const add = (shape, material, y, z, tip = 0) => { const mesh = new THREE.Mesh(shape.rotateX(Math.PI / 2 + tip), material); mesh.position.set(0, y, z); sock.add(mesh); };
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.0165 + i * 0.0006, 0.0165 + i * 0.0006, 0.0225, 14), i % 2 ? white : red, 0, -0.57 - i * 0.0215);
    add(new THREE.SphereGeometry(0.0205, 14, 10).scale(1, 1.3, 1), red, -0.003, -0.7, 0.35);
    add(new THREE.TorusGeometry(0.0165, 0.0032, 8, 18), white, 0, -0.56, -Math.PI / 2);
    sock.position.y = 0;
    sock.visible = false;
    return sock;
  }

  addWraps() {
    const band = new THREE.BoxGeometry(0.047, 0.052, 0.026);
    for (let i = 0; i < 4; i++) {
      const wrap = new THREE.Mesh(band, this.cloth);
      wrap.position.set(0, -0.022, -0.115 - i * 0.025);
      wrap.rotation.set(0.12 * (i % 2 ? 1 : -1), 0, (i % 3 - 1) * 0.05);
      this.wraps.add(wrap);
    }
  }

  // Puts the chosen scope and looks on.
  fit({ scope, wrap, wood, metal }) {
    for (const [id, group] of Object.entries(this.scopes)) group.visible = id === scope.id;
    this.wood.map = paint('wood', wood.paint);
    this.metal.map = paint('metal', metal.paint);
    this.wraps.visible = !!wrap.paint;
    if (wrap.paint) this.cloth.map = paint('cloth', wrap.paint);
  }

  rest() {
    super.rest();
    this.bolt.rotation.z = this.bolt.position.z = 0;
    this.magazine.position.fromArray(MAG_HOME.at);
    this.magazine.quaternion.identity();
    this.rounds.visible = true;
  }

  // The left hand takes the magazine out, puts it away, and brings a full one.
  moves(name, s, total) {
    if (!s.magOut) return null;
    const { magOut: out, pouch, magIn, magTap: tap } = s, hold = MAG_HOLD;
    const tilted = pose([-0.075, 0.11, -0.12], [0.34, -0.12, -0.85]);
    const hooked = shift(hold, [0, -0.034, -0.016], [0.24, 0, 0]);   // the front edge goes in first, then it swings up
    return {
      left: new Path([
        [out - 0.52, FRONT_GRIP], [out - 0.4, shift(FRONT_GRIP, [-0.012, -0.03, 0.02], [0, 0, 0.1], 0.35)],
        [out - 0.24, shift(hold, [-0.02, -0.045, -0.04], [0, 0, 0.15], 0.25)], [out - 0.1, { ...hold, grip: 0.8 }], [out, hold],
        [out + 0.13, hooked], [out + 0.3, shift(hold, [-0.035, -0.13, 0.01], [0.3, 0, 0.12])],
        [pouch - 0.07, POUCH], [pouch + 0.07, POUCH],
        [magIn - 0.36, shift(hold, [-0.06, -0.17, 0.03], [0.34, 0, 0.16])], [magIn - 0.17, shift(hold, [-0.004, -0.052, -0.022], [0.26, 0, 0])],
        [magIn - 0.1, hooked], [magIn, hold],
        [magIn + 0.06, hold], [tap - 0.1, shift(hold, [0, -0.055, 0], [0, 0, 0], 0.15)], [tap, shift(hold, [0, -0.014, 0], [0, 0, 0], 0.2)],
        [tap + 0.07, shift(hold, [-0.004, -0.034, -0.01], [0, 0, 0], 0.25)], [tap + 0.25, shift(FRONT_GRIP, [-0.012, -0.045, 0.03], [0, 0, 0.1], 0.3)],
        [Math.min(tap + 0.46, total), FRONT_GRIP],
      ]),
      // One hand cannot hold a heavy rifle quite still: it sinks, then gets lifted to meet the magazine.
      gun: new Path([
        [out - 0.52, REST], [out - 0.1, tilted], [out + 0.12, shift(tilted, [0, 0.006, 0], [0, 0, 0.03])], [pouch + 0.1, shift(tilted, [0.006, -0.028, 0.01], [-0.07, 0.03, 0.1])],
        [magIn - 0.12, shift(tilted, [0, 0.008, 0], [0.04, 0, -0.03])], [tap, tilted], [tap + 0.1, tilted], [Math.min(tap + 0.52, total), REST],
      ]),
      held: [out, magIn], swap: pouch,
    };
  }

  // How far the bolt is lifted and pulled, and how much the right hand is on it, from 0 to 1
  boltWork(job) {
    const s = job?.steps;
    if (!s?.boltUp) return { lift: 0, slide: 0, on: 0 };
    const t = job.time;
    let on = ease(t, s.boltUp - 0.3, s.boltUp - 0.1) - ease(t, s.boltDown + 0.03, s.boltDown + 0.25);
    // During a reload the hand leaves the open bolt, then comes back to close it.
    if (s.magOut) on -= ease(t, s.boltBack + 0.05, s.boltBack + 0.32) - ease(t, s.boltForward - 0.48, s.boltForward - 0.18);
    return {
      lift: ease(t, s.boltUp - 0.12, s.boltUp) - ease(t, s.boltDown - 0.12, s.boltDown),
      slide: ease(t, s.boltBack - 0.14, s.boltBack) - ease(t, s.boltForward - 0.13, s.boltForward), on,
    };
  }

  shape(weapon, up) {
    const { job } = weapon, path = job && this.path(job), t = job?.time, { gun, magazine } = this;
    this.settle();
    magazine.position.fromArray(MAG_HOME.at);
    magazine.quaternion.identity();
    this.rounds.visible = true;
    if (path) {
      path.gun.place(t, gun);
      this.left.close(path.left.place(t, this.left));
      if (t > path.held[0] && t < path.held[1]) GunModel.carry(this.left, magazine, MAG_HOLD, MAG_HOME);
      this.rounds.visible = job.move === 'reload' || t > path.swap;
    }

    // Working the bolt: the rifle leans over and comes back a little
    const { lift, slide, on } = this.boltWork(job), low = on * (1 - up);
    this.bolt.rotation.z = lift * BOLT_LIFT;
    this.bolt.position.z = slide * BOLT_TRAVEL;
    gun.position.x -= low * 0.03;
    gun.position.y += low * 0.075;
    gun.position.z -= low * 0.13;
    gun.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(low * -0.05, 0, low * 0.3)));

    // The right hand swings out around the stock to the bolt handle, and moves with it.
    if (on > 0) {
      this.holder.updateWorldMatrix(true, true);
      const knob = gun.worldToLocal(this.knob.getWorldPosition(new THREE.Vector3())), between = 4 * on * (1 - on);
      const { at, turn } = onKnob(knob, lift);
      this.right.position.lerp(knob.fromArray(at), on);
      this.right.position.x += between * 0.028;
      this.right.position.y += between * 0.012;
      this.right.quaternion.slerp(turn, on);
      this.right.hold(REAR_GRIP.hold, 'bolt', on);
      this.right.close(1 - between * 0.65);
    }
  }
}
