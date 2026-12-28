// wren.html: Wren's moves for The Leap, from all sides. Not part of the game itself.
import * as THREE from 'three';
import { Graphics } from './graphics.js';
import { NIGHT } from '../data/leap.js';
import { MOVES } from '../data/wren-moves.js';
import { useAir } from './atmosphere.js';
import { makeWren } from './wren.js';
import { makeActing } from './wren-moves.js';

const names = ['all', ...Object.keys(MOVES)], note = document.getElementById('note'), asked = new URLSearchParams(location.search);
useAir({ ...NIGHT, air: 0, haze: 0 });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.05, 200);
scene.background = new THREE.Color(0x3a4a58);
const sun = new THREE.DirectionalLight(0xe4ecff, 6), warm = new THREE.DirectionalLight(0xff9a50, 2.6), back = new THREE.DirectionalLight(0x9cc6ff, 4), fill = new THREE.HemisphereLight(0x5f7ea8, 0x6a5a50, 5);
sun.position.set(3, 6, 4); warm.position.set(-5, 1.4, 1.5); back.position.set(1, 3, -6);
Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 16 }); sun.shadow.normalBias = 0.015; sun.shadow.bias = -0.0004;
scene.add(sun, sun.target, warm, back, fill);
const floor = new THREE.Group(), slab = new THREE.Mesh(new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2b333c, roughness: 1, envMapIntensity: 0.3 })), lines = new THREE.GridHelper(5.6, 14, 0x51606f, 0x38434f);
slab.receiveShadow = true; lines.position.y = 0.002; floor.add(slab, lines); scene.add(floor);
const sea = new THREE.Mesh(new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2f7fa0, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
sea.position.y = HEAD(); scene.add(sea);
function HEAD() { return 0.95 + 0.36; }                                         // the water reaches her shoulders

const wren = await makeWren(scene), acting = makeActing(wren);
wren.light.scale.setScalar(0.22);
const world = { scene, sun, setDetail() {}, addReflections(renderer) {
  const maker = new THREE.PMREMGenerator(renderer), only = new THREE.Scene(); only.background = new THREE.Color(0x0c141d);
  const glow = (x, y, z, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })); m.material.color.setRGB(...c); m.position.set(x, y, z); m.lookAt(0, 0, 0); only.add(m); };
  glow(3, 6, 3, 4, 3, [2, 2.6, 3.4]); glow(-6, 0, 1, 5, 6, [2.2, 0.8, 0.2]); glow(2, 2, -7, 8, 3, [0.5, 0.8, 1.3]);
  scene.environment = maker.fromScene(only, 0.02).texture; scene.environmentIntensity = 0.7; maker.dispose();
} };
const graphics = new Graphics(document.getElementById('view'), world, camera);

let at = Math.max(0, names.indexOf(asked.get('move'))), level = asked.get('graphics') || 'high', clock = 0, going = true, look = { side: 35, high: 8, far: 4.6 }, turning = true, dark = false;
const middle = new THREE.Vector3(0, 0.95, 0);
graphics.apply(level);

function pose(name, t) {
  if (name === 'all') acting.routine(t); else acting.show(name, t);
  const move = MOVES[acting.move], wet = !!move.water;
  floor.visible = !!move.ground; sea.visible = !!move.sea;
  scene.background.set(wet ? 0x0d4460 : 0x3a4a58); fill.color.set(wet ? 0x4fa8d0 : 0x5f7ea8);
}
function view(side = look.side, high = look.high, far = look.far, tight = 1) {
  const a = side * Math.PI / 180, b = high * Math.PI / 180;
  middle.lerp(new THREE.Vector3(wren.whole.position.x, Math.max(0.9, wren.whole.position.y), wren.whole.position.z), tight);
  camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(far).add(middle); camera.lookAt(middle); camera.updateMatrixWorld();
  sun.target.position.copy(middle); sun.position.copy(middle).add(new THREE.Vector3(3, 6, 4)); sun.target.updateMatrixWorld(); sun.shadow.needsUpdate = true;
}
function flow(seconds, t) { wren.settle(seconds, acting.wind, acting.pull, acting.drag, t); }
const shadow = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
function draw() { scene.overrideMaterial = dark ? shadow : null; if (dark) { scene.background.set(0x9fb0bf); floor.visible = sea.visible = false; } graphics.draw(); }

function go(to) { at = (to + names.length) % names.length; clock = 0; pose(names[at], 0); flow(1.5, 0); }
go(at);
const steer = { next: () => go(at + 1), back: () => go(at - 1), pause: () => { going = !going; }, dark: () => { dark = !dark; } };
addEventListener('keydown', (e) => { ({ ArrowRight: steer.next, ArrowLeft: steer.back, ' ': steer.pause, b: steer.dark })[e.key]?.(); });
addEventListener('pointermove', (e) => { if (e.buttons) { turning = false; look.side -= e.movementX * 0.4; look.high = Math.max(-80, Math.min(85, look.high + e.movementY * 0.3)); } });
addEventListener('wheel', (e) => { look.far = Math.max(1.4, Math.min(9, look.far * (1 + Math.sign(e.deltaY) * 0.1))); });
let held = '';
function pad(dt) {
  const p = [...navigator.getGamepads()].find(Boolean); if (!p) return;
  const on = (...list) => list.some((b) => p.buttons[b]?.pressed), now = on(15, 5) ? 'next' : on(14, 4) ? 'back' : on(0) ? 'pause' : on(3) ? 'dark' : '';
  if (now && now !== held) steer[now](); held = now;
  const [, , x = 0, y = 0] = p.axes; if (Math.hypot(x, y) > 0.15) { turning = false; look.side -= x * dt * 150; look.high = Math.max(-80, Math.min(85, look.high + y * dt * 90)); }
  look.far = Math.max(1.4, Math.min(9, look.far + ((p.buttons[6]?.value || 0) - (p.buttons[7]?.value || 0)) * dt * 4));
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pad(dt);
  if (going) { const before = acting.move; clock += dt; pose(names[at], clock); if (acting.move !== before && MOVES[acting.move].cut) flow(0.6, clock); else for (let left = dt; left > 0; left -= 1 / 120) wren.blow(Math.min(left, 1 / 120), clock, acting.wind, acting.pull, acting.drag); wren.drawCloth(); }
  if (turning) look.side += dt * 14;
  view(look.side, look.high, look.far, 0.2); draw();
  note.innerHTML = `${at ? `${at}. ` : 'All in a row: '}${MOVES[acting.move].title}<small>Left and right or d-pad: next move · Space or A: stop and go · B or Y: black shape · Mouse or right stick: look around</small>`;
}
window.showroom = { acting, wren, names, MOVES, pose, view, flow, draw, camera, scene, set dark(v) { dark = v; }, stopTurning() { turning = false; } };
if (!asked.has('still')) requestAnimationFrame(frame); else note.hidden = true;
window.showroomReady = true;
