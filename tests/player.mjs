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
    const { player, weapon, targets, drones, vitals, input } = game, log = [];
    let ducking = false, react = 0, step = -1, t = 0;
    for (; t < seconds && input.playing && !until(); t += 1 / 60) {
      const m = game.mission, a = { ...still };
      if (m.index !== step) { step = m.index; log.push([Math.round(t), step]); }
      // The camera is normally placed when drawing.
      player.placeCamera(0, weapon.offset);
      if (!idle) {
        const now = m.step, goal = now?.go || now?.use;
        const eye = game.camera.position;
        const plate = now?.plates && targets.list.find((p) => m.plates.has(p.distance));
        const drone = drones.list.filter((d) => d.wait > 0.5).sort((p, q) => p.center.distanceTo(eye) - q.center.distanceTo(eye))[0];
        const mark = plate ? plate.center : drone?.sensor;
        if (vitals.shield < 45) ducking = true; else if (vitals.shield > 95) ducking = false;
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
          const far = mark.distanceTo(eye), fly = far / 660;
          const aim = mark.clone();
          if (plate?.kind === 'slide') aim.z = plate.homeZ + plate.travel * Math.sin(((plate.time + fly) / plate.seconds) * Math.PI * 2);
          player.turn = Math.atan2(eye.x - aim.x, eye.z - aim.z) + weapon.offset.side;
          player.tilt = Math.atan2(aim.y - eye.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)) - weapon.offset.up;
          if (weapon.scoped) weapon.zero = Math.max(100, Math.min(800, far));
          const need = plate ? 1.5 : speed;
          if (react > need && weapon.scoped && !weapon.job && weapon.ammo > 0) {
            if (Math.random() > skill) player.turn += 0.03;
            player.placeCamera(0, weapon.offset);
            a.fire = true; react = 0;
          }
          if (weapon.ammo === 0) a.reload = true;
        } else react = Math.max(0, react - 1 / 60);
      }
      game.tick(1 / 60, a);
    }
    return { t, log, screen: game.ui.screen, score: { ...game.mission.score }, health: vitals.health, shield: vitals.shield, beacon: game.mission.beaconHealth };
  };
}); await frames(); };
