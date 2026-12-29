// THE LEAP, the last part: Wren goes under, sinks, swims up and takes her first breath. Then the camera flies away from her. js/jump.js starts it after the splash.
// Under water is a scene of its own (js/deep.js). Foam covers the picture while one scene takes over from the other,
// so it looks like one camera move. The numbers are in data/sea.js.
import * as THREE from 'three';
import { DEEP, NIGHT } from '../data/leap.js';
import { DOWN_AT, ENDING, HEAD, PATH, SEARCH, UNDER, UNDER_AT, UNDER_TIME, UNDER_VIEWS, UP, UP_AT, UP_TIME, UP_VIEWS } from '../data/sea.js';
import { useAir } from './atmosphere.js';
import { makeDeep } from './deep.js';
import { makeActing, through } from './wren-moves.js';

const HIPS = 0.95, HEAD_AT = 0.17, ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const along = (views, key, t, out) => { const times = views.map((v) => v.t); return out.set(...[0, 1, 2].map((k) => through(times, views.map((v) => v[key][k]), t))); };
const TIMES = PATH.map((p) => p[0]), pathAt = (t, k) => through(TIMES, PATH.map((p) => p[k]), t);

export class Dive {
  constructor({ place, camera, sound, rumble, splash, say }) {
    Object.assign(this, { place, camera, sound, rumble, splash, say, stage: place.leap, part: '', time: 0 });
    this.at = new THREE.Vector3(); this.look = new THREE.Vector3(); this.up = new THREE.Vector3(); this.hip = new THREE.Vector3(); this.wind = new THREE.Vector3(); this.aim = new THREE.Matrix4();
    this.acting = makeActing(place.wren);
    this.veil = makeVeil(this.stage); place.scene.add(this.veil);
    this.lights = SEARCH.map((own) => { const beam = this.stage.beam(own.from, own.to, 0.5, 13, [0.8, 0.9, 1.0], 0); beam.visible = false; return { ...own, beam, spot: new THREE.Vector3() }; });
  }
  // Once, while the place is being loaded: makes the deep and draws it, so nothing stutters later
  async make(graphics) {
    const { stage, camera, place } = this;
    stage.deep ||= await makeDeep(stage, graphics.renderer);
    place.hideWren(true);
    this.deep = stage.deep; this.low = makeActing(this.deep.wren);
    this.deepVeil = this.veil.clone(); this.deep.scene.add(this.deepVeil);
    this.ready();
    // Everything that is hidden now but seen later is drawn once
    useAir(DEEP); camera.position.set(2, -9, 66); camera.lookAt(-0.4, -8, 60); camera.updateMatrixWorld(); this.foam(0.5, -1);
    graphics.show(this.deep.scene, camera); graphics.draw();
    useAir(NIGHT); this.splash.visible = true; place.hideWren(false); graphics.show(); graphics.draw(); this.splash.visible = false; place.hideWren(true);
    this.foam(0, -1);
  }
  get on() { return this.part !== ''; }
  // The scene to draw, or nothing for the normal one
  get scene() { return this.part === 'under' ? this.deep.scene : null; }

  // Her cloth starts hanging the way it should when she goes in
  ready() {
    this.put(this.low, 0, UNDER); const { wind, pull, drag } = this.low;
    this.deep.wren.settle(1.2, wind, pull, drag);
  }
  // Puts her into the right move
  put(acting, t, list) {
    let start = 0, i = 0; while (i < list.length - 1 && t >= start + list[i][1]) start += list[i++][1];
    const [name, , melt] = list[i], own = t - start;
    if (list === UNDER) acting.place.set(DOWN_AT[0], pathAt(t, 1) - HIPS, DOWN_AT[1] + pathAt(t, 2)); else acting.place.set(UP_AT[0], -HEAD, UP_AT[1]);
    acting.heading.identity();
    acting.show(name, own, own < melt && i ? { name: list[i - 1][0], t: list[i - 1][1] + own } : null, melt ? own / melt : 1);
  }

  start() {
    const { sound, deep, stage } = this;
    Object.assign(this, { part: 'under', time: 0 });
    stage.diving = true;
    this.wet = 0;
    deep.info.entry.value.set(DOWN_AT[0], 0, DOWN_AT[1]);
    // The Wren above the water gets ready to come up, unseen
    this.put(this.acting, 0, UP); for (const strip of this.place.wren.strips) strip.started = false; this.place.wren.last = this.place.wren.air = null;
    this.update(0);
  }
  stop() {
    if (!this.on) return;
    this.part = ''; this.stage.diving = this.stage.mirrored = false; this.foam(0, -1);
    this.stage.water.info.ring.value.set(0, 0, 0, 0); this.stage.water.info.choppy.value = 1; this.splash.info.size.value = 1;
    this.stage.beacon.visible = false; for (const { beam } of this.lights) beam.visible = false;
    this.sound.under(false);
    this.ready();
  }
  // How long the music of the ending has been playing. Below 0: not yet
  get music() { return this.part === 'up' ? this.time - ENDING.music : -1; }
  passed(t, dt) { return this.time >= t && this.time - dt < t; }

  // Returns true when all of it is over
  update(dt) {
    this.time += dt;
    if (this.part === 'under' && this.time >= UNDER_TIME) { this.rise(); }
    if (this.part === 'under') this.sink(dt); else this.float(dt);
    return this.part === 'up' && this.time >= UP_TIME;
  }

  sink(dt) {
    const { deep, low, sound, rumble, time } = this, { wren } = deep;
    this.put(low, time, UNDER);
    this.hip.copy(low.place); this.hip.y += HIPS;
    // The water that rushes past her while she goes down pulls the scarf up
    const fall = (pathAt(time + 0.05, 1) - pathAt(time, 1)) / 0.05;
    this.wind.copy(low.wind); if (fall < 0) this.wind.y -= fall * 0.7;
    if (dt) { wren.live(Math.min(dt, 0.1), time * 0.45, this.wind, low.pull, low.drag); wren.drawCloth(); }
    sound.under(true);
    deep.follow(wren.whole.position, time); deep.move(dt);
    wren.light.scale.setScalar(0.34);
    // The other Wren: her scarf floats already when she comes up
    const { acting } = this, { wren: other } = this.place;
    if (dt) other.live(Math.min(dt, 0.1), time * 0.45, acting.wind, acting.pull, acting.drag);
    for (const t of [1.7, 2.9, 4.0]) if (this.passed(t, dt)) { sound.heartbeat(); rumble.play(0.16, 0.03, 90); }
    for (const t of [0.9, 2.5, 4.4, 6.6, 8.3]) if (this.passed(t, dt)) sound.bubbles(t < 1 ? 9 : 4);
    for (const t of [4.95, 6.3, 7.6, 8.75]) if (this.passed(t, dt)) { sound.stroke(); rumble.play(0.12, 0.1, 160); }
    // Foam: at first everywhere, then it clears. Just below the surface it comes back.
    this.foam(Math.max(1 - ease(time / 1.25), ease((time - UNDER_TIME + 0.3) / 0.3)), -1);
  }
  // Up through the surface
  rise() {
    const { place, stage, sound, rumble, splash } = this;
    this.time -= UNDER_TIME; this.part = 'up';
    stage.diving = false; stage.mirrored = true;
    place.setLight(0, 60, 100, 260); stage.watchers.visible = true;
    const { ring, choppy } = stage.water.info; ring.value.set(UP_AT[0] + 0.1, UP_AT[1], 0.2, 5); choppy.value = 0.6;
    place.hideWren(false);
    sound.under(false); sound.breach(); rumble.play(0.6, 0.5, 300);
    splash.info.size.value = 0.3; splash.info.time.value = 0; splash.visible = true;
    this.wet = 1;
  }
  float(dt) {
    const { acting, place, stage, time, splash, sound } = this, { wren } = place;
    this.put(acting, time, UP);
    // Once she has her breath back she stays low in the water. Without this her belt would come out with every stroke.
    wren.whole.position.y -= (wren.bones.Head.getWorldPosition(this.look).y - HEAD_AT) * 0.8 * ease((time - 2.2) / 1.2);
    wren.whole.updateMatrixWorld(true);
    this.hip.copy(wren.whole.position);
    if (dt) { wren.live(Math.min(dt, 0.1), 5 + time * 0.8, acting.wind, acting.pull, acting.drag); wren.drawCloth(); }
    splash.position.set(UP_AT[0], 0, UP_AT[1] - 0.1); splash.info.time.value = Math.max(0, time - 0.3); splash.visible = time > 0.3 && time < 1.6;
    stage.water.info.ring.value.z = 0.12 + 0.16 * Math.exp(-time * 1.1);
    for (const [lamp, at, power, reach] of [[stage.rim, [-1.7, 1.4, -1.6], 9, 8], [stage.cool, [2.1, 2.2, 1], 5, 9]]) { lamp.position.set(UP_AT[0] + at[0], at[1], UP_AT[1] + at[2]); lamp.intensity = power; lamp.distance = reach; }
    if (this.passed(0.62, dt)) sound.gasp();
    if (this.passed(2.7, dt)) sound.gasp(0.5);
    if (this.passed(ENDING.talk, dt)) this.say('made');
    for (const t of [1.9, 3.6, 5.2, 7.3, 9.4, 11.6]) if (this.passed(t, dt)) sound.lap();
    // Far away she is only a small blue light. The light is drawn bigger there, so it can still be seen.
    const gone = along(UP_VIEWS, 'at', time, this.at).length(), away = ease((time - ENDING.away) / 6);
    wren.light.scale.setScalar(0.2);
    const { beacon } = stage, { size } = beacon.geometry.attributes;
    beacon.visible = away > 0; beacon.position.set(this.hip.x, HEAD - HIPS + this.hip.y + 0.1, this.hip.z); size.setX(0, gone * 0.03 * away); size.needsUpdate = true;
    // So far away she is smaller than her light, so nobody sees that she is not drawn any more
    const small = gone > 110; wren.whole.visible = !small; for (const { mesh } of wren.strips) mesh.visible = !small;
    stage.water.info.choppy.value = 0.6 + 0.4 * away;
    for (const { beam, spot, to, swing, speed } of this.lights) {
      beam.visible = away > 0; beam.material.uniforms.power.value = 0.3 * ease((time - ENDING.away - 2) / 4);
      beam.aim(spot.set(to[0] + Math.sin(time * speed * 2) * swing, to[1], to[2] + Math.cos(time * speed * 1.3) * swing * 0.5));
    }
    // The water runs down the picture, and the last drops slide off
    this.wet = Math.max(0, 1 - time / 3.6);
    this.foam(1, 1.25 - 1.7 * ease(time / 0.42));
  }

  // much: how much of the picture is foam. line: below this height it covers the picture, -1 when there is no such line
  foam(much, line) {
    const { info } = this.veil;
    info.much.value = much; info.line.value = line; info.wet.value = this.part === 'up' ? this.wet : 0; info.time.value = this.stage.time.value;
    const shown = line > -1 ? line > -0.4 || this.wet > 0 : much > 0.001;
    this.veil.visible = shown && this.part !== 'under'; if (this.deepVeil) this.deepVeil.visible = shown && this.part !== 'up';
  }

  // Puts the camera there. Returns how wide it sees.
  view() {
    const { camera, at, look, up, hip, time } = this, deep = this.part === 'under', views = deep ? UNDER_VIEWS : UP_VIEWS;
    along(views, 'at', time, at); along(views, 'look', time, look); along(views, 'up', time, up);
    if (deep) { at.add(hip); look.add(hip); at.y = Math.min(at.y, -0.12); at.x += Math.sin(time * 0.7) * 0.12; at.y += Math.sin(time * 0.9) * 0.05 * ease(time) * ease((UNDER_TIME - time) / 2); } else {
      at.x += UP_AT[0]; at.z += UP_AT[1]; look.x += UP_AT[0]; look.z += UP_AT[1];
      // The camera swims too
      const calm = ease(time / 1.5); at.y += Math.sin(time * 1.7) * 0.035 * calm; up.x += Math.sin(time * 1.1) * 0.012 * calm;
    }
    camera.position.copy(at); camera.quaternion.setFromRotationMatrix(this.aim.lookAt(at, look, up.normalize())); camera.updateMatrixWorld();
    return through(views.map((v) => v.t), views.map((v) => v.fov), time);
  }
}

// Foam in front of the camera, and drops on the glass after she comes up. A drop shows the factory upside down, like a real one.
function makeVeil(stage) {
  const info = { much: { value: 0 }, line: { value: -1 }, wet: { value: 0 }, time: { value: 0 }, clouds: { value: stage.sky.clouds }, world: { value: stage.water.picture.texture }, wide: { value: 16 / 9 } };
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, uniforms: info,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D clouds, world; uniform float much, line, wet, time, wide; varying vec2 vAt;
      float cloud(vec2 p) { return texture2D(clouds, p).r; }
      vec2 dice(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      // Round bubbles of one size. x: inside, y: the bright rim
      vec2 round1(vec2 p) {
        vec2 cell = floor(p), out1 = vec2(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = cell + vec2(x, y), d = dice(c); float size = 0.18 + 0.34 * d.x * d.y, r = length(p - c - 0.2 - 0.6 * d) / size; if (r < 1.0) { out1.x = 1.0; out1.y = max(out1.y, smoothstep(0.55, 0.95, r) * smoothstep(1.0, 0.95, r) + 0.6 * smoothstep(0.35, 0.0, length(p - c - 0.2 - 0.6 * d + size * vec2(0.35, -0.4)) / size)); } }
        return out1;
      }
      void main() {
        vec2 p = vec2(vAt.x * wide, vAt.y); vec3 color = vec3(0.0); float cover = 0.0;
        // Torn, streaky water: the noise is long in the direction it moves
        float n = cloud(vec2(p.x * 0.7, p.y * 0.26 - time * 0.42)) * 0.5 + cloud(vec2(p.x * 1.7 + 0.3, p.y * 0.7 - time * 0.9)) * 0.32 + cloud(vec2(p.x * 4.1, p.y * 2.0 - time * 1.7)) * 0.18;
        float edge = line > -0.9 ? line + (cloud(vec2(p.x * 0.16, time * 0.05)) - 0.5) * 0.5 + (cloud(vec2(p.x * 0.8, time * 0.3)) - 0.5) * 0.10 : 9.0;
        if (much > 0.0 && vAt.y < edge + 0.12) {
          vec2 b = round1(p * vec2(15.0, 13.0) + vec2(3.0, -9.0 * time)), c = round1(p * 38.0 + vec2(7.0, -19.0 * time));
          float white = smoothstep(0.42, 0.78, n), thick = smoothstep(1.0 - much * 1.3, 1.45 - much * 1.3, n + 0.1);
          cover = clamp(max(thick, max(b.x * 0.16, c.x * 0.2) * smoothstep(0.62 - much * 0.6, 0.85 - much * 0.6, n)), 0.0, 1.0) * smoothstep(edge + 0.05, edge - 0.05, vAt.y + (n - 0.5) * 0.12);
          color = mix(vec3(0.006, 0.055, 0.095), vec3(0.24, 0.42, 0.48), white * white) + vec3(0.30, 0.52, 0.6) * (b.y * 0.05 + c.y * 0.10) * (0.3 + white);
          color += vec3(0.26, 0.38, 0.42) * smoothstep(edge - 0.22, edge, vAt.y) * (0.15 + 1.5 * smoothstep(0.3, 0.75, n)) * step(-0.9, line);
        }
        if (wet > 0.0) {
          vec2 q = p * vec2(7.0, 4.6), cell = floor(q), d = dice(cell + 3.0), e = dice(cell + 71.0);
          float slide = (1.0 - wet) * (0.25 + e.y) * step(0.45, e.x), size = (0.03 + 0.15 * d.x * d.x * d.y) * smoothstep(0.0, 0.35, wet - 0.75 * e.x + 0.35);
          vec2 to = fract(q) - vec2(0.25 + 0.5 * d.x, 0.75 - 0.45 * d.y * 0.6 - slide * 0.45); to.y *= to.y > 0.0 ? 0.62 : 1.0; to.x += 0.012 * sin(q.y * 9.0);
          float r = length(to) / max(size, 0.001);
          if (r < 1.0 && size > 0.012) {
            vec3 seen = textureLod(world, clamp(vec2(vAt.x + to.x * 1.5, 0.27 - 0.16 * to.y / size), 0.01, 0.99), 1.5).rgb;   // the mirror picture holds the factory upside down
            vec3 drop = seen * (0.55 + 0.6 * smoothstep(1.0, 0.4, r)) + vec3(0.03, 0.05, 0.07) + vec3(0.4, 0.5, 0.55) * smoothstep(0.26, 0.05, length(to / size - vec2(-0.3, 0.38)));
            float show = smoothstep(1.0, 0.8, r) * 0.8 * (1.0 - cover); color = mix(color, drop, show / max(show + cover, 0.001)); cover = max(cover, show);
          }
        }
        if (cover < 0.004) discard;
        gl_FragColor = vec4(color, cover);
      }`,
  }));
  veil.layers.set(1);                                     // not in the mirror picture of the sea
  veil.frustumCulled = false; veil.renderOrder = 100; veil.visible = false; veil.info = info;
  return veil;
}
