// The rifle seen in Wren's hands. Uses the model by Zsky (see CREDITS.md), repainted to look
// like an old field relic: wood grain, scratched dark metal and cloth wraps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = 'assets/Sniper Rifle by Zsky - ZkwSIy3JOV.glb';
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

export class RifleModel {
  constructor(camera) {
    this.holder = new THREE.Group();
    this.holder.position.copy(HIP);
    this.gun = new THREE.Group();
    this.holder.add(this.gun);
    camera.add(this.holder);
    this.walk = 0;
    this.back = 0;

    const metalPaint = new THREE.MeshStandardMaterial({ map: metal(), roughness: 0.5, metalness: 0.35 });
    const looks = {
      Green_Sniper_02: new THREE.MeshStandardMaterial({ map: wood(), roughness: 0.65 }),
      Black_Sniper02: metalPaint,
      Silver_Sniper02: new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.35, metalness: 0.4 }),
    };
    new GLTFLoader().load(encodeURI(FILE), ({ scene }) => {
      scene.traverse((part) => {
        if (!part.isMesh) return;
        layAlong(part.geometry);
        part.material = looks[part.material.name] || metalPaint;
      });
      scene.scale.setScalar(SCALE);
      scene.position.set(0, 0, 0.12);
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
  }

  addWraps() {
    const look = new THREE.MeshStandardMaterial({ map: cloth(), roughness: 1 });
    const band = new THREE.BoxGeometry(0.047, 0.052, 0.026);
    for (let i = 0; i < 5; i++) {
      const wrap = new THREE.Mesh(band, look);
      wrap.position.set(0, -0.022, -0.07 - i * 0.027);
      wrap.rotation.set(0.12 * (i % 2 ? 1 : -1), 0, (i % 3 - 1) * 0.05);
      this.gun.add(wrap);
    }
  }

  fire() { this.back = 1; this.flashTime = 0.05; }

  update(dt, weapon, player) {
    this.holder.visible = !weapon.scoped;
    const ease = weapon.raise * weapon.raise * (3 - 2 * weapon.raise);
    this.holder.position.lerpVectors(HIP, EYE, ease);

    const pace = player.onGround ? Math.hypot(player.speed.x, player.speed.z) : 0;
    this.walk += pace * dt * 1.7;
    const bob = Math.min(1, pace / 4) * (1 - ease);
    this.holder.position.x += Math.sin(this.walk) * 0.008 * bob;
    this.holder.position.y -= Math.abs(Math.cos(this.walk)) * 0.01 * bob;

    this.back *= Math.exp(-dt * 9);
    let tip = this.back * 0.09, roll = 0, drop = 0;
    if (weapon.job) {
      const wave = Math.sin(Math.PI * (1 - weapon.job.left / weapon.job.total));
      if (weapon.job.kind === 'reload') { drop = wave * 0.13; tip -= wave * 0.35; roll = wave * 0.35; }
      else if (weapon.ammo > 0) { roll = wave * 0.16; tip += wave * 0.03; }
    }
    this.gun.position.set(0, -drop, this.back * 0.09);
    this.gun.rotation.set(tip, 0, roll);

    this.flashTime -= dt;
    this.flash.visible = this.flashTime > 0;
    if (this.flash.visible) { this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(0.7 + Math.random() * 0.8); }
  }
}
