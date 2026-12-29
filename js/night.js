// The night in the factory: the night vision goggles, how dark it is around Wren, what the cameras see,
// the Arc launcher's lightning, and everything the machines do to her ears.
import { Vector3 } from 'three';
import { CAMERA, UP } from '../data/plant.js';
import { Arcs } from './arcs.js';
import { lampInfo } from './atmosphere.js';

const $ = (id) => document.getElementById(id);
const DOWN = 24;                                     // damage when she is hit by a low bar, or falls beside the platform

export class Night {
  // game: world, player, walkers, drones, stealth, sound, effects, vitals, hud, rumble, and helpers from js/main.js: farFrom, panOf, shake, missionNow
  constructor(stage, game) {
    Object.assign(this, game);
    this.arcs = new Arcs(stage);
    this.goggles = false;                            // are they on?
    this.shown = -1;
    this.at = new Vector3();
  }
  get plant() { return this.world.plant; }

  // Called after going to another place
  arrive(level) {
    const { plant, player, sound, effects, farFrom, panOf } = this;
    $('hud').classList.toggle('night', !!plant);
    this.turn(false, true);
    this.arcs.clear();
    if (!plant) return;
    plant.wren = player;
    this.level(level);
    const { on, lamps } = plant;
    on.slam = (at) => { const far = farFrom(at); if (far < 60) { sound.press(far, panOf(at)); if (far < 14) this.shake(0.22); } };
    on.spark = (at) => { if (farFrom(at) < 45) { effects.weld(at); if (Math.random() < 0.35) sound.weld(farFrom(at), panOf(at)); } };
    on.bump = (at) => { this.vitals.hit(DOWN, at); sound.clunk(2, 0); this.hud.toast('Duck!', false); };
    on.door = (at) => sound.slide(farFrom(at), panOf(at));
    lamps.on.noticed = (camera) => sound.wonder(farFrom(camera.center), panOf(camera.center));
    lamps.on.seen = (camera) => this.caught(camera);
    lamps.on.zap = (at) => { if (at) { sound.powerDown(); effects.splash(at); } };
    lamps.on.door = () => sound.slide(8, 0);
  }
  level(level) { if (this.plant) this.plant.lamps.slow = CAMERA.slow[level] ?? 1; }

  // A camera is sure that it saw her: the alarm goes off
  caught() {
    const mission = this.missionNow();
    if (!mission || mission.loud) return;
    this.hud.toast('A camera saw you!', false);
    this.sound.alarm();
    this.rumble.play(0.6, 0.4, 260);
    mission.alarm();
    this.walkers.hear(this.at.set(this.player.pos.x, this.player.pos.y, this.player.pos.z), 42, 0.8);
  }

  turn(on, quietly) {
    if (this.goggles === on && !quietly) return;
    this.goggles = on;
    if (!quietly) this.sound.goggles(on);
    if (quietly) lampInfo.nightView.value = on ? 1 : 0;
    $('goggles').classList.toggle('on', on);
  }

  // How well the walkers can see her here. The alarm, and the way out, are bright.
  get light() {
    const { plant, player: { pos } } = this;
    if (!plant || plant.riding || plant.lamps.emergency || pos.y > 20) return 1;
    return plant.lightAt(pos.x, pos.z);
  }

  // The bolt of the Arc launcher lands. Returns how many robots it caught.
  zap(report, { reach, stun }) {
    const { effects, walkers, drones, sound, farFrom, panOf } = this, at = report.point.clone();
    if (report.from) at.lerp(report.from, Math.min(0.5, 0.3 / Math.max(0.3, report.from.distanceTo(at))));   // a little in front of the wall
    effects.zap(at, farFrom(at));
    sound.crackle(farFrom(at), panOf(at));
    let caught = 0;
    for (const w of walkers.list) if (!w.dead && w.state !== 'off' && w.center.distanceTo(at) < reach && (w === report.target || walkers.clear(at, w.center))) { this.arcs.add(at, w.center, 0.7); w.zap(stun); caught++; }
    for (const d of [...drones.list]) if (!d.dead && d.center.distanceTo(at) < reach) { this.arcs.add(at, d.center); d.break(); effects.burst(d.center, farFrom(d.center)); sound.burst(farFrom(d.center), panOf(d.center)); this.missionNow()?.robotHit(0, true, 'body', d); caught++; }
    if (this.plant) { const before = this.plant.lamps.cameras.filter((c) => c.blind > 0).length; this.plant.lamps.dazzle(at, reach); caught += this.plant.lamps.cameras.filter((c) => c.blind > 0).length > before ? 1 : 0; }
    for (let i = 0; i < 4; i++) this.arcs.add(at, this.at.set(at.x + (Math.random() - 0.5) * 4, at.y + (Math.random() - 0.6) * 3, at.z + (Math.random() - 0.5) * 4), 0.25);
    if (caught) this.hud.toast(caught > 1 ? `Zapped ${caught}!` : 'Zapped!', true);
    return caught;
  }

  update(dt, actions, mission) {
    this.arcs.update(dt);
    const { plant, player, sound } = this;
    if (!plant) return;
    if (actions.night) this.turn(!this.goggles);
    const { value } = lampInfo.nightView, goal = this.goggles ? 1 : 0;
    lampInfo.nightView.value = Math.abs(goal - value) < 0.01 ? goal : value + (goal - value) * Math.min(1, dt * 11);

    const { pos } = player, wren = { x: pos.x, y: pos.y, z: pos.z, height: player.height, crouching: player.crouching };
    if (mission) plant.lamps.watch(dt, wren, (a, b) => this.walkers.clear(a, b));
    // The meter shows five steps, so the page is only touched when something changes.
    const light = Math.round(this.light * 4);
    if (light !== this.shown) { this.shown = light; $('hud-light').dataset.light = light; $('light-word').textContent = ['Dark', 'Dark', 'Dim', 'Lit', 'Lit'][light]; }

    // Beside the platform there is only hot metal.
    if (pos.y < -1.2 && plant.inside(pos.z, pos.y)) { this.vitals.hit(DOWN * 1.5, pos); player.place(0, UP, -84.4, 0); }
    const running = plant.inside(pos.z) && pos.y < 25 && !plant.dark && !plant.stopped;
    sound.setLoop('machines', running ? (plant.riding ? 0.16 : 0.1) : 0);
    sound.setLoop('platform', plant.riding && plant.speed > 0.1 ? 0.05 + plant.speed * 0.014 : 0, 34 + (plant.speed || 0) * 9, 300);
  }
}
