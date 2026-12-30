// Dust, sparks and smoke. A fixed set of soft dots is reused, so effects never pile up.
import * as THREE from 'three';

const COUNT = 190;
const DIRT = [0.55, 0.45, 0.4], SNOW = [0.62, 0.74, 0.9];

function softDot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export class Effects {
  constructor(scene) {
    const map = softDot();
    this.next = 0;
    this.earth = DIRT;                               // color of what flies up from the ground
    this.dots = Array.from({ length: COUNT }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
      sprite.visible = false;
      scene.add(sprite);
      return { sprite, vel: new THREE.Vector3(), age: 0, life: 0, size: 0, grow: 0, fall: 0, clear: 1 };
    });
  }

  add(at, color, { size, grow = 0, life, clear = 1, fall = 0, vel }) {
    const dot = this.dots[this.next];
    this.next = (this.next + 1) % COUNT;
    dot.sprite.position.copy(at);
    dot.sprite.material.color.setRGB(...color);
    dot.vel.copy(vel);
    Object.assign(dot, { age: 0, life, size, grow, fall, clear });
    dot.sprite.visible = true;
  }

  // Farther hits are drawn bigger, so the player can always see where a shot landed.
  dust(at, distance) {
    const s = 0.35 + distance * 0.0028;
    for (let i = 0; i < 5; i++) {
      this.add(at, this.earth, { size: s * (0.5 + Math.random() * 0.5), grow: s * 1.6, life: 1 + Math.random() * 0.7, clear: 0.6,
        fall: s, vel: new THREE.Vector3((Math.random() - 0.7) * s, (0.8 + Math.random() * 2.4) * s, (Math.random() - 0.5) * s * 1.4) });
    }
  }

  onSnow(yes) { this.earth = yes ? SNOW : DIRT; }
  // Something very big falls into the snow
  avalanche(at, size) {
    for (let i = 0; i < 5; i++) this.add(at, SNOW, { size: size * (0.7 + Math.random() * 0.5), grow: size * 0.7, life: 2.6 + Math.random() * 2, clear: 0.7, fall: 1.2,
      vel: new THREE.Vector3((Math.random() - 0.5) * size * 0.9, (0.3 + Math.random() * 0.6) * size * 0.5, (Math.random() - 0.5) * size * 0.9) });
  }

  sparks(at, distance) {
    const s = 0.25 + distance * 0.0022;
    this.add(at, [6, 3.6, 1.6], { size: s * 2.4, grow: s * 3, life: 0.16, vel: new THREE.Vector3() });
    for (let i = 0; i < 8; i++) {
      this.add(at, [6, 2.2, 0.5], { size: s * 0.3, life: 0.3 + Math.random() * 0.35, fall: 9,
        vel: new THREE.Vector3(-1 - Math.random() * 4, Math.random() * 5 - 1, (Math.random() - 0.5) * 8).multiplyScalar(0.5 + s) });
    }
  }

  smoke(at) {
    this.add(at, [0.09, 0.09, 0.1], { size: 0.7, grow: 1.3, life: 1.6, clear: 0.5, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.6, (Math.random() - 0.5) * 0.6) });
  }

  // Hot air from the carbine's vents. push: which way it blows
  steam(at, push) {
    this.add(at, [0.85, 0.88, 0.9], { size: 0.03, grow: 0.34, life: 0.5 + Math.random() * 0.3, clear: 0.28, vel: push });
  }

  // A robot breaking: a flash, a shower of sparks and dark smoke
  burst(at, distance) {
    const s = 1 + distance * 0.004, any = () => Math.random() - 0.5;
    this.add(at, [9, 5, 2.2], { size: 3 * s, grow: 9 * s, life: 0.18, vel: new THREE.Vector3() });
    this.add(at, [4, 1.2, 0.2], { size: 2 * s, grow: 5 * s, life: 0.4, clear: 0.8, vel: new THREE.Vector3() });
    for (let i = 0; i < 16; i++) this.add(at, [7, 2.4, 0.5], { size: 0.22 * s, life: 0.5 + Math.random() * 0.7, fall: 8, vel: new THREE.Vector3(any() * 14, any() * 12 + 3, any() * 14) });
    for (let i = 0; i < 5; i++) this.add(at, [0.1, 0.1, 0.11], { size: 1.2 * s, grow: 2.2 * s, life: 1.3 + Math.random(), clear: 0.55, vel: new THREE.Vector3(any() * 3, 1 + Math.random() * 2, any() * 3) });
  }

  // A roller going up: a white flash, a rolling fireball, sparks and a ring of dust
  blast(at, distance, big = false) {
    const s = (big ? 3 : 1.35) * (1 + distance * 0.003), any = () => Math.random() - 0.5, still = new THREE.Vector3();
    this.add(at, [14, 9, 5], { size: 4 * s, grow: 26 * s, life: 0.16, vel: still });
    for (let i = 0; i < 7; i++) this.add(at, [6 - i * 0.4, 1.7 - i * 0.12, 0.25], { size: 1.6 * s, grow: 4.5 * s, life: 0.45 + i * 0.07, clear: 0.9, vel: new THREE.Vector3(any() * 9, 2 + Math.random() * 7, any() * 9).multiplyScalar(s) });
    for (let i = 0; i < 14; i++) this.add(at, [8, 2.8, 0.5], { size: 0.26 * s, life: 0.6 + Math.random() * 0.8, fall: 10, vel: new THREE.Vector3(any() * 24, any() * 10 + 11, any() * 24).multiplyScalar(0.7 + s * 0.3) });
    for (let i = 0; i < 6; i++) this.add(at, [0.1, 0.085, 0.08], { size: 2 * s, grow: 3.4 * s, life: 1.6 + Math.random() * 1.1, clear: 0.6, vel: new THREE.Vector3(any() * 5, 2.5 + Math.random() * 3, any() * 5) });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this.add(at, [0.6, 0.36, 0.22], { size: 1.2 * s, grow: 4 * s, life: 0.9, clear: 0.5, vel: new THREE.Vector3(Math.cos(a) * 13, 0.6, Math.sin(a) * 13).multiplyScalar(s) }); }
  }

  // The Arc launcher: a white-blue flash and a shower of blue sparks
  zap(at, distance) {
    const s = 1 + distance * 0.004, any = () => Math.random() - 0.5, still = new THREE.Vector3();
    this.add(at, [5, 9, 18], { size: 1.6 * s, grow: 12 * s, life: 0.16, vel: still });
    this.add(at, [0.5, 1.2, 3.4], { size: 3 * s, grow: 9 * s, life: 0.4, clear: 0.6, vel: still });
    for (let i = 0; i < 16; i++) this.add(at, [2.4, 5, 11], { size: 0.13 * s, life: 0.35 + Math.random() * 0.6, fall: 7, vel: new THREE.Vector3(any() * 13, any() * 10 + 2, any() * 13) });
  }
  // The robot arms in the factory at work
  weld(at) {
    this.add(at, [8, 6, 4], { size: 0.35, grow: 1.5, life: 0.08, vel: new THREE.Vector3() });
    for (let i = 0; i < 3; i++) this.add(at, [7, 3, 0.8], { size: 0.045, life: 0.5, fall: 9, vel: new THREE.Vector3((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4) });
  }

  // An energy bolt splashing against something
  splash(at) {
    this.add(at, [7, 2, 0.4], { size: 0.5, grow: 5, life: 0.14, vel: new THREE.Vector3() });
    for (let i = 0; i < 5; i++) this.add(at, [6, 1.8, 0.4], { size: 0.09, life: 0.35, fall: 9, vel: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(7) });
  }

  // Bits drift with the wind, which gives one more way to read it.
  update(dt, wind) {
    for (const dot of this.dots) {
      if (!dot.sprite.visible) continue;
      dot.age += dt;
      if (dot.age >= dot.life) { dot.sprite.visible = false; continue; }
      dot.vel.y -= dot.fall * dt;
      dot.sprite.position.addScaledVector(dot.vel, dt);
      dot.sprite.position.x += wind.x * dt * 0.7;
      dot.sprite.position.z += wind.z * dt * 0.7;
      dot.sprite.scale.setScalar(dot.size + dot.grow * dot.age);
      dot.sprite.material.opacity = dot.clear * (1 - dot.age / dot.life);
    }
  }
}
