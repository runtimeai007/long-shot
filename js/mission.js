// Plays a mission from data/missions.js: walks through its steps, keeps score and handles checkpoints.
import { Vector3 } from 'three';

const NEW_SCORE = { time: 0, shots: 0, misses: 0, longest: 0, scouts: 0, eyes: 0, rollers: 0, hurt: 0, low: 100, walkers: 0, packs: 0, spotted: 0 };

export class Mission {
  // game holds everything a mission can touch: player, weapon, targets, robots, bolts, radio, world, wind, vitals, sound
  constructor(data, game) {
    this.data = data;
    this.game = game;
    this.on = { checkpoint() {}, give() {}, done() {}, failed() {}, stepDone() {}, tooSlow() {}, save() {} };
    this.score = { ...NEW_SCORE };
    this.objective = 0;
    this.saved = null;
    this.over = false;
    this.index = -1;
    this.health = 100;                               // of the thing Wren protects
    game.wind.strength = data.wind;
    game.world.reset();
    this.next();
  }

  get step() { return this.data.steps[this.index]; }
  get usable() { return !!this.step?.use && this.near(this.step); }

  near({ within, go, use }) {
    const { pos } = this.game.player, at = go || use;
    return Math.hypot(pos.x - at.x, pos.z - at.z) < within;
  }

  next() {
    this.index++;
    this.time = 0;
    this.sent = new Set();
    this.hold = 0;
    this.alarmed = false;
    const { step, game } = this;
    if (!step) { this.over = true; this.on.done(this.result()); return; }
    if (step.say) game.radio.say(step.say);
    if (step.objective !== undefined) this.objective = step.objective;
    if (step.plates) this.plates = new Set(step.plates);
    this.drill = 0;
    this.send(step);
    if (step.gate !== undefined && !step.use) game.world.setGate(step.gate);
    if (step.loud) this.loud = true;                 // from here on, being seen does not matter
    if (step.defend) this.health = 100;
    if (step.drive) game.world.convoy.drive(...step.drive);
    if (step.honk) game.sound.honk();
    if (step.give) this.on.give(step.give);
    if (step.beacon === 'off') game.world.setBeacon(0);
    if (step.beam) { game.world.setBeacon(1, true); game.robots.breakAll(); game.bolts.clear(); game.sound.beam(); game.shake(5); }
    if (step.checkpoint) this.saveHere(step);
  }

  // Lets robots in. Some only come on the hard level.
  send({ scouts = [], ambush = [], rollers = [], climbers = [], patrol }) {
    const { game } = this, comes = (def) => this.comes(def);
    for (const def of [...scouts, ...ambush].filter(comes)) game.robots.drones.add(def);
    for (const def of rollers.filter(comes)) game.robots.rollers.add(def);
    for (const def of climbers.filter(comes)) game.walkers.add(def);
    if (patrol) this.sendPatrols([patrol]);
  }
  // Walkers of a patrol only come once, however often they are asked for.
  sendPatrols(names) { for (const name of names) this.game.walkers.send(name, this.data.patrols[name].filter((def) => this.comes(def))); }
  comes({ only, not }) { return (!only || only === this.game.level) && not !== this.game.level; }
  spotted() { if (!this.loud) this.score.spotted++; }
  // A walker had time to call for help: two armed scouts come for Wren.
  alarm() {
    const { player: { pos }, world, robots, radio } = this.game;
    const base = world.groundAt(pos.x, pos.z);
    for (const s of [-1, 1]) robots.drones.add({ from: [pos.x + s * 90, 45, pos.z + 110], around: [pos.x + s * 9, 11, pos.z + 6], roam: [9, 3, 8], armed: true, base });
    if (this.data.alarm && radio.quiet) radio.say(this.data.alarm.say);
  }
  // Waves come after a number of seconds, or when the convoy gets to a place (x).
  sendWaves(step) {
    for (const wave of [...(step.waves || []), ...(step.lines || [])]) {
      if (this.sent.has(wave) || (wave.x === undefined ? this.time < wave.at : this.game.world.convoy.x > wave.x)) continue;
      this.sent.add(wave);
      this.send(wave);
      if (wave.say) this.game.radio.say(wave.say);
    }
  }

  // ---------- Checkpoints ----------
  // set: how the place is at this point, for coming back later (see reset in js/canyon.js)
  saveHere({ at, set }) {
    const { weapon, vitals, world } = this.game, first = !this.saved;
    this.health = 100;
    if (world.convoy) world.convoy.health = 100;
    if (first) world.reset(set);
    if (set?.patrols) { this.sendPatrols(set.patrols); this.game.walkers.tidy(at.x, at.z, set.patrols); }
    this.saved = { index: this.index, at, guns: [...this.game.arms.carried], objective: this.objective, score: { ...this.score }, zero: weapon.zero, zoomStep: weapon.zoomStep };
    vitals.refill();
    this.game.arms.refill();
    if (first) this.placeWren(at); else this.on.checkpoint();
    this.on.save(this.saved);
  }
  placeWren(at) { this.game.player.place(at.x, at.y ?? this.game.world.groundAt(at.x, at.z), at.z, at.turn); }

  restart() {
    const { saved, game } = this;
    game.robots.clear();
    game.stealth.clear();
    this.loud = false;
    game.bolts.clear();
    game.bullets.clear();
    game.radio.clear();
    game.vitals.refill();
    game.arms.reset(saved.zero, saved.zoomStep);
    const { set } = this.data.steps[saved.index];
    game.world.reset(set);
    this.sendPatrols(set?.patrols || []);
    if (saved.guns) game.arms.carried = saved.guns.filter((id) => game.arms.list[id]);
    this.score = { ...NEW_SCORE, ...saved.score };
    this.objective = saved.objective;
    this.health = 100;
    this.index = saved.index;
    this.over = false;
    this.placeWren(saved.at);
    this.next();
  }

  // Goes on from a checkpoint that was kept when the game was closed
  resume(saved) {
    this.saved = { ...saved, score: { ...NEW_SCORE, ...saved.score } };
    this.restart();
  }

  fail(reason) {
    if (this.over) return;
    this.over = true;
    this.on.failed(reason);
  }

  // ---------- What the player does ----------
  shotFired() {
    this.score.shots++;
    if (this.step?.limit && !this.drill) this.drill = 0.001;       // the first shot starts the clock
  }
  // A shot at a scout that broke while the bullet was still flying is not the player's fault.
  shotMissed(aimedAt) { if (!aimedAt?.dead) this.score.misses++; }
  plateHit(target, distance) {
    this.score.longest = Math.max(this.score.longest, distance);
    if (this.plates?.delete(target.distance)) this.game.sound.chime();
  }
  robotHit(distance, broke, area, target) {
    this.score.longest = Math.max(this.score.longest, distance);
    if (!broke) return;
    if (target.isDrone) this.score.scouts++;
    if (target.isRoller) this.score.rollers++;
    if (area === 'sensor') this.score.eyes++;
    if (target.isWalker) this.score.walkers++;
    if (target.isWalker && area === 'pack') this.score.packs++;
  }
  // Something Wren protects was hit: the beacon, or the convoy. Trucks are tough, so bolts do little to them.
  friendHit(damage, bolt = false) {
    const { convoy } = this.game.world;
    if (this.over || !convoy && !this.step?.defend) return;
    if (bolt) damage *= this.data.boltShare ?? 1;
    this.health = Math.max(0, this.health - damage);
    this.score.hurt += damage;
    this.score.low = Math.min(this.score.low, this.health);
    if (convoy) convoy.health = this.health;
    if (this.health === 0) this.fail(convoy ? 'The convoy was stopped.' : `The ${(this.step.guard || 'beacon').toLowerCase()} was destroyed.`);
  }

  // ---------- Every frame ----------
  update(dt, actions) {
    if (this.over) return;
    const { step, game } = this;
    this.score.time += dt;
    this.time += dt;
    this.sendWaves(step);
    if (!this.finished(step, dt, actions)) return;
    if (step.task) this.on.stepDone();
    this.next();
  }

  finished(step, dt, actions) {
    const { game } = this;
    if (step.plates) {
      if (this.drill) this.drill += dt;
      if (this.plates.size && step.limit && this.drill > step.limit[game.level]) {
        this.plates = new Set(step.plates);          // too slow: all of them count again
        this.drill = 0;
        this.on.tooSlow();
      }
      return this.plates.size === 0;
    }
    if (step.scouts) {
      if (step.alarm && !this.alarmed && this.time > step.alarm) {
        this.alarmed = true;
        this.send({ scouts: step.backup });
        game.radio.say(step.backupSay);
        game.sound.alarm();
      }
      return game.robots.alive === 0;
    }
    if (step.locks) return game.world.locks.every((lock) => lock.dead);
    if (step.rollers) return game.robots.alive === 0;
    if (step.arrive) return !game.world.convoy.speed && game.world.convoy.x < step.arrive && (!step.clear || game.robots.alive === 0) && !(step.waves || []).some((wave) => !this.sent.has(wave));
    if (step.walkers) return game.walkers.left(step.walkers) === 0;
    if (step.go) return this.near(step);
    if (step.use) {
      this.hold = actions.use && this.near(step) ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      if (this.hold < step.seconds) return false;
      if (step.opens) game.world.setCrate(1);
      if (step.gate) game.world.setGate(1);
      return true;
    }
    if (step.defend) {
      const done = Math.min(1, this.time / step.defend);
      if (step.bridge) game.world.setBridge(done); else game.world.setBeacon(done);
      return this.time >= step.defend;
    }
    if (step.beam) return this.time > step.seconds;
    return step.wait ? game.radio.quiet : true;
  }

  // ---------- For the screen ----------
  // What to show: the task, bars under it, a hint and signs in the world.
  view(device) {
    const { step, game } = this;
    const view = { key: this.index, task: step?.task || '', bars: [], hint: step?.[device] || '', markers: [] };
    if (!step) return view;
    if (step.plates) {
      if (step.plates.length > 1) view.task += ` ${step.plates.length - this.plates.size}/${step.plates.length}`;
      if (step.limit) {
        const limit = step.limit[game.level], left = Math.max(0, limit - this.drill);
        view.bars.push({ label: this.drill ? `${Math.ceil(left)} seconds` : `${limit} seconds, starts when you fire`, share: left / limit, warn: left < limit * 0.3 });
      }
      for (const t of game.targets.list) {
        if (this.plates.has(t.distance)) view.markers.push({ kind: 'goal', label: `${t.distance} m`, point: t.center.clone().setY(t.center.y + t.radius) });
      }
    }
    if (step.alarm && !this.alarmed) view.bars.push({ label: `Alarm in ${Math.ceil(step.alarm - this.time)} s`, share: 1 - this.time / step.alarm, warn: this.time > step.alarm * 0.7 });
    if (step.scouts && !step.arrive) view.bars.push({ label: `${game.robots.alive} left`, share: null });
    if (step.walkers) {
      const left = game.walkers.groups.get(step.walkers).filter((w) => !w.dead);
      view.bars.push({ label: `${left.length} left`, share: null });
    }
    if (step.locks) {
      const left = game.world.locks.filter((lock) => !lock.dead);
      view.bars.push({ label: `${left.length} left`, share: null });
      for (const lock of left) view.markers.push({ kind: 'goal', label: '', point: lock.center.clone().setY(lock.center.y + 1.3) });
    }
    if (step.go || step.use) { const at = step.go || step.use; view.markers.push({ kind: 'goal', label: step.sign, point: new Vector3(at.x, game.world.groundAt(at.x, at.z) + (step.high || 2.4), at.z) }); }
    if (step.use && this.hold > 0) view.bars.push({ label: step.busy, share: this.hold / step.seconds });
    if (step.defend) view.bars.push({ label: step.bridge ? 'Bridge' : 'Power', share: this.time / step.defend });
    if (step.guard) view.bars.push({ label: step.guard, share: this.health / 100, warn: this.health < 40 });
    if (step.guard === 'Convoy') view.markers.push({ kind: 'friend', label: 'Convoy', point: game.world.convoy.middle.clone().setY(game.world.convoy.middle.y + 3.4) });
    const eye = game.player.camera.position;
    for (const robot of [...game.robots.drones.list, ...game.robots.rollers.list]) {
      if (robot.big) view.bars.unshift({ label: 'Big one', share: 1 - robot.hits / robot.data.hits, warn: true });
      view.markers.push({ kind: 'enemy', point: robot.center.clone().setY(robot.center.y + (robot.isDrone ? 1.1 : robot.data.radius + 0.4)), label: `${Math.round(robot.center.distanceTo(eye))} m` });
    }
    if (game.walkers.list.length) view.markers.push(...game.stealth.signs(eye));
    if (game.stealth.bar) view.bars.unshift(game.stealth.bar);
    view.bars.length = Math.min(view.bars.length, 2);
    return view;
  }

  result() {
    const { shots, misses, low, spotted } = this.score, star = { convoy: low >= this.data.keep, spotted: spotted === 0 }[this.data.star] ?? misses === 0;
    return { ...this.score, star, accuracy: shots ? Math.round(((shots - misses) / shots) * 100) : 0 };
  }
}
