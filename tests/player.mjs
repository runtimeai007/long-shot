// A pretend player for the checks. It plays a mission through game.tick, without drawing.
import { page, frames } from './harness.mjs';

export const addPlayer = async () => { await page.evaluate(async () => {
  const { PATH, nearest } = await import('./data/mountain.js');
  const { HOPS, spotAt, whereOn } = await import('./data/roof.js');
  plug();
  const V = game.camera.position.constructor;
  window.V = V;
  const still = { moveX: 0, moveY: 0, turnRate: 0, tiltRate: 0, turnBy: 0, tiltBy: 0, sprint: false, jump: false, crouch: false,
    scope: false, holdBreath: false, fire: false, reload: false, use: false, zoomBy: 0, dialBy: 0, mark: false };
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
        if (box.soft) return false;
        let enter = 0, leave = 1;
        for (const axis of ['x', 'y', 'z']) {
          const d = to[axis] - from[axis] || 1e-9, a = (box.min[axis] - from[axis]) / d, b = (box.max[axis] - from[axis]) / d;
          enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b));
        }
        return enter < leave && enter < 0.97;
      });
    };
    // On the mountain it follows the path: the next spot a few meters ahead
    const along = (goal) => {
      const at = nearest(player.pos.x, player.pos.z).piece, to = nearest(goal.x, goal.z).piece;
      if (Math.abs(to - at) < 0.25 || Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z) < 9) return goal;
      const next = Math.max(0, Math.min(PATH.length - 1.001, at + Math.sign(to - at) * Math.min(Math.abs(to - at), 0.25))), i = Math.floor(next), [ax, az] = PATH[i], [bx, bz] = PATH[i + 1];
      return { x: ax + (bx - ax) * (next - i), z: az + (bz - az) * (next - i) };
    };
    // In the factory it looks for a way around the machines and up the stairs, on a grid of half meters
    let way = null, wayFor = '', wayAge = 0;
    const search = (goal) => {
      const { world } = game, S = 0.5, first = { x: Math.round(player.pos.x / S), z: Math.round(player.pos.z / S), y: player.pos.y, cost: 0, from: null }, id = (n) => `${n.x},${n.z},${Math.round(n.y / 1.5)}`;
      const open = [[0, first]], best = new Map([[id(first), 0]]), gx = goal.x / S, gz = goal.z / S, gy = goal.y ?? 0;
      let nearestOne = first, least = Infinity;
      for (let n = 0; open.length && n < 60000; n++) {
        let top = open[0]; const last = open.pop();
        if (open.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= last[0]) break; open[i] = open[c]; i = c; } open[i] = last; }
        const at = top[1], left = Math.hypot(at.x - gx, at.z - gz) + Math.abs(at.y - gy) * 3;
        if (left < least) { least = left; nearestOne = at; }
        if (left < 2.4) break;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const x = at.x + dx, z = at.z + dz, y = world.floorAt(x * S, z * S, at.y + 0.02), next = { x, z, y, cost: at.cost + Math.hypot(dx, dz), from: at }, key = id(next);
          if (Math.abs(y - at.y) > (z * S > 86 ? 1.3 : dx ? 0.3 : 0.56) || (best.get(key) ?? Infinity) <= next.cost) continue;
          if (y > 0.9 && y < 1.2 && [-20, -45, -64].some((b) => Math.abs(z * S - b) < 1.3)) continue;          // not over the belts
          if (player.hits(x * S, y + 0.42, z * S, 1.3)) continue;
          if (dx && dz && (player.hits(x * S, y + 0.42, at.z * S, 1.3) || player.hits(at.x * S, y + 0.42, z * S, 1.3))) continue;   // no cutting corners
          best.set(key, next.cost);
          let i = open.length; const f = next.cost + Math.hypot(x - gx, z - gz) + Math.abs(y - gy) * 2; open.push(null);
          while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= f) break; open[i] = open[p]; i = p; }
          open[i] = [f, next];
        }
      }
      const list = []; for (let n = nearestOne; n; n = n.from) list.unshift({ x: n.x * S, z: n.z * S, y: n.y });
      return list;
    };
    window.search = search;
    const around = (goal) => {
      const key = `${goal.x},${goal.z}`;
      if (key !== wayFor || t - wayAge > 6) { wayFor = key; wayAge = t; way = search(goal); }
      while (way.length > 1 && Math.hypot(way[0].x - player.pos.x, way[0].z - player.pos.z) < 0.25) way.shift();
      return way.length < 2 ? goal : way[0];
    };
    let waited = 0, stuck = 0, careless = 0;
    // At the wheel: stays on the road, goes around things, and shoots whatever is close
    const driving = (a) => {
      const { drive, chasers, world: { buggy: car, bumps, roadZ, gap } } = game, { dir } = car, off = (x, z) => z - roadZ(x);
      drive.place(1, { up: 0, side: 0 });
      // The free lane closest to where it is, looking ahead
      const seenAhead = [...bumps.filter((b) => !b.gone && b.kind !== 'barrel'), ...chasers.mines.map((m) => ({ x: m.center.x, z: m.center.z, r: 2.6 }))].filter((b) => (b.x - car.pos.x) * dir > 0 && (b.x - car.pos.x) * dir < 20 + 45 * skill);
      const mine = off(car.pos.x, car.pos.z), lanes = [0, -2, 2, -4, 4, -6, 6, -8, 8].filter((lane) => seenAhead.every((b) => Math.abs(off(b.x, b.z) - lane) > b.r + 1.7));
      let lane = lanes.length ? lanes.reduce((p, q) => (Math.abs(q - mine) + Math.abs(q) * 0.4 < Math.abs(p - mine) + Math.abs(p) * 0.4 ? q : p)) : 0;
      const beside = chasers.list.find((b) => b.flash > 0 && b.role === 'ram' && Math.abs(b.along - car.pos.x * dir) < 3);
      if (beside && skill > 0.5 && !seenAhead.length) lane = beside.side;
      const x = car.pos.x + dir * 15, want = Math.atan2(car.pos.x - x, car.pos.z - roadZ(x) - lane), turn = ((want - car.turn + Math.PI * 5) % (Math.PI * 2)) - Math.PI;
      a.moveX = Math.max(-1, Math.min(1, -turn * 3));
      const toGap = dir < 0 ? car.pos.x - gap.to : gap.from - car.pos.x;
      a.boost = toGap > -40 && toGap < 75 || !!m0().step?.flee && toGap < 0 && car.boost > 0.5;
      if (toGap > 75 && toGap < 220) a.boost = false;
      const foe = chasers.list.filter((b) => !b.gone && b.center.distanceTo(car.center) < 45).sort((p, q) => (q.flash > 0) - (p.flash > 0) || p.center.distanceTo(car.center) - q.center.distanceTo(car.center))[0] || chasers.mines.find((b) => (b.center.x - car.pos.x) * dir > 8 && b.center.distanceTo(car.center) < 50);
      if (!foe) { react = 0; return; }
      react += 1 / 60;
      if (Math.floor(t * 1.2) !== Math.floor((t - 1 / 60) * 1.2)) careless = Math.random() > skill ? (Math.random() - 0.5) * 0.3 : 0;
      for (let i = 0; i < 3; i++) {
        const eye = game.camera.position, at = foe.center;
        const goal = Math.atan2(eye.x - at.x, eye.z - at.z) + careless, d = ((goal - player.turn + Math.PI * 7) % (Math.PI * 2)) - Math.PI;
        player.turn += Math.max(-0.05, Math.min(0.05, d)); player.tilt += Math.max(-0.05, Math.min(0.05, Math.atan2(at.y - eye.y, Math.hypot(at.x - eye.x, at.z - eye.z)) - player.tilt));
        drive.place(1, { up: 0, side: 0 });
      }
      a.trigger = react > 0.35 * speed && drive.gun.heat < 0.85;
    };
    // On the roof: runs along the way, over pipes, under ducts, and around walls and fire
    let lane = 0;
    const running = (a) => {
      const { along } = whereOn(player.pos.x, player.pos.z), right = (at) => { const p = spotAt(at), dx = player.pos.x - p.x, dz = player.pos.z - p.z; return dx * -p.ahead[1] + dz * p.ahead[0]; };
      if (Math.floor(t * 4) !== Math.floor((t - 1 / 60) * 4)) careless = Math.random() > skill ? 1 : 0;      // sometimes it does not look, or stops for a moment
      const free = (side) => HOPS.every((h) => h.kind !== 'wall' || h.at < along - 1.4 || h.at > along + 9 || side < h.from - 0.8 || side > h.to + 0.8)
        && (careless || game.world.jets.every((j) => { const w = whereOn(j.x, j.z), s = right(w.along) - side, gap = w.along - along; return gap < -1 || gap > 6 || Math.abs(jetSide(j) - side) > 1.6 || !(j.on || j.soon) && s < 99 && gap < 3; }));
      const lanes = [0, -1.5, 1.5, -3, 3, -4.5, 4.5].filter(free), mine = right(along);
      if (lanes.length) lane = lanes.reduce((p, q) => (Math.abs(q - mine) + Math.abs(q) * 0.2 < Math.abs(p - mine) + Math.abs(p) * 0.2 ? q : p));
      const to = spotAt(along + 4, lane);
      player.turn = Math.atan2(player.pos.x - to.x, player.pos.z - to.z); player.tilt = 0;
      a.moveY = careless && speed > 1.5 ? -0.5 : -1; a.sprint = !careless;
      const next = (kind) => HOPS.find((h) => h.kind === kind && h.at > along - 1.2 && h.at < along + 2.6), duct = !!next('duct');
      if (duct !== player.crouching) a.crouch = true;
      if (!duct && HOPS.some((h) => h.kind === 'pipe' && h.at > along && h.at < along + (a.sprint ? 1.9 : 1.2))) a.jump = true;
      if (Math.hypot(player.speed.x, player.speed.z) < 0.5) { stuck += 1 / 60; if (stuck > 0.4) { a.jump = true; a.moveX = t % 3 < 1.5 ? 0.8 : -0.8; } } else stuck = 0;
    };
    const jetSide = (j) => { const w = whereOn(j.x, j.z), p = spotAt(w.along); return (j.x - p.x) * -p.ahead[1] + (j.z - p.z) * p.ahead[0]; };
    const m0 = () => game.mission;
    let lateShots = 0, ducking = false, react = 0, step = -1, t = 0;
    for (; t < seconds && input.playing && !until(); t += 1 / 60) {
      const m = game.mission, a = { ...still };
      // How fast everything moves, to aim ahead of it
      for (const robot of robots.list) {
        const was = seen.get(robot), at = (robot.sensor || robot.center).clone();
        seen.set(robot, { at, vel: was ? was.vel.clone().lerp(at.clone().sub(was.at).multiplyScalar(60), 0.2) : new V() });
      }
      if (m.index !== step) { step = m.index; log.push([Math.round(t), step]); }
      // The camera is normally placed when drawing.
      if (game.drive.active) { if (!idle) driving(a); } else if (game.jump.on) { if (!idle && game.jump.asked === 'jump') a.jump = true; } else if (game.world.leap) { if (!idle) running(a); } else player.placeCamera(0, game.arms.weapon.offset);
      if (!idle && !game.drive.active && !game.world.leap) {
        const now = m.step, close = robots.drones.list.some((d) => d.wait > 0.5 && d.center.distanceTo(game.camera.position) < 95 && inSight(d.center));
        // It stops to fight when scouts are around, except in Mission 1, where it always ran on
        const eye = game.camera.position, plant = game.world.plant, sneaky = game.world.name === 'mountain' || !!plant && !m.loud, { walkers } = game;
        // Sneaking: it stops when it sees a walker, stays low and waits for its back
        const snow = !!game.world.towers, seenWalkers = snow ? walkers.list.filter((w) => w.center.distanceTo(eye) < 270 && (inSight(w.center) || inSight(w.eyeAt))) : sneaky || plant ? walkers.list.filter((w) => (w.state !== 'off' || w.belt) && w.center.distanceTo(eye) < (w.far ? 500 : plant?.riding ? 80 : 46) && (!w.far || now?.walkers) && (plant ? walkers.clear(eye, w.eyeAt) || walkers.clear(eye, w.center) : inSight(w.center))) : [];
        const back = (w) => w.facing.x * (eye.x - w.pos.x) + w.facing.z * (eye.z - w.pos.z) < -0.35 * Math.hypot(eye.x - w.pos.x, eye.z - w.pos.z);
        const danger = seenWalkers.find((w) => w.state === 'hunt'), open = seenWalkers.find((w) => w.far || back(w));
        waited = seenWalkers.length ? waited + 1 / 60 : 0;
        const pressed = m.data.spare && robots.list.some((r) => (r.isChaser || r.isRoller) && r.center.distanceTo(eye) < 48);
        // Out of rounds: off to the closest ammo box
        const have = (id) => game.arms.carried.includes(id) && game.arms.list[id].weapon.ammo + game.arms.list[id].weapon.spare > 0;
        const box = m.data.spare && !have('spark') && (!have('scatter') || !have('surveyor')) && game.world.ammo.filter((b) => !b.wait).sort((p, q) => Math.hypot(p.x - eye.x, p.z - eye.z) - Math.hypot(q.x - eye.x, q.z - eye.z))[0];
        const hunt = () => { const l = m.locks(now).filter((q) => !q.dead).sort((p, q) => p.center.distanceTo(eye) - q.center.distanceTo(eye))[0]; return l && { x: l.center.x, z: l.center.z, y: 0 }; };
        const goal = box ? box : seenWalkers.length || pressed || game.mission.data.place !== 'outpost' && close ? null : plant && now?.locks && plant.inside(player.pos.z) && !m.locks(now).some((l) => !l.dead && l.center.distanceTo(eye) < 40 && inSight(l.center)) ? hunt() : now?.go || now?.use || (now?.rest ? { x: 0, z: -12.2 } : null) || now?.find !== undefined && game.world.friends[now.find].center;
        // The lamps, boxes and switches that count now. It walks to one that it cannot see.
        const wanted = !plant ? null : now?.locks ? m.locks(now).filter((l) => !l.dead) : plant.held ? [plant.lamps.doors[plant.doors.indexOf(plant.held)]].filter((l) => !l.dead && !l.locked) : now?.copies && Math.random() < 0.3 + skill ? plant.lamps.switches.filter((s) => !s.dead && walkers.list.some((w) => w.belt && w.rides === s.belt)) : [];
        const plate = now?.plates && targets.list.find((p) => m.plates.has(p.distance));
        // Rolling bombs first, then the closest scout, then the locks
        const near = (p, q) => p.center.distanceTo(eye) - q.center.distanceTo(eye);
        // but a scout that hurts Wren comes before anything else
        const order = (robot) => (robot.isDrone && robot.prey !== 'convoy' && vitals.shield < 80 ? -1 : robot.isRoller ? 0 : robot.isWalker ? (robot.state === 'hunt' ? 0 : 3) : robot.isDrone ? 1 : 2);
        const foe = robots.list.filter((d) => (d.isWalker ? d === danger || (!danger && (d === open || waited > 14 && seenWalkers.includes(d))) || m.loud && seenWalkers.includes(d) : d.isDrone ? d.wait > 0.5 : wanted ? wanted.includes(d) : true) && d.center.distanceTo(eye) < (d.far || d.label === 'Valve' || d.label === 'Weak spot' ? (d.label === 'Valve' ? 560 : 1400) : 330) && (game.world.name === 'outpost' || inSight(d.center))).sort((p, q) => order(p) - order(q) || near(p, q))[0];
        const mark = plate ? plate.center : foe && (foe.isWalker ? foe.plate && foe.center.distanceTo(eye) < 55 && !back(foe) && have('arc') ? foe.center : (!foe.far && (back(foe) || foe.stunned > 0 && !walkers.clear(eye, foe.eyeAt)) ? foe.sensor : foe.state === 'hunt' && !foe.far && (!snow || foe.center.distanceTo(eye) < 60) ? foe.eyeAt : foe.center) : foe.sensor || foe.center);
        const gap = mark ? mark.distanceTo(eye) : 0, carbine = game.arms.carried.includes('carbine');
        // The carbine for everything close, the rifle for the rest
        const want = foe?.plate && gap < 55 && have('arc') && !back(foe) ? 'arc' : m.data.spare ? (foe?.kind === 'lock' ? 'surveyor' : gap < 17 && have('scatter') ? 'scatter' : have('spark') && gap < 75 || !have('surveyor') ? 'spark' : 'surveyor') : snow && have('rail') && (foe?.plate || foe?.steel) ? 'rail' : foe?.far || snow && gap > 45 ? 'longbow' : foe?.isWalker && !m.loud && foe.state !== 'hunt' ? 'surveyor' : carbine && gap && gap < (foe?.big ? 130 : 62) ? 'carbine' : 'surveyor';
        if (mark && (!goal || foe?.kind === 'lock') && game.arms.held !== want && !game.arms.swap) game.arms.take(want);
        const weapon = game.arms.weapon, arc = game.arms.held === 'arc';
        if (vitals.shield < 45 && !foe?.isRoller && !foe?.isChaser) ducking = true; else if (vitals.shield > 95 || foe?.isChaser) ducking = false;
        const hide = ducking && !goal && !((plant || snow) && danger && danger.center.distanceTo(eye) < (snow ? 26 : 16));   // no hiding from a robot in the same room
        const bar = plant?.riding && [32, 41, 83, 92].some((b) => b - plant.along > -1 && b - plant.along < 5);
        const low = bar || hide || sneaky && !m.loud && !danger && walkers.list.some((w) => !w.far && w.center.distanceTo(eye) < 48);
        if (low !== player.crouching) a.crouch = true;
        if (goal && !m.near({ go: goal, within: box ? 1.6 : now.rest ? 0.6 : now.go ? Math.min(plant ? now.within * 0.8 : 5, now.within) : now.locks ? 1 : now.find !== undefined ? 2 : 2.2 })) {
          const to = plant ? around(goal) : sneaky ? along(goal) : goal;
          player.turn = Math.atan2(player.pos.x - to.x, player.pos.z - to.z);
          a.moveY = -1; a.sprint = !(plant && player.pos.y > 0.1);
          if (Math.hypot(player.speed.x, player.speed.z) < 0.5) stuck = 0.5;
          if ((stuck -= 1 / 60) > 0) a.moveX = plant && t % 4 < 2 ? -0.8 : 0.8;   // slides around things in the way
        } else if (now?.rest) a.scope = true;
        else if (box) a.use = true;
        else if (now?.use && (goal || !sneaky && !pressed)) a.use = true;
        else if (mark && !hide) {
          a.scope = true;
          react += 1 / 60;
          const far = gap, fly = far / (weapon.data.muzzleSpeed * 0.95);
          const aim = mark.clone();
          if (plate?.kind === 'slide') aim.z = plate.homeZ + plate.travel * Math.sin(((plate.time + fly) / plate.seconds) * Math.PI * 2);
          if (foe) aim.addScaledVector(seen.get(foe).vel, fly + 1 / 60);
          if (foe?.kind === 'lock' && m.data.spare) {
            const late = far / 640 - far / 700, know = Math.min(1, (skill > 0.5 ? 0.9 : 0.6) + lateShots * 0.08);      // the note after a miss teaches it
            aim.x -= game.wind.x * late * know; aim.z -= game.wind.z * late * know;
          }
          if (foe?.kind === 'lock' && snow) {          // the antennas: a longer flight, and wind from the side
            const { drag, muzzleSpeed } = weapon.data, flight = (Math.exp(drag * far) - 1) / (drag * muzzleSpeed), late = flight - far / muzzleSpeed, know = Math.min(1, 0.4 + skill * 0.4 + lateShots * 0.05);
            aim.addScaledVector(seen.get(foe).vel, flight - fly);
            aim.x -= game.wind.x * late * know; aim.z -= game.wind.z * late * know;
          }
          player.turn = Math.atan2(eye.x - aim.x, eye.z - aim.z) + weapon.offset.side;
          player.tilt = Math.atan2(aim.y - eye.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)) - weapon.offset.up;
          weapon.zero = weapon.data.looksThrough ? Math.max(100, Math.min(weapon.data.zero.max, far)) : weapon.zero;
          if (weapon.data.auto) {                    // short bursts, some of them badly aimed
            if (Math.floor(t * 1.5) !== Math.floor((t - 1 / 60) * 1.5)) react = Math.random() > skill ? -1 : 0;
            if (react < 0) player.turn += 0.05;
            a.trigger = weapon.aiming && weapon.heat < 0.85 && t % 1.4 > Math.min(0.9, 0.3 * speed);
          }
          const need = plate ? 1.5 : speed;
          if (weapon.data.hold) {                      // the rail cannon: hold, aim, let go
            a.trigger = !(weapon.charge === 1 && react > need && weapon.aiming);
            if (!a.trigger) { if (Math.random() > skill) player.turn += 0.03; player.placeCamera(0, weapon.offset); react = 0; }
          }
          const hip = foe?.isChaser && far < 14;      // close bikes are shot without aiming down the sights
          if (react > (hip ? Math.min(need, 0.45 * speed) : need) && (weapon.aiming || hip) && !weapon.data.auto && !weapon.data.hold && !weapon.job && weapon.ammo > 0) {
            if (Math.random() > skill) player.turn += 0.03;
            player.placeCamera(0, weapon.offset);
            a.fire = true; react = 0; if (foe?.kind === 'lock') lateShots++;
          }
          if (weapon.ammo === 0) a.reload = true;
          // A bike that charges: a step to the side, if it notices in time
          if (foe?.isChaser) { a.scope = far > 14; if (foe.state === 'charge' && far < 16) { foe.seen ??= Math.random() < 0.25 + skill * 0.6; if (foe.seen) { a.moveX = 1; a.sprint = true; } } else foe.seen = undefined; }
        } else react = Math.max(0, react - 1 / 60);
      }
      const strong = vitals.shield + vitals.health;
      game.tick(1 / 60, a);
      const less = strong - vitals.shield - vitals.health;      // damage in each step
      if (less > 0) notes[m.index] = (notes[m.index] || 0) + less;
    }
    return { t, log, screen: game.ui.screen, score: { ...game.mission.score }, notes, health: vitals.health, shield: vitals.shield, beacon: game.mission.health, at: { ...player.pos } };
  };
}); await frames(); };
