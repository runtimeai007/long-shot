// Steel targets: how they look, move, swing and get hit.
import * as THREE from 'three';
import { FIRING_LINE, TARGETS, WINDSOCKS } from '../data/range.js';

const MAX_MARKS = 10;             // bullet marks kept on each plate
const DOWN_TIME = 3;              // seconds before a fallen target stands up

function paint(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const plateFace = () => paint(256, (ctx, s) => {
  ctx.fillStyle = '#f1efe9'; ctx.fillRect(0, 0, s, s);
  const ring = (r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(s / 2, s / 2, r * s / 2, 0, 7); ctx.fill(); };
  ring(0.78, '#e8692a'); ring(0.6, '#f1efe9'); ring(0.24, '#e8692a');
});

const signFace = (text) => paint(128, (ctx, s) => {
  ctx.fillStyle = '#1b2632'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#f4f7fa';
  ctx.font = 'bold 62px "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, s / 2, s / 2 + 4);
});

class Target {
  constructor(def, scene, parts) {
    Object.assign(this, def);
    this.center = new THREE.Vector3(FIRING_LINE.x + def.distance, def.height, FIRING_LINE.z + def.side);
    this.homeZ = this.center.z;
    this.time = 0;
    this.angle = 0; this.spin = 0;                 // swinging, in radians
    this.down = 0;                                 // seconds left lying down
    this.marks = [];
    const r = def.radius, thick = 0.02 + r * 0.03;

    this.group = new THREE.Group();
    this.group.position.set(this.center.x, 0, this.center.z);
    // The pivot is where the plate turns: the top for hanging plates, the bottom for the rest.
    this.pivotY = def.kind === 'hang' ? def.height + r + 0.12 : def.height - r;
    this.pivot = new THREE.Group();
    this.pivot.position.y = this.pivotY;
    this.plate = new THREE.Mesh(parts.disc, [parts.steel, parts.face, parts.face]);
    this.plate.rotation.set(0, 0, Math.PI / 2);    // face the shooter
    this.plate.scale.set(r, thick, r);
    this.plate.position.y = def.height - this.pivotY;
    this.pivot.add(this.plate);
    this.group.add(this.pivot);
    this.front = thick / 2 + 0.004;

    const beam = (y, z, h, w) => {
      const mesh = new THREE.Mesh(parts.box, parts.frame);
      mesh.scale.set(0.05 + r * 0.06, h, w); mesh.position.set(0.02, y, z);
      this.group.add(mesh);
    };
    const thin = 0.05 + r * 0.06;
    if (def.kind === 'hang') {
      beam(this.pivotY / 2, -r - 0.14, this.pivotY, thin);
      beam(this.pivotY / 2, r + 0.14, this.pivotY, thin);
      beam(this.pivotY, 0, thin, 2 * r + 0.28 + thin);
    } else {
      beam(this.pivotY / 2, 0, this.pivotY, thin * 1.4);
      beam(0.06, 0, 0.12, r * 2);
    }
    if (def.kind === 'slide') {                    // the rail stays still while the target moves
      const rail = new THREE.Mesh(parts.box, parts.frame);
      rail.scale.set(0.3, 0.08, def.travel * 2 + 1);
      rail.position.set(this.center.x, 0.04, this.homeZ);
      scene.add(rail);
    }

    const size = 0.35 + def.distance * 0.0022;
    const sign = new THREE.Mesh(parts.box, new THREE.MeshLambertMaterial({ map: signFace(String(def.distance)) }));
    sign.scale.set(0.04, size, size);
    const signSide = def.kind === 'slide' ? def.travel + 1.2 : r + 0.5;
    sign.position.set(this.center.x, size / 2 + 0.3, this.homeZ + signSide + size / 2);
    const post = new THREE.Mesh(parts.box, parts.frame);
    post.scale.set(0.05, 0.4, 0.05 + size * 0.08);
    post.position.set(this.center.x + 0.04, 0.2, sign.position.z);
    scene.add(this.group, sign, post);
    this.parts = parts;
  }

  // Did a bullet moving from a to b cross the plate? Returns how far along (0 to 1), or null.
  crossing(a, b) {
    const x = this.center.x - this.front;
    if (this.down > 0 || a.x > x || b.x < x) return null;
    const part = (x - a.x) / (b.x - a.x);
    const y = a.y + (b.y - a.y) * part - this.center.y;
    const z = a.z + (b.z - a.z) * part - this.center.z;
    return y * y + z * z <= this.radius * this.radius ? part : null;
  }

  takeHit(point) {
    const mark = this.marks.length >= MAX_MARKS ? this.marks.shift() : new THREE.Mesh(this.parts.mark, this.parts.markPaint);
    mark.position.set(-this.front, point.y - this.pivotY, point.z - this.center.z);
    mark.rotation.y = -Math.PI / 2;
    mark.scale.setScalar(0.018 + this.distance * 0.00009);
    this.pivot.add(mark);
    this.marks.push(mark);
    if (this.kind === 'fall') this.down = DOWN_TIME;
    else this.spin += 4.5;
  }

  update(dt) {
    if (this.kind === 'slide') {
      this.time += dt;
      this.center.z = this.homeZ + this.travel * Math.sin((this.time / this.seconds) * Math.PI * 2);
      this.group.position.z = this.center.z;
    }
    if (this.kind === 'fall') {
      this.down = Math.max(0, this.down - dt);
      const goal = this.down > 0.4 ? -1.45 : 0;
      this.angle += (goal - this.angle) * (1 - Math.exp(-dt * 11));
      this.pivot.rotation.z = this.angle;
    } else {
      // A swinging plate: pulled back to the middle, slowly losing energy.
      const pull = this.kind === 'hang' ? 34 : 160;
      this.spin += (-pull * this.angle - 1.7 * this.spin) * dt;
      this.angle += this.spin * dt;
      this.pivot.rotation.z = this.kind === 'hang' ? this.angle : -this.angle * 0.5;
    }
  }
}

export class Targets {
  constructor(scene) {
    const parts = {
      disc: new THREE.CylinderGeometry(1, 1, 1, 40),
      box: new THREE.BoxGeometry(1, 1, 1),
      mark: new THREE.CircleGeometry(1, 12),
      markPaint: new THREE.MeshBasicMaterial({ color: 0x2a2d31 }),
      steel: new THREE.MeshLambertMaterial({ color: 0x6b7480 }),
      frame: new THREE.MeshLambertMaterial({ color: 0x39424c }),
      face: new THREE.MeshLambertMaterial({ map: plateFace() }),
    };
    this.list = TARGETS.map((def) => new Target(def, scene, parts));

    const cloth = new THREE.MeshLambertMaterial({ color: 0xf08038, side: THREE.DoubleSide });
    const tube = new THREE.CylinderGeometry(0.1, 0.22, 1.5, 12, 1, true).translate(0, 0.75, 0);
    this.socks = WINDSOCKS.map(([distance, side]) => {
      const size = 0.8 + distance * 0.004;
      const pole = new THREE.Mesh(parts.box, parts.frame);
      const height = 2.2 + distance * 0.008;
      pole.scale.set(0.05 * size, height, 0.05 * size);
      pole.position.set(FIRING_LINE.x + distance, height / 2, FIRING_LINE.z + side);
      const sock = new THREE.Mesh(tube, cloth);
      sock.position.set(pole.position.x, height, pole.position.z);
      sock.scale.setScalar(size);
      sock.rotation.order = 'YXZ';
      scene.add(pole, sock);
      return sock;
    });
    this.time = 0;
  }

  update(dt, wind) {
    this.time += dt;
    for (const target of this.list) target.update(dt);
    // Socks point where the wind is going, and hang down when it is weak.
    const lift = Math.min(1, wind.speed / 5);
    this.socks.forEach((sock, i) => {
      sock.rotation.y = Math.atan2(wind.x, wind.z);
      sock.rotation.x = Math.PI - lift * 1.45 + Math.sin(this.time * 5 + i) * 0.06 * (0.3 + lift);
    });
  }

  // The first plate crossed between a and b.
  hit(a, b) {
    let best = null;
    for (const target of this.list) {
      const part = target.crossing(a, b);
      if (part !== null && (!best || part < best.part)) best = { part, target };
    }
    return best;
  }

  // The target closest to where Wren is aiming, used to explain misses.
  aimedAt(from, dir) {
    let best = null, bestAngle = 0.06;
    const to = new THREE.Vector3();
    for (const target of this.list) {
      if (target.down > 0) continue;
      const angle = to.copy(target.center).sub(from).angleTo(dir);
      if (angle < bestAngle) { best = target; bestAngle = angle; }
    }
    return best;
  }
}
