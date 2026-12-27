// Plays a mission from data/missions.js: walks through its steps, keeps score and handles checkpoints.
import { Vector3 } from 'three';

const NEW_SCORE = { time: 0, shots: 0, misses: 0, longest: 0, scouts: 0, eyes: 0 };

export class Mission {
  // game holds everything a mission can touch: player, weapon, targets, drones, bolts, radio, world, wind, vitals, sound
  constructor(data, game) {
    this.data = data;
    this.game = game;
    this.on = { checkpoint() {}, done() {}, failed() {}, stepDone() {}, tooSlow() {}, save() {} };
    this.score = { ...NEW_SCORE };
    this.objective = 0;
    this.saved = null;
    this.over = false;
    this.index = -1;
    this.beaconHealth = 100;
    game.wind.strength = data.wind;
    game.world.setBeacon(1);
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
    this.send(step.scouts || step.ambush);
    if (step.defend) this.beaconHealth = 100;
    if (step.beacon === 'off') game.world.setBeacon(0);
    if (step.beam) { game.world.setBeacon(1, true); game.drones.breakAll(); game.bolts.clear(); game.sound.beam(); game.shake(5); }
    if (step.checkpoint) this.saveHere(step.at);
  }

  // Some scouts only come on the hard level.
  send(scouts = []) {
    for (const def of scouts) if (!def.only || def.only === this.game.level) this.game.drones.add(def);
  }

  // ---------- Checkpoints ----------
  saveHere(at) {
    const { weapon, vitals } = this.game, first = !this.saved;
    this.saved = { index: this.index, at, objective: this.objective, score: { ...this.score }, zero: weapon.zero, zoomStep: weapon.zoomStep };
    vitals.refill();
    this.game.arms.refill();
    if (first) this.placeWren(at); else this.on.checkpoint();
    this.on.save(this.saved);
  }
  placeWren(at) { this.game.player.place(at.x, at.y, at.z, at.turn); }

  restart() {
    const { saved, game } = this;
    game.drones.clear();
    game.bolts.clear();
    game.bullets.clear();
    game.radio.clear();
    game.vitals.refill();
    game.arms.reset(saved.zero, saved.zoomStep);
    game.world.setBeacon(1);
    this.score = { ...saved.score };
    this.objective = saved.objective;
    this.beaconHealth = 100;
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
  scoutHit(distance, broke, area) {
    this.score.longest = Math.max(this.score.longest, distance);
    if (broke) this.score.scouts++;
    if (broke && area === 'sensor') this.score.eyes++;
  }
  beaconHit(damage) {
    if (!this.step?.defend) return;
    this.beaconHealth = Math.max(0, this.beaconHealth - damage);
    if (this.beaconHealth === 0) this.fail('The beacon was destroyed.');
  }

  // ---------- Every frame ----------
  update(dt, actions) {
    if (this.over) return;
    const { step, game } = this;
    this.score.time += dt;
    this.time += dt;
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
        this.send(step.backup);
        game.radio.say(step.backupSay);
        game.sound.alarm();
      }
      return game.drones.alive === 0;
    }
    if (step.go) return this.near(step);
    if (step.use) {
      this.hold = actions.use && this.near(step) ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      return this.hold >= step.seconds;
    }
    if (step.defend) {
      step.waves.forEach((wave, i) => {
        if (this.time < wave.at || this.sent.has(i)) return;
        this.sent.add(i);
        this.send(wave.scouts);
        if (wave.say) game.radio.say(wave.say);
      });
      for (const line of step.lines) if (this.time >= line.at && !this.sent.has(line)) { this.sent.add(line); game.radio.say(line.say); }
      game.world.setBeacon(Math.min(1, this.time / step.defend));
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
    if (step.scouts) view.bars.push({ label: `${game.drones.alive} left`, share: null });
    if (step.go || step.use) { const at = step.go || step.use; view.markers.push({ kind: 'goal', label: 'Beacon', point: new Vector3(at.x, 4.4, at.z) }); }
    if (step.use && this.hold > 0) view.bars.push({ label: 'Restarting', share: this.hold / step.seconds });
    if (step.defend) {
      view.bars.push({ label: 'Power', share: this.time / step.defend });
      view.bars.push({ label: 'Beacon', share: this.beaconHealth / 100, warn: this.beaconHealth < 40 });
    }
    for (const drone of game.drones.list) {
      view.markers.push({ kind: 'enemy', point: drone.center.clone().setY(drone.center.y + 1.1), label: `${Math.round(drone.center.distanceTo(game.player.camera.position))} m` });
    }
    return view;
  }

  result() {
    const { shots, misses } = this.score;
    return { ...this.score, star: misses === 0, accuracy: shots ? Math.round(((shots - misses) / shots) * 100) : 0 };
  }
}
