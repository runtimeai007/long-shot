// The rifle seen in Wren's hands. Uses the model by Zsky (see CREDITS.md), repainted to look
// like an old field relic: wood grain, scratched dark metal and cloth wraps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHand } from './hands.js';

const FILE = 'assets/Sniper Rifle by Zsky - ZkwSIy3JOV.glb';
const SHIFT = 0.12;
const SCALE = 0.13;                                // makes the model about 1.2 meters long
const HIP = new THREE.Vector3(0.16, -0.185, -0.46);
const EYE = new THREE.Vector3(0, -0.105, -0.3);

function paint(base, strokes) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 128);
  strokes(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

const wood = () => paint('#6e4325', (ctx) => {
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = i % 3 ? `rgba(38,18,8,${0.12 + Math.random() * 0.25})` : `rgba(190,125,70,${0.1 + Math.random() * 0.2})`;
    ctx.lineWidth = 0.6 + Math.random() * 2;
    const y = Math.random() * 128, bend = (Math.random() - 0.5) * 12;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(170, y + bend, 340, y - bend, 512, y); ctx.stroke();
  }
});
const metal = () => paint('#33383e', (ctx) => {
  for (let i = 0; i < 120; i++) {
    ctx.strokeStyle = Math.random() > 0.35 ? `rgba(175,185,195,${Math.random() * 0.3})` : `rgba(110,65,35,${Math.random() * 0.4})`;
    ctx.lineWidth = 0.5 + Math.random();
    const x = Math.random() * 512, y = Math.random() * 128, long = 4 + Math.random() * 34;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + long, y + (Math.random() - 0.5) * 8); ctx.stroke();
  }
});
const cloth = () => paint('#8c7c5e', (ctx) => {
  for (let x = 0; x < 512; x += 4) { ctx.fillStyle = `rgba(40,30,20,${0.08 + Math.random() * 0.18})`; ctx.fillRect(x, 0, 2, 128); }
  for (let y = 0; y < 128; y += 4) { ctx.fillStyle = `rgba(230,215,180,${Math.random() * 0.18})`; ctx.fillRect(0, y, 512, 2); }
});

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

// Eases from 0 to 1 between two times.
const ease = (t, from, to) => THREE.MathUtils.smoothstep(t, from, to);

// Places on the gun, in meters
const BOLT_AXIS = new THREE.Vector3(-0.005, 0.08, 0);          // in the model's own units
const BOLT_TRAVEL = 0.72, BOLT_LIFT = 1.05;
const FRONT_GRIP = new THREE.Vector3(0, -0.055, -0.045);       // left hand, holding the wood
const REAR_GRIP = new THREE.Vector3(0.006, -0.075, 0.29);      // right hand, by the trigger
const MAG_HOLD = new THREE.Vector3(0, -0.098, 0.112);          // left hand, holding the magazine
const MAG_BELOW = new THREE.Vector3(-0.01, -0.12, 0.015);      // just clear of the rifle
const MAG_POUCH = new THREE.Vector3(-0.22, -0.42, 0.2);        // at Wren's belt, out of sight

// Which way each arm runs from the hand: down, back and out to its own side
const armTo = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(x, y, z).normalize());
const LEFT_ARM = armTo(-0.5, -0.62, 0.6), RIGHT_ARM = armTo(0.5, -0.75, 0.5);

export class RifleModel {
  constructor(camera) {
    this.holder = new THREE.Group();
    this.holder.position.copy(HIP);
    this.gun = new THREE.Group();
    this.holder.add(this.gun);
    camera.add(this.holder);
    this.walk = 0;
    this.back = 0;

    this.metal = new THREE.MeshStandardMaterial({ map: metal(), roughness: 0.5, metalness: 0.35 });
    this.brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.5 });
    const looks = {
      Green_Sniper_02: new THREE.MeshStandardMaterial({ map: wood(), roughness: 0.65 }),
      Black_Sniper02: this.metal,
      Silver_Sniper02: new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.35, metalness: 0.4 }),
    };
    this.bolt = new THREE.Group();
    this.knob = new THREE.Object3D();                // follows the bolt handle, for the right hand
    this.magazine = this.makeMagazine();
    this.left = makeHand('left');
    this.right = makeHand('right');
    this.gun.add(this.left, this.right, this.magazine);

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
      this.addWraps();
      this.loaded = true;
    }, undefined, () => {                            // a missing file should not stop the game
      const plain = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 1.1), looks.Green_Sniper_02);
      plain.position.z = -0.2;
      this.gun.add(plain);
    });

    this.flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 4.5, 1.8), transparent: true }));
    this.flash.position.set(0, 0, -0.68);
    this.flash.visible = false;
    this.flashTime = 0;
    this.gun.add(this.flash);
    this.port = new THREE.Object3D();                // where empty cases fly out
    this.port.position.set(0.02, 0.018, 0.105);
    this.gun.add(this.port);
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
    this.magHome = new THREE.Vector3(0, 0, 0.112);
    group.position.copy(this.magHome);
    return group;
  }

  addWraps() {
    const look = new THREE.MeshStandardMaterial({ map: cloth(), roughness: 1 });
    const band = new THREE.BoxGeometry(0.047, 0.052, 0.026);
    for (let i = 0; i < 4; i++) {
      const wrap = new THREE.Mesh(band, look);
      wrap.position.set(0, -0.022, -0.115 - i * 0.025);
      wrap.rotation.set(0.12 * (i % 2 ? 1 : -1), 0, (i % 3 - 1) * 0.05);
      this.gun.add(wrap);
    }
  }

  fire() { this.back = 1; this.flashTime = 0.05; }

  // Where the empty case starts, and how fast it leaves: out to the right, up and a little back.
  casingPath() {
    this.holder.updateWorldMatrix(true, true);
    const turn = this.holder.getWorldQuaternion(new THREE.Quaternion());
    return {
      from: this.port.getWorldPosition(new THREE.Vector3()),
      vel: new THREE.Vector3(1.5 + Math.random() * 0.5, 1.5 + Math.random() * 0.4, 0.3).applyQuaternion(turn),
    };
  }

  // Turns an arm to come from the shoulder, however the hand and rifle are turned.
  aimArm(hand, direction) {
    const turned = this.gun.quaternion.clone().multiply(hand.quaternion).invert();
    hand.arm.quaternion.copy(turned.multiply(direction));
  }

  // How far along each part of the hand work is, from 0 to 1, worked out from the step times.
  pose(job) {
    const p = { lift: 0, slide: 0, onBolt: 0, magOpen: 0, magFar: 0, onMag: 0, tilt: 0, tap: 0, fresh: true };
    if (!job) return p;
    const t = job.time, s = job.steps;
    if (s.boltUp) {
      p.lift = ease(t, s.boltUp - 0.12, s.boltUp) - ease(t, s.boltDown - 0.12, s.boltDown);
      p.slide = ease(t, s.boltBack - 0.14, s.boltBack) - ease(t, s.boltForward - 0.13, s.boltForward);
      p.onBolt = ease(t, s.boltUp - 0.3, s.boltUp - 0.1) - ease(t, s.boltDown + 0.03, s.boltDown + 0.25);
      // During a reload the hand leaves the open bolt, then comes back to close it.
      if (s.magOut) p.onBolt -= ease(t, s.boltBack + 0.05, s.boltBack + 0.3) - ease(t, s.boltForward - 0.45, s.boltForward - 0.18);
    }
    if (s.magOut) {
      p.tilt = ease(t, s.magOut - 0.5, s.magOut - 0.1) - ease(t, s.magTap + 0.05, s.magTap + 0.45);
      p.onMag = ease(t, s.magOut - 0.4, s.magOut - 0.1) - ease(t, s.magTap + 0.08, s.magTap + 0.45);
      p.magOpen = ease(t, s.magOut - 0.03, s.magOut + 0.2) - ease(t, s.magIn - 0.17, s.magIn);
      p.magFar = ease(t, s.magOut + 0.14, s.magOut + 0.5) - ease(t, s.magIn - 0.65, s.magIn - 0.17);
      p.tap = ease(t, s.magIn + 0.04, s.magTap - 0.1) - ease(t, s.magTap - 0.08, s.magTap);
      p.fresh = job.move === 'reload' || t > (s.magOut + s.magIn) / 2;
    }
    return p;
  }

  update(dt, weapon, player) {
    this.holder.visible = !weapon.scoped;
    const up = weapon.raise * weapon.raise * (3 - 2 * weapon.raise);
    this.holder.position.lerpVectors(HIP, EYE, up);

    const pace = player.onGround ? Math.hypot(player.speed.x, player.speed.z) : 0;
    this.walk += pace * dt * 1.7;
    const bob = Math.min(1, pace / 4) * (1 - up);
    this.holder.position.x += Math.sin(this.walk) * 0.008 * bob;
    this.holder.position.y -= Math.abs(Math.cos(this.walk)) * 0.01 * bob;
    this.back *= Math.exp(-dt * 9);

    const p = this.pose(weapon.job), low = 1 - up;
    const jolt = p.slide * 0.012 - p.tap * 0.004;    // the rifle rocks a little as parts move
    this.gun.position.set(
      p.onBolt * -0.03 * low + p.tilt * -0.075,
      p.onBolt * 0.075 * low + p.tilt * 0.11 + p.tap * -0.004,
      this.back * 0.09 - p.onBolt * 0.13 * low - p.tilt * 0.12 + jolt);
    this.gun.rotation.set(
      this.back * 0.09 + p.tilt * 0.34 - p.onBolt * 0.05 * low,
      p.tilt * -0.12,
      p.onBolt * 0.3 * low - p.tilt * 0.85);

    this.bolt.rotation.z = p.lift * BOLT_LIFT;
    this.bolt.position.z = p.slide * BOLT_TRAVEL;

    const away = new THREE.Vector3().addScaledVector(MAG_BELOW, p.magOpen - p.magFar).addScaledVector(MAG_POUCH, p.magFar);
    this.magazine.position.copy(this.magHome).add(away);
    this.magazine.rotation.set(p.magOpen * 0.2, 0, p.magFar * 0.5);
    this.rounds.visible = p.fresh;

    // Left hand: from the wood to the magazine, and along with it
    this.left.position.lerpVectors(FRONT_GRIP, MAG_HOLD, p.onMag).addScaledVector(away, p.onMag);
    this.left.position.y -= p.tap * 0.035;
    this.left.rotation.set(p.onMag * 0.15, 0, p.magFar * 0.4);

    // Right hand: from the grip to the bolt handle, following it as it moves
    const knob = this.gun.worldToLocal(this.knob.getWorldPosition(new THREE.Vector3()));
    knob.x += 0.012; knob.y -= 0.004;
    this.right.position.lerpVectors(REAR_GRIP, knob, p.onBolt);
    this.right.rotation.set(-p.onBolt * 0.2, p.onBolt * 0.25, p.onBolt * (0.9 + p.lift * 0.7));

    this.aimArm(this.left, LEFT_ARM);
    this.aimArm(this.right, RIGHT_ARM);

    this.flashTime -= dt;
    this.flash.visible = this.flashTime > 0;
    if (this.flash.visible) { this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(0.7 + Math.random() * 0.8); }
  }
}
