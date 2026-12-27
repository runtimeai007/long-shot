// A pretend player for the checks. It plays a mission through game.tick, without drawing.
import { page, frames } from './harness.mjs';

export const addPlayer = async () => { await page.evaluate(() => {
  plug();
  const V = game.camera.position.constructor;
  window.V = V;
  const still = { moveX: 0, moveY: 0, turnRate: 0, tiltRate: 0, turnBy: 0, tiltBy: 0, sprint: false, jump: false, crouch: false,
    scope: false, holdBreath: false, fire: false, reload: false, use: false, zoomBy: 0, dialBy: 0 };
  window.still = still;
  // A simple pretend player. skill: chance that a shot is well aimed. It plays through game.tick, without drawing.
  window.play = ({ skill = 1, speed = 1.2, seconds = 900, until = () => false, idle = false, seed = 1 } = {}) => {
    let s = seed;
    Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const { player, targets, robots, vitals, input } = game, log = [], seen = new Map(), notes = {};
    // Nothing between Wren's eyes and that point: no hill and no wall
    const inSight = (to) => {
      const from = game.camera.position;
      if (game.world.groundHit(from, to.clone().lerp(from, 0.03))) return false;
      return !game.world.solids.some((box) => {
        let enter = 0, leave = 1;
        for (const axis of ['x', 'y', 'z']) {
          const d = to[axis] - from[axis] || 1e-9, a = (box.min[axis] - from[axis]) / d, b = (box.max[axis] - from[axis]) / d;
          enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b));
        }
        return enter < leave && enter < 0.97;
      });
    };
    let ducking = false, react = 0, step = -1, t = 0;
    for (; t < seconds && input.playing && !until(); t += 1 / 60) {
      const m = game.mission, a = { ...still };
      // How fast everything moves, to aim ahead of it
      for (const robot of robots.list) {
        const was = seen.get(robot), at = (robot.sensor || robot.center).clone();
        seen.set(robot, { at, vel: was ? was.vel.clone().lerp(at.clone().sub(was.at).multiplyScalar(60), 0.2) : new V() });
      }
      if (m.index !== step) { step = m.index; log.push([Math.round(t), step]); }
      // The camera is normally placed when drawing.
      player.placeCamera(0, game.arms.weapon.offset);
      if (!idle) {
        const now = m.step, close = robots.drones.list.some((d) => d.wait > 0.5 && d.center.distanceTo(game.camera.position) < 95 && inSight(d.center));
        // It stops to fight when scouts are around, except in Mission 1, where it always ran on
        const goal = game.mission.data.place !== 'outpost' && close ? null : now?.go || now?.use;
        const eye = game.camera.position;
        const plate = now?.plates && targets.list.find((p) => m.plates.has(p.distance));
        // Rolling bombs first, then the closest scout, then the locks
        const near = (p, q) => p.center.distanceTo(eye) - q.center.distanceTo(eye);
        // but a scout that hurts Wren comes before anything else
        const order = (robot) => (robot.isDrone && robot.prey !== 'convoy' && vitals.shield < 80 ? -1 : robot.isRoller ? 0 : robot.isDrone ? 1 : 2);
        const foe = robots.list.filter((d) => (d.isDrone ? d.wait > 0.5 : true) && d.center.distanceTo(eye) < 330 && (game.world.name === 'outpost' || inSight(d.center))).sort((p, q) => order(p) - order(q) || near(p, q))[0];
        const mark = plate ? plate.center : foe && (foe.sensor || foe.center);
        const gap = mark ? mark.distanceTo(eye) : 0, carbine = game.arms.carried.includes('carbine');
        // The carbine for everything close, the rifle for the rest
        const want = carbine && gap && gap < (foe?.big ? 130 : 62) ? 'carbine' : 'surveyor';
        if (mark && !goal && game.arms.held !== want && !game.arms.swap) game.arms.take(want);
        const weapon = game.arms.weapon;
        if (vitals.shield < 45 && !foe?.isRoller) ducking = true; else if (vitals.shield > 95) ducking = false;
        const hide = ducking && !goal;
        if (hide !== player.crouching) a.crouch = true;
        if (goal && !m.near({ go: goal, within: now.go ? 5 : 2.4 })) {
          player.turn = Math.atan2(player.pos.x - goal.x, player.pos.z - goal.z);
          a.moveY = -1; a.sprint = true;
          if (Math.hypot(player.speed.x, player.speed.z) < 0.5) a.moveX = 0.8;   // slides around things in the way
        } else if (now?.use) a.use = true;
        else if (mark && !hide) {
          a.scope = true;
          react += 1 / 60;
          const far = gap, fly = far / (weapon.data.muzzleSpeed * 0.95);
          const aim = mark.clone();
          if (plate?.kind === 'slide') aim.z = plate.homeZ + plate.travel * Math.sin(((plate.time + fly) / plate.seconds) * Math.PI * 2);
          if (foe) aim.addScaledVector(seen.get(foe).vel, fly + 1 / 60);
          player.turn = Math.atan2(eye.x - aim.x, eye.z - aim.z) + weapon.offset.side;
          player.tilt = Math.atan2(aim.y - eye.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)) - weapon.offset.up;
          weapon.zero = weapon.data.looksThrough ? Math.max(100, Math.min(800, far)) : weapon.zero;
          if (weapon.data.auto) {                    // short bursts, some of them badly aimed
            if (Math.floor(t * 1.5) !== Math.floor((t - 1 / 60) * 1.5)) react = Math.random() > skill ? -1 : 0;
            if (react < 0) player.turn += 0.05;
            a.trigger = weapon.aiming && weapon.heat < 0.85 && t % 1.4 > Math.min(0.9, 0.3 * speed);
          }
          const need = plate ? 1.5 : speed;
          if (react > need && weapon.aiming && !weapon.data.auto && !weapon.job && weapon.ammo > 0) {
            if (Math.random() > skill) player.turn += 0.03;
            player.placeCamera(0, weapon.offset);
            a.fire = true; react = 0;
          }
          if (weapon.ammo === 0) a.reload = true;
        } else react = Math.max(0, react - 1 / 60);
      }
      const hurt = m.score.hurt;
      game.tick(1 / 60, a);
      if (m.score.hurt > hurt) { const key = `${m.index}`; notes[key] = (notes[key] || 0) + m.score.hurt - hurt; }
    }
    return { t, log, screen: game.ui.screen, score: { ...game.mission.score }, notes, health: vitals.health, shield: vitals.shield, beacon: game.mission.health };
  };
}); await frames(); };
