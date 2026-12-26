// Dust, sparks and smoke. A fixed set of soft dots is reused, so effects never pile up.
import * as THREE from 'three';

const COUNT = 60;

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
      this.add(at, [0.55, 0.45, 0.4], { size: s * (0.5 + Math.random() * 0.5), grow: s * 1.6, life: 1 + Math.random() * 0.7, clear: 0.6,
        fall: s, vel: new THREE.Vector3((Math.random() - 0.7) * s, (0.8 + Math.random() * 2.4) * s, (Math.random() - 0.5) * s * 1.4) });
    }
  }

  sparks(at, distance) {
    const s = 0.25 + distance * 0.0022;
    this.add(at, [6, 3.6, 1.6], { size: s * 2.4, grow: s * 3, life: 0.16, vel: new THREE.Vector3() });
    for (let i = 0; i < 8; i++) {
      this.add(at, [6, 2.2, 0.5], { size: s * 0.3, life: 0.3 + Math.random() * 0.35, fall: 9,
        vel: new THREE.Vector3(-1 - Math.random() * 4, Math.random() * 5 - 1, (Math.random() - 0.5) * 8).multiplyScalar(0.5 + s) });
    }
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
