// THE LEAP: Wren runs the last meters, stops at the edge, waits for a press of A, jumps, flips and falls into the sea.
// The camera leaves her eyes and follows her in one move, without a cut. The numbers are in data/roof.js.
import * as THREE from 'three';
import { AIR, AIR_TIME, EDGE_VIEW, LAMPS, OFF_AT, SAID_AT, SILENT_AT, SPEED, TAKE_OFF, TOWER, VIEWS } from '../data/roof.js';
import { ENDING, UNDER_AT } from '../data/sea.js';
import { Dive } from './dive.js';
import { makeRandom } from './noise.js';
import { makeActing, through } from './wren-moves.js';

const HIPS = 0.95, RUN = 6.4, STOP = 1.75;                // how high her hips are, meters per second, seconds
const OUT = 1.15;                                         // seconds until the camera is behind her
const HOLD = 1;                                           // seconds to hold A to skip
const V = (a) => new THREE.Vector3(...a), ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// Where she is after each hundredth of a second in the air. The way down is scaled, so that she ends exactly in the sea.
const STEP = 0.01, PATH = (() => {
  const speed = (t, k) => { let i = 0; while (i < SPEED.length - 2 && t > SPEED[i + 1][0]) i++; const [a, b] = [SPEED[i], SPEED[i + 1]], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return t < OFF_AT ? 0 : a[k] + (b[k] - a[k]) * u; };
  const list = [[0, 0, 0]];
  for (let t = 0; t < AIR_TIME; t += STEP) { const [x, y, z] = list[list.length - 1]; list.push([x + speed(t, 3) * STEP, y - speed(t, 1) * STEP, z + speed(t, 2) * STEP]); }
  const scale = (TOWER.high - 0.2) / -list[list.length - 1][1];
  return list.map(([x, y, z]) => [x, y * scale, z]);
})();
const pathAt = (t, out) => { const i = Math.min(PATH.length - 2, Math.max(0, t / STEP)), a = PATH[Math.floor(i)], b = PATH[Math.floor(i) + 1], k = i % 1, more = Math.max(0, t - AIR_TIME); return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - more * 14, a[2] + (b[2] - a[2]) * k); };
const TIMES = VIEWS.map((v) => v.t), LAMP_TIMES = LAMPS.map((l) => l.t);
const along = (times, list, key, t, out) => out.set(...[0, 1, 2].map((k) => through(times, list.map((v) => v[key][k]), t)));

export class Jump {
  constructor({ world, camera, player, walkers, robots, bolts, radio, sound, effects, rumble, curtain }) {
    Object.assign(this, { world, camera, player, walkers, robots, bolts, radio, sound, effects, rumble, curtain });
    this.phase = '';                                      // '', 'run', 'stop', 'edge', 'air', 'splash', 'sea' or 'gone'
    this.hip = new THREE.Vector3(); this.at = new THREE.Vector3(); this.look = new THREE.Vector3(); this.up = new THREE.Vector3(); this.spot = new THREE.Vector3();
    this.aim = new THREE.Matrix4(); this.turn = new THREE.Quaternion(); this.fromTurn = new THREE.Quaternion(); this.fromAt = new THREE.Vector3();
    this.guards = [];
  }
  get on() { return this.phase !== ''; }
  // She slides to the edge: here the music stops
  get slid() { return this.phase === 'stop' && this.time > 0.05; }

  // Once, while the place is being loaded
  prepare(place) {
    this.place = place; this.wren = place.wren; this.acting = makeActing(this.wren); this.stage = place.leap;
    this.beam = this.stage.beam([3, TOWER.high + 2.6, 23.5], [-14, 20, 62], 0.35, 7, [0.8, 0.9, 1.0], 0); this.beam.visible = false;
    this.splash = makeSplash(); place.scene.add(this.splash);
    if (this.dive?.place !== place) this.dive = new Dive({ place, camera: this.camera, sound: this.sound, rumble: this.rumble, splash: this.splash, say: (name) => this.say(name) }); else this.dive.splash = this.splash;
  }

  // lines: what is said at the edge and in the air. skips: she has done this before, so it can be skipped
  start(lines, skips) {
    const { player, camera, place, walkers, robots, bolts } = this;
    Object.assign(this, { lines, skips, held: null, skipped: false, phase: 'run', time: 0, clock: 0, all: 0, said: new Set() });
    robots.clear(); bolts.clear();
    place.film = true; place.fire.on = false;
    // From where she is now to the edge, in a straight line
    this.from = new THREE.Vector3(player.pos.x, TOWER.high, Math.min(player.pos.z, TAKE_OFF.z - 2));
    this.goal = new THREE.Vector3(TAKE_OFF.x, TOWER.high, TAKE_OFF.z - 0.55);
    this.runs = this.from.distanceTo(this.goal) / RUN;
    this.fromAt.copy(camera.position); this.fromTurn.copy(camera.quaternion); this.fromFov = camera.fov;
    this.acting.heading.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(this.goal.x - this.from.x, this.goal.z - this.from.z));
    this.acting.place.copy(this.from);
    this.acting.show('run', 0);
    place.setLight(0, TOWER.high, 16, 15);
    this.settle();
    // Robots come after her and stop at the edge
    this.guards = [[-5.4, 11, 0.5], [-2.6, 9, 1.1], [3.4, 10, 0.2], [5.9, 12.5, 1.6], [0.4, 7.5, 2.1]].map(([x, z, own]) => {
      const model = walkers.template.clone(), mixer = new THREE.AnimationMixer(model), walk = walkers.clips.find((c) => c.name === 'Walk');
      if (walk) mixer.clipAction(walk).play();
      model.traverse((part) => { if (part.material === walkers.looks.eye.patrol) part.material = walkers.looks.eye.hunt; });
      model.position.set(x, TOWER.high, z); mixer.update(own); model.visible = false; place.scene.add(model);
      return { model, mixer, stops: 23.4 + Math.sin(x * 9) * 0.35, waits: 17.6 + Math.sin(x * 5) * 1.4, head: model.getObjectByName('head') };
    });
    document.body.classList.add('flying', 'leaping');
  }
  stop() {
    if (!this.on) return;
    this.phase = '';
    for (const { model } of this.guards) this.place.scene.remove(model);
    this.guards = [];
    this.beam.visible = this.splash.visible = false;
    this.dive.stop();
    this.camera.up.set(0, 1, 0);
    this.ask('');
    this.place.film = false; this.place.hideWren(true);
    document.body.classList.remove('flying', 'leaping');
  }
  ask(text) { this.asked = text; }                        // js/main.js writes it on the screen

  // The black bars have come in, so nobody sees what is behind them
  get barred() { return this.on && this.all > 0.9; }
  settle() { const { wind, pull, drag } = this.acting; this.wren.settle(1.2, wind, pull, drag, this.all); }
  next(phase) { this.phase = phase; this.time = 0; }
  say(name) { if (this.said.has(name) || !this.lines?.[name]) return; this.said.add(name); this.radio.say(this.lines[name].say); }
  // Did this moment just go by?
  passed(t, dt) { return this.time >= t && this.time - dt < t; }

  update(dt, actions) {
    const { acting, place, sound, rumble } = this;
    if (!this.on) return;
    this.time += dt; this.all += dt;
    const { time } = this;
    if (this.phase === 'run') {
      acting.place.lerpVectors(this.from, this.goal, Math.min(1, time / this.runs));
      acting.show('run', time);
      if (Math.floor(time * 6) !== Math.floor((time - dt) * 6)) sound.footstep();
      if (time >= this.runs) this.next('stop');
    } else if (this.phase === 'stop') {
      // She slides the last bit
      acting.place.copy(this.goal); acting.place.z += 0.55 * (1 - (1 - Math.min(1, time / 0.5)) ** 2);
      acting.heading.slerp(this.turn.identity(), Math.min(1, dt * 9));
      acting.show('stop', time, time < 0.12 ? { name: 'run', t: this.runs + time } : null, time / 0.12);
      if (this.passed(0.05, dt)) { sound.skid(); rumble.play(0.5, 0.5, 350); }
      if (this.passed(0.72, dt)) { sound.heartbeat(); rumble.play(0.7, 0.2, 200); }
      if (time >= STOP) { this.next('edge'); this.say('edge'); }
    } else if (this.phase === 'edge') {
      acting.heading.identity();
      acting.show('edge', time, time < 0.3 ? { name: 'stop', t: STOP + time } : null, time / 0.3);
      if (Math.floor(time / 1.1) !== Math.floor((time - dt) / 1.1)) { sound.heartbeat(); rumble.play(0.22, 0.04, 80); }
      if (time > 0.6) this.ask('jump');
      if (time > 0.6 && (actions.jump || actions.skip)) { this.ask(''); this.edge = time; this.next('air'); this.held = null; this.radio.clear(); }
    } else if (this.phase === 'air') this.fly(dt, actions);
    // From the sea only the red eyes of the robots can be seen, and those are drawn on their own
    else if (this.phase === 'splash') { if (time >= UNDER_AT) { this.next('sea'); this.dive.start(); for (const { model } of this.guards) model.visible = false; } }
    else if (this.phase === 'sea') { this.skip(dt, actions); if (this.phase === 'sea' && this.dive.update(dt)) this.end(ENDING.black, ENDING.over); }
    else if (this.phase === 'gone' && time > this.over) { const { onDone } = this; this.stop(); onDone?.(); return; }

    // From here on js/dive.js moves her
    if (this.phase === 'gone' && this.dive.on) this.dive.update(dt);
    if (this.dive.on) return;
    // She moves, and so does the air around her
    if (!['splash', 'gone'].includes(this.phase)) {
      this.wren.live(Math.min(dt, 0.1), this.all, acting.wind, acting.pull, acting.drag);
      this.wren.drawCloth();
    }
    this.hip.copy(acting.place); this.hip.y += HIPS;
    this.follow(dt);
  }

  // Off the roof, and all the way down
  fly(dt, actions) {
    const { acting, sound, rumble, place, time } = this, t = Math.min(time, AIR_TIME);
    acting.heading.identity();
    let start = 0, i = 0; while (i < AIR.length - 1 && t >= start + AIR[i][1]) start += AIR[i++][1];
    const [name, , melt] = AIR[i], own = t - start, before = i ? { name: AIR[i - 1][0], t: AIR[i - 1][1] + own } : { name: 'edge', t: this.edge + own };
    acting.place.set(TAKE_OFF.x, TOWER.high, TAKE_OFF.z).add(pathAt(time, this.spot));
    acting.show(name, own, own < melt ? before : null, own / melt);
    if (this.passed(OFF_AT, dt)) { sound.jump(); rumble.play(0.5, 0.6, 180); }
    if (this.passed(SAID_AT, dt)) this.say('air');
    if (this.passed(1.95, dt)) { sound.whoosh(0.2); rumble.play(0.1, 0.35, 260); }
    if (this.passed(3.2, dt)) { place.setLight(0, 110, 0, 330); this.stage.watchers.visible = true; }   // from here on the moon has to light the whole wall
    if (this.passed(SILENT_AT + 0.3, dt)) sound.heartbeat();
    if (this.passed(SILENT_AT + 1.0, dt)) sound.heartbeat();
    // The searchlight of the robots finds her
    this.beam.visible = t > 3; this.beam.material.uniforms.power.value = 0.2 * ease((t - 3) / 1.5); this.beam.aim(this.wren.whole.position);
    if (this.skip(dt, actions)) return;
    if (time >= AIR_TIME) this.sink();
  }
  // The first time it can only be paused. Later, holding A skips all that is left.
  skip(dt, actions) {
    if (!this.skips) return false;
    if (!actions.boost) this.held = 0; else if (this.held !== null) this.held += dt;
    this.ask('skip');
    if (this.held < HOLD) return false;
    if (this.phase === 'air') { this.time = AIR_TIME; this.sink(true); }
    this.skipped = true; this.end(0.3); return true;
  }
  // The picture goes dark, and then the mission is done
  end(seconds, over = seconds + 0.8) { this.ask(''); this.radio.clear(); this.over = over; this.next('gone'); this.curtain(1, seconds, '#02080d'); }
  // Into the sea
  sink(skipped) {
    const { sound, rumble, place } = this;
    this.next('splash');
    this.radio.clear();
    sound.plunge(skipped); rumble.play(1, 1, 700);
    const { x, z } = this.acting.place;
    this.splash.position.set(x, 0, z); this.splash.info.time.value = 0; this.splash.info.size.value = 1; this.splash.visible = true;
    place.leap.water.info.ring.value.set(x, z, 0.5, 14);
    this.wren.whole.visible = false; for (const s of this.wren.strips) s.mesh.visible = false;
  }

  // The robots, the lamps and the splash
  follow(dt) {
    const { phase, guards, stage, hip } = this, t = phase === 'air' ? this.time : ['splash', 'gone'].includes(phase) ? AIR_TIME : 0;
    for (const guard of guards) {
      const { model, mixer, waits, stops, head } = guard, goal = phase === 'air' ? stops : phase === 'run' ? -1 : waits, z = model.position.z, step = Math.min(dt * 3.4, Math.max(0, goal - z));
      model.visible = phase !== 'run';
      model.position.z += step; mixer.update(step * 1.2);
      if (head && phase === 'air') head.rotation.x = 0.65 * ease((z - stops + 2.5) / 2.5);
    }
    if (phase === 'splash' || phase === 'gone') this.splash.info.time.value = this.time;
    for (const [lamp, key] of [[stage.rim, 'warm'], [stage.cool, 'cold']]) {
      const [x, y, z, power] = [0, 1, 2, 3].map((k) => through(LAMP_TIMES, LAMPS.map((l) => l[key][k]), t));
      lamp.position.set(hip.x + x, hip.y + y, hip.z + z); lamp.distance = 12; lamp.intensity = power;
    }
    this.wren.light.visible = true; this.wren.light.scale.setScalar(0.12 + 0.2 * ease((t - 3) / 2));   // the light on the plans, brighter far down
  }
  // How fast the air rushes past, for the sound of the wind
  get rush() {
    if (this.phase !== 'air') return this.dive?.part === 'up' ? 1.5 : ['splash', 'sea', 'gone'].includes(this.phase) ? 0 : 6;
    // The wind stays under the music. When the music stops, the wind stops with it: silence, and then the water.
    return through([0, 0.7, 1.4, 2.6, 5, 9, 12, SILENT_AT - 0.1, SILENT_AT + 0.15, AIR_TIME], [6, 5, 1, 1.5, 7, 8, 10, 13, 0, 0], this.time);
  }

  // Puts the camera there. Returns how wide it sees.
  view() {
    const { camera, hip, at, look, up, phase } = this;
    if (this.dive.on) return this.dive.view();
    const after = phase === 'splash' || phase === 'gone';       // she is under water, the camera is not yet
    let fov;
    if (phase === 'air' || after) {
      const t = after ? AIR_TIME : this.time;
      along(TIMES, VIEWS, 'at', t, at); along(TIMES, VIEWS, 'look', t, look); along(TIMES, VIEWS, 'up', t, up);
      fov = through(TIMES, VIEWS.map((v) => v.fov), t);
    } else {
      at.copy(V(EDGE_VIEW.at)); look.copy(V(EDGE_VIEW.look)); up.set(0, 1, 0); fov = EDGE_VIEW.fov;
    }
    // It breathes a little, less and less once she jumps
    const live = phase === 'air' ? Math.max(0, 1 - this.time / 0.8) : after ? 0 : 1, s = this.all;
    at.x += Math.sin(s * 0.42) * 0.16 * live; at.y += Math.sin(s * 0.31 + 1) * 0.1 * live;
    look.add(hip); at.add(hip);
    // It falls after her, faster and faster, and foam closes over it
    if (after) { at.y = Math.max(0.35, at.y - this.time * (4 + this.time * 11)); if (phase === 'splash') this.dive.foam(1, -0.35 + 1.75 * ease((this.time - UNDER_AT + 0.2) / 0.19)); } else at.y = Math.max(1.4, at.y);
    camera.position.copy(at);
    camera.quaternion.setFromRotationMatrix(this.aim.lookAt(at, look, up.normalize()));
    // Out of her eyes: backward first, so she comes into the picture from in front of it
    if (phase === 'run' || phase === 'stop') {
      const done = (phase === 'run' ? 0 : this.runs) + this.time, k = ease(done / (OUT + 0.2)), quick = ease(done / OUT);
      if (k < 1) {
        const eye = this.spot.copy(hip); eye.y += 0.73;
        camera.position.lerp(eye, 1 - quick);
        camera.quaternion.copy(this.fromTurn.clone().slerp(camera.quaternion, k)); fov = this.fromFov + (fov - this.fromFov) * k;
      }
      const shown = camera.position.distanceTo(hip) > 1.35; this.wren.whole.visible = shown; for (const strip of this.wren.strips) strip.mesh.visible = shown;
    } else if (!after) { this.wren.whole.visible = true; for (const strip of this.wren.strips) strip.mesh.visible = true; }
    camera.updateMatrixWorld();
    return fov;
  }
}

// Water that is thrown up where she goes in: hundreds of drops, all worked out by the graphics card from the time alone
function makeSplash() {
  const count = 900, shape = new THREE.BufferGeometry(), own = new Float32Array(count * 4), info = { time: { value: 0 }, tall: { value: 1080 }, size: { value: 1 } };
  const random = makeRandom(7), arms = Array.from({ length: 11 }, () => random() * 6.28);   // the crown has thicker and thinner parts
  for (let i = 0; i < count; i++) own.set([arms[i % 11] + (random() - 0.5) * (i % 3 ? 0.35 : 6), random(), random(), i % 6 ? 0 : 1], i * 4);
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); shape.setAttribute('own', new THREE.BufferAttribute(own, 4));
  const drops = new THREE.Points(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: info,
    vertexShader: `attribute vec4 own; uniform float time, tall, size; varying float vSee;
      void main() {
        float time = time / sqrt(size);                   // a small splash is also a quick one
        // A crown that opens, and a thin column in the middle
        float out1 = own.w > 0.5 ? 0.5 : 1.2 + own.y * 3.2, high = own.w > 0.5 ? 7.0 + own.z * 7.0 : 3.0 + own.z * 6.5;
        vec3 p = vec3(cos(own.x) * (0.2 + own.z * 1.1 + out1 * time), high * time - 4.9 * time * time, sin(own.x) * (0.2 + own.z * 1.1 + out1 * time)) * size;
        vSee = step(-0.3, p.y) * smoothstep(1.9, 0.6, time) * (0.08 + 0.92 * own.z * own.z);
        vec4 at = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * at;
        gl_PointSize = clamp((0.03 + 0.11 * own.y * own.y * own.y) * (0.12 + 0.88 * size) * projectionMatrix[1][1] * tall / max(-at.z, 0.4), 1.0, 160.0);
      }`,
    fragmentShader: `varying float vSee; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.62, 0.8, 0.95) * (0.12 + 0.88 * vSee), smoothstep(1.0, 0.45, r) * 0.42 * vSee); }`,
  }));
  drops.frustumCulled = false; drops.renderOrder = 40; drops.visible = false; drops.info = info;
  return drops;
}
