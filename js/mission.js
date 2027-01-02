// Plays a mission from data/missions.js: walks through its steps, keeps score and handles checkpoints.
import { Vector3 } from 'three';
import { LEVELS } from '../data/enemies.js';
import { RIDE, ROOM, UP, WHOLE } from '../data/plant.js';
import { FIRE } from '../data/roof.js';
import { REST } from '../data/valley.js';

const NEW_SCORE = { time: 0, shots: 0, misses: 0, longest: 0, scouts: 0, eyes: 0, rollers: 0, hurt: 0, low: 100, walkers: 0, packs: 0, spotted: 0, bikes: 0, boxes: 0, alarms: 0, wasted: 0 };
const BOX = 2.4, OPENING = 0.7;                       // how close to an ammo box, and seconds to open it

export class Mission {
  // game holds everything a mission can touch: player, weapon, targets, robots, bolts, radio, world, wind, vitals, sound
  constructor(data, game) {
    this.data = data;
    this.game = game;
    this.on = { card() {}, box() {}, stones() {}, checkpoint() {}, give() {}, done() {}, failed() {}, stepDone() {}, tooSlow() {}, save() {}, dark() {}, place() {}, curtain() {}, burn() {}, jump() {} };
    this.score = { ...NEW_SCORE };
    this.objective = 0;
    this.saved = null;
    this.over = false;
    this.index = -1;
    this.health = 100;                               // of the thing Wren protects
    game.wind.strength = data.wind;
    game.wind.across = false;
    game.world.reset();
    this.next();
  }

  // Mission 4 has a calmer wind on Easy. The older missions keep theirs.
  windOf(strength) { return typeof strength === 'object' ? strength[this.game.level] : this.data.spare ? strength * (LEVELS[this.game.level].wind ?? 1) : strength; }
  get step() { return this.data.steps[this.index]; }
  get usable() { return !!this.step?.use && this.near(this.step) || !!this.box; }
  // The ammo box beside Wren, when her guns do not have endless rounds
  get box() { const { world, player: { pos } } = this.game; return this.data.spare && !world.buggy?.driving && world.ammo?.find((b) => !b.wait && Math.hypot(b.x - pos.x, b.z - pos.z) < BOX); }

  near({ within, go, use }) {
    const { pos } = this.game.player, at = go || use;
    if (at.y !== undefined && Math.abs(pos.y - at.y) > 1.6) return false;   // on another floor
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
    if (step.calm) { game.robots.breakAll(); game.bolts.clear(); }
    if (step.dark) game.world.plant.dark = true;     // the factory stands still
    if (step.red) game.world.plant.alarm(true);      // red lamps, and the belts run again
    if (step.exit) game.world.setExit(1);
    if (step.rides) game.world.plant.ride();
    if (step.curtain !== undefined) this.on.curtain(step.curtain);
    if (step.move) { this.on.place(step.move); game.world.reset(step.set); this.placeWren(step.at); }
    if (step.lift) game.world.openLift();
    if (step.jump) this.on.jump(step.jump);
    if (step.storm) game.world.storm.set(step.storm);
    if (step.wind !== undefined) game.wind.strength = this.windOf(step.wind);
    if (step.across !== undefined) game.wind.across = step.across;
    if (step.drops) game.world.setCannon('falls');
    if (step.pump !== undefined) game.world.usePump(step.pump);
    if (step.card) this.on.card(...step.card);
    if (step.park) game.world.buggy.parking = {};
    if (step.checkpoint) this.saveHere(step);
  }

  // Lets robots in. Some only come on the hard level.
  send({ scouts = [], ambush = [], rollers = [], climbers = [], guards = [], bikes = [], patrol }) {
    const { game } = this, comes = (def) => this.comes(def), most = this.step?.most?.[game.level] ?? 99;
    for (const def of [...scouts, ...ambush].filter(comes)) game.robots.drones.add(def);
    for (const def of rollers.filter(comes)) game.robots.rollers.add(def);
    for (const def of [...climbers, ...guards].filter(comes)) game.walkers.add(def);
    for (const def of bikes.filter(comes)) if (game.robots.chasers.alive < most) game.robots.chasers.add(def);
    if (patrol) this.sendPatrols([patrol]);
  }
  // Walkers of a patrol only come once, however often they are asked for.
  sendPatrols(names) { for (const name of names) this.game.walkers.send(name, this.data.patrols[name].filter((def) => this.comes(def))); }
  comes({ only, not }) { return (!only || only === this.game.level) && not !== this.game.level; }
  spotted() { if (!this.loud) this.score.spotted++; }
  // A walker had time to call for help: two armed scouts come for Wren.
  alarm() {
    const { player: { pos }, world, robots, walkers, radio } = this.game;
    if (!this.loud) this.score.alarms++;
    if (world.plant?.inside(pos.z, pos.y)) {         // in the factory: walkers come out of the wall, but only a few times
      if (this.called >= 2 || this.loud) return;
      this.called++;
      for (const def of this.data.help[world.plant.dark ? 'dark' : 'light'].filter((d) => this.comes(d))) walkers.add({ ...def, hunts: true });
      if (radio.quiet) radio.say(this.data.help.say);
      return;
    }
    const base = world.groundAt(pos.x, pos.z);
    for (const s of [-1, 1]) robots.drones.add({ from: [pos.x + s * 90, 45, pos.z + 110], around: [pos.x + s * 9, 11, pos.z + 6], roam: [9, 3, 8], armed: true, base });
    if (this.data.alarm && radio.quiet) radio.say(this.data.alarm.say);
  }
  // Has the convoy, or the buggy, come as far as x?
  passed(x) { const { convoy, buggy } = this.game.world; return convoy ? convoy.x <= x : buggy.pos.x * buggy.dir >= x * buggy.dir; }
  // Waves come after a number of seconds, or when the convoy or the buggy gets to a place (x).
  sendWaves(step) {
    for (const wave of [...(step.waves || []), ...(step.lines || [])]) {
      if (this.sent.has(wave) || (wave.left !== undefined ? this.locks(step).filter((lock) => !lock.dead).length > wave.left : wave.along !== undefined ? this.game.world.plant.along < wave.along : wave.way !== undefined ? this.game.world.along(this.game.player.pos) < wave.way : wave.x === undefined ? this.time < wave.at : !this.passed(wave.x))) continue;
      this.sent.add(wave);
      this.send(wave);
      if (wave.storm) this.game.world.storm.set(wave.storm);
      if (wave.say) this.game.radio.say(wave.say);
    }
  }

  // ---------- Checkpoints ----------
  // set: how the place is at this point, for coming back later (see reset in js/canyon.js)
  saveHere({ at, set }) {
    const { weapon, vitals, world } = this.game, first = !this.saved;
    this.health = 100;
    this.called = 0;
    if (world.convoy) world.convoy.health = 100;
    if (first) { world.reset(set); this.game.arms.carry(this.data.spare); }
    if (set?.patrols) { this.sendPatrols(set.patrols); this.game.walkers.tidy(at.x, at.z, set.patrols); }
    this.saved = { index: this.index, at, guns: [...this.game.arms.carried], objective: this.objective, score: { ...this.score }, zero: weapon.zero, zoomStep: weapon.zoomStep };
    if (this.data.spare) this.saved.spare = Object.fromEntries(Object.keys(this.data.spare).map((id) => [id, this.game.arms.list[id].weapon.spare]));
    vitals.refill();
    this.game.arms.refill();
    if (first) this.placeWren(at); else this.on.checkpoint();
    this.on.save(this.saved);
  }
  placeWren(at) { if (this.game.world.buggy?.driving) this.game.drive.align(); else this.game.player.place(at.x, at.y ?? this.game.world.groundAt(at.x, at.z), at.z, at.turn); }

  restart() {
    const { saved, game } = this;
    game.robots.clear();
    game.stealth.clear();
    this.loud = false;
    this.called = 0;
    this.on.dark();                                  // the goggles come off
    game.bolts.clear();
    game.bullets.clear();
    game.radio.clear();
    game.vitals.refill();
    game.arms.reset(saved.zero, saved.zoomStep);
    game.arms.carry({ ...this.data.spare, ...saved.spare });
    game.wind.strength = this.windOf(this.data.steps[saved.index].wind ?? this.data.wind);
    game.wind.across = !!this.data.steps[saved.index].across;
    const { set } = this.data.steps[saved.index];
    this.on.curtain(0);
    this.on.place(set?.place || this.data.place);
    game.world.reset(set);
    this.sendPatrols(set?.patrols || []);
    if (saved.guns) { game.arms.carried = saved.guns.filter((id) => game.arms.list[id]); [game.arms.held] = game.arms.carried; }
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
  shotMissed(aimedAt) {
    if (aimedAt?.dead) return;
    this.score.misses++;
    if (this.step?.counts && (!aimedAt || aimedAt.kind === 'lock')) this.score.wasted++;
  }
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
    if (target.isChaser) this.score.bikes++;
  }
  // Something Wren protects was hit: the beacon, or the convoy. Trucks are tough, so bolts do little to them.
  friendHit(damage, bolt = false) {
    const { convoy } = this.game.world;
    if (this.over || !convoy && !this.step?.defend) return;
    if (bolt) damage *= this.data.boltShare ?? 1;
    damage /= this.step?.tough ?? 1;
    this.health = Math.max(0, this.health - damage);
    this.score.hurt += damage;
    this.score.low = Math.min(this.score.low, this.health);
    if (convoy) convoy.health = this.health;
    if (this.health === 0) this.fail(convoy ? 'The convoy was stopped.' : `The ${(this.step.guard || 'beacon').toLowerCase()} was destroyed.`);
  }

  // The locks of this step: all of them, or only some groups
  locks(step) { const { locks } = this.game.world; return step.locks === true ? locks : locks.filter((lock) => step.locks.includes(lock.group)); }
  // Robots that keep a door on the way out locked. The ones she left far below do not count.
  guarding(i) { const { walkers, player } = this.game; return walkers.list.filter((w) => w.door === i && !w.dead && w.pos.y > player.pos.y - 7); }
  // Robots in the control room
  get visitors() { return this.game.walkers.list.filter((w) => !w.dead && w.state !== 'off' && w.pos.y > UP - 0.5 && Math.abs(w.pos.x) < ROOM.right && w.pos.z < ROOM.bottom && w.pos.z > ROOM.top).length; }
  get inRoom() { const { pos } = this.game.player; return pos.y > UP - 0.5 && pos.y < UP + 3 && pos.x > ROOM.left && pos.x < ROOM.right && pos.z > ROOM.top && pos.z < ROOM.bottom; }

  // Every robot that is still after Wren
  get left() { return this.game.robots.alive + this.game.walkers.alive; }

  // ---------- Every frame ----------
  update(dt, actions) {
    if (this.over) return;
    const { step, game } = this;
    this.score.time += dt;
    this.time += dt;
    this.sendWaves(step);
    this.openBox(dt, actions);
    if (step.flee) this.flee(step.flee[game.level], dt);
    if (step.fire) this.burning(dt);
    if (this.over || !this.finished(step, dt, actions)) return;
    if (step.task) this.on.stepDone();
    this.next();
  }

  // Spare rounds. They cost the bonus star, so Wren has to hold the button for a moment.
  openBox(dt, actions) {
    const { box, game } = this;
    this.opening = box && actions.use ? (this.opening || 0) + dt : 0;
    if (this.opening < OPENING) return;
    this.opening = 0;
    this.score.boxes++;
    box.wait = this.data.boxWait;
    game.arms.carry(this.data.spare);
    game.arms.refill();
    this.on.box();
  }
  // The storm is behind the buggy. The farther ahead she is, the faster it comes. Inside it, stones fly.
  flee(speed, dt) {
    const { storm, buggy } = this.game.world, gap = buggy.pos.x - storm.wall;
    storm.set({ to: 9999, speed: Math.max(speed - 5, Math.min(40, speed + (gap - 55) * 0.12)) });
    this.stones = gap < 6 ? (this.stones ?? 0.4) - dt : 0.4;
    if (this.stones <= 0) { this.stones = 0.45; this.on.stones(); }
  }

  // Explosions come along the roof, behind her. In between them it burns.
  burning(dt) {
    const { world, player, level } = this.game, along = world.along(player.pos);
    if (along > FIRE.from) world.burnAfter(FIRE.speed[level], along);
    if (!world.fire.on) return;
    this.burnt = along < world.fire.at ? (this.burnt ?? 0) - dt : 0;
    if (this.burnt < 0) { this.burnt = 0.5; this.on.burn(FIRE.damage[level]); }
  }

  finished(step, dt, actions) {
    const { game } = this;
    if (step.curtain) return this.time > 0.8;        // until it is dark
    if (step.jump) return !!this.landed;
    if (step.plates) {
      if (this.drill) this.drill += dt;
      if (this.plates.size && step.limit && this.drill > step.limit[game.level]) {
        this.plates = new Set(step.plates);          // too slow: all of them count again
        this.drill = 0;
        this.on.tooSlow();
      }
      return this.plates.size === 0;
    }
    if (step.fight) return game.robots.alive === 0 && !(step.waves || []).some((wave) => !this.sent.has(wave));
    if (step.hold) return this.left === 0 && !step.waves.some((wave) => !this.sent.has(wave));
    if (step.rest) return game.player.rested && this.game.arms.weapon.scoped;
    if (step.falls !== undefined) return this.time > step.wait && game.world.towers[step.falls].state === 'lies';
    if (step.drops) return game.world.cannon.state === 'there';
    if (step.race !== undefined) return this.passed(step.race);
    if (step.park) return !game.world.buggy.driving;
    if (step.find !== undefined) {
      const friend = game.world.friends[step.find];
      if (friend.center.distanceTo(new Vector3(game.player.pos.x, game.player.pos.y, game.player.pos.z)) > 3.4) return false;
      friend.found(step.path);
      game.sound.friendly();
      game.vitals.patch();
      return true;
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
    if (step.locks) return this.locks(step).every((lock) => lock.dead);
    if (step.along) {
      const { along, lamps } = game.world.plant;
      lamps.doors.forEach((door, i) => { door.locked = this.guarding(i).length > 0; });
      return along >= step.along - 0.01;
    }
    // Pip copies the plans, but only while Wren keeps the robots out of the room
    if (step.copies) {
      if (this.inRoom && !this.visitors) this.hold += dt;
      return this.hold >= step.copies;
    }
    if (step.rollers) return game.robots.alive === 0;
    if (step.arrive) return !game.world.convoy.speed && game.world.convoy.x < step.arrive && (!step.clear || game.robots.alive === 0) && !(step.waves || []).some((wave) => !this.sent.has(wave));
    if (step.walkers) return game.walkers.left(step.walkers) === 0;
    if (step.go) return this.near(step);
    if (step.use) {
      this.hold = actions.use && this.near(step) ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      if (this.hold < step.seconds) return false;
      if (step.opens) game.world.setCrate(1);
      if (step.builds) { game.world.setCamp(step.builds); game.sound.clunk(5, 0); }
      if (step.takes) game.world.setCannon('taken');
      if (step.starts) game.world.setBeacon(1);
      if (step.board) { game.world.board(); game.drive.getIn(); }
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
    if (step.fight && game.robots.alive) view.bars.push({ label: `${game.robots.alive} left`, share: null });
    if (step.hold) { const more = step.waves.some((wave) => !this.sent.has(wave)); view.bars.push({ label: this.left ? `${this.left} close by${more ? ', more coming' : ''}` : 'More coming', share: null }); }
    this.viewBuggy(view, step, device);
    if (step.find !== undefined) { const friend = game.world.friends[step.find]; view.markers.push({ kind: 'friend', label: friend.name, point: friend.center.clone().setY(friend.center.y + 2) }); }
    if (this.box && !this.hold) {
      view.hint = device === 'pad' ? '[X] Hold for ammo. No bonus star!' : '[E] Hold for ammo. No bonus star!';
      if (this.opening) view.bars.unshift({ label: 'Opening', share: this.opening / OPENING });
    }
    if (this.data.spare && !game.world.buggy?.driving && game.arms.low) for (const b of game.world.ammo) if (!b.wait) view.markers.push({ kind: 'friend', label: 'Ammo', point: new Vector3(b.x, game.world.groundAt(b.x, b.z) + 1.2, b.z) });
    if (step.scouts && !step.arrive) view.bars.push({ label: `${game.robots.alive} left`, share: null });
    if (step.walkers) {
      const left = game.walkers.groups.get(step.walkers).filter((w) => !w.dead);
      view.bars.push({ label: `${left.length} left`, share: null });
    }
    if (step.locks) {
      const left = this.locks(step).filter((lock) => !lock.dead);
      view.bars.push({ label: `${left.length} left`, share: null });
      for (const lock of left) view.markers.push({ kind: 'goal', label: '', point: lock.center.clone().setY(lock.center.y + (lock.done ? 0.9 : 1.3)) });
    }
    if (step.drops) view.markers.push({ kind: 'friend', label: 'From Juno', point: game.world.cannon.center.clone() });
    if (step.rest) view.markers.push({ kind: 'goal', label: 'Crates', point: new Vector3(REST.x, game.world.groundAt(REST.x, REST.z) + 1.6, REST.z) });
    if (step.go || step.use) { const at = step.go || step.use; view.markers.push({ kind: 'goal', label: step.sign, point: new Vector3(at.x, (at.y ?? game.world.groundAt(at.x, at.z)) + (step.high || 2.4), at.z) }); }
    if (step.use && this.hold > 0) view.bars.push({ label: step.busy, share: this.hold / step.seconds });
    if (step.copies) {
      view.bars.push({ label: !this.inRoom ? 'Stopped! Go back in' : this.visitors ? 'Stopped! Robot in the room' : 'Copying', share: this.hold / step.copies, warn: !this.inRoom || this.visitors > 0 });
      for (const s of game.world.plant.lamps.switches) if (!s.dead) view.markers.push({ kind: 'goal', label: 'Stops the belt', point: s.center.clone().setY(s.center.y + 0.9) });
    }
    if (step.along) {
      const { plant } = game.world, { held } = plant, door = held && plant.lamps.doors[plant.doors.indexOf(held)];
      view.bars.push({ label: 'Way out', share: plant.along / WHOLE });
      if (door?.locked) { view.task = 'Break the robots to unlock the door'; view.bars.push({ label: `${this.guarding(door.door).length} left`, share: null }); }
      else if (door && !door.dead) { view.task = 'Shoot the red switch'; view.markers.push({ kind: 'goal', label: 'Switch', point: door.center.clone().setY(door.center.y + 0.9) }); }
      else if (game.player.height > 1.4 && RIDE.bars.some((at) => at - plant.along > 0 && at - plant.along < 9)) view.hint = device === 'pad' ? '[B] Duck!' : '[C] Duck!';
    }
    if (step.fire && game.world.fire.on) { const gap = game.world.along(game.player.pos) - game.world.fire.at; view.bars.push({ label: gap < 2 ? 'You are in the fire!' : `Fire ${Math.round(gap)} m behind`, share: Math.max(0, Math.min(1, gap / 45)), warn: gap < 14 }); }
    if (step.defend) view.bars.push({ label: step.bridge ? 'Bridge' : 'Power', share: this.time / step.defend });
    if (step.guard) view.bars.push({ label: step.guard, share: this.health / 100, warn: this.health < 40 });
    if (step.guard === 'Convoy') view.markers.push({ kind: 'friend', label: 'Convoy', point: game.world.convoy.middle.clone().setY(game.world.convoy.middle.y + 3.4) });
    const eye = game.player.camera.position;
    for (const robot of [...game.robots.drones.list, ...game.robots.rollers.list]) {
      if (robot.big) view.bars.unshift({ label: 'Big one', share: 1 - robot.hits / robot.data.hits, warn: true });
      view.markers.push({ kind: 'enemy', point: robot.center.clone().setY(robot.center.y + (robot.isDrone ? 1.1 : robot.data.radius + 0.4)), label: `${Math.round(robot.center.distanceTo(eye))} m` });
    }
    // In thick sand the signs of robots far away disappear
    const { storm } = game.world, thick = storm && !game.world.buggy.driving ? 0.9 / Math.max(0.002, storm.thick) : Infinity;
    if (storm) view.markers = view.markers.filter((m) => m.kind !== 'enemy' || m.point.distanceTo(eye) < thick);
    for (const bike of game.robots.chasers.list) {
      const away = bike.center.distanceTo(eye);
      if (away < thick || bike.flash > 0) view.markers.push({ kind: bike.flash > 0 ? 'hunt' : 'enemy', point: bike.center.clone().setY(bike.center.y + 1.1), label: `${Math.round(away)} m` });
    }
    for (const mine of game.robots.chasers.mines) if (mine.center.distanceTo(eye) < 90) view.markers.push({ kind: 'enemy', point: mine.center.clone().setY(mine.center.y + 0.8), label: 'Mine' });
    if (game.walkers.list.length) view.markers.push(...game.stealth.signs(eye));
    if (game.stealth.bar) view.bars.unshift(game.stealth.bar);
    view.bars.length = Math.min(view.bars.length, 2);
    return view;
  }

  viewBuggy(view, step) {
    const { buggy, storm } = this.game.world;
    if (!buggy?.driving) return;
    view.bars.push({ label: 'Boost', share: buggy.boost, warn: buggy.boost < 0.12 });
    if (step.flee) { const gap = Math.max(0, buggy.pos.x - storm.wall); view.bars.push({ label: gap < 6 ? 'You are in it!' : `Storm ${Math.round(gap)} m behind`, share: Math.min(1, gap / 90), warn: gap < 30 }); }
    else if (step.goal !== undefined) view.bars.push({ label: `${Math.max(0, Math.round(Math.abs(buggy.pos.x - step.goal) / 10) * 10)} m to go`, share: null });
  }

  result() {
    const { shots, misses, low, spotted, boxes } = this.score, star = { ammo: boxes === 0, convoy: low >= this.data.keep, spotted: spotted === 0, alarms: this.score.alarms === 0, wasted: this.score.wasted === 0 }[this.data.star] ?? misses === 0;
    return { ...this.score, star, accuracy: shots ? Math.round(((shots - misses) / shots) * 100) : 0 };
  }
}
